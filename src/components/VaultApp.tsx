import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from 'firebase/auth';
import type { Category, CategoryFilter, FilterState, Prompt, PromptInput, SortKey, TagMode } from '../types';
import {
  createCategory,
  createPrompt,
  deleteCategory,
  deletePrompt,
  recordUsage,
  setPinned,
  updateCategory,
  updatePrompt,
  useVault,
} from '../data/vault';
import { logOut } from '../data/auth';
import { buildSearchIndex, filterAndSort, tagCounts } from '../lib/filter';
import { extractVariables } from '../lib/placeholders';
import { writeClipboard } from '../lib/clipboard';
import { backupFileName, buildJsonExport, buildMarkdownExport, downloadText } from '../lib/export';
import { Sidebar } from './Sidebar';
import { ExportMenu, LanguageSwitch, ThemeToggle, MenuButton, SearchBox, SignOutButton, SortSelect, SORT_KEYS } from './TopBar';
import { PromptCard } from './PromptCard';
import { PromptForm } from './PromptForm';
import { CategoryDialog, ConfirmDialog, FillVariablesDialog, ManualCopyDialog } from './Dialogs';
import { CloudOffIcon, PlusIcon, VaultIcon, XIcon } from './icons';
import { btn, cx, useToast } from './ui';

const SORT_STORAGE = 'pv.sort';

function initialSort(): SortKey {
  try {
    const s = localStorage.getItem(SORT_STORAGE) as SortKey | null;
    if (s && SORT_KEYS.includes(s)) return s;
  } catch {
    /* ignore */
  }
  return 'updated';
}

export function VaultApp({ user }: { user: User }) {
  const { t } = useTranslation();
  const toast = useToast();
  const uid = user.uid;
  const { prompts, categories: rawCategories, loading, error, fromCache } = useVault(uid);

  const categories = useMemo(() => rawCategories.slice().sort((a, b) => a.name.localeCompare(b.name, ['he', 'en'], { sensitivity: 'base' })), [rawCategories]);
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const categoryIds = useMemo(() => new Set(categoryById.keys()), [categoryById]);

  // ---- filter state ----
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>({ kind: 'all' });
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagMode, setTagMode] = useState<TagMode>('and');
  const [sort, setSortState] = useState<SortKey>(initialSort);
  const setSort = (s: SortKey) => {
    setSortState(s);
    try {
      localStorage.setItem(SORT_STORAGE, s);
    } catch {
      /* ignore */
    }
  };
  const deferredQuery = useDeferredValue(query);

  // If the selected category disappears (deleted on another device), fall back to All.
  useEffect(() => {
    if (category.kind === 'category' && !loading && !categoryIds.has(category.id)) setCategory({ kind: 'all' });
  }, [category, categoryIds, loading]);

  const index = useMemo(() => buildSearchIndex(prompts), [prompts]);
  const allTags = useMemo(() => tagCounts(prompts), [prompts]);
  // Drop selected tags that no longer exist.
  useEffect(() => {
    if (loading) return;
    const existing = new Set(allTags.map(([tg]) => tg));
    setSelectedTags((xs) => (xs.every((x) => existing.has(x)) ? xs : xs.filter((x) => existing.has(x))));
  }, [allTags, loading]);

  const filterState: FilterState = { query: deferredQuery, category, tags: selectedTags, tagMode, sort };
  const visible = useMemo(
    () => filterAndSort(prompts, filterState, index, categoryIds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prompts, index, categoryIds, deferredQuery, category, selectedTags, tagMode, sort],
  );

  const counts = useMemo(() => {
    const byCategory = new Map<string, number>();
    let uncategorized = 0;
    for (const p of prompts) {
      if (p.categoryId && categoryIds.has(p.categoryId)) byCategory.set(p.categoryId, (byCategory.get(p.categoryId) ?? 0) + 1);
      else uncategorized++;
    }
    return { all: prompts.length, uncategorized, byCategory };
  }, [prompts, categoryIds]);

  const hasActiveFilters = query !== '' || category.kind !== 'all' || selectedTags.length > 0;
  const clearFilters = () => {
    setQuery('');
    setCategory({ kind: 'all' });
    setSelectedTags([]);
    setTagMode('and');
  };
  const toggleTag = useCallback((tag: string) => setSelectedTags((xs) => (xs.includes(tag) ? xs.filter((x) => x !== tag) : [...xs, tag])), []);

  // ---- UI state ----
  const [navOpen, setNavOpen] = useState(false);
  const [formState, setFormState] = useState<{ open: boolean; prompt: Prompt | null }>({ open: false, prompt: null });
  const [fillPrompt, setFillPrompt] = useState<Prompt | null>(null);
  const [toDelete, setToDelete] = useState<Prompt | null>(null);
  const [manualText, setManualText] = useState<string | null>(null);
  const [catDialog, setCatDialog] = useState<{ open: boolean; category: Category | null }>({ open: false, category: null });
  const [catToDelete, setCatToDelete] = useState<Category | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Ctrl/Cmd + K focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const fail = useCallback((e: unknown) => toast(t('toast.error', { message: e instanceof Error ? e.message : String(e) }), 'error'), [t, toast]);

  // ---- copy engine ----
  const finishCopy = useCallback(
    async (p: Prompt, text: string) => {
      const ok = await writeClipboard(text);
      if (ok) toast(t('toast.copied'));
      else setManualText(text);
      recordUsage(uid, p.id).catch(fail);
    },
    [uid, t, toast, fail],
  );

  const onCopy = useCallback(
    (p: Prompt) => {
      if (extractVariables(p.content).length === 0) void finishCopy(p, p.content);
      else setFillPrompt(p);
    },
    [finishCopy],
  );

  // ---- prompt CRUD ----
  const openNew = useCallback(() => {
    setNavOpen(false);
    setFormState({ open: true, prompt: null });
  }, []);
  const onEdit = useCallback((p: Prompt) => setFormState({ open: true, prompt: p }), []);
  const onDelete = useCallback((p: Prompt) => setToDelete(p), []);
  const onTogglePin = useCallback((p: Prompt) => setPinned(uid, p.id, !p.isPinned).catch(fail), [uid, fail]);

  const submitForm = (input: PromptInput) => {
    const editing = formState.prompt;
    if (editing) {
      updatePrompt(uid, editing.id, input).catch(fail);
      toast(t('toast.saved'));
    } else {
      createPrompt(uid, input).catch(fail);
      toast(t('toast.created'));
    }
    setFormState({ open: false, prompt: null });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    deletePrompt(uid, toDelete.id).catch(fail);
    toast(t('toast.deleted'), 'info');
    setToDelete(null);
  };

  // ---- categories ----
  const inlineCreateCategory = (name: string, color: string) => {
    const { id, done } = createCategory(uid, name, color);
    done.catch(fail);
    return id;
  };
  const saveCategory = (name: string, color: string | null) => {
    const c = catDialog.category;
    if (c) updateCategory(uid, c.id, name, color).catch(fail);
    else createCategory(uid, name, color).done.catch(fail);
    setCatDialog({ open: false, category: null });
  };
  const confirmDeleteCategory = () => {
    if (!catToDelete) return;
    deleteCategory(uid, catToDelete.id, prompts).catch(fail);
    if (category.kind === 'category' && category.id === catToDelete.id) setCategory({ kind: 'all' });
    setCatToDelete(null);
  };

  // ---- export ----
  const doExport = (fmt: 'json' | 'md') => {
    const now = new Date();
    if (fmt === 'json') {
      downloadText(backupFileName('json', now), buildJsonExport(categories, prompts, now), 'application/json');
    } else {
      const md = buildMarkdownExport(
        categories,
        prompts,
        { title: t('appName'), uncategorized: t('nav.uncategorized'), pinned: t('list.pinned'), uses: t('card.usesLabel'), exportedAt: t('card.exportedAt') },
        now,
      );
      downloadText(backupFileName('md', now), md, 'text/markdown');
    }
    toast(t('toast.exported'));
  };

  const sidebar = (
    <Sidebar
      categories={categories}
      counts={counts}
      tags={allTags}
      filter={category}
      selectedTags={selectedTags}
      tagMode={tagMode}
      hasActiveFilters={hasActiveFilters}
      onNewPrompt={openNew}
      onSelectCategory={(f) => {
        setCategory(f);
        setNavOpen(false);
      }}
      onToggleTag={toggleTag}
      onTagMode={setTagMode}
      onClearFilters={() => {
        clearFilters();
        setNavOpen(false);
      }}
      onNewCategory={() => setCatDialog({ open: true, category: null })}
      onEditCategory={(c) => setCatDialog({ open: true, category: c })}
      onDeleteCategory={setCatToDelete}
    />
  );

  const activeCategoryName =
    category.kind === 'all' ? t('nav.all') : category.kind === 'uncategorized' ? t('nav.uncategorized') : (categoryById.get(category.id)?.name ?? '');

  return (
    <div className="flex h-full">
      {/* Desktop sidebar: fixed 260px on the logical start edge */}
      <aside className="hidden w-[260px] shrink-0 flex-col border-e border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 dark:border-slate-700 px-4">
          <VaultIcon width={28} height={28} />
          <span className="font-bold text-slate-900 dark:text-slate-100">{t('appName')}</span>
        </div>
        <div className="min-h-0 flex-1">{sidebar}</div>
      </aside>

      {/* Mobile / tablet navigation drawer */}
      {navOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="anim-backdrop absolute inset-0 bg-slate-900/40 dark:bg-black/60" onClick={() => setNavOpen(false)} />
          <aside className="anim-drawer-start absolute inset-y-0 start-0 flex w-[85vw] max-w-[300px] flex-col bg-white dark:bg-slate-900 shadow-xl">
            <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 dark:border-slate-700 px-4">
              <VaultIcon width={26} height={26} />
              <span className="flex-1 font-bold text-slate-900 dark:text-slate-100">{t('appName')}</span>
              <button type="button" className={btn.icon} onClick={() => setNavOpen(false)} aria-label={t('nav.close')}>
                <XIcon />
              </button>
            </div>
            <div className="min-h-0 flex-1">{sidebar}</div>
            <div className="flex flex-col gap-2 border-t border-slate-200 dark:border-slate-700 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <ExportMenu onExport={doExport} />
              <SignOutButton full onClick={() => void logOut()} />
              <p className="truncate text-center text-xs text-slate-400 dark:text-slate-500" dir="ltr">{user.email}</p>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top utility bar */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3 backdrop-blur lg:h-16 lg:gap-3 lg:px-6">
          <MenuButton onClick={() => setNavOpen(true)} />
          <SearchBox ref={searchRef} value={query} onChange={setQuery} />
          <SortSelect value={sort} onChange={setSort} className="hidden md:block" />
          <div className="hidden lg:block">
            <ExportMenu onExport={doExport} />
          </div>
          <LanguageSwitch />
          <ThemeToggle />
          <div className="hidden lg:block">
            <SignOutButton onClick={() => void logOut()} />
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1400px] px-3 py-4 pb-28 lg:px-6 lg:py-6 lg:pb-10">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100 lg:text-xl">
                <bdi>{activeCategoryName}</bdi>
              </h1>
              <span className="text-sm text-slate-500 dark:text-slate-400">{t('list.count', { count: visible.length })}</span>
              {selectedTags.map((tag) => (
                <button key={tag} type="button" onClick={() => toggleTag(tag)} className="inline-flex items-center gap-1 rounded-full bg-brand-700 py-0.5 ps-2.5 pe-1.5 text-xs text-white">
                  <bdi>#{tag}</bdi>
                  <XIcon width={12} height={12} />
                </button>
              ))}
              {selectedTags.length > 1 && (
                <button type="button" onClick={() => setTagMode(tagMode === 'and' ? 'or' : 'and')} className="rounded-full border border-slate-300 dark:border-slate-600 px-2 py-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {tagMode === 'and' ? t('nav.matchAll') : t('nav.matchAny')}
                </button>
              )}
              {hasActiveFilters && (
                <button type="button" onClick={clearFilters} className="text-sm font-medium text-brand-700 dark:text-brand-400 hover:underline">
                  {t('nav.clearFilters')}
                </button>
              )}
              <SortSelect value={sort} onChange={setSort} className="ms-auto py-1.5 text-sm md:hidden" />
            </div>

            {fromCache && !loading && typeof navigator !== 'undefined' && !navigator.onLine && (
              <div className="mb-4 flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
                <CloudOffIcon width={16} height={16} />
                {t('top.offline')}
              </div>
            )}
            {error && <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 px-3 py-2 text-sm text-red-700 dark:text-red-300">{t('toast.error', { message: error })}</div>}

            {loading ? (
              <p className="py-20 text-center text-slate-500 dark:text-slate-400">{t('list.loading')}</p>
            ) : prompts.length === 0 ? (
              <div className="mx-auto max-w-md py-16 text-center">
                <VaultIcon width={56} height={56} className="mx-auto opacity-80" />
                <h2 className="mt-4 text-lg font-semibold">{t('list.emptyTitle')}</h2>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{t('list.emptyBody', { example: '{{topic}}' })}</p>
                <button type="button" onClick={openNew} className={cx(btn.primary, 'mt-6')}>
                  <PlusIcon width={18} height={18} />
                  {t('nav.newPrompt')}
                </button>
              </div>
            ) : visible.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-slate-500 dark:text-slate-400">{t('list.noResults')}</p>
                <button type="button" onClick={clearFilters} className={cx(btn.secondary, 'mt-4')}>{t('nav.clearFilters')}</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:gap-4 2xl:grid-cols-3">
                {visible.map((p) => (
                  <PromptCard
                    key={p.id}
                    prompt={p}
                    category={p.categoryId ? categoryById.get(p.categoryId) : undefined}
                    onCopy={onCopy}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onTogglePin={onTogglePin}
                    onTagClick={toggleTag}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Floating action button (mobile / tablet) */}
      <button
        type="button"
        onClick={openNew}
        className="fixed end-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 lg:hidden"
        aria-label={t('nav.newPrompt')}
      >
        <PlusIcon width={26} height={26} />
      </button>

      <PromptForm
        open={formState.open}
        initial={formState.prompt}
        defaultCategoryId={category.kind === 'category' ? category.id : null}
        categories={categories}
        allTags={allTags.map(([tg]) => tg)}
        onClose={() => setFormState({ open: false, prompt: null })}
        onSubmit={submitForm}
        onCreateCategory={inlineCreateCategory}
      />
      <FillVariablesDialog
        prompt={fillPrompt}
        onClose={() => setFillPrompt(null)}
        onCopy={(text) => {
          const p = fillPrompt;
          setFillPrompt(null);
          if (p) void finishCopy(p, text);
        }}
      />
      <ConfirmDialog
        open={toDelete !== null}
        title={t('confirm.deleteTitle')}
        body={t('confirm.deleteBody', { title: toDelete?.title ?? '' })}
        confirmLabel={t('confirm.delete')}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
      <ConfirmDialog
        open={catToDelete !== null}
        title={t('nav.deleteCategory')}
        body={t('category.confirmDelete', { name: catToDelete?.name ?? '', count: catToDelete ? (counts.byCategory.get(catToDelete.id) ?? 0) : 0 })}
        confirmLabel={t('confirm.delete')}
        onConfirm={confirmDeleteCategory}
        onClose={() => setCatToDelete(null)}
      />
      <CategoryDialog open={catDialog.open} initial={catDialog.category} onClose={() => setCatDialog({ open: false, category: null })} onSave={saveCategory} />
      <ManualCopyDialog text={manualText} onClose={() => setManualText(null)} />
    </div>
  );
}
