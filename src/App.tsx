import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { isFirebaseConfigured } from './firebase';
import { useAuthUser } from './data/auth';
import { AuthScreen } from './components/AuthScreen';
import { LanguageSwitch, ThemeToggle } from './components/TopBar';
import { VaultIcon } from './components/icons';
import { ToastProvider } from './components/ui';

// The signed-in app (and the Firestore SDK) loads as a separate chunk. Start fetching it right
// away so it downloads in parallel with the auth check instead of after it.
const loadVault = () => import('./components/VaultApp');
if (isFirebaseConfigured) void loadVault();
const VaultApp = lazy(() => loadVault().then((m) => ({ default: m.VaultApp })));

const Splash = () => (
  <div className="flex h-full items-center justify-center">
    <VaultIcon width={48} height={48} className="animate-pulse" />
  </div>
);

function SetupNeeded() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="absolute top-4 end-4 flex items-center gap-2"><ThemeToggle /><LanguageSwitch /></div>
      <VaultIcon width={56} height={56} />
      <h1 className="text-xl font-bold">{t('setup.title')}</h1>
      <p className="max-w-md text-slate-600 dark:text-slate-400">{t('setup.body')}</p>
    </div>
  );
}

function Authed() {
  const { user, loading } = useAuthUser();
  if (loading) return <Splash />;
  // key by uid so all state resets on sign-out / account switch
  return user ? (
    <Suspense fallback={<Splash />}>
      <VaultApp key={user.uid} user={user} />
    </Suspense>
  ) : (
    <AuthScreen />
  );
}

export default function App() {
  return <ToastProvider>{isFirebaseConfigured ? <Authed /> : <SetupNeeded />}</ToastProvider>;
}
