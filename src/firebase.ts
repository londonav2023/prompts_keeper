import { initializeApp, type FirebaseApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, initializeAuth, type Auth } from 'firebase/auth';

const env = import.meta.env;

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const useEmulators = env.VITE_USE_EMULATORS === 'true';
export const emulatorHost = env.VITE_EMULATOR_HOST || '127.0.0.1';

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId) || useEmulators;

let app: FirebaseApp | undefined;
let auth: Auth | undefined;

if (isFirebaseConfigured) {
  app = initializeApp(useEmulators && !config.apiKey ? { apiKey: 'demo-key', projectId: config.projectId || 'demo-prompt-vault' } : config);
  // Persistent sessions across browser restarts (spec §4.1).
  auth = initializeAuth(app, { persistence: browserLocalPersistence });
  if (useEmulators) connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
}

export function getFirebaseApp(): FirebaseApp {
  if (!app) throw new Error('Firebase is not configured');
  return app;
}

export function getFirebaseAuth(): Auth {
  if (!auth) throw new Error('Firebase is not configured');
  return auth;
}
