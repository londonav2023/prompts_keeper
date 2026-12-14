import { useId, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { normalizeTag } from '../lib/tags';
import { LIMITS } from '../lib/limits';
import { XIcon } from './icons';

export function TagInput({ value, onChange, suggestions }: { value: string[]; onChange: (v: string[]) => void; suggestions: string[] }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const listId = useId();
  const full = value.length >= LIMITS.tags;

  const commit = (raw: string) => {
    const parts = raw.split(',').map(normalizeTag).filter(Boolean);
    if (!parts.length) return;
    const next = [...value];
    for (const p of parts) if (!next.includes(p) && next.length < LIMITS.tags) next.push(p);
    onChange(next);
    setDraft('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && !e.nativeEvent.isComposing) {
      e.preventDefault();
      commit(draft);
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/20">
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 py-0.5 ps-2.5 pe-1 text-sm text-slate-700 dark:text-slate-300">
            <bdi>#{tag}</bdi>
            <button type="button" className="rounded-full p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700" onClick={() => onChange(value.filter((x) => x !== tag))} aria-label={`${t('nav.close')} ${tag}`}>
              <XIcon width={14} height={14} />
            </button>
          </span>
        ))}
        <input
          dir="auto"
          list={listId}
          value={draft}
          disabled={full}
          onChange={(e) => (e.target.value.includes(',') ? commit(e.target.value) : setDraft(e.target.value))}
          onKeyDown={onKeyDown}
          onBlur={() => commit(draft)}
          className="min-w-28 flex-1 bg-transparent px-1 py-1 text-base outline-none md:text-sm"
          placeholder={full ? '' : t('form.tagsHint', { max: LIMITS.tags })}
          maxLength={LIMITS.tagLength}
        />
        <datalist id={listId}>
          {suggestions.filter((s) => !value.includes(s)).slice(0, 50).map((s) => <option key={s} value={s} />)}
        </datalist>
      </div>
    </div>
  );
}
