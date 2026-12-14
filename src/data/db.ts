// Firestore is the largest dependency, so it lives in its own lazily-loaded chunk
// (imported only by the signed-in part of the app) to keep the initial bundle small.
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { emulatorHost, getFirebaseApp, useEmulators } from '../firebase';

let db: Firestore | undefined;

export function getDb(): Firestore {
  if (!db) {
    // Multi-tab IndexedDB offline cache (spec §7). This is the current API that replaces the
    // deprecated enableMultiTabIndexedDbPersistence(); where IndexedDB is unavailable
    // (e.g. some private-browsing modes) Firestore falls back to an in-memory cache.
    db = initializeFirestore(getFirebaseApp(), {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
    if (useEmulators) connectFirestoreEmulator(db, emulatorHost, 8080);
  }
  return db;
}
