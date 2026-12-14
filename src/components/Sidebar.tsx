import { useTranslation } from 'react-i18next';
import type { Category, CategoryFilter, TagMode } from '../types';
import { EditIcon, InboxIcon, LayersIcon, PlusIcon, TrashIcon } from './icons';
import { btn, CategoryDot, cx } from './ui';

interface Props {
  categories: Category[];
  counts: { all: number; uncategorized: number; byCategory: Map<string, number> };
  tags: [string, number][];
  filter: CategoryFilter;
  selectedTags: string[];
  tagMode: TagMode;
  hasActiveFilters: boolean;
  onNewPrompt: () => void;
  onSelectCategory: (f: CategoryFilter) => void;
  onToggleTag: (tag: string) => void;
  onTagMode: (m: TagMode) => void;
  onClearFilters: () => void;
  onNewCategory: () => void;
  onEditCategory: (c: Category) => void;
  onDeleteCategory: (c: Category) => void;
  footer?: React.ReactNode;
}

function NavItem({ active, onClick, icon, label, count, actions }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: React.ReactNode; count: number; actions?: React.ReactNode }) {
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? 'true' : undefined}
        className={cx(
          'flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm',
          active ? 'bg-brand-50 dark:bg-brand-950 font-semibold text-brand-800 dark:text-brand-300' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
        )}
      >
        {icon}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <span className={cx('text-xs tabular-nums', Boolean(actions) && 'group-hover:invisible group-focus-within:invisible', active ? 'text-brand-700 dark:text-brand-400' : 'text-slate-400 dark:text-slate-500')}>{count}</span>
      </button>
      {actions && <div className="invisible absolute inset-y-0 end-1 flex items-center group-hover:visible group-focus-within:visible">{actions}</div>}
    </li>
  );
}

export function Sidebar(p: Props) {
  const { t } = useTranslation();
  const isActive = (f: CategoryFilter) => f.kind === p.filter.kind && (f.kind !== 'category' || (p.filter.kind === 'category' && p.filter.id === f.id));

  return (
    <div className="flex h-full flex-col">
      <div className="p-4">
        <button type="button" onClick={p.onNewPrompt} className={cx(btn.primary, 'w-full')}>
          <PlusIcon width={18} height={18} />
          {t('nav.newPrompt')}
        </button>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <ul className="space-y-0.5">
          <NavItem active={isActive({ kind: 'all' })} onClick={() => p.onSelectCategory({ kind: 'all' })} icon={<LayersIcon width={18} height={18} />} label={t('nav.all')} count={p.counts.all} />
          <NavItem active={isActive({ kind: 'uncategorized' })} onClick={() => p.onSelectCategory({ kind: 'uncategorized' })} icon={<InboxIcon width={18} height={18} />} label={t('nav.uncategorized')} count={p.counts.uncategorized} />
        </ul>

        <div className="mt-5 mb-1 flex items-center justify-between px-3">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 uppercase">{t('nav.categories')}</h2>
          <button type="button" onClick={p.onNewCategory} className={cx(btn.icon, 'size-7')} aria-label={t('nav.newCategory')} title={t('nav.newCategory')}>
            <PlusIcon width={16} height={16} />
          </button>
        </div>
        <ul className="space-y-0.5">
          {p.categories.map((c) => (
            <NavItem
              key={c.id}
              active={isActive({ kind: 'category', id: c.id })}
              onClick={() => p.onSelectCategory({ kind: 'category', id: c.id })}
              icon={<CategoryDot color={c.color} />}
              label={<bdi>{c.name}</bdi>}
              count={p.counts.byCategory.get(c.id) ?? 0}
              actions={
                <>
                  <button type="button" className={cx(btn.icon, 'size-7')} onClick={() => p.onEditCategory(c)} aria-label={t('nav.editCategory')} title={t('nav.editCategory')}>
                    <EditIcon width={14} height={14} />
                  </button>
                  <button type="button" className={cx(btn.icon, 'size-7 hover:text-red-600')} onClick={() => p.onDeleteCategory(c)} aria-label={t('nav.deleteCategory')} title={t('nav.deleteCategory')}>
                    <TrashIcon width={14} height={14} />
                  </button>
                </>
              }
            />
          ))}
        </ul>

        <div className="mt-5 mb-2 flex items-center justify-between gap-2 px-3">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 uppercase">{t('nav.tags')}</h2>
          {p.selectedTags.length > 1 && (
            <div className="flex rounded-md border border-slate-200 dark:border-slate-700 p-0.5 text-[11px]" role="group">
              {(['and', 'or'] as const).map((m) => (
                <button key={m} type="button" onClick={() => p.onTagMode(m)} aria-pressed={p.tagMode === m} className={cx('rounded px-1.5 py-0.5', p.tagMode === m ? 'bg-slate-800 dark:bg-slate-200 dark:text-slate-900 text-white' : 'text-slate-600 dark:text-slate-400')}>
                  {m === 'and' ? t('nav.matchAll') : t('nav.matchAny')}
                </button>
              ))}
            </div>
          )}
        </div>
        {p.tags.length === 0 ? (
          <p className="px-3 text-sm text-slate-400 dark:text-slate-500">{t('nav.noTags')}</p>
        ) : (
          <div className="flex flex-wrap gap-1.5 px-2">
            {p.tags.map(([tag, n]) => {
              const on = p.selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => p.onToggleTag(tag)}
                  aria-pressed={on}
                  className={cx('rounded-full border px-2.5 py-1 text-xs', on ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-500')}
                >
                  <bdi>#{tag}</bdi> <span className={on ? 'text-brand-100' : 'text-slate-400 dark:text-slate-500'}>{n}</span>
                </button>
              );
            })}
          </div>
        )}
        {p.hasActiveFilters && (
          <button type="button" onClick={p.onClearFilters} className="mt-4 ms-3 text-sm font-medium text-brand-700 dark:text-brand-400 hover:underline">
            {t('nav.clearFilters')}
          </button>
        )}
      </nav>
      {p.footer}
    </div>
  );
}
