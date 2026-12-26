import { useEffect, useRef, useState } from 'react';
import {
  Check,
  X,
  Eye,
  Star,
  Trash2,
  School as SchoolIcon,
  Users,
  Clock,
  Wrench,
  LogOut,
  Save,
  ClipboardList,
  ClipboardCheck,
  Download,
  FileText,
  Copy,
  RefreshCw,
  MessageSquare,
  Search,
  Printer,
  Plus,
  Pencil,
  Lock,
  Bot,
  RotateCcw,
  Trophy,
  Gamepad2,
} from 'lucide-react';
import type {
  Atelier,
  CustomGameActivityRecord,
  ExerciseTeacherAppreciation,
  GameResultRecord,
  GroupeClasse,
  Lesson,
  NiveauClasse,
  ParentAccount,
  RechercheWorkStatus,
  Result,
  School,
  ScratchProject,
  Student,
  StudentExerciseSubmission,
  StudentRechercheWork,
  StudentRequest,
} from '../types';
import { ProfGamesManagementSection } from './ProfGamesManagementSection';
import { PrintSecretCodesModal } from './PrintSecretCodesModal';
import { GAME_CATEGORIES } from '../utils/gamesSessionLogic';
import {
  DEFAULT_GAME_UNLOCK_THRESHOLDS,
  MAX_GAME_UNLOCK_XP,
  MIN_GAME_UNLOCK_XP,
  sanitizeGameUnlockThresholds,
  validateGameUnlockThresholds,
} from '../utils/gamesUnlockLogic';
import {
  CLASSES,
  GROUPES,
  buildParentShareMessage,
  computeDashboardStats,
  evaluateStudentBadges,
  filterExerciseSubmissionsForProf,
  filterRecherchesForProf,
  filterResultsForProf,
  filterValidatedStudentsForProf,
  formatProfStudentNames,
  formatShortDate,
  getRobotixLevel,
  resolveExerciseAppreciation,
  splitExerciseSubmissionsByValidation,
  validateProfExerciseReviewInput,
} from '../utils/robotixLogic';
import { computeOfficialXpBreakdown } from '../utils/xpLogic';
import {
  downloadStudentRecherchePdf,
  extractDocxTextFromBase64,
  triggerExerciseSubmissionDownload,
} from '../utils/mediaAndPdf';
import { StudentAvatar } from './StudentAvatar';
import { useLanguage } from '../context/LanguageContext';
import { formatLevelForLang, formatTargetGroupForLang } from '../utils/i18n';
import {
  computeStudentQuotaState,
  DEFAULT_AI_DAILY_QUOTA,
  formatQuotaLastUsedDate,
  MAX_AI_DAILY_QUOTA,
  MIN_AI_DAILY_QUOTA,
  sanitizeDailyQuotaLimit,
} from '../utils/assistantQuota';

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return true;
  } catch {
    return false;
  }
}

interface ProfDashboardViewProps {
  schools: School[];
  requests: StudentRequest[];
  students: Student[];
  parents: ParentAccount[];
  lessons: Lesson[];
  results: Result[];
  ateliers: Atelier[];
  exerciseSubmissions: StudentExerciseSubmission[];
  recherches: StudentRechercheWork[];
  scratchProjects?: ScratchProject[];
  onSaveSchool: (nomEcole: string, codeEcole: string, existingId?: string) => Promise<void>;
  onAcceptRequest: (req: StudentRequest) => Promise<void>;
  onRefuseRequest: (reqId: string) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onRegenerateStudentCode: (student: Student) => Promise<string>;
  onPublishAtelier: (atelier: Atelier) => Promise<void>;
  onDeleteAtelier: (atelierId: string) => Promise<void>;
  onToggleProjetSemaine: (atelier: Atelier) => Promise<void>;
  onDeleteExerciseSubmission: (submissionId: string) => Promise<void>;
  onValidateExerciseSubmission: (
    submissionId: string,
    statutValidation: 'valide' | 'non_valide',
    options?: {
      appreciationProf?: 'bravo' | 'a_refaire';
      remarqueProf?: string;
    }
  ) => Promise<void>;
  onValidateRechercheWork: (workId: string, statut: RechercheWorkStatus) => Promise<void>;
  onDeleteRechercheWork: (workId: string) => Promise<void>;
  onAddResult?: (params: {
    student: Student;
    lessonId?: string;
    titre: string;
    type: 'exercice' | 'evaluation';
    scoreSur20: number;
    date?: string;
  }) => Promise<void>;
  onUpdateResult?: (params: {
    resultId: string;
    studentId: string;
    scoreSur20: number;
    type?: 'exercice' | 'evaluation';
    titre?: string;
  }) => Promise<void>;
  onDeleteResult: (resultId: string) => Promise<void>;
  onValidateScratchProject?: (
    projectId: string,
    statut: 'valide' | 'refuse',
    commentaireProf?: string
  ) => Promise<void>;
  onDeleteScratchProject?: (projectId: string) => Promise<void>;
  onUpdateSchoolAssistantLimit?: (dailyLimit: number, schoolId?: string) => Promise<void>;
  onUpdateSchoolGameThresholds?: (
    thresholds: Record<string, number | string>,
    schoolId?: string
  ) => Promise<void>;
  onUpdateSchoolGameCategoryStatuses?: (
    statuses: Record<string, 'open' | 'locked'>,
    schoolId?: string
  ) => Promise<void>;
  onUpdateStudentAiQuota?: (
    studentId: string,
    params: { aiQuotaLimit?: number | null; resetToday?: boolean }
  ) => Promise<void>;
  gameResults?: GameResultRecord[];
  customGameActivities?: CustomGameActivityRecord[];
  onSaveCustomGameActivity?: (activity: CustomGameActivityRecord) => Promise<void>;
  onDeleteCustomGameActivity?: (activityId: string) => Promise<void>;
  onResetStudentGameProgress?: (
    studentId: string
  ) => Promise<{ ok: boolean; deletedCount: number; viaServer: boolean }>;
  onDeleteAllGameHistory?: () => Promise<{
    ok: boolean;
    deletedCount: number;
    viaServer: boolean;
  }>;
  profEmail: string | null;
  onLogoutProf: () => Promise<void> | void;
}

type ProfSection =
  | 'dashboard'
  | 'results'
  | 'recherches'
  | 'requests'
  | 'ateliers'
  | 'exercices'
  | 'games'
  | 'ai-quotas'
  | 'settings';

export function ProfDashboardView({
  schools,
  requests,
  students,
  parents,
  lessons,
  results,
  ateliers,
  exerciseSubmissions,
  recherches,
  scratchProjects = [],
  gameResults = [],
  customGameActivities = [],
  onSaveSchool,
  onAcceptRequest,
  onRefuseRequest,
  onDeleteStudent,
  onRegenerateStudentCode,
  onPublishAtelier,
  onDeleteAtelier,
  onToggleProjetSemaine,
  onDeleteExerciseSubmission,
  onValidateExerciseSubmission,
  onValidateRechercheWork,
  onDeleteRechercheWork,
  onAddResult,
  onUpdateResult,
  onDeleteResult,
  onValidateScratchProject,
  onDeleteScratchProject,
  onUpdateSchoolAssistantLimit,
  onUpdateSchoolGameThresholds,
  onUpdateSchoolGameCategoryStatuses,
  onUpdateStudentAiQuota,
  onSaveCustomGameActivity,
  onDeleteCustomGameActivity,
  onResetStudentGameProgress,
  onDeleteAllGameHistory,
  profEmail,
  onLogoutProf,
}: ProfDashboardViewProps) {
  const { lang, t } = useLanguage();
  const [section, setSection] = useState<ProfSection>(
    schools.length === 0 ? 'settings' : requests.length > 0 ? 'requests' : 'dashboard'
  );
  const [studentSearch, setStudentSearch] = useState('');
  const [filterClasse, setFilterClasse] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [filterGroupe, setFilterGroupe] = useState<'Tous' | GroupeClasse>('Tous');
  const [resultFilterType, setResultFilterType] = useState<'tous' | 'evaluation' | 'exercice'>(
    'tous'
  );
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showPrintCodesModal, setShowPrintCodesModal] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState(false);
  const [resultToDelete, setResultToDelete] = useState<Result | null>(null);
  const [deletingResult, setDeletingResult] = useState(false);
  const [showAddResultForm, setShowAddResultForm] = useState(false);
  const [newResultStudentId, setNewResultStudentId] = useState('');
  const [newResultTitle, setNewResultTitle] = useState('');
  const [newResultType, setNewResultType] = useState<'exercice' | 'evaluation'>('exercice');
  const [newResultScore, setNewResultScore] = useState('20');
  const [savingNewResult, setSavingNewResult] = useState(false);
  const [editingResult, setEditingResult] = useState<Result | null>(null);
  const [editResultTitle, setEditResultTitle] = useState('');
  const [editResultType, setEditResultType] = useState<'exercice' | 'evaluation'>('exercice');
  const [editResultScore, setEditResultScore] = useState('20');
  const [savingEditResult, setSavingEditResult] = useState(false);
  const [validatingScratchId, setValidatingScratchId] = useState<string | null>(null);
  const [rechercheToDelete, setRechercheToDelete] = useState<StudentRechercheWork | null>(null);
  const [deletingRecherche, setDeletingRecherche] = useState(false);
  const [validatingSubId, setValidatingSubId] = useState<string | null>(null);
  const [subAppreciationDrafts, setSubAppreciationDrafts] = useState<
    Record<string, ExerciseTeacherAppreciation>
  >({});
  const [subRemarkDrafts, setSubRemarkDrafts] = useState<Record<string, string>>({});
  const [subValidationErrors, setSubValidationErrors] = useState<Record<string, string>>({});
  const [subValidationSavedId, setSubValidationSavedId] = useState<string | null>(null);
  const [validatingRechercheId, setValidatingRechercheId] = useState<string | null>(null);
  const [openingPdfId, setOpeningPdfId] = useState<string | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{
    title: string;
    fileName: string;
    blobUrl: string;
  } | null>(null);
  const pdfIframeRef = useRef<HTMLIFrameElement | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [regenBusyId, setRegenBusyId] = useState<string | null>(null);

  // Paramètres École
  const currentSchool = schools[0] ?? null;
  const [nomEcole, setNomEcole] = useState(currentSchool?.nomEcole ?? '');
  const [codeEcole, setCodeEcole] = useState(currentSchool?.codeEcole ?? '');
  const [savingSchool, setSavingSchool] = useState(false);
  const [schoolMsg, setSchoolMsg] = useState<string | null>(null);
  const [schoolAiDailyLimitInput, setSchoolAiDailyLimitInput] = useState(
    String(currentSchool?.assistantDailyLimit ?? DEFAULT_AI_DAILY_QUOTA)
  );
  const [savingAiLimit, setSavingAiLimit] = useState(false);
  const [aiLimitFeedback, setAiLimitFeedback] = useState<string | null>(null);
  const [gameThresholdDrafts, setGameThresholdDrafts] = useState<Record<string, string>>(() => {
    const initial = sanitizeGameUnlockThresholds(currentSchool?.gameUnlockThresholds);
    return Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  });
  const [savingGameThresholds, setSavingGameThresholds] = useState(false);
  const [gameThresholdsFeedback, setGameThresholdsFeedback] = useState<string | null>(null);
  const [studentLimitDrafts, setStudentLimitDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    const synced = sanitizeGameUnlockThresholds(currentSchool?.gameUnlockThresholds);
    setGameThresholdDrafts(
      Object.fromEntries(Object.entries(synced).map(([k, v]) => [k, String(v)]))
    );
  }, [currentSchool?.gameUnlockThresholds]);
  const [aiStudentBusyId, setAiStudentBusyId] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const runProfAction = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Impossible d'effectuer cette opération dans Firestore."
      );
    }
  };

  const triggerCopy = async (key: string, text: string) => {
    await copyToClipboard(text);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2200);
  };

  const getLinkedParentName = (st: Student): string | null => {
    if (st.parentNom && st.parentNom.trim()) return st.parentNom.trim();
    const linked = parents.find((p) => p.eleveId === st.id || (st.parentId && p.id === st.parentId));
    return linked?.nom?.trim() || null;
  };

  useEffect(() => {
    if (currentSchool) {
      setNomEcole(currentSchool.nomEcole);
      setCodeEcole(currentSchool.codeEcole);
      setSchoolAiDailyLimitInput(
        String(currentSchool.assistantDailyLimit ?? DEFAULT_AI_DAILY_QUOTA)
      );
    }
  }, [
    currentSchool?.id,
    currentSchool?.nomEcole,
    currentSchool?.codeEcole,
    currentSchool?.assistantDailyLimit,
  ]);

  useEffect(() => {
    return () => {
      if (pdfPreview?.blobUrl) {
        URL.revokeObjectURL(pdfPreview.blobUrl);
      }
    };
  }, [pdfPreview]);

  const closePdfPreview = () => {
    setPdfPreview((prev) => {
      if (prev?.blobUrl) {
        URL.revokeObjectURL(prev.blobUrl);
      }
      return null;
    });
  };

  const stats = computeDashboardStats(students, ateliers, results);
  const pendingAteliers = ateliers.filter((a) => a.statut === 'en_attente');
  const publishedAteliers = ateliers.filter((a) => a.statut === 'publie');
  const pendingScratchProjects = scratchProjects.filter((p) => p.statut === 'en_attente');

  const filteredStudents = filterValidatedStudentsForProf(students, {
    searchQuery: studentSearch,
    classe: filterClasse,
    groupe: filterGroupe,
  });
  const hasActiveStudentFilter =
    Boolean(studentSearch.trim()) || filterClasse !== 'Toutes' || filterGroupe !== 'Tous';

  const handleResetStudentFilters = () => {
    setStudentSearch('');
    setFilterClasse('Toutes');
    setFilterGroupe('Tous');
  };

  const filteredResults = filterResultsForProf(
    results,
    students,
    filterClasse,
    filterGroupe,
    resultFilterType
  );
  const filteredResultsAverage =
    filteredResults.length > 0
      ? Math.round(
          (filteredResults.reduce((acc, r) => acc + (Number(r.score) || 0), 0) /
            filteredResults.length) *
            10
        ) / 10
      : 0;

  const filteredExerciseSubmissions = filterExerciseSubmissionsForProf(
    exerciseSubmissions,
    currentSchool?.codeEcole,
    filterClasse,
    filterGroupe
  );
  const { pending: pendingExerciseSubmissions } =
    splitExerciseSubmissionsByValidation(exerciseSubmissions);
  const {
    pending: pendingFilteredExerciseSubmissions,
    reviewed: reviewedFilteredExerciseSubmissions,
  } = splitExerciseSubmissionsByValidation(filteredExerciseSubmissions);

  const filteredRecherches = filterRecherchesForProf(
    recherches,
    currentSchool?.codeEcole,
    filterClasse,
    filterGroupe
  );

  const renderExerciseSubmissionCard = (sub: StudentExerciseSubmission) => {
    const matchedStudent = students.find((s) => s.id === sub.studentId);
    const isBusy = validatingSubId === sub.id;
    const savedAppreciation = resolveExerciseAppreciation(sub);
    const selectedAppreciation: ExerciseTeacherAppreciation =
      sub.id in subAppreciationDrafts ? subAppreciationDrafts[sub.id] : savedAppreciation ?? '';
    const draftRemark =
      sub.id in subRemarkDrafts ? subRemarkDrafts[sub.id] : sub.remarqueProf ?? '';
    const validationErr = subValidationErrors[sub.id] || '';
    const justSaved = subValidationSavedId === sub.id;

    const handleSelectAppreciation = (choice: 'bravo' | 'a_refaire') => {
      setSubAppreciationDrafts((prev) => ({ ...prev, [sub.id]: choice }));
      setSubValidationErrors((prev) => {
        if (!prev[sub.id]) return prev;
        const next = { ...prev };
        delete next[sub.id];
        return next;
      });
    };

    const handleValidateClick = async () => {
      const checked = validateProfExerciseReviewInput({
        appreciation: selectedAppreciation,
        remarqueProf: draftRemark,
      });
      if (!checked.ok) {
        setSubValidationErrors((prev) => ({ ...prev, [sub.id]: checked.error }));
        return;
      }
      setSubValidationErrors((prev) => {
        const next = { ...prev };
        delete next[sub.id];
        return next;
      });
      setValidatingSubId(sub.id);
      try {
        await runProfAction(() =>
          onValidateExerciseSubmission(sub.id, checked.statutValidation, {
            appreciationProf: checked.appreciationProf,
            remarqueProf: checked.remarqueProf,
          })
        );
        setSubValidationSavedId(sub.id);
        window.setTimeout(() => {
          setSubValidationSavedId((prev) => (prev === sub.id ? null : prev));
        }, 2500);
      } finally {
        setValidatingSubId(null);
      }
    };

    return (
      <div
        key={sub.id}
        data-testid={`prof-exercise-submission-${sub.id}`}
        className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex items-start gap-3">
            <StudentAvatar
              avatar={matchedStudent?.avatar ?? 'garcon'}
              photoUrl={matchedStudent?.photo_URL}
              alt={`${sub.elevePrenom} ${sub.eleveNom}`}
              sizeClass="w-9 h-9"
              textClass="text-lg"
              roundedClass="rounded-xl"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase border ${
                    sub.natureFichier === 'word'
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : sub.natureFichier === 'image'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {sub.natureFichier}
                </span>
                <span className="font-bold text-slate-900 text-sm">
                  {sub.elevePrenom} {sub.eleveNom}
                </span>
                <span className="text-xs text-slate-600">
                  ({formatLevelForLang(sub.classe, lang)} · {sub.groupe})
                </span>
                <span className="text-xs font-semibold text-indigo-700">
                  · {sub.lessonTitre}
                </span>
                {savedAppreciation === 'bravo' ? (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold">
                    Bravo ✅
                  </span>
                ) : savedAppreciation === 'a_refaire' ? (
                  <span className="px-2 py-0.5 rounded-md bg-orange-50 border border-orange-300 text-orange-800 text-[11px] font-extrabold">
                    À refaire 🔁
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                    ⏳ En attente
                  </span>
                )}
              </div>
              <p className="text-xs font-mono text-slate-600 break-all">
                {sub.fichier_nom} · {sub.fichier_taille_ko} Ko · {formatShortDate(sub.dateEnvoi)}
              </p>
              {sub.commentaireEleve && (
                <p className="text-xs text-slate-700">💬 {sub.commentaireEleve}</p>
              )}
              {sub.remarqueProf?.trim() && (
                <p className="text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl px-2.5 py-1 inline-block">
                  📝 Remarque prof : {sub.remarqueProf}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleSelectAppreciation('bravo')}
              aria-pressed={selectedAppreciation === 'bravo'}
              data-testid={`prof-ex-bravo-${sub.id}`}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 transition-all whitespace-nowrap border ${
                selectedAppreciation === 'bravo'
                  ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-200 shadow-xs'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
              } disabled:opacity-60`}
            >
              <span>Bravo ✅</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleSelectAppreciation('a_refaire')}
              aria-pressed={selectedAppreciation === 'a_refaire'}
              data-testid={`prof-ex-arefaire-${sub.id}`}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 transition-all whitespace-nowrap border ${
                selectedAppreciation === 'a_refaire'
                  ? 'bg-orange-600 text-white border-orange-600 ring-2 ring-orange-200 shadow-xs'
                  : 'bg-orange-50 hover:bg-orange-100 text-orange-800 border-orange-300'
              } disabled:opacity-60`}
            >
              <span>À refaire 🔁</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleValidateClick()}
              data-testid={`prof-ex-valider-${sub.id}`}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 transition-colors whitespace-nowrap border shadow-xs ${
                selectedAppreciation === 'bravo'
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
                  : selectedAppreciation === 'a_refaire'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600'
                    : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600'
              } disabled:opacity-60`}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isBusy ? 'Enregistrement…' : 'Valider'}</span>
            </button>
            <button
              type="button"
              onClick={() => triggerExerciseSubmissionDownload(sub.fichier_data, sub.fichier_nom)}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.exDownloadFileBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => runProfAction(() => onDeleteExerciseSubmission(sub.id))}
              className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.lessonsDeleteBtn}</span>
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200/80 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label
              htmlFor={`prof-ex-remark-${sub.id}`}
              className="text-[11px] font-extrabold text-slate-700 shrink-0"
            >
              Remarque du professeur :
            </label>
            <input
              id={`prof-ex-remark-${sub.id}`}
              type="text"
              maxLength={600}
              value={draftRemark}
              onChange={(e) =>
                setSubRemarkDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
              }
              placeholder="Ex : Très bon travail ! / À refaire : vérifie la mise en forme."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white focus:border-blue-500 outline-none text-xs text-slate-900"
            />
          </div>

          {validationErr && (
            <p
              role="alert"
              data-testid={`prof-ex-error-${sub.id}`}
              className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5"
            >
              ⚠️ {validationErr}
            </p>
          )}
          {justSaved && !validationErr && (
            <p
              role="status"
              className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5"
            >
              ✅ Validation enregistrée et envoyée dans le profil de l&apos;élève.
            </p>
          )}
        </div>
      </div>
    );
  };

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setSchoolMsg(null);
    if (!nomEcole.trim() || !codeEcole.trim()) {
      setSchoolMsg('⚠️ Remplis le nom de l’école et le Code École secret.');
      return;
    }
    setSavingSchool(true);
    try {
      await onSaveSchool(nomEcole.trim(), codeEcole.trim(), currentSchool?.id);
      setSchoolMsg('✅ École et Code École sauvegardés dans Firestore en temps réel !');
    } catch (err) {
      setSchoolMsg(
        `⚠️ ${
          err instanceof Error
            ? err.message
            : 'Impossible d’enregistrer dans Firestore. Vérifie les règles Firebase.'
        }`
      );
    } finally {
      setSavingSchool(false);
    }
  };

  if (!profEmail) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-3">
        <h1 className="font-display text-xl font-extrabold text-slate-900">
          Accès réservé au professeur
        </h1>
        <p className="text-sm text-slate-600">
          Connecte-toi avec ton email professeur et ton mot de passe pour accéder au tableau de bord.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* En-tête Espace Professeur */}
      <div className="bg-white rounded-3xl border border-amber-300 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-amber-700 mb-1">
            🔐 Mode Professeur actif · Synchronisation Firestore temps réel
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Tableau de bord Professeur 🎓
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {currentSchool
              ? `École : ${currentSchool.nomEcole} · Code École : ${currentSchool.codeEcole}`
              : 'Configure ton École dans « Paramètres École » pour commencer.'}
          </p>
          {profEmail && (
            <p className="text-xs font-bold text-slate-700 mt-1.5">
              👤 Connecté en tant que professeur :{' '}
              <span className="font-mono text-blue-700">{profEmail}</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void onLogoutProf()}
          className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Déconnexion</span>
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-center justify-between gap-3 text-sm font-bold text-rose-700"
        >
          <span>⚠️ {actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Fermer le message d'erreur"
            className="p-1 rounded-lg hover:bg-rose-100 text-rose-700 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Statistiques temps réel (4 colonnes) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Total Élèves validés</p>
          <p className="font-display text-3xl font-extrabold text-blue-600 tabular-nums mt-1">
            {stats.totalEleves}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Total Ateliers publiés</p>
          <p className="font-display text-3xl font-extrabold text-emerald-600 tabular-nums mt-1">
            {stats.totalAteliersPublies}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Moyenne des scores</p>
          <p className="font-display text-3xl font-extrabold text-slate-900 tabular-nums mt-1">
            {stats.moyenneScores} <span className="text-base font-semibold text-slate-400">/20</span>
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Validations en attente</p>
          <p className="font-display text-3xl font-extrabold text-amber-600 tabular-nums mt-1">
            {requests.length +
              pendingAteliers.length +
              pendingExerciseSubmissions.length +
              pendingScratchProjects.length}
          </p>
        </div>
      </div>

      {/* Sous-navigation Espace Prof */}
      <div
        role="tablist"
        aria-label="Sections Mode Prof"
        className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-2xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={section === 'dashboard'}
          onClick={() => setSection('dashboard')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'dashboard'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>Élèves ({students.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'results'}
          onClick={() => setSection('results')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'results'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="w-4 h-4" aria-hidden="true" />
          <span>Résultats ({results.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          data-testid="prof-tab-recherches"
          aria-selected={section === 'recherches'}
          onClick={() => setSection('recherches')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'recherches'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Search className="w-4 h-4" aria-hidden="true" />
          <span>Recherche de leçon ({recherches.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'requests'}
          onClick={() => setSection('requests')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'requests'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Clock className="w-4 h-4" aria-hidden="true" />
          <span>Demandes en attente ({requests.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'ateliers'}
          onClick={() => setSection('ateliers')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'ateliers'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Wrench className="w-4 h-4" aria-hidden="true" />
          <span>
            Ateliers &amp; Scratch ({pendingAteliers.length + pendingScratchProjects.length})
          </span>
        </button>
        <button
          type="button"
          role="tab"
          data-testid="prof-tab-exercices"
          aria-selected={section === 'exercices'}
          onClick={() => setSection('exercices')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'exercices'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
          <span>Exercices à valider ({pendingExerciseSubmissions.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          data-testid="prof-tab-games"
          aria-selected={section === 'games'}
          onClick={() => setSection('games')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'games'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Gamepad2 className="w-4 h-4" aria-hidden="true" />
          <span>Jeux et défis ({gameResults.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          data-testid="prof-tab-ai-quotas"
          aria-selected={section === 'ai-quotas'}
          onClick={() => setSection('ai-quotas')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'ai-quotas'
              ? 'bg-violet-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Bot className="w-4 h-4" aria-hidden="true" />
          <span>Assistant IA</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'settings'}
          onClick={() => setSection('settings')}
          className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
            section === 'settings'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <SchoolIcon className="w-4 h-4" aria-hidden="true" />
          <span>Paramètres École</span>
        </button>
      </div>

      {/* SECTION 1 : LISTE DES ÉLÈVES VALIDÉS PAR CLASSE ET GROUPE */}
      {section === 'dashboard' && (
        <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                {t.profValidatedStudentsTitle}
              </h2>
              <span
                data-testid="validated-students-count"
                className="inline-flex items-center px-3 py-1 rounded-xl bg-blue-50 border border-blue-200 text-xs font-extrabold text-blue-700"
              >
                {hasActiveStudentFilter
                  ? `${t.profFoundCount(filteredStudents.length)} · ${t.profValidatedCount(students.length)}`
                  : t.profValidatedCount(students.length)}
              </span>
            </div>
            <button
              type="button"
              data-testid="print-secret-codes-btn"
              onClick={() => setShowPrintCodesModal(true)}
              disabled={students.length === 0}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Imprimer les codes secrets</span>
            </button>
          </div>

          {/* Barre de recherche instantanée + filtre par classe [ Tous ] [ 1APIC ] [ 2APIC ] [ 3APIC ] + groupe + bouton Effacer */}
          <div
            data-testid="validated-students-filter-bar"
            className="space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder={t.profSearchStudentPlaceholder}
                  aria-label={t.profSearchStudentPlaceholder}
                  className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm font-medium text-slate-900"
                />
              </div>

              <select
                aria-label={t.profAllGroups}
                value={filterGroupe}
                onChange={(e) => setFilterGroupe(e.target.value as 'Tous' | GroupeClasse)}
                className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-xs sm:text-sm font-bold text-slate-800"
              >
                <option value="Tous">{t.profAllGroups}</option>
                {GROUPES.map((g) => (
                  <option key={g} value={g}>
                    {formatTargetGroupForLang(g === 'Groupe A' ? 'A' : 'B', lang)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleResetStudentFilters}
                disabled={!hasActiveStudentFilter}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-45 disabled:hover:bg-white text-xs sm:text-sm font-bold text-slate-700 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>{t.profClearFilterBtn}</span>
              </button>
            </div>

            <div
              role="group"
              aria-label={t.lessonsViewByClass}
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                aria-pressed={filterClasse === 'Toutes'}
                onClick={() => setFilterClasse('Toutes')}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors whitespace-nowrap ${
                  filterClasse === 'Toutes'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                }`}
              >
                {t.profAllClasses}
              </button>
              {CLASSES.map((c) => {
                const active = filterClasse === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilterClasse(c)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {formatLevelForLang(c, lang)}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <div
              role="status"
              className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center space-y-2"
            >
              <p className="text-sm font-bold text-slate-700">
                {students.length === 0 ? t.profNoStudentsYet : t.profNoStudentFound}
              </p>
              {hasActiveStudentFilter && (
                <button
                  type="button"
                  onClick={handleResetStudentFilters}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
                >
                  {t.profClearFilterBtn}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                    <th className="py-3 pe-3 text-start">Photo</th>
                    <th className="py-3 px-3 text-start">Prénom</th>
                    <th className="py-3 px-3 text-start">Classe</th>
                    <th className="py-3 px-3 text-start">Groupe</th>
                    <th className="py-3 px-3 text-start">Code Élève</th>
                    <th className="py-3 px-3 text-start">Parent lié</th>
                    <th className="py-3 ps-3 text-end">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((st) => {
                    const linkedParentName = getLinkedParentName(st);
                    const codeCopied = copiedKey === `code-${st.id}`;
                    const msgCopied = copiedKey === `msg-${st.id}`;
                    const isRegenerating = regenBusyId === st.id;
                    const { frenchFullName, arabicFullName } = formatProfStudentNames(st);
                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70 align-middle">
                        <td className="py-3.5 pe-3">
                          <StudentAvatar
                            avatar={st.avatar}
                            photoUrl={st.photo_URL}
                            alt={frenchFullName}
                            sizeClass="w-10 h-10"
                            textClass="text-2xl"
                            roundedClass="rounded-xl"
                          />
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                            <span dir="ltr" className="tracking-wide">
                              {frenchFullName}
                            </span>
                            {arabicFullName && (
                              <span dir="rtl" className="text-xs font-semibold text-slate-500">
                                ({arabicFullName})
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {formatLevelForLang(st.classe, lang)} ·{' '}
                            {computeOfficialXpBreakdown({
                              studentId: st.id,
                              results,
                              xpActivities: st.xpActivities,
                            }).totalXp}{' '}
                            XP
                            {st.derniereActivite ? ` · ${formatShortDate(st.derniereActivite)}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                          {formatLevelForLang(st.classe, lang)}
                        </td>
                        <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">
                          {st.groupe}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {st.codeEleve ? (
                            <div className="inline-flex items-center gap-2">
                              <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 font-mono text-sm sm:text-base font-extrabold text-amber-950 tracking-wider">
                                {st.codeEleve}
                              </span>
                              <button
                                type="button"
                                onClick={() => triggerCopy(`code-${st.id}`, st.codeEleve!)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors ${
                                  codeCopied
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                }`}
                              >
                                {codeCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Copié</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Copier</span>
                                  </>
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs italic text-slate-400">
                              À générer (prochaine connexion)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {linkedParentName ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                              <span aria-hidden="true">👨‍👩‍👧</span>
                              <span>{linkedParentName}</span>
                            </span>
                          ) : (
                            <span className="text-xs italic text-slate-400">Pas encore lié</span>
                          )}
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {st.codeEleve && (
                              <button
                                type="button"
                                onClick={() =>
                                  triggerCopy(
                                    `msg-${st.id}`,
                                    buildParentShareMessage(st.prenom, st.codeEleve!)
                                  )
                                }
                                title="Copier le message prêt à envoyer au parent"
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                                  msgCopied
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
                                }`}
                              >
                                {msgCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Message copié</span>
                                  </>
                                ) : (
                                  <>
                                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Copier le message pour le parent</span>
                                  </>
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isRegenerating}
                              onClick={async () => {
                                setRegenBusyId(st.id);
                                try {
                                  await runProfAction(() => onRegenerateStudentCode(st));
                                } finally {
                                  setRegenBusyId(null);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 border border-amber-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`}
                                aria-hidden="true"
                              />
                              <span>
                                {st.codeEleve ? 'Réinitialiser code' : 'Générer le code'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedStudent(st)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-bold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Détail</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setStudentToDelete(st)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <span>🗑️ Supprimer</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* SECTION 1B : RÉSULTATS DES ÉVALUATIONS ET EXERCICES FILTRÉS PAR CLASSE ET GROUPE */}
      {section === 'results' && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                📊 Résultats des Évaluations &amp; Exercices
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {filteredResults.length}{' '}
                {filteredResults.length > 1 ? 'résultats affichés' : 'résultat affiché'} · Moyenne
                du filtre : <strong className="font-mono text-blue-600">{filteredResultsAverage}/20</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {onAddResult && students.length > 0 && (
                <button
                  type="button"
                  data-testid="prof-add-result-toggle"
                  onClick={() => {
                    if (!newResultStudentId && students[0]) {
                      setNewResultStudentId(students[0].id);
                    }
                    setShowAddResultForm((prev) => !prev);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ajouter une note</span>
                </button>
              )}
              <div
                role="group"
                aria-label="Filtrer les résultats par classe"
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  aria-pressed={filterClasse === 'Toutes'}
                  onClick={() => setFilterClasse('Toutes')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                    filterClasse === 'Toutes'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  {t.profAllClasses}
                </button>
                {CLASSES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={filterClasse === c}
                    onClick={() => setFilterClasse(c)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                      filterClasse === c
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {formatLevelForLang(c, lang)}
                  </button>
                ))}
              </div>
              <select
                aria-label="Filtrer les résultats par groupe"
                value={filterGroupe}
                onChange={(e) => setFilterGroupe(e.target.value as 'Tous' | GroupeClasse)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
              >
                <option value="Tous">Tous les groupes</option>
                {GROUPES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrer par type d'activité"
                value={resultFilterType}
                onChange={(e) =>
                  setResultFilterType(e.target.value as 'tous' | 'evaluation' | 'exercice')
                }
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
              >
                <option value="tous">Tous types</option>
                <option value="evaluation">Évaluations uniquement</option>
                <option value="exercice">Exercices uniquement</option>
              </select>
            </div>
          </div>

          {showAddResultForm && onAddResult && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const targetStudent = students.find((s) => s.id === newResultStudentId);
                const parsedScore = Number(newResultScore);
                if (!targetStudent || !Number.isFinite(parsedScore)) return;
                setSavingNewResult(true);
                try {
                  await runProfAction(async () => {
                    await onAddResult({
                      student: targetStudent,
                      titre: newResultTitle.trim() || 'Évaluation',
                      type: newResultType,
                      scoreSur20: parsedScore,
                    });
                    setNewResultTitle('');
                    setNewResultScore('20');
                    setShowAddResultForm(false);
                  });
                } finally {
                  setSavingNewResult(false);
                }
              }}
              className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label htmlFor="prof-add-note-student" className="block text-xs font-bold text-slate-700 mb-1">
                  Élève
                </label>
                <select
                  id="prof-add-note-student"
                  required
                  value={newResultStudentId}
                  onChange={(e) => setNewResultStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                >
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.prenom} {st.nom} ({st.classe})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prof-add-note-title" className="block text-xs font-bold text-slate-700 mb-1">
                  Titre (leçon / activité)
                </label>
                <input
                  id="prof-add-note-title"
                  type="text"
                  required
                  value={newResultTitle}
                  onChange={(e) => setNewResultTitle(e.target.value)}
                  placeholder="Ex : Introduction de Scratch"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                />
              </div>
              <div>
                <label htmlFor="prof-add-note-type" className="block text-xs font-bold text-slate-700 mb-1">
                  Type
                </label>
                <select
                  id="prof-add-note-type"
                  value={newResultType}
                  onChange={(e) =>
                    setNewResultType(e.target.value === 'evaluation' ? 'evaluation' : 'exercice')
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                >
                  <option value="exercice">Exercice</option>
                  <option value="evaluation">Évaluation</option>
                </select>
              </div>
              <div>
                <label htmlFor="prof-add-note-score" className="block text-xs font-bold text-slate-700 mb-1">
                  Note / 20
                </label>
                <input
                  id="prof-add-note-score"
                  type="number"
                  min={0}
                  max={20}
                  step="0.5"
                  required
                  value={newResultScore}
                  onChange={(e) => setNewResultScore(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs font-bold"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingNewResult}
                  className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{savingNewResult ? 'Enregistrement…' : 'Enregistrer'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddResultForm(false)}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700"
                >
                  Annuler
                </button>
              </div>
            </form>
          )}

          {filteredResults.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center text-sm text-slate-500">
              Aucun résultat trouvé pour cette Classe et ce Groupe.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                    <th className="py-3 pr-4">Élève</th>
                    <th className="py-3 px-3">Classe / Groupe</th>
                    <th className="py-3 px-3">Leçon</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Note /20</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 ps-3 text-end">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredResults.map((res) => {
                    const st = students.find((s) => s.id === res.studentId);
                    const lessonTitle =
                      res.titre?.trim() ||
                      lessons.find((l) => l.id === res.lessonId)?.titre ||
                      'Leçon';
                    const classe = res.classe ?? st?.classe ?? '—';
                    const groupe = res.groupe ?? st?.groupe ?? '—';
                    const studentDisplayName = st ? `${st.prenom} ${st.nom}` : 'Élève';
                    return (
                      <tr key={res.id} className="hover:bg-slate-50/70 align-middle">
                        <td className="py-3 pr-4 font-bold text-slate-900 whitespace-nowrap">
                          {st ? (
                            <div className="flex items-center gap-2">
                              <StudentAvatar
                                avatar={st.avatar}
                                photoUrl={st.photo_URL}
                                alt={studentDisplayName}
                                sizeClass="w-8 h-8"
                                textClass="text-lg"
                                roundedClass="rounded-lg"
                              />
                              <span>{studentDisplayName}</span>
                            </div>
                          ) : (
                            'Élève'
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                          {classe} · {groupe}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-800">{lessonTitle}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                              res.type === 'evaluation'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {res.type === 'evaluation' ? '🎯 Évaluation' : '🧩 Exercice'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-blue-600 tabular-nums whitespace-nowrap">
                          {res.score} / 20
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatShortDate(res.date)}
                        </td>
                        <td className="py-3 ps-3 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {onUpdateResult && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingResult(res);
                                  setEditResultTitle(lessonTitle);
                                  setEditResultType(res.type === 'evaluation' ? 'evaluation' : 'exercice');
                                  setEditResultScore(String(res.score));
                                }}
                                aria-label={`Modifier le résultat de ${studentDisplayName} pour ${lessonTitle}`}
                                className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Modifier</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setResultToDelete(res)}
                              aria-label={`Supprimer le résultat de ${studentDisplayName} pour ${lessonTitle}`}
                              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Supprimer</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Exercices Word, Image et PDF envoyés par les élèves */}
          <div className="pt-6 border-t border-slate-200 space-y-4">
            <div>
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                📥 Exercices envoyés par les élèves (Word, Image, PDF) ({filteredExerciseSubmissions.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Fichiers déposés par les élèves depuis l&apos;onglet Exercices de chaque leçon.
              </p>
            </div>

            {filteredExerciseSubmissions.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center text-sm text-slate-500">
                Aucun fichier d&apos;exercice reçu pour ce filtre.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredExerciseSubmissions.map(renderExerciseSubmissionCard)}
              </div>
            )}
          </div>
        </section>
      )}

      {/* SECTION 1C : RECHERCHE DE LEÇON (TRAVAUX REÇUS DES ÉLÈVES) */}
      {section === 'recherches' && (
        <section
          data-testid="prof-recherches-section"
          className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                🔍 Recherche de leçon ({filteredRecherches.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Travaux de recherche envoyés par les élèves (Texte ou DOCX).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label="Filtrer les recherches par classe"
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  aria-pressed={filterClasse === 'Toutes'}
                  onClick={() => setFilterClasse('Toutes')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                    filterClasse === 'Toutes'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  {t.profAllClasses}
                </button>
                {CLASSES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={filterClasse === c}
                    onClick={() => setFilterClasse(c)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                      filterClasse === c
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {formatLevelForLang(c, lang)}
                  </button>
                ))}
              </div>
              <select
                aria-label="Filtrer les recherches par groupe"
                value={filterGroupe}
                onChange={(e) => setFilterGroupe(e.target.value as 'Tous' | GroupeClasse)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
              >
                <option value="Tous">Tous les groupes</option>
                {GROUPES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredRecherches.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center text-sm text-slate-500">
              Aucun travail de recherche reçu pour le moment.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRecherches.map((rec) => {
                const matchedStudent = students.find((s) => s.id === rec.eleveId);
                const studentDisplayName = matchedStudent
                  ? `${matchedStudent.nom} ${matchedStudent.prenom}`.trim()
                  : rec.nomEleve;
                const isValidated = rec.statut === 'valide';
                const isBusy = validatingRechercheId === rec.id;
                const isOpeningPdf = openingPdfId === rec.id;

                return (
                  <div
                    key={rec.id}
                    data-testid={`prof-recherche-item-${rec.id}`}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex items-start gap-3">
                      <StudentAvatar
                        avatar={matchedStudent?.avatar ?? 'garcon'}
                        photoUrl={matchedStudent?.photo_URL}
                        alt={studentDisplayName}
                        sizeClass="w-10 h-10"
                        textClass="text-lg"
                        roundedClass="rounded-xl"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-bold text-slate-900">{studentDisplayName}</span>
                          <span className="text-xs font-semibold text-slate-600">
                            · {formatLevelForLang(rec.classe, lang)} · {rec.groupe}
                          </span>
                          <span className="text-xs text-slate-500">
                            · {formatShortDate(rec.date)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase border ${
                              rec.type === 'docx'
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                            }`}
                          >
                            {rec.type === 'docx' ? 'DOCX' : 'Texte'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${
                              isValidated
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {isValidated ? '✅ Validé' : '⏳ En attente'}
                          </span>
                        </div>

                        {rec.lessonTitre && (
                          <p className="text-xs font-semibold text-indigo-700">
                            Leçon : {rec.lessonTitre}
                          </p>
                        )}

                        {rec.fichierNom ? (
                          <p className="text-xs font-mono text-slate-600 break-all">
                            {rec.fichierNom}
                            {(rec.fichier_taille_ko ?? rec.fichierTailleKo)
                              ? ` · ${rec.fichier_taille_ko ?? rec.fichierTailleKo} Ko`
                              : ''}
                          </p>
                        ) : (
                          <p className="text-xs text-slate-600 line-clamp-2">{rec.contenu}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-testid={`prof-pdf-recherche-${rec.id}`}
                        disabled={isOpeningPdf}
                        onClick={async () => {
                          setOpeningPdfId(rec.id);
                          try {
                            await runProfAction(async () => {
                              let content = (rec.contenu || '').trim();
                              if (!content && rec.fichier_data) {
                                content = await extractDocxTextFromBase64(rec.fichier_data);
                              }
                              const studentNom =
                                matchedStudent?.nom || rec.nomEleve.split(' ')[0] || rec.nomEleve;
                              const studentPrenom =
                                matchedStudent?.prenom ||
                                rec.nomEleve.split(' ').slice(1).join(' ') ||
                                '';
                              const doc = await downloadStudentRecherchePdf(
                                {
                                  schoolName: currentSchool?.nomEcole || 'Collège Informatique',
                                  studentNom,
                                  studentPrenom,
                                  classe: rec.classe,
                                  groupe: rec.groupe,
                                  lessonTitle: rec.lessonTitre || 'Recherche',
                                  profName: rec.prof || 'Mahfoud Mustapha',
                                  contenu: content || rec.fichierNom || '',
                                  date: rec.date,
                                },
                                { skipSave: true }
                              );
                              const blobUrl = URL.createObjectURL(doc.output('blob'));
                              const safeStudent = studentDisplayName
                                .replace(/[^a-zA-Z0-9_-]+/g, '_')
                                .slice(0, 32);
                              setPdfPreview((prev) => {
                                if (prev?.blobUrl) {
                                  URL.revokeObjectURL(prev.blobUrl);
                                }
                                return {
                                  title: `Recherche — ${studentDisplayName}`,
                                  fileName: `Recherche_${safeStudent}_${rec.classe}.pdf`,
                                  blobUrl,
                                };
                              });
                            });
                          } finally {
                            setOpeningPdfId(null);
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isOpeningPdf ? 'Ouverture…' : 'Voir / Imprimer PDF'}</span>
                      </button>

                      {isValidated ? (
                        <span
                          data-testid={`prof-validated-recherche-${rec.id}`}
                          className="px-4 py-2 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap select-none"
                        >
                          ✅ Validé
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-testid={`prof-validate-recherche-${rec.id}`}
                          disabled={isBusy}
                          onClick={async () => {
                            setValidatingRechercheId(rec.id);
                            try {
                              await runProfAction(() =>
                                onValidateRechercheWork(rec.id, 'valide')
                              );
                            } finally {
                              setValidatingRechercheId(null);
                            }
                          }}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isBusy ? 'Validation…' : 'Valider'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid={`prof-delete-recherche-${rec.id}`}
                        aria-label={`Supprimer la recherche de ${studentDisplayName}`}
                        onClick={() => setRechercheToDelete(rec)}
                        className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Supprimer</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2 : DEMANDES EN ATTENTE (TEMPS RÉEL) */}
      {section === 'requests' && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              📩 Demandes d&apos;accès en attente
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Dès qu&apos;un élève envoie son inscription, elle apparaît ici instantanément.
            </p>
          </div>

          {requests.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center">
              <div className="text-4xl mb-2">✅</div>
              <p className="font-bold text-slate-800">Aucune demande en attente</p>
              <p className="text-sm text-slate-500 mt-1">
                Toutes les demandes d&apos;inscription ont été traitées !
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 bg-slate-50/50"
                >
                  <div className="flex items-center gap-4">
                    <StudentAvatar
                      avatar={req.avatar}
                      photoUrl={req.photo_URL}
                      alt={formatProfStudentNames(req).frenchFullName}
                      sizeClass="w-12 h-12"
                      textClass="text-3xl"
                      roundedClass="rounded-2xl"
                    />
                    <div>
                      <p className="font-display text-lg font-extrabold text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span dir="ltr">{formatProfStudentNames(req).frenchFullName}</span>
                        {formatProfStudentNames(req).arabicFullName && (
                          <span dir="rtl" className="text-sm font-semibold text-slate-500">
                            ({formatProfStudentNames(req).arabicFullName})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-600">
                        {req.classe} · {req.groupe} · Code saisi :{' '}
                        <span className="font-mono font-bold">{req.codeEcole}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={actionBusyId === req.id}
                      onClick={async () => {
                        setActionBusyId(req.id);
                        try {
                          await runProfAction(() => onAcceptRequest(req));
                        } finally {
                          setActionBusyId(null);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Accepter</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusyId === req.id}
                      onClick={async () => {
                        setActionBusyId(req.id);
                        try {
                          await runProfAction(() => onRefuseRequest(req.id));
                        } finally {
                          setActionBusyId(null);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                      <span>Refuser</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 3 : ATELIERS À VALIDER & GESTION DE TOUS LES ATELIERS */}
      {section === 'ateliers' && (
        <div className="space-y-6">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              🕒 Ateliers à valider ({pendingAteliers.length})
            </h2>

            {pendingAteliers.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                Aucun projet en attente de validation.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingAteliers.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-amber-200 bg-amber-50/30 overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                        {item.photo_URL ? (
                          <img
                            src={item.photo_URL}
                            alt={item.titre}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col items-center justify-center p-4 text-center">
                            <FileText className="w-10 h-10 text-blue-600 mb-1.5" aria-hidden="true" />
                            <p className="text-xs font-bold text-slate-700 truncate max-w-full">
                              {item.fichier_nom || 'Fichier joint'}
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                        <p className="text-xs text-slate-500">
                          {item.prenom} {item.nom} · {item.classe} · {item.groupe}
                        </p>
                        <h3 className="font-display text-lg font-extrabold text-slate-900 mt-1">
                          {item.titre}
                        </h3>
                        <p className="text-sm text-slate-600 mt-1">{item.description}</p>
                        {item.fichier_URL && (
                          <a
                            href={item.fichier_URL}
                            download={item.fichier_nom || 'projet_atelier'}
                            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-bold"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="truncate max-w-[220px]">
                              {item.fichier_nom || 'Télécharger le fichier'}
                            </span>
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="p-4 border-t border-amber-100 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void runProfAction(() => onPublishAtelier(item))}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Publier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void runProfAction(() => onDeleteAtelier(item.id))}
                        className="flex-1 py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                        <span>Refuser</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              🌟 Tous les ateliers publiés ({publishedAteliers.length})
            </h2>

            {publishedAteliers.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">Aucun atelier publié pour l&apos;instant.</p>
            ) : (
              <div className="space-y-3">
                {publishedAteliers.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      {item.photo_URL ? (
                        <img
                          src={item.photo_URL}
                          alt={item.titre}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl border border-blue-200 bg-blue-50 shrink-0 flex items-center justify-center">
                          <FileText className="w-7 h-7 text-blue-600" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {item.projetSemaine ? '⭐ ' : ''}
                          {item.titre}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.prenom} {item.nom} · {item.classe} · {item.groupe} · ❤️ {item.likes}
                        </p>
                        {item.fichier_URL && (
                          <a
                            href={item.fichier_URL}
                            download={item.fichier_nom || 'projet_atelier'}
                            className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline"
                          >
                            <Download className="w-3 h-3" aria-hidden="true" />
                            <span>{item.fichier_nom || 'Télécharger le fichier'}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void runProfAction(() => onToggleProjetSemaine(item))}
                        className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                          item.projetSemaine
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {item.projetSemaine ? 'Projet semaine ⭐' : 'Élire Projet semaine'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void runProfAction(() => onDeleteAtelier(item.id))}
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Supprimer ce projet</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Gestion & Validation des Projets Scratch (Badge Projet Scratch) */}
          <section className="bg-white rounded-3xl border border-purple-200 p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                🐱 Projets Scratch des élèves ({scratchProjects.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Le badge <strong>Projet Scratch</strong> est débloqué uniquement après ta validation.
              </p>
            </div>

            {scratchProjects.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">
                Aucun projet Scratch reçu pour le moment.
              </p>
            ) : (
              <div className="space-y-3">
                {scratchProjects.map((proj) => {
                  const isBusy = validatingScratchId === proj.id;
                  return (
                    <div
                      key={proj.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">
                            {proj.elevePrenom} {proj.eleveNom}
                          </span>
                          <span className="text-xs text-slate-500">
                            {proj.classe} · {proj.groupe} · {formatShortDate(proj.createdAt)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${
                              proj.statut === 'valide'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : proj.statut === 'refuse'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {proj.statut === 'valide'
                              ? '✅ Validé'
                              : proj.statut === 'refuse'
                                ? '❌ Refusé'
                                : '⏳ En attente'}
                          </span>
                        </div>
                        <p className="font-bold text-slate-800 text-sm">{proj.titre}</p>
                        {proj.description && (
                          <p className="text-xs text-slate-600">{proj.description}</p>
                        )}
                        {proj.lienScratch && (
                          <a
                            href={proj.lienScratch}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block text-xs font-bold text-purple-700 hover:underline break-all"
                          >
                            🔗 {proj.lienScratch}
                          </a>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {onValidateScratchProject && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setValidatingScratchId(proj.id);
                                try {
                                  await runProfAction(() =>
                                    onValidateScratchProject(proj.id, 'valide')
                                  );
                                } finally {
                                  setValidatingScratchId(null);
                                }
                              }}
                              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 border whitespace-nowrap ${
                                proj.statut === 'valide'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Valider</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setValidatingScratchId(proj.id);
                                try {
                                  await runProfAction(() =>
                                    onValidateScratchProject(proj.id, 'refuse')
                                  );
                                } finally {
                                  setValidatingScratchId(null);
                                }
                              }}
                              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 border whitespace-nowrap ${
                                proj.statut === 'refuse'
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Refuser</span>
                            </button>
                          </>
                        )}
                        {onDeleteScratchProject && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setValidatingScratchId(proj.id);
                              try {
                                await runProfAction(() => onDeleteScratchProject(proj.id));
                              } finally {
                                setValidatingScratchId(null);
                              }
                            }}
                            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-rose-700 border border-slate-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Supprimer</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 3B : EXERCICES À VALIDER */}
      {section === 'exercices' && (
        <div data-testid="prof-exercices-section" className="space-y-6">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-slate-900">
                  🕒 Exercices à valider ({pendingFilteredExerciseSubmissions.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Fichiers Word, Image ou PDF déposés par les élèves dans l&apos;onglet Exercices.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  role="group"
                  aria-label="Filtrer les exercices à valider par classe"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <button
                    type="button"
                    aria-pressed={filterClasse === 'Toutes'}
                    onClick={() => setFilterClasse('Toutes')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                      filterClasse === 'Toutes'
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {t.profAllClasses}
                  </button>
                  {CLASSES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={filterClasse === c}
                      onClick={() => setFilterClasse(c)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                        filterClasse === c
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      {formatLevelForLang(c, lang)}
                    </button>
                  ))}
                </div>
                <select
                  aria-label="Filtrer les exercices à valider par groupe"
                  value={filterGroupe}
                  onChange={(e) => setFilterGroupe(e.target.value as 'Tous' | GroupeClasse)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
                >
                  <option value="Tous">Tous les groupes</option>
                  {GROUPES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {pendingFilteredExerciseSubmissions.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center text-sm text-slate-500">
                Aucun exercice en attente de validation.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingFilteredExerciseSubmissions.map(renderExerciseSubmissionCard)}
              </div>
            )}
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              ✅ Exercices déjà traités ({reviewedFilteredExerciseSubmissions.length})
            </h2>

            {reviewedFilteredExerciseSubmissions.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">
                Aucun exercice validé ou refusé pour l&apos;instant.
              </p>
            ) : (
              <div className="space-y-3">
                {reviewedFilteredExerciseSubmissions.map(renderExerciseSubmissionCard)}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION GESTION DES JEUX ET DÉFIS INFORMATIQUES */}
      {section === 'games' && (
        <ProfGamesManagementSection
          students={students}
          results={results}
          school={currentSchool}
          gameResults={gameResults}
          customGameActivities={customGameActivities}
          profEmail={profEmail}
          onUpdateSchoolGameThresholds={onUpdateSchoolGameThresholds}
          onUpdateSchoolGameCategoryStatuses={onUpdateSchoolGameCategoryStatuses}
          onSaveCustomGameActivity={onSaveCustomGameActivity}
          onDeleteCustomGameActivity={onDeleteCustomGameActivity}
          onResetStudentGameProgress={onResetStudentGameProgress}
          onDeleteAllGameHistory={onDeleteAllGameHistory}
        />
      )}

      {/* SECTION ASSISTANT IA : QUOTAS JOURNALIERS PAR ÉLÈVE */}
      {section === 'ai-quotas' && (
        <div data-testid="prof-ai-quotas-section" className="space-y-6">
          {/* Configuration globale de la limite quotidienne */}
          <section className="bg-white rounded-3xl border border-violet-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <Bot className="w-5 h-5 text-violet-600" aria-hidden="true" />
                  <span>Quota journalier · Assistant IA Robotix</span>
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Chaque élève dispose d&apos;un quota individuel réinitialisé automatiquement à
                  minuit (<span className="font-mono text-xs font-bold">Africa/Casablanca</span>).
                  Les erreurs techniques de l&apos;IA ne consomment aucun crédit.
                </p>
              </div>
              <div className="px-3.5 py-2 rounded-2xl bg-violet-50 border border-violet-200 text-xs font-extrabold text-violet-800 tabular-nums shrink-0">
                Limite par défaut :{' '}
                {currentSchool?.assistantDailyLimit ?? DEFAULT_AI_DAILY_QUOTA} questions / jour
              </div>
            </div>

            {aiLimitFeedback && (
              <div
                role="status"
                className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs sm:text-sm font-semibold text-slate-800"
              >
                {aiLimitFeedback}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!onUpdateSchoolAssistantLimit) return;
                setAiLimitFeedback(null);
                setSavingAiLimit(true);
                const parsedLimit = sanitizeDailyQuotaLimit(schoolAiDailyLimitInput);
                try {
                  await onUpdateSchoolAssistantLimit(parsedLimit, currentSchool?.id);
                  setSchoolAiDailyLimitInput(String(parsedLimit));
                  setAiLimitFeedback(
                    `✅ Limite globale enregistrée : ${parsedLimit} questions par élève et par jour.`
                  );
                } catch (err) {
                  setAiLimitFeedback(
                    `⚠️ ${
                      err instanceof Error
                        ? err.message
                        : 'Impossible de mettre à jour la limite globale.'
                    }`
                  );
                } finally {
                  setSavingAiLimit(false);
                }
              }}
              className="flex flex-wrap items-end gap-3"
            >
              <div>
                <label
                  htmlFor="prof-ai-global-limit"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Questions par élève / jour ({MIN_AI_DAILY_QUOTA} à {MAX_AI_DAILY_QUOTA})
                </label>
                <input
                  id="prof-ai-global-limit"
                  data-testid="prof-ai-global-limit-input"
                  type="number"
                  min={MIN_AI_DAILY_QUOTA}
                  max={MAX_AI_DAILY_QUOTA}
                  value={schoolAiDailyLimitInput}
                  onChange={(e) => setSchoolAiDailyLimitInput(e.target.value)}
                  className="w-36 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-violet-500 outline-none text-sm font-extrabold tabular-nums text-slate-900"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[5, 10, 15, 20].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSchoolAiDailyLimitInput(String(preset))}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-bold transition-colors tabular-nums ${
                      Number(schoolAiDailyLimitInput) === preset
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-slate-50 hover:bg-violet-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {preset} / jour
                  </button>
                ))}
              </div>

              <button
                type="submit"
                data-testid="prof-ai-global-limit-save"
                disabled={savingAiLimit || !onUpdateSchoolAssistantLimit}
                className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{savingAiLimit ? 'Sauvegarde…' : 'Enregistrer la limite'}</span>
              </button>
            </form>
          </section>

          {/* Suivi détaillé par élève */}
          <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900">
                  Suivi des questions utilisées aujourd&apos;hui
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Consulte les questions utilisées, les crédits restants, la dernière utilisation et
                  réinitialise ou personnalise le quota d&apos;un élève si besoin.
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 tabular-nums">
                {filteredStudents.length} élève{filteredStudents.length > 1 ? 's' : ''}
              </span>
            </div>

            {/* Filtres élèves */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder={t.profSearchStudentPlaceholder}
                  aria-label={t.profSearchStudentPlaceholder}
                  className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-violet-500 outline-none text-sm font-medium text-slate-900"
                />
              </div>
              <select
                aria-label={t.lessonsViewByClass}
                value={filterClasse}
                onChange={(e) => setFilterClasse(e.target.value as 'Toutes' | NiveauClasse)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800"
              >
                <option value="Toutes">{t.profAllClasses}</option>
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {formatLevelForLang(c, lang)}
                  </option>
                ))}
              </select>
              <select
                aria-label={t.profAllGroups}
                value={filterGroupe}
                onChange={(e) => setFilterGroupe(e.target.value as 'Tous' | GroupeClasse)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800"
              >
                <option value="Tous">{t.profAllGroups}</option>
                {GROUPES.map((g) => (
                  <option key={g} value={g}>
                    {formatTargetGroupForLang(g === 'Groupe A' ? 'A' : 'B', lang)}
                  </option>
                ))}
              </select>
            </div>

            {filteredStudents.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center text-sm font-semibold text-slate-600">
                Aucun élève trouvé pour ces filtres.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                      <th className="py-3 pe-3 text-start">Élève</th>
                      <th className="py-3 px-3 text-start">Utilisées aujourd&apos;hui</th>
                      <th className="py-3 px-3 text-start">Restantes</th>
                      <th className="py-3 px-3 text-start">Dernière utilisation</th>
                      <th className="py-3 px-3 text-start">Limite élève</th>
                      <th className="py-3 ps-3 text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((st) => {
                      const stQuota = computeStudentQuotaState(
                        st,
                        currentSchool?.assistantDailyLimit
                      );
                      const draftLimit =
                        studentLimitDrafts[st.id] ??
                        (st.aiQuotaLimit !== undefined ? String(st.aiQuotaLimit) : '');
                      const busy = aiStudentBusyId === st.id;
                      return (
                        <tr
                          key={st.id}
                          data-testid={`prof-ai-student-row-${st.id}`}
                          className="hover:bg-slate-50/80"
                        >
                          <td className="py-3 pe-3">
                            <div className="flex items-center gap-2.5 min-w-[170px]">
                              <StudentAvatar
                                avatar={st.avatar}
                                photoUrl={st.photo_URL}
                                alt={`${st.prenom} ${st.nom}`}
                                sizeClass="w-9 h-9"
                                textClass="text-lg"
                                roundedClass="rounded-xl"
                              />
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 truncate">
                                  {formatProfStudentNames(st).frenchFullName}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {formatLevelForLang(st.classe, lang)} · {st.groupe}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="space-y-1 min-w-[120px]">
                              <span className="font-extrabold text-slate-900 tabular-nums">
                                {stQuota.used} / {stQuota.limit}
                              </span>
                              <div className="w-28 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    stQuota.exhausted
                                      ? 'bg-rose-500'
                                      : stQuota.remaining <= 2
                                        ? 'bg-amber-500'
                                        : 'bg-violet-600'
                                  }`}
                                  style={{ width: `${stQuota.percentRemaining}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-extrabold tabular-nums ${
                                stQuota.exhausted
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : stQuota.remaining <= 2
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {stQuota.remaining} / {stQuota.limit}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                            {formatQuotaLastUsedDate(st.aiLastUsedAt, lang)}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={MIN_AI_DAILY_QUOTA}
                                max={MAX_AI_DAILY_QUOTA}
                                placeholder={String(
                                  currentSchool?.assistantDailyLimit ?? DEFAULT_AI_DAILY_QUOTA
                                )}
                                aria-label={`Limite IA pour ${st.prenom} ${st.nom}`}
                                value={draftLimit}
                                onChange={(e) =>
                                  setStudentLimitDrafts((prev) => ({
                                    ...prev,
                                    [st.id]: e.target.value,
                                  }))
                                }
                                className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums text-slate-900"
                              />
                              <button
                                type="button"
                                disabled={busy || !onUpdateStudentAiQuota}
                                onClick={async () => {
                                  if (!onUpdateStudentAiQuota) return;
                                  setAiStudentBusyId(st.id);
                                  try {
                                    const trimmed = draftLimit.trim();
                                    const nextLimit = trimmed
                                      ? sanitizeDailyQuotaLimit(trimmed)
                                      : null;
                                    await runProfAction(() =>
                                      onUpdateStudentAiQuota(st.id, { aiQuotaLimit: nextLimit })
                                    );
                                  } finally {
                                    setAiStudentBusyId(null);
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                              >
                                OK
                              </button>
                              {st.aiQuotaLimit !== undefined && (
                                <button
                                  type="button"
                                  disabled={busy || !onUpdateStudentAiQuota}
                                  onClick={async () => {
                                    if (!onUpdateStudentAiQuota) return;
                                    setAiStudentBusyId(st.id);
                                    try {
                                      setStudentLimitDrafts((prev) => {
                                        const copy = { ...prev };
                                        delete copy[st.id];
                                        return copy;
                                      });
                                      await runProfAction(() =>
                                        onUpdateStudentAiQuota(st.id, { aiQuotaLimit: null })
                                      );
                                    } finally {
                                      setAiStudentBusyId(null);
                                    }
                                  }}
                                  className="px-2 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold"
                                >
                                  Défaut
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3 ps-3 text-end">
                            <button
                              type="button"
                              disabled={busy || !onUpdateStudentAiQuota}
                              data-testid={`prof-ai-reset-${st.id}`}
                              onClick={async () => {
                                if (!onUpdateStudentAiQuota) return;
                                setAiStudentBusyId(st.id);
                                try {
                                  await runProfAction(() =>
                                    onUpdateStudentAiQuota(st.id, { resetToday: true })
                                  );
                                } finally {
                                  setAiStudentBusyId(null);
                                }
                              }}
                              className="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60 transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Réinitialiser</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 4 : PARAMÈTRES ÉCOLE (Firestore "schools") */}
      {section === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                🏫 Paramètres de mon École
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Crée ton École et définis ton Code École secret (tu peux le modifier à tout moment).
                Partage ce code avec tes élèves pour qu&apos;ils puissent s&apos;identifier.
              </p>
            </div>

            {schoolMsg && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm font-semibold text-slate-800">
                {schoolMsg}
              </div>
            )}

            <form onSubmit={handleSaveSchool} className="space-y-4">
              <div>
                <label htmlFor="prof-school-name" className="block text-sm font-bold text-slate-700 mb-1.5">
                  Nom de l&apos;école
                </label>
                <input
                  id="prof-school-name"
                  type="text"
                  required
                  value={nomEcole}
                  onChange={(e) => setNomEcole(e.target.value)}
                  placeholder="Ex : Collège Al Amal - Fès"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-semibold"
                />
              </div>

              <div>
                <label htmlFor="prof-school-code" className="block text-sm font-bold text-slate-700 mb-1.5">
                  Code École secret
                </label>
                <input
                  id="prof-school-code"
                  type="text"
                  required
                  value={codeEcole}
                  onChange={(e) => setCodeEcole(e.target.value)}
                  placeholder="Ex : INFO-FEZ-2026"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none font-mono uppercase tracking-wider text-sm font-bold"
                />
              </div>

              <button
                type="submit"
                disabled={savingSchool}
                className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{savingSchool ? 'Sauvegarde…' : 'Enregistrer dans Firestore'}</span>
              </button>
            </form>
          </section>

          <aside className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div>
              <h3 className="font-display text-lg font-extrabold text-slate-900 mb-3">
                🚀 Guide rapide Professeur
              </h3>
              <ol className="space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-blue-600">01.</span>
                  <span>
                    Enregistre ton <strong>Nom d&apos;école</strong> et ton{' '}
                    <strong>Code École secret</strong> pour ouvrir les inscriptions élèves.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-blue-600">02.</span>
                  <span>
                    Valide les nouveaux élèves en un clic dans{' '}
                    <strong>Demandes en attente</strong> : ils accèdent aussitôt à la plateforme.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-blue-600">03.</span>
                  <span>
                    Ouvre l&apos;onglet <strong>Leçons</strong> pour créer des cours (1APIC, 2APIC, 3APIC),
                    générer des résumés ou quiz automatiquement en brouillon, puis publier !
                  </span>
                </li>
              </ol>
            </div>

            <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4">
              <p className="text-xs font-semibold text-blue-700 mb-1">
                Code École actuellement actif
              </p>
              <p className="font-mono text-lg font-extrabold text-blue-950 tracking-wider">
                {currentSchool?.codeEcole || 'Non configuré'}
              </p>
            </div>
          </aside>

          {/* Seuils de déverrouillage progressif : Jeux et défis informatiques */}
          <section
            data-testid="prof-game-thresholds-section"
            className="lg:col-span-12 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>Seuils de déverrouillage — Jeux et défis informatiques</span>
                </h3>
                <p className="text-sm text-slate-600 max-w-3xl">
                  Les 8 catégories se débloquent obligatoirement dans l&apos;ordre (1 → 8) à partir du total
                  officiel de XP pédagogiques. Une catégorie déjà débloquée le reste définitivement.
                  Les jeux ne donnent jamais de XP.
                </p>
              </div>
              <button
                type="button"
                data-testid="prof-game-thresholds-reset-btn"
                onClick={() => {
                  setGameThresholdsFeedback(null);
                  setGameThresholdDrafts(
                    Object.fromEntries(
                      Object.entries(DEFAULT_GAME_UNLOCK_THRESHOLDS).map(([k, v]) => [k, String(v)])
                    )
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Valeurs par défaut</span>
              </button>
            </div>

            {gameThresholdsFeedback && (
              <div
                role="status"
                data-testid="prof-game-thresholds-feedback"
                className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm font-semibold text-slate-800"
              >
                {gameThresholdsFeedback}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!onUpdateSchoolGameThresholds) return;
                setGameThresholdsFeedback(null);
                const validation = validateGameUnlockThresholds(gameThresholdDrafts);
                if (!validation.ok) {
                  setGameThresholdsFeedback(`⚠️ ${validation.error}`);
                  return;
                }
                setSavingGameThresholds(true);
                try {
                  await onUpdateSchoolGameThresholds(validation.thresholds, currentSchool?.id);
                  setGameThresholdsFeedback(
                    '✅ Seuils de déverrouillage enregistrés dans Firestore.'
                  );
                } catch (err) {
                  setGameThresholdsFeedback(
                    `⚠️ ${
                      err instanceof Error
                        ? err.message
                        : 'Impossible de sauvegarder les seuils XP.'
                    }`
                  );
                } finally {
                  setSavingGameThresholds(false);
                }
              }}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {GAME_CATEGORIES.map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                  >
                    <label
                      htmlFor={`prof-game-threshold-${cat.id}`}
                      className="block text-xs font-extrabold text-slate-800 leading-snug"
                    >
                      {cat.order}. {cat.title}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id={`prof-game-threshold-${cat.id}`}
                        data-testid={`prof-game-threshold-input-${cat.id}`}
                        type="number"
                        min={MIN_GAME_UNLOCK_XP}
                        max={MAX_GAME_UNLOCK_XP}
                        step={1}
                        required
                        value={gameThresholdDrafts[cat.id] ?? String(DEFAULT_GAME_UNLOCK_THRESHOLDS[cat.id])}
                        onChange={(e) => {
                          setGameThresholdDrafts((prev) => ({
                            ...prev,
                            [cat.id]: e.target.value,
                          }));
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:border-blue-500 outline-none text-sm font-extrabold tabular-nums text-slate-900"
                      />
                      <span className="text-xs font-bold text-slate-600 shrink-0">XP</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Défaut : {DEFAULT_GAME_UNLOCK_THRESHOLDS[cat.id]} XP
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="submit"
                  data-testid="prof-game-thresholds-save-btn"
                  disabled={savingGameThresholds || !onUpdateSchoolGameThresholds}
                  className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {savingGameThresholds
                      ? 'Sauvegarde…'
                      : 'Enregistrer les seuils XP'}
                  </span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL DÉTAIL ÉLÈVE (Design référence Screenshot + Points/Moyenne/Badges dynamiques) */}
      {selectedStudent &&
        (() => {
          const liveStudent =
            students.find((s) => s.id === selectedStudent.id) ?? selectedStudent;
          const modalEval = evaluateStudentBadges({
            studentId: liveStudent.id,
            results,
            ateliers,
            scratchProjects,
            xpActivities: liveStudent.xpActivities,
            existingEarnedDates: liveStudent.badgeEarnedDates,
          });
          const modalLevel = getRobotixLevel(modalEval.realPoints);
          const studentNotes = results.filter((r) => r.studentId === liveStudent.id);

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="student-detail-title"
              className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
            >
              <div className="bg-white rounded-3xl border border-slate-200 max-w-xl w-full p-6 sm:p-7 space-y-5 shadow-xl my-8">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <StudentAvatar
                      avatar={liveStudent.avatar}
                      photoUrl={liveStudent.photo_URL}
                      alt={`${liveStudent.prenom} ${liveStudent.nom}`}
                      sizeClass="w-14 h-14"
                      textClass="text-4xl"
                      roundedClass="rounded-2xl"
                    />
                    <div>
                      <h3
                        id="student-detail-title"
                        className="font-display text-xl font-extrabold text-slate-900"
                      >
                        {liveStudent.prenom} {liveStudent.nom}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {liveStudent.classe} · {liveStudent.groupe} · {modalLevel.emoji}{' '}
                        {modalLevel.nom}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Fermer le détail"
                    onClick={() => setSelectedStudent(null)}
                    className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                {liveStudent.codeEleve && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold text-amber-900">🔑 Code Secret Parent</p>
                      <p className="font-mono text-base font-extrabold text-amber-950 tracking-wider">
                        {liveStudent.codeEleve}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        triggerCopy(`modal-code-${liveStudent.id}`, liveStudent.codeEleve!)
                      }
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {copiedKey === `modal-code-${liveStudent.id}` ? 'Copié' : 'Copier'}
                      </span>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-2xl bg-blue-50 p-3">
                    <p className="text-[11px] font-semibold text-blue-700">Points</p>
                    <p
                      data-testid="modal-student-points"
                      className="font-display text-2xl font-extrabold text-blue-700 tabular-nums"
                    >
                      {modalEval.realPoints}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-amber-50 p-3">
                    <p className="text-[11px] font-semibold text-amber-800">Badges</p>
                    <p
                      data-testid="modal-student-badges-count"
                      className="font-display text-2xl font-extrabold text-amber-700 tabular-nums"
                    >
                      {modalEval.unlockedBadges.length}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-emerald-50 p-3">
                    <p className="text-[11px] font-semibold text-emerald-800">Moyenne</p>
                    <p
                      data-testid="modal-student-average"
                      className="font-display text-2xl font-extrabold text-emerald-700 tabular-nums"
                    >
                      {studentNotes.length > 0 ? `${modalEval.average}/20` : '—'}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-600 mb-2">Badges obtenus</h4>
                  {modalEval.unlockedBadges.length === 0 ? (
                    <p className="text-xs text-slate-500">Aucun badge encore gagné.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {modalEval.unlockedBadges.map((badge) => (
                        <span
                          key={badge.id}
                          title={
                            badge.earnedAt
                              ? `Obtenu le ${formatShortDate(badge.earnedAt)}`
                              : badge.description
                          }
                          className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-800"
                        >
                          {badge.emoji} {badge.nom}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {modalEval.lockedBadges.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-500 mb-2">Badges verrouillés</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {modalEval.lockedBadges.map((badge) => (
                        <span
                          key={badge.id}
                          title={badge.description}
                          className="px-2.5 py-1 rounded-lg bg-slate-100/80 border border-slate-200 text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1"
                        >
                          <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                          <span>
                            {badge.emoji} {badge.nom}
                          </span>
                          <span className="text-slate-400">
                            · {badge.lockedReason || badge.condition}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-bold text-slate-600 mb-2">Historique des notes</h4>
                  {studentNotes.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Aucun exercice complété pour l&apos;instant.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {studentNotes.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                        >
                          <span className="font-semibold text-slate-800 truncate pr-2">
                            {r.titre?.trim() ||
                              lessons.find((l) => l.id === r.lessonId)?.titre ||
                              'Leçon'}{' '}
                            ({r.type === 'evaluation' ? 'Éval' : 'Exo'})
                          </span>
                          <span className="font-mono font-bold text-blue-600 shrink-0 tabular-nums">
                            {r.score}/20 · {formatShortDate(r.date)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

      {/* MODAL MODIFICATION D'UNE NOTE */}
      {editingResult && onUpdateResult && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-result-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const parsed = Number(editResultScore);
              if (!Number.isFinite(parsed)) return;
              setSavingEditResult(true);
              try {
                await runProfAction(async () => {
                  await onUpdateResult({
                    resultId: editingResult.id,
                    studentId: editingResult.studentId,
                    scoreSur20: parsed,
                    type: editResultType,
                    titre: editResultTitle,
                  });
                  setEditingResult(null);
                });
              } finally {
                setSavingEditResult(false);
              }
            }}
            className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4"
          >
            <h3
              id="edit-result-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              ✏️ Modifier la note
            </h3>
            <div className="space-y-3">
              <div>
                <label htmlFor="edit-note-title" className="block text-xs font-bold text-slate-700 mb-1">
                  Titre
                </label>
                <input
                  id="edit-note-title"
                  type="text"
                  required
                  value={editResultTitle}
                  onChange={(e) => setEditResultTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-note-type" className="block text-xs font-bold text-slate-700 mb-1">
                    Type
                  </label>
                  <select
                    id="edit-note-type"
                    value={editResultType}
                    onChange={(e) =>
                      setEditResultType(e.target.value === 'evaluation' ? 'evaluation' : 'exercice')
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold"
                  >
                    <option value="exercice">Exercice</option>
                    <option value="evaluation">Évaluation</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="edit-note-score" className="block text-xs font-bold text-slate-700 mb-1">
                    Note / 20
                  </label>
                  <input
                    id="edit-note-score"
                    type="number"
                    min={0}
                    max={20}
                    step="0.5"
                    required
                    value={editResultScore}
                    onChange={(e) => setEditResultScore(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono text-sm font-bold"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingEditResult}
                onClick={() => setEditingResult(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingEditResult}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold"
              >
                {savingEditResult ? 'Sauvegarde…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CONFIRMATION SUPPRESSION ÉLÈVE */}
      {studentToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-student-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-student-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Voulez-vous vraiment supprimer cet élève ?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              L&apos;élève{' '}
              <strong>
                {studentToDelete.prenom} {studentToDelete.nom}
              </strong>{' '}
              ({studentToDelete.classe} · {studentToDelete.groupe}) sera supprimé de la liste des
              élèves validés et ne pourra plus se connecter. Les autres élèves ne seront pas touchés.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingStudent}
                onClick={() => setStudentToDelete(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition-colors"
              >
                Non
              </button>
              <button
                type="button"
                disabled={deletingStudent}
                onClick={async () => {
                  const targetId = studentToDelete.id;
                  setDeletingStudent(true);
                  try {
                    await runProfAction(async () => {
                      await onDeleteStudent(targetId);
                      if (selectedStudent?.id === targetId) {
                        setSelectedStudent(null);
                      }
                      setStudentToDelete(null);
                    });
                  } finally {
                    setDeletingStudent(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {deletingStudent ? 'Suppression…' : 'Oui'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMATION SUPPRESSION RÉSULTAT */}
      {resultToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-result-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-result-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Supprimer ce résultat ?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Ce résultat ({resultToDelete.score}/20) sera supprimé définitivement. L&apos;élève ne
              sera pas supprimé.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingResult}
                onClick={() => setResultToDelete(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition-colors"
              >
                Non
              </button>
              <button
                type="button"
                disabled={deletingResult}
                onClick={async () => {
                  const targetId = resultToDelete.id;
                  setDeletingResult(true);
                  try {
                    await runProfAction(async () => {
                      await onDeleteResult(targetId);
                      setResultToDelete(null);
                    });
                  } finally {
                    setDeletingResult(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {deletingResult ? 'Suppression…' : 'Oui'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMATION SUPPRESSION RECHERCHE */}
      {rechercheToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-recherche-title"
          data-testid="confirm-delete-recherche-modal"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-recherche-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Supprimer cette recherche ?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Le travail de recherche de{' '}
              <strong>
                {(() => {
                  const matched = students.find((s) => s.id === rechercheToDelete.eleveId);
                  return matched
                    ? `${matched.nom} ${matched.prenom}`.trim()
                    : rechercheToDelete.nomEleve;
                })()}
              </strong>{' '}
              {rechercheToDelete.lessonTitre ? (
                <>
                  (leçon : <strong>{rechercheToDelete.lessonTitre}</strong>)
                </>
              ) : null}{' '}
              sera supprimé définitivement. L&apos;élève ne sera pas supprimé.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingRecherche}
                onClick={() => setRechercheToDelete(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition-colors"
              >
                Non
              </button>
              <button
                type="button"
                data-testid="confirm-delete-recherche-yes"
                disabled={deletingRecherche}
                onClick={async () => {
                  const targetId = rechercheToDelete.id;
                  setDeletingRecherche(true);
                  try {
                    await runProfAction(async () => {
                      await onDeleteRechercheWork(targetId);
                      setRechercheToDelete(null);
                    });
                  } finally {
                    setDeletingRecherche(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {deletingRecherche ? 'Suppression…' : 'Oui'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL APERÇU / IMPRESSION PDF RECHERCHE ÉLÈVE */}
      {pdfPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="prof-recherche-pdf-title"
          data-testid="prof-recherche-pdf-modal"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <h3
                id="prof-recherche-pdf-title"
                className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate"
              >
                {pdfPreview.title}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => pdfIframeRef.current?.contentWindow?.print()}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Imprimer</span>
                </button>
                <a
                  href={pdfPreview.blobUrl}
                  download={pdfPreview.fileName}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Télécharger PDF</span>
                </a>
                <button
                  type="button"
                  aria-label="Fermer l'aperçu PDF"
                  onClick={closePdfPreview}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100">
              <iframe
                ref={pdfIframeRef}
                src={pdfPreview.blobUrl}
                title={pdfPreview.title}
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}

      {showPrintCodesModal && (
        <PrintSecretCodesModal
          students={students}
          filteredStudents={filteredStudents}
          schoolName={currentSchool?.nomEcole}
          onClose={() => setShowPrintCodesModal(false)}
        />
      )}
    </div>
  );
}
