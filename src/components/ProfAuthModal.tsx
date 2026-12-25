import { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, UserPlus, X } from 'lucide-react';
import {
  EXPECTED_FIREBASE_PROJECT_ID,
  auth,
  firebaseConfig,
  isExpectedFirebaseProject,
} from '../firebase';
import {
  PROF_WRONG_CREDENTIALS_MESSAGE,
  formatProfPasswordAuthError,
  getProfFirebaseConfigError,
  hasClaimedProfAccount,
  isAuthorizedProfUser,
  isValidProfEmailFormat,
  normalizeProfEmail,
  validateProfLoginInput,
  validateProfSetupInput,
  type ClaimedProfInfo,
} from '../utils/profAuthLogic';

interface ProfAuthModalProps {
  claimedProf: ClaimedProfInfo;
  schoolsLoaded: boolean;
  externalError?: string | null;
  onClaimProfAccount: (params: { uid: string; email: string }) => Promise<void>;
  onAuthenticated: () => void;
  onClose: () => void;
}

export function ProfAuthModal({
  claimedProf,
  schoolsLoaded,
  externalError = null,
  onClaimProfAccount,
  onAuthenticated,
  onClose,
}: ProfAuthModalProps) {
  const isAlreadyClaimed = hasClaimedProfAccount(claimedProf);
  const canCreateFirstProf = schoolsLoaded && !isAlreadyClaimed;
  const configError = getProfFirebaseConfigError({
    hasAuth: auth !== null,
    projectId: firebaseConfig.projectId,
    expectedProjectId: EXPECTED_FIREBASE_PROJECT_ID,
  });

  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAlreadyClaimed && mode === 'setup') {
      setMode('login');
    }
  }, [isAlreadyClaimed, mode]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose, submitting]);

  const displayError = error || externalError || configError;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetNotice(null);

    const validated = validateProfLoginInput({ email, password });
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    if (!auth || !isExpectedFirebaseProject) {
      setError(
        configError ||
          `Configuration Firebase invalide pour le projet ${EXPECTED_FIREBASE_PROJECT_ID}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, validated.email, validated.password);
      if (isAlreadyClaimed) {
        if (!isAuthorizedProfUser(cred.user, claimedProf)) {
          await signOut(auth).catch(() => {});
          setError(PROF_WRONG_CREDENTIALS_MESSAGE);
          return;
        }
      } else {
        await onClaimProfAccount({
          uid: cred.user.uid,
          email: cred.user.email || validated.email,
        });
      }
      onAuthenticated();
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('déjà enregistré')
          ? err.message
          : formatProfPasswordAuthError(err);
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setResetNotice(null);
    const normalizedEmail = normalizeProfEmail(email);
    if (!isValidProfEmailFormat(normalizedEmail)) {
      setError('Entre d’abord ton adresse email professeur pour réinitialiser le mot de passe.');
      return;
    }
    if (!auth || !isExpectedFirebaseProject) {
      setError(
        configError ||
          `Configuration Firebase invalide pour le projet ${EXPECTED_FIREBASE_PROJECT_ID}.`
      );
      return;
    }
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, normalizedEmail);
      setResetNotice(
        `Si un compte existe pour ${normalizedEmail}, un lien de réinitialisation a été envoyé par email.`
      );
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/too-many-requests' || code === 'auth/network-request-failed') {
        setError(formatProfPasswordAuthError(err));
      } else {
        setResetNotice(
          `Si un compte existe pour ${normalizedEmail}, un lien de réinitialisation a été envoyé par email.`
        );
      }
    } finally {
      setSendingReset(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!canCreateFirstProf) {
      setMode('login');
      setError('Un compte professeur existe déjà. Connecte-toi.');
      return;
    }

    const validated = validateProfSetupInput({ email, password, confirmPassword });
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    if (!auth || !isExpectedFirebaseProject) {
      setError(
        configError ||
          `Configuration Firebase invalide pour le projet ${EXPECTED_FIREBASE_PROJECT_ID}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, validated.email, validated.password);
      try {
        await onClaimProfAccount({
          uid: cred.user.uid,
          email: cred.user.email || validated.email,
        });
      } catch (claimErr) {
        await signOut(auth).catch(() => {});
        throw claimErr;
      }
      onAuthenticated();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (code) {
        setError(formatProfPasswordAuthError(err));
      } else {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Impossible de créer le compte professeur pour le moment.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="prof-auth-title"
      data-testid="prof-auth-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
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
              {mode === 'setup' ? (
                <UserPlus className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="prof-auth-title"
                className="font-display text-lg font-extrabold text-slate-900"
              >
                Espace Professeur
              </h2>
              <p className="text-xs text-slate-500">Accès protégé par mot de passe</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fermer"
            disabled={submitting}
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {canCreateFirstProf && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Se connecter
            </button>
            <button
              type="button"
              disabled={submitting}
              data-testid="prof-auth-setup-tab"
              onClick={() => {
                setMode('setup');
                setError(null);
              }}
              className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-colors ${
                mode === 'setup'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              1re connexion
            </button>
          </div>
        )}

        <p className="text-sm text-slate-600 leading-relaxed">
          {mode === 'setup' && canCreateFirstProf
            ? 'Crée ton unique compte professeur avec ton email et ton mot de passe. Après cette étape, seul ce compte pourra entrer.'
            : 'Entre ton email professeur et ton mot de passe pour ouvrir le tableau de bord.'}
        </p>

        {!isAlreadyClaimed && !schoolsLoaded && (
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs font-semibold text-blue-700">
            Vérification du compte professeur en cours…
          </div>
        )}

        {resetNotice && (
          <div
            role="status"
            data-testid="prof-auth-reset-notice"
            className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-800"
          >
            ✅ {resetNotice}
          </div>
        )}

        {displayError && (
          <div
            role="alert"
            data-testid="prof-auth-error"
            className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700"
          >
            ⚠️ {displayError}
          </div>
        )}

        <form onSubmit={mode === 'setup' ? handleSetup : handleLogin} className="space-y-3.5" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="prof-email-input" className="block text-xs font-bold text-slate-700">
              Email prof
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="prof-email-input"
                type="email"
                autoComplete="email"
                required
                disabled={submitting}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="prof@ecole.ma"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-password-input" className="block text-xs font-bold text-slate-700">
              Mot de passe
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="prof-password-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                required
                disabled={submitting}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 text-sm text-slate-900"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 absolute right-1.5 top-1/2 -translate-y-1/2"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {mode === 'setup' && canCreateFirstProf && (
            <div className="space-y-1.5">
              <label
                htmlFor="prof-confirm-password-input"
                className="block text-xs font-bold text-slate-700"
              >
                Confirmer le mot de passe
              </label>
              <input
                id="prof-confirm-password-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                disabled={submitting}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 text-sm text-slate-900"
              />
            </div>
          )}

          {mode === 'login' && (
            <div className="flex justify-end -mt-1">
              <button
                type="button"
                disabled={submitting || sendingReset}
                data-testid="prof-auth-forgot-password"
                onClick={() => void handleForgotPassword()}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline disabled:opacity-60"
              >
                {sendingReset ? 'Envoi…' : 'Mot de passe oublié ?'}
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || sendingReset || (!isAlreadyClaimed && !schoolsLoaded)}
            data-testid="prof-auth-submit"
            className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>
              {submitting
                ? mode === 'setup'
                  ? 'Création du compte…'
                  : 'Connexion en cours…'
                : mode === 'setup' && canCreateFirstProf
                  ? 'Créer mon compte prof'
                  : 'Se connecter'}
            </span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
          >
            Annuler
          </button>
        </form>
      </div>
    </div>
  );
}
