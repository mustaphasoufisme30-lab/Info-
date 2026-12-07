import { initializeApp } from 'firebase/app';
import { getAuth, type Auth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAuth, signInAnonymously } from "firebase/auth";

const env = (import.meta.env ?? {}) as Record<string, string | undefined>;

// Configuration Firebase unique (projet info-f6979) — clés chargées depuis Settings > Secrets (import.meta.env)
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || env.FIREBASE_API_KEY || '',
  authDomain:
    env.VITE_FIREBASE_AUTH_DOMAIN ||
    env.FIREBASE_AUTH_DOMAIN ||
    'info-f6979.firebaseapp.com',
  projectId:
    env.VITE_FIREBASE_PROJECT_ID ||
    env.FIREBASE_PROJECT_ID ||
    'info-f6979',
  storageBucket:
    env.VITE_FIREBASE_STORAGE_BUCKET ||
    env.FIREBASE_STORAGE_BUCKET ||
    'info-f6979.firebasestorage.app',
  messagingSenderId:
    env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    env.FIREBASE_MESSAGING_SENDER_ID ||
    '',
  appId: env.VITE_FIREBASE_APP_ID || env.FIREBASE_APP_ID || '',
  measurementId:
    env.VITE_FIREBASE_MEASUREMENT_ID ||
    env.FIREBASE_MEASUREMENT_ID ||
    '',
};

export const app = initializeApp(firebaseConfig);
export const auth: Auth | null = firebaseConfig.apiKey ? getAuth(app) : null;
export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);
//connexion avec Google 
  import { GoogleAuthProvider, signInWithPopup, signInWithRedirect } from "firebase/auth";
import { auth } from "./firebase"; // votre instance auth existante

const googleProvider = new GoogleAuthProvider();

export async function connecterAvecGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return { ok: true, user: result.user };
  } catch (err) {
    // Repli utile si une fenêtre pop-up est bloquée (ex. aperçu Studio ou mobile)
    if (err?.code === "auth/popup-blocked" || err?.code === "auth/cancelled-popup-request") {
      await signInWithRedirect(auth, googleProvider);
      return { ok: true, redirecting: true };
    }
    console.error("Erreur connexion Google :", err);
    return { ok: false, message: "Connexion Google annulée ou impossible." };
  }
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
