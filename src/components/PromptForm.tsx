import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Category, Prompt, PromptInput } from '../types';
import { LIMITS, CATEGORY_COLORS } from '../lib/limits';
import { extractVariables } from '../lib/placeholders';
import { TagInput } from './TagInput';
import { Modal, btn, cx, inputCls, FieldError } from './ui';

interface Props {
  open: boolean;
  initial: Prompt | null; // null = create
  defaultCategoryId: string | null;
  categories: Category[];
  allTags: string[];
  onClose: () => void;
  onSubmit: (input: PromptInput) => void;
  onCreateCategory: (name: string, color: string) => string;
}

const empty = (categoryId: string | null): PromptInput => ({ title: '', content: '', categoryId, tags: [], usageNotes: '', isPinned: false });

function Counter({ n, max }: { n: number; max: number }) {
  return <span className={cx('text-xs tabular-nums', n > max ? 'text-red-600 dark:text-red-400' : 'text-slate-400 dark:text-slate-500')}>{n.toLocaleString()}/{max.toLocaleString()}</span>;
}

export function PromptForm(props: Props) {
  // Remount the inner form each time it opens so state starts fresh.
  if (!props.open) return null;
  return <PromptFormInner key={props.initial?.id ?? 'new'} {...props} />;
}

function PromptFormInner({ initial, defaultCategoryId, categories, allTags, onClose, onSubmit, onCreateCategory }: Props) {
  const { t } = useTranslation();
  const start = useMemo<PromptInput>(
    () =>
      initial
        ? { title: initial.title, content: initial.content, categoryId: initial.categoryId, tags: initial.tags, usageNotes: initial.usageNotes, isPinned: initial.isPinned }
        : empty(defaultCategoryId),
    [initial, defaultCategoryId],
  );
  const [v, setV] = useState<PromptInput>(start);
  const [touched, setTouched] = useState(false);
  const [newCat, setNewCat] = useState<string | null>(null);

  const set = <K extends keyof PromptInput>(k: K, val: PromptInput[K]) => setV((x) => ({ ...x, [k]: val }));
  const vars = useMemo(() => extractVariables(v.content), [v.content]);
  const dirty = JSON.stringify(v) !== JSON.stringify(start);

  const errors = {
    title: !v.title.trim() ? t('form.required') : v.title.length > LIMITS.title ? t('form.tooLong', { count: v.title.length, max: LIMITS.title }) : '',
    content: !v.content.trim() ? t('form.required') : v.content.length > LIMITS.content ? t('form.tooLong', { count: v.content.length, max: LIMITS.content }) : '',
    usageNotes: v.usageNotes.length > LIMITS.usageNotes ? t('form.tooLong', { count: v.usageNotes.length, max: LIMITS.usageNotes }) : '',
  };
  const valid = !errors.title && !errors.content && !errors.usageNotes;

  const close = () => {
    if (dirty && !window.confirm(t('form.unsaved'))) return;
    onClose();
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (!valid) return;
    onSubmit(v);
  };

  const addCategory = () => {
    const name = (newCat ?? '').trim();
    if (!name) return;
    const existing = categories.find((c) => c.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    const id = existing ? existing.id : onCreateCategory(name.slice(0, LIMITS.categoryName), CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length]);
    set('categoryId', id);
    setNewCat(null);
  };

  const exampleVar = '{{topic}}';

  return (
    <Modal
      open
      onClose={close}
      variant="drawer"
      title={initial ? t('form.editTitle') : t('form.newTitle')}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={close}>{t('form.cancel')}</button>
          <button type="submit" form="prompt-form" className={btn.primary} disabled={touched && !valid}>
            {initial ? t('form.save') : t('form.create')}
          </button>
        </>
      }
    >
      <form
        id="prompt-form"
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
        }}
        className="flex flex-col gap-4"
        noValidate
      >
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="pf-title" className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('form.title')}</label>
            <Counter n={v.title.length} max={LIMITS.title} />
          </div>
          <input id="pf-title" data-autofocus dir="auto" className={inputCls} value={v.title} onChange={(e) => set('title', e.target.value)} maxLength={LIMITS.title + 20} />
          <FieldError>{touched && errors.title}</FieldError>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="pf-content" className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('form.content')}</label>
            <Counter n={v.content.length} max={LIMITS.content} />
          </div>
          <textarea
            id="pf-content"
            dir="auto"
            rows={10}
            className={cx(inputCls, 'min-h-48 resize-y font-mono text-[13px] leading-relaxed md:text-[13px]')}
            value={v.content}
            onChange={(e) => set('content', e.target.value)}
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t('form.contentHint', { example: exampleVar })}
          </p>
          {vars.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400">{t('form.detected')}</span>
              {vars.map((name) => <bdi key={name} className="ph">{name}</bdi>)}
            </div>
          )}
          <FieldError>{touched && errors.content}</FieldError>
        </div>

        <div>
          <label htmlFor="pf-cat" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t('form.category')}</label>
          {newCat === null ? (
            <div className="flex gap-2">
              <select id="pf-cat" className={inputCls} value={v.categoryId ?? ''} onChange={(e) => set('categoryId', e.target.value || null)}>
                <option value="">{t('form.none')}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button type="button" className={cx(btn.secondary, 'shrink-0 whitespace-nowrap')} onClick={() => setNewCat('')}>{t('form.addCategory')}</button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                autoFocus
                dir="auto"
                className={inputCls}
                placeholder={t('form.categoryName')}
                value={newCat}
                maxLength={LIMITS.categoryName}
                onChange={(e) => setNewCat(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); addCategory(); }
                  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setNewCat(null); }
                }}
              />
              <button type="button" className={cx(btn.primary, 'shrink-0')} onClick={addCategory} disabled={!newCat.trim()}>{t('form.add')}</button>
              <button type="button" className={cx(btn.secondary, 'shrink-0')} onClick={() => setNewCat(null)}>{t('form.cancel')}</button>
            </div>
          )}
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t('form.tags')}</span>
          <TagInput value={v.tags} onChange={(tags) => set('tags', tags)} suggestions={allTags} />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="pf-notes" className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('form.usageNotes')}</label>
            <Counter n={v.usageNotes.length} max={LIMITS.usageNotes} />
          </div>
          <textarea id="pf-notes" dir="auto" rows={3} className={cx(inputCls, 'resize-y')} placeholder={t('form.usageNotesHint')} value={v.usageNotes} onChange={(e) => set('usageNotes', e.target.value)} />
          <FieldError>{touched && errors.usageNotes}</FieldError>
        </div>

        <label className="flex cursor-pointer items-center gap-3 select-none">
          <input type="checkbox" className="peer sr-only" checked={v.isPinned} onChange={(e) => set('isPinned', e.target.checked)} />
          <span className="relative h-6 w-11 rounded-full bg-slate-300 dark:bg-slate-600 transition-colors peer-checked:bg-brand-600 peer-focus-visible:outline-2 peer-focus-visible:outline-brand-600 after:absolute after:top-0.5 after:start-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-all peer-checked:after:start-[1.375rem]" />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('form.pinned')}</span>
        </label>
      </form>
    </Modal>
  );
}
