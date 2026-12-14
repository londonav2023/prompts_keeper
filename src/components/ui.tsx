import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { XIcon } from './icons';

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ');
}

export const btn = {
  primary:
    'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50 min-h-10',
  secondary:
    'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50 min-h-10',
  danger:
    'inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 min-h-10',
  icon: 'inline-flex size-9 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600',
};

export const fieldBase =
  'rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 md:text-sm';
export const inputCls = `w-full ${fieldBase}`;

// ---------- Modal / bottom sheet / drawer ----------

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** 'drawer' slides from the end edge on desktop; 'dialog' is centered. Both are bottom sheets on mobile. */
  variant?: 'drawer' | 'dialog';
  size?: 'sm' | 'md' | 'lg';
}

let openModals = 0;

export function Modal({ open, onClose, title, children, footer, variant = 'dialog', size = 'md' }: ModalProps) {
  const { t } = useTranslation();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    openModals++;
    document.body.style.overflow = 'hidden';
    const prevFocus = document.activeElement as HTMLElement | null;
    const myLevel = openModals;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && myLevel === openModals) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    // Focus the first autofocus field, else the panel.
    requestAnimationFrame(() => {
      const el = panelRef.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panelRef.current;
      el?.focus();
    });
    return () => {
      openModals--;
      if (openModals === 0) document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const isDrawer = variant === 'drawer';
  const width = size === 'sm' ? 'md:max-w-md' : size === 'lg' ? 'md:max-w-2xl' : 'md:max-w-xl';

  return (
    <div className={cx('fixed inset-0 z-50 flex items-end', isDrawer ? 'md:items-stretch md:justify-end' : 'md:items-center md:justify-center md:p-4')}>
      <div className="anim-backdrop absolute inset-0 bg-slate-900/40 dark:bg-black/60" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={cx(
          'relative flex max-h-[92dvh] w-full flex-col bg-white dark:bg-slate-900 shadow-xl outline-none',
          'rounded-t-2xl',
          isDrawer ? 'anim-drawer-end md:h-full md:max-h-none md:max-w-2xl md:rounded-none' : cx('anim-sheet md:rounded-2xl', width),
        )}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600 md:hidden" aria-hidden="true" />
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 px-5 py-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
          <button type="button" className={btn.icon} onClick={onClose} aria-label={t('nav.close')}>
            <XIcon />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-700 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Toasts ----------

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem { id: number; text: string; kind: ToastKind }
const ToastCtx = createContext<(text: string, kind?: ToastKind) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const show = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = nextId.current++;
    setItems((xs) => [...xs.slice(-2), { id, text, kind }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 2200);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6" role="status" aria-live="polite">
        {items.map((x) => (
          <div
            key={x.id}
            className={cx(
              'anim-sheet pointer-events-auto rounded-full px-4 py-2 text-sm font-medium text-white shadow-lg',
              x.kind === 'error' ? 'bg-red-600' : x.kind === 'info' ? 'bg-slate-800 dark:bg-slate-200 dark:text-slate-900' : 'bg-brand-700',
            )}
          >
            {x.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);

// ---------- Misc ----------

export function CategoryDot({ color }: { color: string | null }) {
  return <span className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: color ?? '#94a3b8' }} aria-hidden="true" />;
}

export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="mt-1 text-xs text-red-600 dark:text-red-400">{children}</p>;
}
