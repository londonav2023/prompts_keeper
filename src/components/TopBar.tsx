import { forwardRef, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Lang, SortKey } from '../types';
import { setLang } from '../i18n';
import { DownloadIcon, LogoutIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon, XIcon } from './icons';
import { setTheme, useTheme } from '../theme';
import { btn, cx, fieldBase, inputCls } from './ui';

export const SORT_KEYS: SortKey[] = ['updated', 'createdDesc', 'createdAsc', 'mostUsed', 'alpha'];

export function LanguageSwitch({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const cur = (i18n.language === 'he' ? 'he' : 'en') as Lang;
  return (
    <div className={cx('flex shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-xs font-semibold', className)} role="group" aria-label={t('lang.switch')}>
      {(['he', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          onClick={() => setLang(l)}
          aria-pressed={cur === l}
          className={cx('min-h-8 rounded-md px-2.5', cur === l ? 'bg-slate-800 dark:bg-slate-200 dark:text-slate-900 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800')}
        >
          {t(`lang.${l}`)}
        </button>
      ))}
    </div>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = theme === 'dark' ? t('theme.toLight') : t('theme.toDark');
  return (
    <button
      type="button"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      className={cx(btn.icon, 'shrink-0', className)}
      aria-label={label}
      title={label}
    >
      {theme === 'dark' ? <SunIcon width={18} height={18} /> : <MoonIcon width={18} height={18} />}
    </button>
  );
}

export const SearchBox = forwardRef<HTMLInputElement, { value: string; onChange: (v: string) => void }>(function SearchBox({ value, onChange }, ref) {
  const { t } = useTranslation();
  return (
    <div className="relative min-w-0 flex-1">
      <SearchIcon width={18} height={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
      <input
        ref={ref}
        type="search"
        dir="auto"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault();
            onChange('');
          }
        }}
        placeholder={t('top.search')}
        aria-label={t('top.search')}
        className={cx(inputCls, 'ps-10 pe-16 [&::-webkit-search-cancel-button]:hidden')}
      />
      {value ? (
        <button type="button" onClick={() => onChange('')} className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200" aria-label={t('nav.close')}>
          <XIcon width={16} height={16} />
        </button>
      ) : (
        <kbd className="pointer-events-none absolute end-3 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 dark:border-slate-700 px-1.5 text-[11px] text-slate-400 dark:text-slate-500 lg:block">{t('top.searchHint')}</kbd>
      )}
    </div>
  );
});

export function SortSelect({ value, onChange, className }: { value: SortKey; onChange: (s: SortKey) => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as SortKey)} aria-label={t('top.sort')} className={cx(fieldBase, 'w-auto max-w-56 shrink-0 pe-8', className)}>
      {SORT_KEYS.map((k) => <option key={k} value={k}>{t(`sort.${k}`)}</option>)}
    </select>
  );
}

export function ExportMenu({ onExport }: { onExport: (fmt: 'json' | 'md') => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button type="button" className={btn.secondary} onClick={() => setOpen((x) => !x)} aria-expanded={open} aria-haspopup="menu">
        <DownloadIcon width={16} height={16} />
        {t('top.export')}
      </button>
      {open && (
        <div role="menu" className="absolute end-0 z-30 mt-1 w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 shadow-lg">
          {(['json', 'md'] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="menuitem"
              className="block w-full rounded-md px-3 py-2 text-start text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => {
                setOpen(false);
                onExport(f);
              }}
            >
              {f === 'json' ? t('top.exportJson') : t('top.exportMd')}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function SignOutButton({ onClick, full }: { onClick: () => void; full?: boolean }) {
  const { t } = useTranslation();
  return (
    <button type="button" onClick={onClick} className={full ? cx(btn.secondary, 'w-full') : btn.icon} aria-label={t('top.signOut')} title={t('top.signOut')}>
      <LogoutIcon width={18} height={18} />
      {full && t('top.signOut')}
    </button>
  );
}

export function MenuButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" onClick={onClick} className={cx(btn.icon, 'shrink-0 lg:hidden')} aria-label={t('nav.menu')}>
      <MenuIcon />
    </button>
  );
}
