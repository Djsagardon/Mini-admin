import { getApps, initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import type { FirebaseWebConfig } from '../types/models';

const APP_NAME = 'mini-match-admin';

export interface FirebaseBundle {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
  config: FirebaseWebConfig;
}

let cachedBundle: FirebaseBundle | null = null;

export function initFirebaseBundle(config: FirebaseWebConfig): FirebaseBundle {
  if (
    cachedBundle &&
    cachedBundle.config.projectId === config.projectId &&
    cachedBundle.config.appId === config.appId &&
    cachedBundle.config.apiKey === config.apiKey
  ) {
    return cachedBundle;
  }

  const existing = getApps().find((a) => a.name === APP_NAME);
  if (existing) {
    void deleteApp(existing).catch(() => undefined);
  }

  const app = initializeApp(config, APP_NAME);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);

  cachedBundle = { app, auth, db, storage, config };
  return cachedBundle;
}

export function getActiveFirebase(): FirebaseBundle {
  if (!cachedBundle) {
    throw new Error('Firebase is not initialized yet. Configure your Firebase Web App first.');
  }
  return cachedBundle;
}

export async function resetFirebaseBundle(): Promise<void> {
  if (cachedBundle) {
    const app = cachedBundle.app;
    cachedBundle = null;
    await deleteApp(app).catch(() => undefined);
  }
}
