import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Category, Prompt } from '../types';
import { extractVariables, resolvePlaceholders } from '../lib/placeholders';
import { CATEGORY_COLORS, LIMITS } from '../lib/limits';
import { HighlightedText } from './HighlightedText';
import { Modal, btn, cx, inputCls } from './ui';
import { CopyIcon } from './icons';

// ---------- Fill Variables ----------

export function FillVariablesDialog({ prompt, onClose, onCopy }: { prompt: Prompt | null; onClose: () => void; onCopy: (text: string) => void }) {
  if (!prompt) return null;
  return <FillInner key={prompt.id} prompt={prompt} onClose={onClose} onCopy={onCopy} />;
}

function FillInner({ prompt, onClose, onCopy }: { prompt: Prompt; onClose: () => void; onCopy: (text: string) => void }) {
  const { t } = useTranslation();
  const vars = useMemo(() => extractVariables(prompt.content), [prompt.content]);
  const [values, setValues] = useState<Record<string, string>>({});
  const emptyCount = vars.filter((v) => !values[v]).length;

  const submit = () => onCopy(resolvePlaceholders(prompt.content, values));

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={<span dir="auto">{t('fill.title')} · <bdi className="font-normal text-slate-600 dark:text-slate-400">{prompt.title}</bdi></span>}
      footer={
        <>
          {emptyCount > 0 && <p className="me-auto text-xs text-amber-700 dark:text-amber-400">{t('fill.emptyWarning', { count: emptyCount })}</p>}
          <button type="button" className={btn.secondary} onClick={() => onCopy(prompt.content)}>{t('fill.copyRaw')}</button>
          <button type="submit" form="fill-form" className={btn.primary}>
            <CopyIcon width={18} height={18} />
            {t('fill.copy')}
          </button>
        </>
      }
    >
      <form
        id="fill-form"
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {vars.map((name, i) => (
          <div key={name}>
            <label htmlFor={`fv-${i}`} className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              <bdi className="ph">{name}</bdi>
            </label>
            {/* textarea so multi-line values can be pasted; Ctrl/⌘+Enter submits */}
            <textarea
              id={`fv-${i}`}
              {...(i === 0 ? { 'data-autofocus': true } : {})}
              dir="auto"
              rows={1}
              className={cx(inputCls, 'field-sizing-content max-h-40 min-h-10 resize-y')}
              value={values[name] ?? ''}
              onChange={(e) => setValues((x) => ({ ...x, [name]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (e.metaKey || e.ctrlKey || i === vars.length - 1) submit();
                  else document.getElementById(`fv-${i + 1}`)?.focus();
                }
              }}
            />
          </div>
        ))}
        <div>
          <p className="mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">{t('fill.preview')}</p>
          <div dir="auto" className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-start font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words text-slate-800 dark:text-slate-200">
            <HighlightedText text={prompt.content} values={values} />
          </div>
        </div>
      </form>
    </Modal>
  );
}

// ---------- Confirm ----------

export function ConfirmDialog({ open, title, body, confirmLabel, onConfirm, onClose }: { open: boolean; title: string; body: string; confirmLabel: string; onConfirm: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={title}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose} data-autofocus>{t('confirm.cancel')}</button>
          <button type="button" className={btn.danger} onClick={onConfirm}>{confirmLabel}</button>
        </>
      }
    >
      <p dir="auto" className="text-start text-sm text-slate-700 dark:text-slate-300">{body}</p>
    </Modal>
  );
}

// ---------- Manual copy fallback ----------

export function ManualCopyDialog({ text, onClose }: { text: string | null; onClose: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (text === null) return;
    const id = setTimeout(() => {
      ref.current?.focus();
      ref.current?.select();
      ref.current?.setSelectionRange(0, text.length);
    }, 50);
    return () => clearTimeout(id);
  }, [text]);
  return (
    <Modal open={text !== null} onClose={onClose} title={t('manual.title')} footer={<button type="button" className={btn.primary} onClick={onClose}>{t('manual.done')}</button>}>
      <p className="mb-2 text-sm text-slate-600 dark:text-slate-400">{t('manual.body')}</p>
      <textarea ref={ref} readOnly dir="auto" rows={10} className={cx(inputCls, 'font-mono text-[13px]')} value={text ?? ''} onFocus={(e) => e.currentTarget.select()} />
    </Modal>
  );
}

// ---------- Category create / edit ----------

export function CategoryDialog({ open, initial, onClose, onSave }: { open: boolean; initial: Category | null; onClose: () => void; onSave: (name: string, color: string | null) => void }) {
  if (!open) return null;
  return <CategoryInner key={initial?.id ?? 'new'} initial={initial} onClose={onClose} onSave={onSave} />;
}

function CategoryInner({ initial, onClose, onSave }: { initial: Category | null; onClose: () => void; onSave: (name: string, color: string | null) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial?.name ?? '');
  const [color, setColor] = useState<string | null>(initial ? initial.color : CATEGORY_COLORS[0]);
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={initial ? t('category.editTitle') : t('category.newTitle')}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>{t('form.cancel')}</button>
          <button type="submit" form="cat-form" className={btn.primary} disabled={!name.trim()}>{t('form.save')}</button>
        </>
      }
    >
      <form
        id="cat-form"
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave(name, color);
        }}
      >
        <div>
          <label htmlFor="cat-name" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t('category.name')}</label>
          <input id="cat-name" data-autofocus dir="auto" className={inputCls} value={name} maxLength={LIMITS.categoryName} onChange={(e) => setName(e.target.value)} />
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">{t('category.color')}</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cx('size-8 rounded-full ring-offset-2', color === c && 'ring-2 ring-slate-900 dark:ring-slate-100')}
                style={{ background: c }}
                aria-label={c}
                aria-pressed={color === c}
              />
            ))}
            <button
              type="button"
              onClick={() => setColor(null)}
              className={cx('size-8 rounded-full border-2 border-dashed border-slate-300 dark:border-slate-600 ring-offset-2', color === null && 'ring-2 ring-slate-900 dark:ring-slate-100')}
              aria-label={t('category.noColor')}
              title={t('category.noColor')}
              aria-pressed={color === null}
            />
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
