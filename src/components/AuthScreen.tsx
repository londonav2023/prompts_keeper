import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FirebaseError } from 'firebase/app';
import { resetPassword, signIn } from '../data/auth';
import { LanguageSwitch, ThemeToggle } from './TopBar';
import { VaultIcon } from './icons';
import { btn, cx, inputCls } from './ui';

export function AuthScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const message = (e: unknown) => {
    const code = e instanceof FirebaseError ? e.code : 'unknown';
    if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email', 'auth/missing-password'].includes(code)) return t('auth.errors.invalid');
    if (code === 'auth/too-many-requests') return t('auth.errors.tooMany');
    if (code === 'auth/network-request-failed') return t('auth.errors.network');
    if (code === 'auth/user-disabled') return t('auth.errors.disabled');
    return t('auth.errors.generic', { code });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError(t('auth.enterEmailFirst'));
      return;
    }
    try {
      await resetPassword(email);
      setInfo(t('auth.resetSent', { email: email.trim() }));
    } catch (err) {
      const code = err instanceof FirebaseError ? err.code : '';
      // Don't reveal whether the account exists.
      if (code === 'auth/user-not-found') setInfo(t('auth.resetSent', { email: email.trim() }));
      else setError(message(err));
    }
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center bg-gradient-to-b from-brand-50 dark:from-slate-900 to-slate-50 dark:to-slate-950 px-4 py-10">
      <div className="absolute top-4 end-4 flex items-center gap-2">
        <ThemeToggle />
        <LanguageSwitch />
      </div>
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <VaultIcon width={56} height={56} />
          <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-slate-100">{t('appName')}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('tagline')}</p>
        </div>
        <form onSubmit={submit} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">{t('auth.title')}</h2>
          <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t('auth.email')}</label>
          <input id="email" type="email" dir="ltr" autoComplete="username" required className={cx(inputCls, 'mb-4')} value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t('auth.password')}</label>
          <input id="password" type="password" dir="ltr" autoComplete="current-password" required className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
          {info && <p role="status" className="mt-3 text-sm text-brand-700 dark:text-brand-400">{info}</p>}
          <button type="submit" className={cx(btn.primary, 'mt-5 min-h-11 w-full')} disabled={busy}>
            {busy ? t('auth.signingIn') : t('auth.signIn')}
          </button>
          <button type="button" onClick={forgot} className="mt-3 w-full text-center text-sm font-medium text-brand-700 dark:text-brand-400 hover:underline">
            {t('auth.forgot')}
          </button>
        </form>
      </div>
    </div>
  );
}
