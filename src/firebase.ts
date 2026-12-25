import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, getAuth, setPersistence, type Auth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

export const EXPECTED_FIREBASE_PROJECT_ID = 'info-f6979';

function cleanEnvValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

function firstNonEmpty(...values: unknown[]): string {
  for (const val of values) {
    const cleaned = cleanEnvValue(val);
    if (cleaned) return cleaned;
  }
  return '';
}

// Configuration Firebase unique (projet info-f6979) — accès directs statiques requis par Vite en production (Vercel & AI Studio)
export const firebaseConfig = {
  apiKey: firstNonEmpty(
    import.meta.env.VITE_FIREBASE_API_KEY,
    import.meta.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    import.meta.env.FIREBASE_API_KEY
  ),
  authDomain:
    firstNonEmpty(
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      import.meta.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      import.meta.env.FIREBASE_AUTH_DOMAIN
    ) || `${EXPECTED_FIREBASE_PROJECT_ID}.firebaseapp.com`,
  projectId:
    firstNonEmpty(
      import.meta.env.VITE_FIREBASE_PROJECT_ID,
      import.meta.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      import.meta.env.FIREBASE_PROJECT_ID
    ) || EXPECTED_FIREBASE_PROJECT_ID,
  storageBucket:
    firstNonEmpty(
      import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      import.meta.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      import.meta.env.FIREBASE_STORAGE_BUCKET
    ) || `${EXPECTED_FIREBASE_PROJECT_ID}.firebasestorage.app`,
  messagingSenderId: firstNonEmpty(
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    import.meta.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    import.meta.env.FIREBASE_MESSAGING_SENDER_ID
  ),
  appId: firstNonEmpty(
    import.meta.env.VITE_FIREBASE_APP_ID,
    import.meta.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    import.meta.env.FIREBASE_APP_ID
  ),
  measurementId: firstNonEmpty(
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
    import.meta.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
    import.meta.env.FIREBASE_MEASUREMENT_ID
  ),
};

export const isExpectedFirebaseProject =
  firebaseConfig.projectId.toLowerCase() === EXPECTED_FIREBASE_PROJECT_ID;

export const app = initializeApp(firebaseConfig);

function initFirebaseAuth(): Auth | null {
  if (!firebaseConfig.apiKey) {
    return null;
  }
  try {
    return getAuth(app);
  } catch (err) {
    console.error('Firebase Auth initialization failed:', err);
    return null;
  }
}

export const auth: Auth | null = initFirebaseAuth();
export const isFirebaseAuthConfigured = auth !== null && isExpectedFirebaseProject;

if (auth && typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {});
}
export const db = getFirestore(app);
export const storage = getStorage(app);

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
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return errInfo;
}

export async function testFirestoreConnection(): Promise<{ ok: boolean; message?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Veuillez vérifier votre configuration Firebase.');
      return { ok: false, message: 'Connexion Firestore hors ligne. Vérifie la configuration Firebase.' };
    }
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      return {
        ok: false,
        message: 'Permissions Firestore refusées. Vérifie les règles Firestore de info-f6979 dans la console Firebase.',
      };
    }
    return { ok: true };
  }
}

// Mémorisation légère de la session élève et parent via cookie (sans localStorage)
const STUDENT_COOKIE = 'robotix_student_id';
const REQUEST_COOKIE = 'robotix_request_id';
const PARENT_COOKIE = 'robotix_parent_id';

function setCookie(name: string, value: string, days = 180): void {
  if (typeof document === 'undefined') return;
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const raw of parts) {
    const item = raw.trim();
    if (item.startsWith(prefix)) {
      return decodeURIComponent(item.slice(prefix.length));
    }
  }
  return null;
}

function clearCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${encodeURIComponent(name)}=; path=/; max-age=0; SameSite=Lax`;
}

export function getSavedStudentId(): string | null {
  return getCookie(STUDENT_COOKIE);
}

export function saveStudentId(studentId: string): void {
  setCookie(STUDENT_COOKIE, studentId);
  clearCookie(REQUEST_COOKIE);
  clearCookie(PARENT_COOKIE);
}

export function clearStudentSession(): void {
  clearCookie(STUDENT_COOKIE);
  clearCookie(REQUEST_COOKIE);
}

export function getPendingRequestId(): string | null {
  return getCookie(REQUEST_COOKIE);
}

export function savePendingRequestId(requestId: string): void {
  setCookie(REQUEST_COOKIE, requestId, 30);
}

export function getSavedParentId(): string | null {
  return getCookie(PARENT_COOKIE);
}

export function saveParentId(parentId: string): void {
  setCookie(PARENT_COOKIE, parentId);
  clearCookie(STUDENT_COOKIE);
  clearCookie(REQUEST_COOKIE);
}

export function clearParentSession(): void {
  clearCookie(PARENT_COOKIE);
  }
