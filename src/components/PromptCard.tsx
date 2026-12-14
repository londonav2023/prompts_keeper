import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Category, Prompt } from '../types';
import { extractVariables } from '../lib/placeholders';
import { HighlightedText } from './HighlightedText';
import { CopyIcon, EditIcon, PinIcon, TrashIcon, ChevronIcon } from './icons';
import { btn, CategoryDot, cx } from './ui';

interface Props {
  prompt: Prompt;
  category: Category | undefined;
  onCopy: (p: Prompt) => void;
  onEdit: (p: Prompt) => void;
  onDelete: (p: Prompt) => void;
  onTogglePin: (p: Prompt) => void;
  onTagClick: (tag: string) => void;
}

export const PromptCard = memo(function PromptCard({ prompt: p, category, onCopy, onEdit, onDelete, onTogglePin, onTagClick }: Props) {
  const { t } = useTranslation();
  const [notesOpen, setNotesOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const vars = useMemo(() => extractVariables(p.content), [p.content]);
  const shownTags = p.tags.slice(0, 3);
  const extraTags = p.tags.length - shownTags.length;

  return (
    <article className={cx('flex flex-col rounded-xl border bg-white dark:bg-slate-900 p-4 shadow-sm transition-shadow hover:shadow-md', p.isPinned ? 'border-brand-500/40' : 'border-slate-200 dark:border-slate-700')}>
      <div className="flex items-start gap-2">
        <h3 dir="auto" className="min-w-0 flex-1 text-start text-base font-semibold leading-snug break-words text-slate-900 dark:text-slate-100">
          {p.title}
        </h3>
        <button
          type="button"
          onClick={() => onTogglePin(p)}
          className={cx(btn.icon, '-mt-1 -me-1 shrink-0', p.isPinned && 'text-brand-700! dark:text-brand-400!')}
          aria-pressed={p.isPinned}
          aria-label={p.isPinned ? t('card.unpin') : t('card.pin')}
          title={p.isPinned ? t('card.unpin') : t('card.pin')}
        >
          <PinIcon filled={p.isPinned} width={18} height={18} />
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {category && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <CategoryDot color={category.color} />
            <bdi>{category.name}</bdi>
          </span>
        )}
        {shownTags.map((tag) => (
          <button key={tag} type="button" onClick={() => onTagClick(tag)} className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700">
            <bdi>#{tag}</bdi>
          </button>
        ))}
        {extraTags > 0 && <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs text-slate-500 dark:text-slate-400" title={p.tags.slice(3).join(', ')}>+{extraTags}</span>}
      </div>

      <div className="mt-3 flex-1">
        <p
          dir="auto"
          className={cx('text-start font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words text-slate-700 dark:text-slate-300', !expanded && 'line-clamp-3')}
        >
          <HighlightedText text={p.content} />
        </p>
        {(p.content.length > 180 || p.content.split('\n').length > 3) && (
          <button type="button" onClick={() => setExpanded((x) => !x)} className="mt-1 text-xs font-medium text-brand-700 dark:text-brand-400 hover:underline">
            {expanded ? t('card.less') : t('card.more')}
          </button>
        )}
      </div>

      {p.usageNotes && (
        <div className="mt-2">
          <button type="button" onClick={() => setNotesOpen((x) => !x)} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100" aria-expanded={notesOpen}>
            <ChevronIcon width={14} height={14} className={cx('transition-transform', notesOpen && 'rotate-180')} />
            {notesOpen ? t('card.hideNotes') : t('card.showNotes')}
          </button>
          {notesOpen && (
            <p dir="auto" className="mt-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-start text-sm whitespace-pre-wrap break-words text-amber-900 dark:text-amber-200">
              {p.usageNotes}
            </p>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5">{t('card.uses', { count: p.usageCount })}</span>
        {vars.length > 0 && <span className="rounded-full bg-brand-50 dark:bg-brand-950 px-2 py-0.5 text-brand-800 dark:text-brand-300">{t('card.variables', { count: vars.length })}</span>}
      </div>

      <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 sm:flex-row sm:items-center">
        <button type="button" onClick={() => onCopy(p)} className={cx(btn.primary, 'min-h-11 w-full sm:w-auto sm:flex-1')}>
          <CopyIcon width={18} height={18} />
          {t('card.copy')}
        </button>
        <div className="flex gap-2">
          <button type="button" onClick={() => onEdit(p)} className={cx(btn.secondary, 'min-h-11 flex-1 sm:flex-none')}>
            <EditIcon width={16} height={16} />
            {t('card.edit')}
          </button>
          <button type="button" onClick={() => onDelete(p)} className={cx(btn.secondary, 'min-h-11 flex-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 sm:flex-none')} aria-label={t('card.delete')} title={t('card.delete')}>
            <TrashIcon width={16} height={16} />
            <span className="sm:hidden">{t('card.delete')}</span>
          </button>
        </div>
      </div>
    </article>
  );
});
