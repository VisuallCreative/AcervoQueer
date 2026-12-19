import {
  deleteApp,
  getApps,
  initializeApp,
} from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import legacyFirebaseConfig from '../../firebase-applet-config.json';

export const LEGACY_FIREBASE_CONFIG = legacyFirebaseConfig;

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyANBBkK2gmTG5tBPYveJEnHHSj88cQIiOg',
  authDomain: 'acervo-queer.firebaseapp.com',
  projectId: 'acervo-queer',
  storageBucket: 'acervo-queer.firebasestorage.app',
  messagingSenderId: '668164315261',
  appId: '1:668164315261:web:838fdd2010b7b11d983914',
  measurementId: 'G-MBGQ4YSCM1',
};

const CUSTOM_AUTH_HOSTS = new Set(['acervoqueer.site', 'www.acervoqueer.site']);

function resolveAuthDomain(defaultAuthDomain: string): string {
  if (typeof window === 'undefined') return defaultAuthDomain;
  const hostname = window.location.hostname.toLowerCase();
  if (CUSTOM_AUTH_HOSTS.has(hostname)) {
    return 'acervoqueer.site';
  }
  return defaultAuthDomain;
}

const app =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        ...FIREBASE_CONFIG,
        authDomain: resolveAuthDomain(FIREBASE_CONFIG.authDomain),
      });

function createFirestoreInstance(): Firestore {
  if (typeof window !== 'undefined' && typeof indexedDB !== 'undefined') {
    try {
      return initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      return getFirestore(app);
    }
  }
  return getFirestore(app);
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);

export function createLegacyFirestoreSession(): {
  legacyDb: Firestore;
  cleanup: () => Promise<void>;
} {
  const name = `legacy-migration-${Date.now()}`;
  const legacyApp = initializeApp(LEGACY_FIREBASE_CONFIG, name);
  const legacyDb = getFirestore(legacyApp, LEGACY_FIREBASE_CONFIG.firestoreDatabaseId);
  return {
    legacyDb,
    cleanup: () => deleteApp(legacyApp),
  };
}
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'kawanyuri35@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'kawanyuri35@gmail.com',
  'claralocio@gmail.com',
] as const;

export function isBootstrappedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (BOOTSTRAPPED_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
