import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  GraduationCap,
  ImagePlus,
  KeyRound,
  LogIn,
  RotateCcw,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  AvatarKey,
  GroupeClasse,
  NiveauClasse,
  School,
  Student,
  StudentRequest,
} from '../types';
import {
  AVATARS,
  CLASSES,
  GROUPES,
  findStudentByNomPrenom,
  isValidNiveauClasse,
  sanitizeFrenchNameInput,
  validateAvatarOrPhotoSelection,
  verifySchoolCode,
} from '../utils/robotixLogic';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { compressImageToBase64 } from '../utils/mediaAndPdf';
import {
  STUDENT_AUTH_MESSAGES,
  buildStoredEleveFromDoc,
  compactSecretCode,
  saveEleveToLocalStorage,
} from '../utils/studentAuthLogic';
import { useLanguage } from '../context/LanguageContext';
import { formatLevelForLang, formatTargetGroupForLang } from '../utils/i18n';
import { StudentAvatar } from './StudentAvatar';

interface StudentIdentificationModalProps {
  schools: School[];
  students: Student[];
  pendingRequest: StudentRequest | null;
  wasRefused: boolean;
  onSubmitRequest: (payload: {
    codeEcole: string;
    nom: string;
    prenom: string;
    classe: NiveauClasse;
    groupe: GroupeClasse;
    avatar: AvatarKey;
    photo_URL?: string;
  }) => Promise<void>;
  onReconnectValidatedStudent: (studentId: string) => void;
  onResetPending: () => void;
  onOpenProfModal: () => void;
  onClose: () => void;
  initialAuthTab?: 'inscrire' | 'connexion';
}

export function StudentIdentificationModal({
  schools,
  students,
  pendingRequest,
  wasRefused,
  onSubmitRequest,
  onReconnectValidatedStudent,
  onResetPending,
  onOpenProfModal,
  onClose,
  initialAuthTab = 'inscrire',
}: StudentIdentificationModalProps) {
  const { lang, t } = useLanguage();
  const [codeEcole, setCodeEcole] = useState('');
  const [nomFr, setNomFr] = useState('');
  const [prenomFr, setPrenomFr] = useState('');
  const [classe, setClasse] = useState<'' | NiveauClasse>('');
  const [groupe, setGroupe] = useState<GroupeClasse>('Groupe A');
  const [avatarMode, setAvatarMode] = useState<'avatar' | 'photo'>('avatar');
  const [avatar, setAvatar] = useState<AvatarKey>('fille');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoSizeKb, setPhotoSizeKb] = useState<number | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [codeSecret, setCodeSecret] = useState('');
  const [connexionError, setConnexionError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [activeAuthTab, setActiveAuthTab] = useState<'inscrire' | 'connexion'>(initialAuthTab);

  useEffect(() => {
    setActiveAuthTab(initialAuthTab);
  }, [initialAuthTab]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleConnexion = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnexionError(null);

    const cleanedCode = codeSecret.trim();
    if (!cleanedCode) {
      setConnexionError(STUDENT_AUTH_MESSAGES.empty);
      return;
    }

    setConnecting(true);
    try {
      const codeNormalise = cleanedCode.toUpperCase();
      const compactCode = compactSecretCode(codeNormalise);
      const studentsRef = collection(db, 'students');

      // Direct Firestore query on students / CodeEleve (plus codeEleve for existing docs)
      let matchedDoc: { id: string; data: Record<string, unknown> } | null = null;
      const queries = [
        query(studentsRef, where('CodeEleve', '==', codeNormalise)),
        query(studentsRef, where('codeEleve', '==', codeNormalise)),
      ];
      if (compactCode && compactCode !== codeNormalise) {
        queries.push(query(studentsRef, where('CodeEleve', '==', compactCode)));
        queries.push(query(studentsRef, where('codeEleve', '==', compactCode)));
      }

      for (const q of queries) {
        const snap = await getDocs(q);
        if (!snap.empty) {
          const first = snap.docs[0];
          matchedDoc = { id: first.id, data: first.data() as Record<string, unknown> };
          break;
        }
      }

      // Final fallback comparing without spaces or dashes inside students
      if (!matchedDoc) {
        const allSnap = await getDocs(studentsRef);
        const found = allSnap.docs.find((d) => {
          const raw = (d.data().CodeEleve ?? d.data().codeEleve ?? '') as string;
          return typeof raw === 'string' && compactSecretCode(raw) === compactCode;
        });
        if (found) {
          matchedDoc = { id: found.id, data: found.data() as Record<string, unknown> };
        }
      }

      if (!matchedDoc) {
        setConnexionError(STUDENT_AUTH_MESSAGES.incorrect);
        return;
      }

      const storedEleve = buildStoredEleveFromDoc(matchedDoc.id, matchedDoc.data);
      saveEleveToLocalStorage(storedEleve);
      setCodeSecret('');
      onReconnectValidatedStudent(matchedDoc.id);
    } catch {
      setConnexionError(STUDENT_AUTH_MESSAGES.serviceUnavailable);
    } finally {
      setConnecting(false);
    }
  };

  const handlePhotoFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setCompressingPhoto(true);
    try {
      const compressed = await compressImageToBase64(file, 400, 0.72);
      setAvatarMode('photo');
      setPhotoUrl(compressed.dataUrl);
      setPhotoSizeKb(compressed.sizeKb);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de traiter la photo sélectionnée.'
      );
    } finally {
      setCompressingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanNomFr = sanitizeFrenchNameInput(nomFr).trim();
    const cleanPrenomFr = sanitizeFrenchNameInput(prenomFr).trim();

    if (!cleanNomFr || !cleanPrenomFr) {
      setErrorMsg(t.idFrenchNameRequiredError);
      return;
    }

    if (!isValidNiveauClasse(classe)) {
      setErrorMsg(t.idClassRequiredError);
      return;
    }

    const appearance = validateAvatarOrPhotoSelection(avatarMode, avatar, photoUrl);
    if (!appearance.ok) {
      setErrorMsg(appearance.error);
      return;
    }

    const matchedSchool = verifySchoolCode(codeEcole, schools);
    if (!matchedSchool) {
      setErrorMsg('Code incorrect, demande à ton Prof');
      return;
    }

    const existingStudent = findStudentByNomPrenom(cleanNomFr, cleanPrenomFr, students);
    if (existingStudent) {
      onReconnectValidatedStudent(existingStudent.id);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitRequest({
        codeEcole: matchedSchool.codeEcole,
        nom: cleanNomFr,
        prenom: cleanPrenomFr,
        classe,
        groupe,
        avatar: appearance.avatar,
        photo_URL: appearance.photo_URL,
      });
    } catch {
      setErrorMsg(
        "Impossible d'envoyer ta demande à Firestore pour le moment. Réessaie ou demande à ton Prof."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-auth-modal-title"
        data-testid="student-identification-modal"
        className="w-full max-w-2xl bg-white rounded-[24px] shadow-2xl border border-blue-200 overflow-hidden flex flex-col max-h-[90vh] animate-card-enter"
      >
        <div className="bg-gradient-to-r from-[#0979F3] to-[#005DD6] px-5 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/20 border border-white/25 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="student-auth-modal-title"
                className="font-display text-lg sm:text-xl font-extrabold text-white truncate"
              >
                {t.idFormTitle}
              </h2>
              <p className="text-xs text-blue-100 truncate">{t.idFormSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.chatbotClose}
            data-testid="student-modal-close-btn"
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto">
          {pendingRequest ? (
            <div className="text-center py-6 px-2 max-w-md mx-auto">
              <div className="flex justify-center mb-5">
                <StudentAvatar
                  avatar={pendingRequest.avatar}
                  photoUrl={pendingRequest.photo_URL}
                  alt={`${pendingRequest.prenom} ${pendingRequest.nom}`}
                  sizeClass="w-20 h-20"
                  textClass="text-5xl"
                  roundedClass="rounded-2xl"
                />
              </div>
              <div className="inline-flex items-center gap-2 text-emerald-700 font-semibold text-sm mb-3">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                <span>{t.idPendingSent}</span>
              </div>
              <h3 className="font-display text-2xl font-extrabold text-slate-900 mb-3">
                {t.idPendingTitle}
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed mb-6">
                <strong className="text-slate-900">
                  {pendingRequest.prenom} {pendingRequest.nom}
                </strong>{' '}
                ({formatLevelForLang(pendingRequest.classe, lang)} · {pendingRequest.groupe})
              </p>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 mb-6 flex items-center justify-center gap-3 text-sm text-slate-600">
                <Clock className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <span>{t.idPendingWait}</span>
              </div>

              <button
                type="button"
                onClick={onResetPending}
                className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.idPendingReset}</span>
              </button>
            </div>
          ) : (
            <div>
              <div
                role="tablist"
                aria-label={t.idFormTitle}
                className="grid grid-cols-2 gap-3 mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  id="tab-inscrire"
                  aria-selected={activeAuthTab === 'inscrire'}
                  aria-controls="panel-inscrire"
                  onClick={() => setActiveAuthTab('inscrire')}
                  className={`w-full py-3.5 px-4 rounded-2xl text-sm sm:text-base font-bold border transition-all whitespace-nowrap flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    activeAuthTab === 'inscrire'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.idTabRegister}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  id="tab-connexion"
                  aria-selected={activeAuthTab === 'connexion'}
                  aria-controls="panel-connexion"
                  onClick={() => setActiveAuthTab('connexion')}
                  className={`w-full py-3.5 px-4 rounded-2xl text-sm sm:text-base font-bold border transition-all whitespace-nowrap flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    activeAuthTab === 'connexion'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.idTabLogin}</span>
                </button>
              </div>

              {activeAuthTab === 'inscrire' && (
                <div
                  id="panel-inscrire"
                  role="tabpanel"
                  aria-labelledby="tab-inscrire"
                  className="animate-card-enter"
                >
                  {schools.length === 0 && (
                    <div className="mb-5 rounded-2xl bg-blue-50 border border-blue-200 p-4 text-sm text-blue-900">
                      <p className="font-semibold mb-1">
                        🏫 Aucune école n&apos;est encore configurée !
                      </p>
                      <p className="text-blue-800">
                        Si tu es le <strong>Professeur</strong>, clique sur{' '}
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenProfModal();
                          }}
                          className="underline font-bold hover:text-blue-950"
                        >
                          {t.modeProf}
                        </button>{' '}
                        pour te connecter avec ton email et ton mot de passe, créer ton École et choisir ton Code École secret (ex : INFO-FEZ-2026).
                      </p>
                    </div>
                  )}

                  {wasRefused && (
                    <div
                      role="alert"
                      className="mb-5 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800"
                    >
                      ❌ Ta demande précédente n&apos;a pas été validée par le Prof. Vérifie tes
                      informations et réessaie !
                    </div>
                  )}

                  {errorMsg && (
                    <div
                      role="alert"
                      className="mb-5 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-semibold text-rose-700"
                    >
                      ⚠️ {errorMsg}
                    </div>
                  )}

                  <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    <div>
                      <label
                        htmlFor="id-code-ecole"
                        className="block text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        {t.idSchoolCodeLabel}
                      </label>
                      <input
                        id="id-code-ecole"
                        type="text"
                        required
                        value={codeEcole}
                        onChange={(e) => {
                          setCodeEcole(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="INFO-FEZ-2026"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none font-mono uppercase tracking-wider text-slate-900"
                      />
                    </div>

                    <div className="rounded-2xl bg-red-50/45 border border-red-200 p-4 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="id-nom-fr"
                            dir="ltr"
                            className="block text-sm font-extrabold text-red-600 mb-1.5 text-left"
                          >
                            {t.idLastNameFrLabel}
                          </label>
                          <input
                            id="id-nom-fr"
                            data-testid="input-nom-fr"
                            type="text"
                            dir="ltr"
                            required
                            autoCapitalize="characters"
                            value={nomFr}
                            onChange={(e) => {
                              setNomFr(sanitizeFrenchNameInput(e.target.value));
                              if (errorMsg) setErrorMsg(null);
                            }}
                            placeholder="BENALI"
                            className="w-full px-4 py-3 rounded-xl border border-red-300 bg-white focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none uppercase font-bold tracking-wide text-slate-900"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="id-prenom-fr"
                            dir="ltr"
                            className="block text-sm font-extrabold text-red-600 mb-1.5 text-left"
                          >
                            {t.idFirstNameFrLabel}
                          </label>
                          <input
                            id="id-prenom-fr"
                            data-testid="input-prenom-fr"
                            type="text"
                            dir="ltr"
                            required
                            autoCapitalize="characters"
                            value={prenomFr}
                            onChange={(e) => {
                              setPrenomFr(sanitizeFrenchNameInput(e.target.value));
                              if (errorMsg) setErrorMsg(null);
                            }}
                            placeholder="AYA"
                            className="w-full px-4 py-3 rounded-xl border border-red-300 bg-white focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none uppercase font-bold tracking-wide text-slate-900"
                          />
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-red-700/90">{t.idFrenchNameHint}</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="id-classe"
                          className="block text-sm font-semibold text-slate-700 mb-1.5"
                        >
                          {t.idClassLabel}
                        </label>
                        <select
                          id="id-classe"
                          required
                          value={classe}
                          onChange={(e) => {
                            setClasse(e.target.value as '' | NiveauClasse);
                            if (errorMsg) setErrorMsg(null);
                          }}
                          className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none text-slate-900 font-medium"
                        >
                          <option value="">{t.idClassPlaceholder}</option>
                          {CLASSES.map((c) => (
                            <option key={c} value={c}>
                              {formatLevelForLang(c, lang)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <span className="block text-sm font-semibold text-slate-700 mb-1.5">
                          {t.idGroupLabel}
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {GROUPES.map((g) => {
                            const active = groupe === g;
                            return (
                              <button
                                key={g}
                                type="button"
                                onClick={() => setGroupe(g)}
                                className={`py-3 px-3 rounded-xl text-sm font-semibold border transition-all whitespace-nowrap ${
                                  active
                                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {formatTargetGroupForLang(g === 'Groupe A' ? 'A' : 'B', lang)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div
                      data-testid="avatar-or-photo-picker"
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                    >
                      <span className="block text-sm font-bold text-slate-800">
                        🎭 Choisis ton image de profil (1 option obligatoire)
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          aria-pressed={avatarMode === 'avatar'}
                          onClick={() => {
                            setAvatarMode('avatar');
                            setErrorMsg(null);
                          }}
                          className={`px-3.5 py-2.5 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all text-start ${
                            avatarMode === 'avatar'
                              ? 'border-blue-600 bg-blue-50 text-blue-900 shadow-xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                          }`}
                        >
                          Option 1 : Choisir un avatar (2 choix)
                        </button>
                        <button
                          type="button"
                          aria-pressed={avatarMode === 'photo'}
                          onClick={() => {
                            setAvatarMode('photo');
                            setErrorMsg(null);
                          }}
                          className={`px-3.5 py-2.5 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all text-start ${
                            avatarMode === 'photo'
                              ? 'border-blue-600 bg-blue-50 text-blue-900 shadow-xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                          }`}
                        >
                          Option 2 : Photo (Galerie)
                        </button>
                      </div>

                      {avatarMode === 'avatar' ? (
                        <div className="grid grid-cols-2 gap-3 pt-1">
                          {AVATARS.map((item) => {
                            const selected = avatar === item.key;
                            const avatarLabel = item.key === 'fille' ? t.idGirl : t.idBoy;
                            return (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => {
                                  setAvatarMode('avatar');
                                  setAvatar(item.key);
                                }}
                                aria-label={avatarLabel}
                                aria-pressed={selected}
                                className={`flex items-center justify-center gap-3 py-3.5 px-4 rounded-2xl border-2 transition-all ${
                                  selected
                                    ? 'border-blue-600 bg-white shadow-sm'
                                    : 'border-slate-200 bg-white/80 hover:border-slate-300'
                                }`}
                              >
                                <span className="text-4xl" aria-hidden="true">
                                  {item.emoji}
                                </span>
                                <span className="text-sm font-bold text-slate-800">
                                  {avatarLabel}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors">
                              <ImagePlus className="w-4 h-4 text-blue-600" aria-hidden="true" />
                              <span>Choisir dans la galerie</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={compressingPhoto || submitting}
                                onChange={handlePhotoFileSelected}
                                className="sr-only"
                              />
                            </label>
                          </div>

                          {compressingPhoto && (
                            <p className="text-xs font-semibold text-blue-700">
                              Compression de la photo en cours…
                            </p>
                          )}

                          {photoUrl ? (
                            <div className="flex items-center gap-3 pt-1">
                              <img
                                src={photoUrl}
                                alt="Aperçu photo élève"
                                className="w-16 h-16 rounded-2xl object-cover border-2 border-blue-200"
                              />
                              <div className="text-xs text-slate-600">
                                <p className="font-bold text-emerald-700">✅ Photo prête et compressée</p>
                                {photoSizeKb !== null && (
                                  <p className="font-mono text-[11px] text-slate-500">
                                    Taille : {photoSizeKb} Ko
                                  </p>
                                )}
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">
                              Choisis une image dans ta galerie.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || compressingPhoto}
                      className="w-full py-3.5 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-base transition-colors flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Sparkles className="w-5 h-5" aria-hidden="true" />
                      <span>{submitting ? t.idSubmittingBtn : t.idSubmitBtn}</span>
                      <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                    </button>
                  </form>
                </div>
              )}

              {activeAuthTab === 'connexion' && (
                <div
                  id="panel-connexion"
                  role="tabpanel"
                  aria-labelledby="tab-connexion"
                  className="animate-card-enter"
                >
                  <div className="rounded-2xl bg-gradient-to-br from-blue-50 via-sky-50/70 to-white border border-blue-200 p-5 sm:p-6">
                    <div className="mb-5">
                      <h3 className="font-display text-xl font-extrabold flex items-center gap-2 text-[#112A5C]">
                        <KeyRound className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                        <span>Connexion élève</span>
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Saisis uniquement ton code secret personnel pour accéder à ton tableau de bord.
                      </p>
                    </div>

                    {connexionError && (
                      <div
                        role="alert"
                        data-testid="login-code-error"
                        className="mb-4 rounded-xl bg-rose-50 border border-rose-300 px-4 py-3 text-sm font-bold text-rose-700"
                      >
                        {connexionError}
                      </div>
                    )}

                    <form onSubmit={handleConnexion} noValidate className="space-y-4">
                      <div>
                        <label
                          htmlFor="connexion-code-secret"
                          className="block text-sm font-bold text-slate-800 mb-1.5"
                        >
                          Code secret
                        </label>
                        <input
                          id="connexion-code-secret"
                          data-testid="login-code-secret-input"
                          type="text"
                          autoComplete="off"
                          spellCheck={false}
                          value={codeSecret}
                          onChange={(e) => {
                            setCodeSecret(e.target.value);
                            if (connexionError) setConnexionError(null);
                          }}
                          placeholder="Ex : AYA-1APIC-4821"
                          className="w-full px-4 py-3.5 rounded-xl border border-blue-300 bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-200 outline-none font-mono text-base font-extrabold uppercase tracking-wider text-center text-slate-900"
                        />
                        <p className="text-xs text-slate-600 mt-2 text-center">
                          {STUDENT_AUTH_MESSAGES.forgotHint}
                        </p>
                      </div>

                      <button
                        type="submit"
                        data-testid="login-code-submit-btn"
                        disabled={connecting}
                        className="w-full py-3.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-base transition-colors flex items-center justify-center gap-2 shadow-sm"
                      >
                        <LogIn className="w-5 h-5" aria-hidden="true" />
                        <span>{connecting ? 'Vérification…' : 'Se connecter'}</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
