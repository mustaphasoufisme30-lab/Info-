import { useEffect, useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { Lock, X } from 'lucide-react';
import { auth } from '../firebase';
import { formatFirebaseAuthError, shouldFallbackToRedirectAuth } from '../utils/robotixLogic';

interface ProfAuthModalProps {
  externalError?: string | null;
  onClose: () => void;
}

function GoogleLogoSvg() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="w-5 h-5 shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.225 1.15-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.035 21.15 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.01c-.25-.72-.39-1.49-.39-2.29s.14-1.57.39-2.29V6.29H1.02C.37 7.58 0 9.04 0 11.72c0 2.68.37 4.14 1.02 5.43l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.58c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.075 1.07 15.295 0 12 0 7.21 0 3.035 2.85 1.02 6.86l4.01 3.14c.98-2.94 3.73-5.42 6.97-5.42Z"
      />
    </svg>
  );
}

export function ProfAuthModal({ externalError = null, onClose }: ProfAuthModalProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !signingIn) onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose, signingIn]);

  const displayError = error || externalError;

  const handleGoogleSignIn = async () => {
    setError(null);

    if (!auth) {
      setError(
        "Firebase Authentication n'est pas configuré : vérifie VITE_FIREBASE_API_KEY dans Settings > Secrets."
      );
      return;
    }

    setSigningIn(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
      if (shouldFallbackToRedirectAuth(err)) {
        try {
          await signInWithRedirect(auth, new GoogleAuthProvider());
          return;
        } catch (redirectErr) {
          setError(formatFirebaseAuthError(redirectErr));
          return;
        }
      }
      setError(formatFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="prof-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !signingIn) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        dir="ltr"
        className="bg-white rounded-3xl border border-slate-200 max-w-sm w-full p-6 space-y-5 shadow-xl text-left"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="prof-auth-title"
                className="font-display text-lg font-extrabold text-slate-900"
              >
                Mode Professeur
              </h2>
              <p className="text-xs text-slate-500">Accès réservé à l&apos;enseignant</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fermer"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Connecte-toi avec ton compte Google pour déverrouiller l&apos;espace Professeur et gérer
          les élèves, leçons, exercices et ateliers dans Firestore.
        </p>

        {displayError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700"
          >
            ⚠️ {displayError}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleSignIn}
            className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 border-2 border-slate-200 hover:border-blue-400 text-sm font-bold inline-flex items-center justify-center gap-3 shadow-xs transition-colors"
          >
            <GoogleLogoSvg />
            <span>{signingIn ? 'Connexion en cours…' : 'Connexion avec Google'}</span>
          </button>

          <button
            type="button"
            disabled={signingIn}
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
          >
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}
