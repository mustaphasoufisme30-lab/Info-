import { useEffect, useRef, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import {
  Lock,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowRight,
  RotateCcw,
  LogIn,
  ImagePlus,
  BookOpen,
  Award,
  Wrench,
  School as SchoolIcon,
  Monitor,
  Users,
  UserPlus,
  GraduationCap,
  FileText,
  FileSpreadsheet,
  ChevronDown,
  Globe,
  Terminal,
} from 'lucide-react';
import { db } from '../firebase';
import type {
  AvatarKey,
  FormationTrack,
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
import { compressImageToBase64 } from '../utils/mediaAndPdf';
import { useLanguage } from '../context/LanguageContext';
import { formatLevelForLang, formatTargetGroupForLang } from '../utils/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';
import { StudentAvatar } from './StudentAvatar';

interface IdentificationViewProps {
  schools: School[];
  students: Student[];
  pendingRequest: StudentRequest | null;
  wasRefused: boolean;
  firestoreWarning: string | null;
  firestoreError?: string | null;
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
  onOpenParentModal: () => void;
  onOpenFormation: (track: FormationTrack) => void;
}

function stripLeadingEmoji(text: string): string {
  return text.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F]+\s*/u, '');
}

export function IdentificationView({
  schools,
  students,
  pendingRequest,
  wasRefused,
  firestoreWarning,
  firestoreError = null,
  onSubmitRequest,
  onReconnectValidatedStudent,
  onResetPending,
  onOpenProfModal,
  onOpenParentModal,
  onOpenFormation,
}: IdentificationViewProps) {
  const { lang, t } = useLanguage();
  const [formationHoverOpen, setFormationHoverOpen] = useState(false);
  const [formationPinnedOpen, setFormationPinnedOpen] = useState(false);
  const formationMenuRef = useRef<HTMLDivElement>(null);

  const formationDropdownOpen = formationHoverOpen || formationPinnedOpen;

  useEffect(() => {
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (formationMenuRef.current && !formationMenuRef.current.contains(event.target as Node)) {
        setFormationHoverOpen(false);
        setFormationPinnedOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFormationHoverOpen(false);
        setFormationPinnedOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);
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
  const [imgError, setImgError] = useState(false);

  const [loginNom, setLoginNom] = useState('');
  const [loginPrenom, setLoginPrenom] = useState('');
  const [connexionError, setConnexionError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [activeAuthTab, setActiveAuthTab] = useState<'inscrire' | 'connexion'>('inscrire');

  const primarySchool = schools[0] ?? null;

  const handleConnexion = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnexionError(null);

    if (!loginNom.trim() || !loginPrenom.trim()) {
      setConnexionError('Entre ton Nom et ton Prénom pour te connecter.');
      return;
    }

    // 1. Vérification instantanée dans la liste temps réel déjà synchronisée
    const localMatch = findStudentByNomPrenom(loginNom, loginPrenom, students);
    if (localMatch) {
      onReconnectValidatedStudent(localMatch.id);
      return;
    }

    // 2. Vérification fraîche directe dans Firestore "students" au cas où un élève vient d'être validé
    setConnecting(true);
    try {
      const snap = await getDocs(collection(db, 'students'));
      const freshStudents: Student[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          nom: String(data.nom ?? ''),
          prenom: String(data.prenom ?? ''),
          classe: isValidNiveauClasse(data.classe) ? data.classe : '1APIC',
          groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
          avatar: (data.avatar === 'fille' ? 'fille' : 'garcon') as AvatarKey,
          points: Number(data.points ?? 0),
          badges: Array.isArray(data.badges) ? data.badges.map(String) : [],
          derniereActivite: String(data.derniereActivite ?? ''),
        };
      });
      const freshMatch = findStudentByNomPrenom(loginNom, loginPrenom, freshStudents);
      if (freshMatch) {
        onReconnectValidatedStudent(freshMatch.id);
        return;
      }
      setConnexionError("Faire ta demande d'accès d'abord pour ton prof Mahfoud");
    } catch {
      setConnexionError("Faire ta demande d'accès d'abord pour ton prof Mahfoud");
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

    // Si l'élève est déjà validé dans Firestore (même nom + prénom, même inversés), on le reconnecte directement !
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
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col">
      {/* Top Bar minimaliste pour Identification + sélecteur de langue + accès Espace Parent & Mode Prof */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 min-h-16 py-2 sm:py-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4">
          <div
            className="text-sm sm:text-xl font-extrabold tracking-tight text-blue-600 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0"
            dir="ltr"
          >
            <span aria-hidden="true">🤖</span>
            <span className="robotix-logo-brand">Informatique collège</span>
          </div>
          <div className="hidden lg:block text-sm text-slate-500 truncate">
            {primarySchool ? `🏫 ${primarySchool.nomEcole}` : t.idTopSubtitle}
          </div>
          <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 flex-wrap">
            {/* Rubrique Formation (hover + click dropdown -> Microsoft Word & Microsoft Excel) */}
            <div
              ref={formationMenuRef}
              className="relative"
              onMouseEnter={() => setFormationHoverOpen(true)}
              onMouseLeave={() => setFormationHoverOpen(false)}
            >
              <button
                type="button"
                data-testid="landing-formation-btn"
                aria-expanded={formationDropdownOpen}
                aria-haspopup="menu"
                onClick={() => {
                  if (formationPinnedOpen) {
                    setFormationPinnedOpen(false);
                    setFormationHoverOpen(false);
                  } else {
                    setFormationPinnedOpen(true);
                  }
                }}
                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  formationDropdownOpen
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.navFormation}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                    formationDropdownOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {formationDropdownOpen && (
                <div className="absolute start-0 sm:start-auto sm:end-0 top-full pt-1.5 z-50">
                  <div
                    role="menu"
                    data-testid="landing-formation-menu"
                    aria-label={t.navFormation}
                    className="w-72 bg-white rounded-2xl border border-blue-100 shadow-xl p-2 space-y-1 animate-card-enter"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="landing-formation-word"
                      onClick={() => {
                        setFormationHoverOpen(false);
                        setFormationPinnedOpen(false);
                        onOpenFormation('word');
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-blue-50/80 transition-colors text-start group"
                    >
                      <span className="w-10 h-10 rounded-xl bg-[#185ABD] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <FileText className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-slate-900 group-hover:text-blue-700 truncate">
                          1. {t.navFormationWord}
                        </span>
                        <span className="block text-xs text-slate-500 truncate">
                          {t.navFormationWordSub}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid="landing-formation-excel"
                      onClick={() => {
                        setFormationHoverOpen(false);
                        setFormationPinnedOpen(false);
                        onOpenFormation('excel');
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-emerald-50/80 transition-colors text-start group"
                    >
                      <span className="w-10 h-10 rounded-xl bg-[#107C41] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-slate-900 group-hover:text-emerald-700 truncate">
                          2. {t.navFormationExcel}
                        </span>
                        <span className="block text-xs text-slate-500 truncate">
                          {t.navFormationExcelSub}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid="landing-formation-web"
                      onClick={() => {
                        setFormationHoverOpen(false);
                        setFormationPinnedOpen(false);
                        onOpenFormation('web');
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-indigo-50/80 transition-colors text-start group"
                    >
                      <span className="w-10 h-10 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Globe className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-slate-900 group-hover:text-indigo-800 truncate">
                          3. {t.navFormationWeb}
                        </span>
                        <span className="block text-xs text-slate-500 truncate">
                          {t.navFormationWebSub}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid="landing-formation-python"
                      onClick={() => {
                        setFormationHoverOpen(false);
                        setFormationPinnedOpen(false);
                        onOpenFormation('python');
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-amber-50/70 transition-colors text-start group"
                    >
                      <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#306998] to-[#1E3A8A] text-[#FFD43B] flex items-center justify-center shrink-0 shadow-xs">
                        <Terminal className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-slate-900 group-hover:text-[#306998] truncate">
                          4. {t.navFormationPython}
                        </span>
                        <span className="block text-xs text-slate-500 truncate">
                          {t.navFormationPythonSub}
                        </span>
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <LanguageSwitcher compact />
            <button
              type="button"
              onClick={onOpenParentModal}
              aria-label={t.espaceParent}
              className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.espaceParent}</span>
            </button>
            <button
              type="button"
              onClick={onOpenProfModal}
              aria-label={t.modeProf}
              className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.modeProf}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12">
        {firestoreWarning && (
          <div
            role="alert"
            className="mb-6 rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900"
          >
            <strong>⚠️ Firestore :</strong> {firestoreWarning}
          </div>
        )}

        {firestoreError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-semibold text-rose-800"
          >
            <strong>⚠️ Erreur Firestore :</strong> {firestoreError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-start">
          {/* Colonne gauche : Bannière d'accueil moderne et personnalisée + photo réduite + rubriques cohérentes */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col animate-card-enter">
            {/* Bannière d'accueil personnalisée */}
            <div className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700 px-6 py-6 sm:px-7 sm:py-7 text-white">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -end-14 w-48 h-48 rounded-full bg-white/10 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -start-10 w-40 h-40 rounded-full bg-sky-300/15 blur-2xl"
              />

              <div className="relative z-10 space-y-3">
                <div className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold text-blue-100">
                  <SchoolIcon className="w-4 h-4 text-sky-200 shrink-0" aria-hidden="true" />
                  <span>
                    {primarySchool ? primarySchool.nomEcole : stripLeadingEmoji(t.homeDefaultSchool)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{t.brandSlogan}</span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                </div>

                <p className="text-xs sm:text-sm font-semibold text-sky-100">
                  {stripLeadingEmoji(t.idWelcomeBadge)}
                </p>

                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                  {stripLeadingEmoji(t.idHeroTitle).replace(/\s*🚀\s*$/, '')}
                </h1>

                <p className="text-blue-100/95 text-sm leading-relaxed">
                  {t.idHeroBodyPrefix}
                  <strong className="text-white">{t.idHeroBodyCode}</strong>
                  {t.idHeroBodySuffix}
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex flex-col gap-5">
              {/* Photo légèrement réduite et encadrée */}
              <div className="rounded-2xl overflow-hidden bg-white border border-slate-200/80 shadow-xs w-full max-w-[300px] sm:max-w-[340px] lg:max-w-full mx-auto h-[160px] sm:h-[180px] lg:h-[195px] flex items-center justify-center animate-card-enter animate-delay-1">
                {!imgError ? (
                  <img
                    src="/src/assets/images/identification_robot_mascot_1796152916359.jpg"
                    alt="Informatique collège"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                  />
                ) : (
                  <div className="text-center p-5 flex flex-col items-center justify-center">
                    <Monitor className="w-10 h-10 text-blue-600 mb-2" aria-hidden="true" />
                    <p className="robotix-logo-brand font-bold text-blue-700">
                      Informatique collège
                    </p>
                  </div>
                )}
              </div>

              {/* Rubriques avec icônes cohérentes et animations légères */}
              <div className="grid grid-cols-3 gap-2.5 pt-4 border-t border-slate-100">
                <div className="rounded-2xl bg-slate-50/80 border border-slate-100 p-2.5 sm:p-3 text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xs animate-card-enter animate-delay-1">
                  <span className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 inline-flex items-center justify-center mx-auto mb-1.5">
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <p className="text-[11px] sm:text-xs font-bold text-slate-700 leading-snug">
                    {stripLeadingEmoji(t.idFeatureLevels)}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50/80 border border-slate-100 p-2.5 sm:p-3 text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xs animate-card-enter animate-delay-2">
                  <span className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 inline-flex items-center justify-center mx-auto mb-1.5">
                    <Award className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <p className="text-[11px] sm:text-xs font-bold text-slate-700 leading-snug">
                    {stripLeadingEmoji(t.idFeatureBadges)}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50/80 border border-slate-100 p-2.5 sm:p-3 text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xs animate-card-enter animate-delay-3">
                  <span className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 inline-flex items-center justify-center mx-auto mb-1.5">
                    <Wrench className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <p className="text-[11px] sm:text-xs font-bold text-slate-700 leading-snug">
                    {stripLeadingEmoji(t.idFeatureAteliers)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Colonne droite : Formulaire d'identification ou état d'attente */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col justify-start animate-card-enter animate-delay-2">
            {pendingRequest ? (
              <div className="text-center py-8 px-4 max-w-md mx-auto my-auto">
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
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-3">
                  {t.idPendingTitle}
                </h2>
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
                <div className="mb-5">
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                    {t.idFormTitle}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">{t.idFormSubtitle}</p>
                </div>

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
                        onClick={onOpenProfModal}
                        className="underline font-bold hover:text-blue-950"
                      >
                        {t.modeProf}
                      </button>{' '}
                      pour te connecter avec Google, créer ton École et choisir ton Code École secret (ex : INFO-FEZ-2026).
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
                  {/* Code École */}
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

                  {/* Nom & Prénom en français (TOUJOURS obligatoires, en rouge avec *, MAJUSCULES automatiques) */}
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

                  {/* Classe et Groupe */}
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

                  {/* Choix OBLIGATOIRE : Option 1 (Avatar parmi 2) OU Option 2 (Photo Caméra / Galerie compressée) */}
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
                    <div className="rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50/60 to-white border border-emerald-200 p-5">
                      <div className="mb-4">
                        <h3 className="font-display text-xl font-extrabold flex items-center gap-2">
                          <span aria-hidden="true">🔓</span>
                          <span className="bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 bg-clip-text text-transparent">
                            {t.idQuickLoginTitle}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-600 mt-1">{t.idQuickLoginSubtitle}</p>
                      </div>

                      {connexionError && (
                        <div
                          role="alert"
                          className="mb-4 rounded-xl bg-red-50 border border-red-300 px-4 py-3 text-sm font-bold text-red-600"
                        >
                          ⚠️ {connexionError}
                        </div>
                      )}

                      <form onSubmit={handleConnexion} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label
                              htmlFor="connexion-nom"
                              className="block text-sm font-semibold text-slate-700 mb-1.5"
                            >
                              {t.idQuickLoginLastName}
                            </label>
                            <input
                              id="connexion-nom"
                              type="text"
                              value={loginNom}
                              onChange={(e) => {
                                setLoginNom(e.target.value);
                                if (connexionError) setConnexionError(null);
                              }}
                              placeholder="El Amrani"
                              className="w-full px-4 py-2.5 rounded-xl border border-emerald-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-slate-900"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="connexion-prenom"
                              className="block text-sm font-semibold text-slate-700 mb-1.5"
                            >
                              {t.idFirstNameLabel}
                            </label>
                            <input
                              id="connexion-prenom"
                              type="text"
                              value={loginPrenom}
                              onChange={(e) => {
                                setLoginPrenom(e.target.value);
                                if (connexionError) setConnexionError(null);
                              }}
                              placeholder="Youssef"
                              className="w-full px-4 py-2.5 rounded-xl border border-emerald-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-slate-900"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={connecting}
                          className="w-full py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-base transition-colors flex items-center justify-center gap-2 shadow-sm"
                        >
                          <LogIn className="w-5 h-5" aria-hidden="true" />
                          <span>{connecting ? t.idQuickLoginChecking : t.idQuickLoginBtn}</span>
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
