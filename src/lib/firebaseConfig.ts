import type { FirebaseWebConfig } from '../types/models';

export const EXPECTED_PROJECT_ID = 'dating-buddy-b3581';
export const ANDROID_PACKAGE_NAME = 'com.dating.bondly.app';
export const ANDROID_CURRENT_VERSION = '1.2.0';
export const ANDROID_CURRENT_VERSION_CODE = 3;
export const PRIMARY_ADMIN_EMAIL = 'ckdbengalhoney@gmail.com';
export const ANDROID_REPO_URL = 'https://github.com/Djsagardon/Deting-.git';

const STORAGE_KEY = 'minimatch_admin_firebase_web_config_v1';

export function getEnvFirebaseConfig(): FirebaseWebConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '';
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '';
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '';
  const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '';
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '';

  if (!apiKey || !authDomain || !projectId || !messagingSenderId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || `${projectId}.firebasestorage.app`,
    messagingSenderId,
    appId,
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID?.trim() || undefined,
  };
}

export function getStoredFirebaseConfig(): FirebaseWebConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseWebConfig>;
    if (
      !parsed.apiKey ||
      !parsed.authDomain ||
      !parsed.projectId ||
      !parsed.messagingSenderId ||
      !parsed.appId
    ) {
      return null;
    }
    return {
      apiKey: String(parsed.apiKey).trim(),
      authDomain: String(parsed.authDomain).trim(),
      projectId: String(parsed.projectId).trim(),
      storageBucket: parsed.storageBucket ? String(parsed.storageBucket).trim() : `${parsed.projectId}.firebasestorage.app`,
      messagingSenderId: String(parsed.messagingSenderId).trim(),
      appId: String(parsed.appId).trim(),
      measurementId: parsed.measurementId ? String(parsed.measurementId).trim() : undefined,
    };
  } catch {
    return null;
  }
}

export function resolveActiveFirebaseConfig(): {
  config: FirebaseWebConfig | null;
  source: 'env' | 'browser' | 'none';
} {
  const envCfg = getEnvFirebaseConfig();
  if (envCfg) return { config: envCfg, source: 'env' };
  const stored = getStoredFirebaseConfig();
  if (stored) return { config: stored, source: 'browser' };
  return { config: null, source: 'none' };
}

export function saveBrowserFirebaseConfig(config: FirebaseWebConfig): void {
  const clean: FirebaseWebConfig = {
    apiKey: config.apiKey.trim(),
    authDomain: config.authDomain.trim(),
    projectId: config.projectId.trim(),
    storageBucket: config.storageBucket?.trim() || `${config.projectId.trim()}.firebasestorage.app`,
    messagingSenderId: config.messagingSenderId.trim(),
    appId: config.appId.trim(),
    measurementId: config.measurementId?.trim() || undefined,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
}

export function clearBrowserFirebaseConfig(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function parseFirebaseSnippet(input: string): Partial<FirebaseWebConfig> {
  const trimmed = input.trim();
  if (!trimmed) return {};

  // Try raw JSON first
  try {
    const obj = JSON.parse(trimmed) as Record<string, unknown>;
    if (obj && typeof obj === 'object') {
      return {
        apiKey: typeof obj.apiKey === 'string' ? obj.apiKey : undefined,
        authDomain: typeof obj.authDomain === 'string' ? obj.authDomain : undefined,
        projectId: typeof obj.projectId === 'string' ? obj.projectId : undefined,
        storageBucket: typeof obj.storageBucket === 'string' ? obj.storageBucket : undefined,
        messagingSenderId: typeof obj.messagingSenderId === 'string' ? obj.messagingSenderId : undefined,
        appId: typeof obj.appId === 'string' ? obj.appId : undefined,
        measurementId: typeof obj.measurementId === 'string' ? obj.measurementId : undefined,
      };
    }
  } catch {
    // Fall through to JS snippet extraction
  }

  const pick = (key: string): string | undefined => {
    const match = trimmed.match(new RegExp(`["']?${key}["']?\\s*[:=]\\s*["']([^"']+)["']`));
    return match?.[1]?.trim();
  };

  return {
    apiKey: pick('apiKey'),
    authDomain: pick('authDomain'),
    projectId: pick('projectId'),
    storageBucket: pick('storageBucket'),
    messagingSenderId: pick('messagingSenderId'),
    appId: pick('appId'),
    measurementId: pick('measurementId'),
  };
}
