import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Filter,
  GraduationCap,
  Hourglass,
  Pencil,
  Play,
  Plus,
  Puzzle,
  Search,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  Exercise,
  ExerciseFileNature,
  ExerciseQuestion,
  Lesson,
  NiveauClasse,
  Result,
  School,
  Student,
  StudentExerciseSubmission,
  StudentRechercheWork,
  TargetGroupe,
} from '../types';
import {
  CLASSES,
  TARGET_GROUPES,
  computeLessonProgress,
  computeLessonsSummaryStats,
  extractAvailableSchoolYears,
  filterLessonsAdvanced,
  filterVisibleLessonsForStudent,
  getLessonIllustrationTopic,
  getLessonSchoolYear,
  getLessonShortDescription,
  isValidNiveauClasse,
  type LessonStatusFilter,
} from '../utils/robotixLogic';
import { getContenuPourEleve } from '../utils/studentFilter';
import { LessonResumeTab } from './LessonResumeTab';
import { LessonRechercheTab } from './LessonRechercheTab';
import { ProfRechercheForm } from './ProfRechercheForm';
import { ExerciseProfBuilder } from './ExerciseProfBuilder';
import { QuizPlayer } from './QuizPlayer';
import { StudentExerciseUploadCard } from './StudentExerciseUploadCard';
import { LessonIllustration } from './LessonIllustration';
import { useLanguage } from '../context/LanguageContext';
import {
  formatLevelForLang,
  formatTargetGroupForLang,
  getTranslatedLessonResume,
  getTranslatedLessonTitle,
} from '../utils/i18n';

interface LessonsViewProps {
  lessons: Lesson[];
  exercises: Exercise[];
  results: Result[];
  exerciseSubmissions: StudentExerciseSubmission[];
  recherches: StudentRechercheWork[];
  student: Student | null;
  school: School | null;
  isProfMode: boolean;
  initialLessonId?: string | null;
  onClearInitialLesson?: () => void;
  onCreateLesson: (
    titre: string,
    classe: NiveauClasse,
    groupe: TargetGroupe,
    codeEcole: string
  ) => Promise<string>;
  onUpdateLesson: (lessonId: string, patch: Partial<Lesson>) => Promise<void>;
  onDeleteLesson: (lessonId: string) => Promise<void>;
  onSaveExercise: (
    lessonId: string,
    type: 'exercice' | 'evaluation',
    questions: ExerciseQuestion[],
    statut: 'brouillon' | 'publie',
    meta: {
      codeEcole: string;
      classe: NiveauClasse;
      groupe: TargetGroupe;
      titre: string;
      contenu?: string;
      fichier_URL?: string;
      fichier_nom?: string;
      fichier_type?: 'pdf' | 'image' | 'url' | '';
    }
  ) => Promise<void>;
  onDeleteExercise: (lessonId: string, type: 'exercice' | 'evaluation') => Promise<void>;
  onRecordResult: (params: {
    student: Student;
    lessonId: string;
    type: 'exercice' | 'evaluation';
    scoreSur20: number;
    earnedXp: number;
    unlockedBadgeIds: string[];
    medalLabel?: string;
    answers?: Record<string, string>;
  }) => Promise<void>;
  onSubmitExerciseFile: (payload: {
    student: Student;
    codeEcole: string;
    lessonId: string;
    lessonTitre: string;
    natureFichier: ExerciseFileNature;
    fichier_nom: string;
    fichier_data: string;
    fichier_taille_ko: number;
    commentaireEleve?: string;
  }) => Promise<void>;
  onDeleteExerciseSubmission: (submissionId: string) => Promise<void>;
  onValidateExerciseSubmission?: (
    submissionId: string,
    statutValidation: 'valide' | 'non_valide',
    options?: {
      appreciationProf?: 'bravo' | 'a_refaire';
      remarqueProf?: string;
    }
  ) => Promise<void>;
  onDeleteOwnExerciseSubmission?: (submission: StudentExerciseSubmission) => Promise<void>;
  onSaveRechercheText: (payload: {
    student: Student;
    codeEcole: string;
    lessonId: string;
    lessonTitre: string;
    contenu: string;
  }) => Promise<string>;
  onUploadRechercheDocx: (payload: {
    student: Student;
    codeEcole: string;
    lessonId: string;
    lessonTitre: string;
    file: File;
  }) => Promise<StudentRechercheWork>;
  onDeleteRechercheWork: (work: StudentRechercheWork, currentStudentId: string) => Promise<void>;
}

const LEVEL_EMOJIS: Record<NiveauClasse, string> = {
  '1APIC': '🤖',
  '2APIC': '🧩',
  '3APIC': '🚀',
};

function getOpenedResumesKey(studentId: string): string {
  return `info_college_opened_resumes_${studentId}`;
}

function readOpenedResumes(studentId?: string | null): string[] {
  if (!studentId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getOpenedResumesKey(studentId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function BannerGraduationCap() {
  return (
    <svg viewBox="0 0 96 76" className="w-16 h-14 sm:w-24 sm:h-20 shrink-0 drop-shadow-md" aria-hidden="true">
      <polygon points="48,10 88,26 48,42 8,26" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
      <polygon points="48,14 80,26 48,38 16,26" fill="#1E293B" />
      <path d="M24 33 V49 C24 55 35 60 48 60 C61 60 72 55 72 49 V33 L48 42 Z" fill="#1E3A8A" />
      <line x1="78" y1="30" x2="78" y2="54" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
      <circle cx="78" cy="56" r="4" fill="#F59E0B" />
      <path d="M74 60 L82 60 L80 68 L76 68 Z" fill="#FBBF24" />
    </svg>
  );
}

function BannerOpenBook() {
  return (
    <svg viewBox="0 0 112 88" className="w-20 h-16 sm:w-28 sm:h-22 shrink-0 drop-shadow-md" aria-hidden="true">
      {/* Glow & stars */}
      <circle cx="88" cy="18" r="3" fill="#FDE047" />
      <path d="M28 16 L30 22 L36 24 L30 26 L28 32 L26 26 L20 24 L26 22 Z" fill="#FDE047" />
      <path d="M92 28 L94 34 L100 36 L94 38 L92 44 L90 38 L84 36 L90 34 Z" fill="#FBBF24" />
      {/* Book cover shadow */}
      <path d="M12 34 L56 44 L100 34 L94 74 L56 80 L18 74 Z" fill="#1D4ED8" opacity="0.55" />
      {/* Left page */}
      <path d="M16 28 Q36 22 56 34 L56 72 Q36 62 14 68 Z" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="2" />
      {/* Right page */}
      <path d="M96 28 Q76 22 56 34 L56 72 Q76 62 98 68 Z" fill="#F0F7FF" stroke="#BFDBFE" strokeWidth="2" />
      {/* Lines on left */}
      <line x1="24" y1="40" x2="46" y2="43" stroke="#60A5FA" strokeWidth="3" strokeLinecap="round" />
      <line x1="24" y1="49" x2="46" y2="52" stroke="#93C5FD" strokeWidth="3" strokeLinecap="round" />
      <line x1="24" y1="58" x2="42" y2="61" stroke="#BFDBFE" strokeWidth="3" strokeLinecap="round" />
      {/* Lines on right */}
      <line x1="66" y1="43" x2="88" y2="40" stroke="#60A5FA" strokeWidth="3" strokeLinecap="round" />
      <line x1="66" y1="52" x2="88" y2="49" stroke="#93C5FD" strokeWidth="3" strokeLinecap="round" />
      <line x1="69" y1="61" x2="88" y2="58" stroke="#BFDBFE" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function LessonsView({
  lessons,
  exercises,
  results,
  exerciseSubmissions,
  recherches,
  student,
  school,
  isProfMode,
  initialLessonId,
  onClearInitialLesson,
  onCreateLesson,
  onUpdateLesson,
  onDeleteLesson,
  onSaveExercise,
  onDeleteExercise,
  onRecordResult,
  onSubmitExerciseFile,
  onDeleteExerciseSubmission,
  onValidateExerciseSubmission,
  onDeleteOwnExerciseSubmission,
  onSaveRechercheText,
  onUploadRechercheDocx,
  onDeleteRechercheWork,
}: LessonsViewProps) {
  const { lang, t } = useLanguage();

  // Search & 4 professional filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [classFilter, setClassFilter] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [yearFilter, setYearFilter] = useState<'Toutes' | string>('Toutes');
  const [groupFilter, setGroupFilter] = useState<'Tous' | TargetGroupe>('Tous');
  const [statusFilter, setStatusFilter] = useState<LessonStatusFilter>('all');

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(
    initialLessonId ?? null
  );
  const [subTab, setSubTab] = useState<'resume' | 'exercice' | 'evaluation' | 'recherche'>('resume');

  // Local student resume-opened tracking to reflect real interaction progress immediately
  const [openedResumes, setOpenedResumes] = useState<string[]>(() =>
    readOpenedResumes(student?.id)
  );

  useEffect(() => {
    setOpenedResumes(readOpenedResumes(student?.id));
  }, [student?.id]);

  const markResumeOpened = (lessonId: string) => {
    if (!student?.id || isProfMode) return;
    setOpenedResumes((prev) => {
      if (prev.includes(lessonId)) return prev;
      const next = [...prev, lessonId];
      try {
        window.localStorage.setItem(getOpenedResumesKey(student.id), JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Prof modals & form states
  const [rechercheModalTarget, setRechercheModalTarget] = useState<{
    lesson?: Lesson | null;
    classe?: NiveauClasse | null;
  } | null>(null);
  const [rechercheNotice, setRechercheNotice] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonClasse, setNewLessonClasse] = useState<'' | NiveauClasse>('');
  const [newLessonGroupe, setNewLessonGroupe] = useState<TargetGroupe>('Tous');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editClasse, setEditClasse] = useState<NiveauClasse>('1APIC');
  const [editGroupe, setEditGroupe] = useState<TargetGroupe>('Tous');
  const [savingEditLesson, setSavingEditLesson] = useState(false);
  const [lessonToDelete, setLessonToDelete] = useState<Lesson | null>(null);
  const [deletingLesson, setDeletingLesson] = useState(false);
  const [togglingVisibilityId, setTogglingVisibilityId] = useState<string | null>(null);

  const isStudentOnly = !isProfMode && Boolean(student);

  // Strict student isolation: ALWAYS bounded via locked getContenuPourEleve + filterVisibleLessonsForStudent
  const authorizedLessons: Lesson[] = useMemo(
    () =>
      isStudentOnly && student
        ? filterVisibleLessonsForStudent(
            getContenuPourEleve(student, lessons, school?.codeEcole)
          )
        : lessons,
    [isStudentOnly, student, lessons, school?.codeEcole]
  );

  const hiddenOtherClassesCount =
    isStudentOnly && student ? Math.max(0, lessons.length - authorizedLessons.length) : 0;

  const availableYears = useMemo(
    () => extractAvailableSchoolYears(authorizedLessons),
    [authorizedLessons]
  );

  const displayedLessons: Lesson[] = useMemo(
    () =>
      filterLessonsAdvanced(authorizedLessons, {
        searchQuery,
        classeFilter: isStudentOnly ? 'Toutes' : classFilter,
        yearFilter,
        groupFilter,
        statusFilter,
        isStudentOnly,
      }),
    [
      authorizedLessons,
      searchQuery,
      isStudentOnly,
      classFilter,
      yearFilter,
      groupFilter,
      statusFilter,
    ]
  );

  const openedLessonSet = useMemo(() => new Set(openedResumes), [openedResumes]);

  // Real statistics strictly from Firebase state (+ local opened resume tracking)
  const summaryStats = useMemo(
    () =>
      computeLessonsSummaryStats({
        lessons: authorizedLessons,
        exercises,
        results,
        exerciseSubmissions,
        recherches,
        studentId: isStudentOnly ? student?.id : null,
        isProfMode,
        openedLessonIds: openedLessonSet,
      }),
    [
      authorizedLessons,
      exercises,
      results,
      exerciseSubmissions,
      recherches,
      isStudentOnly,
      isProfMode,
      student?.id,
      openedLessonSet,
    ]
  );

  const activeLesson =
    authorizedLessons.find((l) => l.id === (selectedLessonId ?? initialLessonId)) ?? null;

  useEffect(() => {
    if (activeLesson && subTab === 'resume') {
      markResumeOpened(activeLesson.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLesson?.id, subTab]);

  const filterExerciseForStudent = (
    exercise: Exercise | undefined,
    parentLesson: Lesson
  ): Exercise | undefined => {
    if (!exercise) return undefined;
    if (!isStudentOnly || !student) return exercise;
    const resolved = {
      ...exercise,
      codeEcole: exercise.codeEcole || parentLesson.codeEcole,
      classe: exercise.classe || parentLesson.classe || parentLesson.niveau,
      groupe: exercise.groupe || parentLesson.groupe,
    };
    return getContenuPourEleve(student, [resolved], school?.codeEcole)[0];
  };

  const openLessonAtSubTab = (
    lesson: Lesson,
    targetTab: 'resume' | 'exercice' | 'evaluation' | 'recherche'
  ) => {
    setSelectedLessonId(lesson.id);
    setSubTab(targetTab);
    if (targetTab === 'resume') {
      markResumeOpened(lesson.id);
    }
  };

  const handleOpenCreateForm = () => {
    setCreateError(null);
    if (!showCreateForm) {
      setNewLessonClasse(classFilter !== 'Toutes' ? classFilter : '');
      setNewLessonGroupe('Tous');
    }
    setShowCreateForm((prev) => !prev);
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newLessonTitle.trim()) {
      setCreateError('Entre un titre de leçon (ex : Les composants de l’ordinateur).');
      return;
    }
    if (!isValidNiveauClasse(newLessonClasse)) {
      setCreateError('Choisis obligatoirement la Classe (1APIC, 2APIC ou 3APIC) pour cette leçon.');
      return;
    }
    if (!newLessonGroupe) {
      setCreateError('Choisis obligatoirement le Groupe (A, B ou Tous).');
      return;
    }
    setCreating(true);
    try {
      const id = await onCreateLesson(
        newLessonTitle.trim(),
        newLessonClasse,
        newLessonGroupe,
        school?.codeEcole ?? ''
      );
      setNewLessonTitle('');
      setNewLessonClasse('');
      setNewLessonGroupe('Tous');
      setShowCreateForm(false);
      setSelectedLessonId(id);
      setSubTab('resume');
    } catch {
      setCreateError('Impossible de créer la leçon dans Firestore.');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRecherche = async (lessonId: string, rechercheUrl: string) => {
    await onUpdateLesson(lessonId, { recherche_URL: rechercheUrl });
    setRechercheNotice('✅ Recherche enregistrée avec succès !');
  };

  const handleDeleteRecherche = async (lesson: Lesson) => {
    try {
      await onUpdateLesson(lesson.id, { recherche_URL: '' });
      setRechercheNotice(`🗑️ Recherche supprimée pour « ${lesson.titre} ».`);
    } catch (err) {
      setRechercheNotice(
        `⚠️ ${err instanceof Error ? err.message : 'Erreur lors de la suppression.'}`
      );
    }
  };

  const handleToggleLessonVisibility = async (lesson: Lesson, nextMasquee: boolean) => {
    setTogglingVisibilityId(lesson.id);
    try {
      await onUpdateLesson(lesson.id, { masquee: nextMasquee });
      setRechercheNotice(
        nextMasquee
          ? `🙈 La leçon « ${lesson.titre} » est maintenant masquée pour les élèves.`
          : `👁️ La leçon « ${lesson.titre} » est maintenant visible pour les élèves.`
      );
    } catch (err) {
      setRechercheNotice(
        `⚠️ ${err instanceof Error ? err.message : 'Impossible de modifier la visibilité.'}`
      );
    } finally {
      setTogglingVisibilityId(null);
    }
  };

  const handleOpenEditLesson = (lesson: Lesson) => {
    setEditingLesson(lesson);
    setEditTitle(lesson.titre);
    setEditClasse(lesson.classe);
    setEditGroupe(lesson.groupe);
  };

  const handleSaveEditLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson || !editTitle.trim() || !isValidNiveauClasse(editClasse)) return;
    setSavingEditLesson(true);
    try {
      await onUpdateLesson(editingLesson.id, {
        titre: editTitle.trim(),
        classe: editClasse,
        niveau: editClasse,
        groupe: editGroupe,
      });
      setEditingLesson(null);
      setRechercheNotice('✅ Leçon mise à jour avec succès !');
    } catch (err) {
      setRechercheNotice(
        `⚠️ ${err instanceof Error ? err.message : 'Impossible de modifier la leçon.'}`
      );
    } finally {
      setSavingEditLesson(false);
    }
  };

  const handleConfirmDeleteLesson = async () => {
    if (!lessonToDelete) return;
    setDeletingLesson(true);
    try {
      const removedId = lessonToDelete.id;
      await onDeleteLesson(removedId);
      if (selectedLessonId === removedId) {
        setSelectedLessonId(null);
        onClearInitialLesson?.();
      }
      setLessonToDelete(null);
    } catch (err) {
      setRechercheNotice(
        `⚠️ ${err instanceof Error ? err.message : 'Impossible de supprimer la leçon.'}`
      );
    } finally {
      setDeletingLesson(false);
    }
  };

  // --- VUE DÉTAIL D'UNE LEÇON (4 SOUS-ONGLETS : RÉSUMÉ / EXERCICE / ÉVALUATION / RECHERCHE) ---
  if (activeLesson) {
    const rawExercice = exercises.find(
      (ex) => ex.lessonId === activeLesson.id && ex.type === 'exercice'
    );
    const rawEvaluation = exercises.find(
      (ex) => ex.lessonId === activeLesson.id && ex.type === 'evaluation'
    );

    const lessonExercice = filterExerciseForStudent(rawExercice, activeLesson);
    const lessonEvaluation = filterExerciseForStudent(rawEvaluation, activeLesson);

    const existingExerciceResult = student
      ? results.find(
          (r) =>
            r.studentId === student.id &&
            r.lessonId === activeLesson.id &&
            (r.type ?? 'exercice') === 'exercice'
        ) ?? null
      : null;
    const existingEvaluationResult = student
      ? results.find(
          (r) =>
            r.studentId === student.id &&
            r.lessonId === activeLesson.id &&
            r.type === 'evaluation'
        ) ?? null
      : null;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setSelectedLessonId(null);
              onClearInitialLesson?.();
            }}
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            <span>{t.lessonsBackToLessons}</span>
          </button>

          {isProfMode && (
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Visibilité de la leçon pour les élèves"
                className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5"
              >
                <button
                  type="button"
                  disabled={togglingVisibilityId === activeLesson.id}
                  aria-pressed={!activeLesson.masquee}
                  onClick={() => handleToggleLessonVisibility(activeLesson, false)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    !activeLesson.masquee
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.lessonsShowBtn}
                </button>
                <button
                  type="button"
                  disabled={togglingVisibilityId === activeLesson.id}
                  aria-pressed={Boolean(activeLesson.masquee)}
                  onClick={() => handleToggleLessonVisibility(activeLesson, true)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    activeLesson.masquee
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.lessonsHideBtn}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setLessonToDelete(activeLesson)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.lessonsDeleteThisLesson}</span>
              </button>
            </div>
          )}
        </div>

        {/* En-tête de la leçon + 4 sous-onglets */}
        <div className="bg-white rounded-3xl border border-blue-100 shadow-sm p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <p className="text-xs font-semibold text-blue-600">
                  {LEVEL_EMOJIS[activeLesson.classe]}{' '}
                  {formatLevelForLang(activeLesson.classe, lang)}{' '}
                  · {formatTargetGroupForLang(activeLesson.groupe, lang)}
                </p>
                {isProfMode && activeLesson.masquee && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-[11px] font-extrabold text-amber-900">
                    {t.lessonsHiddenBadge}
                  </span>
                )}
              </div>
              <h1 dir="auto" className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F2C67]">
                {getTranslatedLessonTitle(activeLesson, lang)}
              </h1>
            </div>

            {isProfMode && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Changer la classe de la leçon"
                  value={activeLesson.classe}
                  onChange={(e) => {
                    const nextClasse = e.target.value;
                    if (!isValidNiveauClasse(nextClasse)) return;
                    void onUpdateLesson(activeLesson.id, {
                      classe: nextClasse,
                      niveau: nextClasse,
                      codeEcole: activeLesson.codeEcole || school?.codeEcole || '',
                    }).catch(() => {});
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
                >
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {formatLevelForLang(c, lang)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Changer le groupe de la leçon"
                  value={activeLesson.groupe}
                  onChange={(e) =>
                    void onUpdateLesson(activeLesson.id, {
                      groupe: e.target.value as TargetGroupe,
                      codeEcole: activeLesson.codeEcole || school?.codeEcole || '',
                    }).catch(() => {})
                  }
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
                >
                  {TARGET_GROUPES.map((g) => (
                    <option key={g} value={g}>
                      {g === 'Tous' ? 'Groupe : Tous' : `Groupe ${g}`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Sections de la leçon"
            className="inline-flex flex-wrap items-center gap-1.5 p-1.5 bg-blue-50/80 border border-blue-100 rounded-2xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'resume'}
              onClick={() => setSubTab('resume')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
                subTab === 'resume'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>{t.lessonsTabResume}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'exercice'}
              onClick={() => setSubTab('exercice')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
                subTab === 'exercice'
                  ? 'bg-white text-amber-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Puzzle className="w-4 h-4" aria-hidden="true" />
              <span>{t.lessonsTabExercise}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'evaluation'}
              onClick={() => setSubTab('evaluation')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
                subTab === 'evaluation'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              <span>{t.lessonsTabEvaluation}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'recherche'}
              onClick={() => setSubTab('recherche')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
                subTab === 'recherche'
                  ? 'bg-white text-violet-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{t.lessonsTabRecherche}</span>
              {Boolean(activeLesson.recherche_URL?.trim()) && (
                <span className="w-2 h-2 rounded-full bg-violet-500" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Contenu du sous-onglet actif */}
        {subTab === 'resume' && (
          <LessonResumeTab
            lesson={activeLesson}
            school={school}
            isProfMode={isProfMode}
            onUpdateLesson={onUpdateLesson}
            onSaveExercise={onSaveExercise}
            existingExercice={lessonExercice}
            existingEvaluation={lessonEvaluation}
            onSwitchSubTab={setSubTab}
          />
        )}

        {subTab === 'exercice' && (
          <div className="space-y-6">
            {isProfMode && (
              <ExerciseProfBuilder
                lesson={activeLesson}
                school={school}
                type="exercice"
                existingExercise={rawExercice}
                onSaveExercise={onSaveExercise}
                onDeleteExercise={onDeleteExercise}
              />
            )}
            <QuizPlayer
              lesson={activeLesson}
              exercise={lessonExercice}
              type="exercice"
              student={student}
              school={school}
              existingResult={existingExerciceResult}
              onRecordResult={onRecordResult}
            />
            <StudentExerciseUploadCard
              lesson={activeLesson}
              student={student}
              school={school}
              isProfMode={isProfMode}
              submissions={exerciseSubmissions}
              onSubmitExerciseFile={onSubmitExerciseFile}
              onDeleteExerciseSubmission={onDeleteExerciseSubmission}
              onValidateExerciseSubmission={onValidateExerciseSubmission}
              onDeleteOwnExerciseSubmission={onDeleteOwnExerciseSubmission}
            />
          </div>
        )}

        {subTab === 'evaluation' && (
          <div className="space-y-6">
            {isProfMode && (
              <ExerciseProfBuilder
                lesson={activeLesson}
                school={school}
                type="evaluation"
                existingExercise={rawEvaluation}
                onSaveExercise={onSaveExercise}
                onDeleteExercise={onDeleteExercise}
              />
            )}
            <QuizPlayer
              lesson={activeLesson}
              exercise={lessonEvaluation}
              type="evaluation"
              student={student}
              school={school}
              existingResult={existingEvaluationResult}
              onRecordResult={onRecordResult}
            />
          </div>
        )}

        {subTab === 'recherche' && (
          <LessonRechercheTab
            lesson={activeLesson}
            student={student}
            school={school}
            recherches={recherches}
            isProfMode={isProfMode}
            onBackToLessons={() => {
              setSelectedLessonId(null);
              onClearInitialLesson?.();
            }}
            onOpenEditRecherche={
              isProfMode
                ? (target) => setRechercheModalTarget({ lesson: target, classe: target.classe })
                : undefined
            }
            onDeleteRecherche={isProfMode ? handleDeleteRecherche : undefined}
            onSaveRechercheText={onSaveRechercheText}
            onUploadRechercheDocx={onUploadRechercheDocx}
            onDeleteRechercheWork={onDeleteRechercheWork}
          />
        )}

        {isProfMode && rechercheModalTarget && (
          <ProfRechercheForm
            lessons={lessons}
            initialLesson={rechercheModalTarget.lesson}
            initialClasse={rechercheModalTarget.classe}
            onSave={handleSaveRecherche}
            onClose={() => setRechercheModalTarget(null)}
          />
        )}

        {isProfMode && lessonToDelete && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-lesson-detail-title"
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
              <h3
                id="confirm-delete-lesson-detail-title"
                className="font-display text-lg font-extrabold text-slate-900"
              >
                Voulez-vous vraiment supprimer cette leçon ?
              </h3>
              <p className="text-sm text-slate-600">
                La leçon <strong>{lessonToDelete.titre}</strong> sera supprimée définitivement.
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingLesson}
                  onClick={() => setLessonToDelete(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
                >
                  Non
                </button>
                <button
                  type="button"
                  disabled={deletingLesson}
                  onClick={handleConfirmDeleteLesson}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold"
                >
                  {deletingLesson ? 'Suppression…' : 'Oui'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- VUE LISTE DES LEÇONS (NOUVEAU DESIGN PREMIUM LMS) ---
  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 5. BANNIÈRE DE PRÉSENTATION DES LEÇONS */}
      <section
        aria-label={t.lessonsBannerTitle}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#1E40AF] text-white shadow-[0_14px_34px_rgba(30,64,175,0.28)] px-5 py-6 sm:px-8 sm:py-7 animate-card-enter"
      >
        {/* Ambient soft sky circles */}
        <div className="pointer-events-none absolute -top-10 -start-10 w-44 h-44 rounded-full bg-white/10 blur-xl" />
        <div className="pointer-events-none absolute -bottom-12 end-8 w-52 h-52 rounded-full bg-sky-300/15 blur-xl" />

        <div className="relative z-10 flex items-center justify-between gap-2.5 sm:gap-6">
          <div className="flex items-center gap-3 sm:gap-5 min-w-0">
            <BannerGraduationCap />
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-3xl lg:text-[2rem] font-extrabold tracking-tight text-white drop-shadow-xs leading-tight">
                {t.lessonsBannerTitle}
              </h1>
              <p className="text-blue-100 text-xs sm:text-base font-medium mt-0.5 sm:mt-1 leading-snug">
                {t.lessonsBannerSubtitle}
              </p>

              {/* Strict Student Isolation Indicator (compact & transparent) */}
              {isStudentOnly && student && (
                <div
                  data-testid="student-class-badge"
                  className="mt-2 inline-flex flex-wrap items-center gap-1.5 sm:gap-2 rounded-xl bg-white/15 backdrop-blur-xs border border-white/25 px-2.5 py-0.5 sm:py-1 text-[11px] sm:text-xs font-bold text-white"
                >
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {formatLevelForLang(student.classe, lang)} · {student.groupe}
                  </span>
                  <span
                    data-testid="student-lessons-filter-counter"
                    className="text-blue-100 font-semibold"
                  >
                    ({authorizedLessons.length}/{authorizedLessons.length + hiddenOtherClassesCount})
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="hidden sm:flex items-center shrink-0">
            <BannerOpenBook />
          </div>
        </div>

        {/* Preserved Teacher Actions inside Banner footer when Prof Mode is active */}
        {isProfMode && (
          <div className="relative z-10 mt-5 pt-4 border-t border-white/20 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-semibold text-blue-100">
              {t.lessonsPageSubProf}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setRechercheModalTarget({
                    lesson: null,
                    classe: classFilter !== 'Toutes' ? classFilter : null,
                  })
                }
                className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap backdrop-blur-xs"
              >
                <span>{t.lessonsAddRecherche}</span>
              </button>
              <button
                type="button"
                onClick={handleOpenCreateForm}
                className="px-4 py-2 rounded-xl bg-white text-blue-700 hover:bg-blue-50 text-xs sm:text-sm font-extrabold transition-colors flex items-center gap-1.5 whitespace-nowrap shadow-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t.lessonsCreateLesson}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {isProfMode && rechercheNotice && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-bold text-emerald-800 flex items-center justify-between gap-3"
        >
          <span>{rechercheNotice}</span>
          <button
            type="button"
            onClick={() => setRechercheNotice(null)}
            className="text-xs font-bold text-emerald-700 hover:underline"
          >
            OK
          </button>
        </div>
      )}

      {/* 6. QUATRE CARTES STATISTIQUES (DONNÉES RÉELLES UNIQUEMENT) */}
      <section
        aria-label="Statistiques des leçons"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        {/* Bleu : Total leçons */}
        <div className="relative overflow-hidden rounded-2xl bg-white border border-blue-100 shadow-[0_6px_20px_rgba(37,99,235,0.06)] p-4 text-center flex flex-col items-center justify-center animate-card-enter animate-delay-1">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-blue-50/90 to-transparent" />
          <div className="relative z-10 w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-2">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="relative z-10 font-display text-2xl sm:text-3xl font-extrabold text-[#0F2C67]">
            {summaryStats.totalLessons}
          </p>
          <p className="relative z-10 text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
            {t.lessonsStatTotal}
          </p>
        </div>

        {/* Vert : Leçons terminées (ou publiées côté Prof) */}
        <div className="relative overflow-hidden rounded-2xl bg-white border border-emerald-100 shadow-[0_6px_20px_rgba(16,185,129,0.06)] p-4 text-center flex flex-col items-center justify-center animate-card-enter animate-delay-2">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-emerald-50/90 to-transparent" />
          <div className="relative z-10 w-10 h-10 rounded-xl bg-emerald-100/80 text-emerald-600 flex items-center justify-center mb-2">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="relative z-10 font-display text-2xl sm:text-3xl font-extrabold text-[#0F2C67]">
            {summaryStats.completedLessons}
          </p>
          <p className="relative z-10 text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
            {isProfMode ? t.lessonsStatPublishedProf : t.lessonsStatCompleted}
          </p>
        </div>

        {/* Orange : Progression générale en % */}
        <div className="relative overflow-hidden rounded-2xl bg-white border border-amber-100 shadow-[0_6px_20px_rgba(245,158,11,0.06)] p-4 text-center flex flex-col items-center justify-center animate-card-enter animate-delay-3">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-amber-50/90 to-transparent" />
          <div className="relative z-10 w-10 h-10 rounded-xl bg-amber-100/80 text-amber-600 flex items-center justify-center mb-2">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="relative z-10 font-display text-2xl sm:text-3xl font-extrabold text-[#0F2C67]">
            {summaryStats.progressPercent}%
          </p>
          <p className="relative z-10 text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
            {t.lessonsStatProgress}
          </p>
        </div>

        {/* Violet : Leçons restantes */}
        <div className="relative overflow-hidden rounded-2xl bg-white border border-violet-100 shadow-[0_6px_20px_rgba(139,92,246,0.06)] p-4 text-center flex flex-col items-center justify-center animate-card-enter animate-delay-4">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-violet-50/90 to-transparent" />
          <div className="relative z-10 w-10 h-10 rounded-xl bg-violet-100/80 text-violet-600 flex items-center justify-center mb-2">
            <Hourglass className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="relative z-10 font-display text-2xl sm:text-3xl font-extrabold text-[#0F2C67]">
            {summaryStats.remainingLessons}
          </p>
          <p className="relative z-10 text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
            {t.lessonsStatRemaining}
          </p>
        </div>
      </section>

      {/* Formulaire Prof : Créer une leçon */}
      {isProfMode && showCreateForm && (
        <form
          onSubmit={handleCreateLesson}
          className="bg-white rounded-3xl border-2 border-blue-200 shadow-sm p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            ➕ Créer une nouvelle leçon
          </h2>
          {createError && (
            <p role="alert" className="text-sm font-semibold text-rose-600">
              ⚠️ {createError}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-6">
              <label
                htmlFor="new-lesson-title"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                📝 Titre de la leçon (obligatoire)
              </label>
              <input
                id="new-lesson-title"
                type="text"
                required
                value={newLessonTitle}
                onChange={(e) => setNewLessonTitle(e.target.value)}
                placeholder="Ex : Les composants de l’ordinateur"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-medium"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="new-lesson-classe"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                🎒 Classe (obligatoire)
              </label>
              <select
                id="new-lesson-classe"
                required
                value={newLessonClasse}
                onChange={(e) => setNewLessonClasse(e.target.value as '' | NiveauClasse)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-semibold text-slate-900"
              >
                <option value="">-- Choisir un niveau --</option>
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {formatLevelForLang(c, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="new-lesson-groupe"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                👥 Groupe (obligatoire)
              </label>
              <select
                id="new-lesson-groupe"
                required
                value={newLessonGroupe}
                onChange={(e) => setNewLessonGroupe(e.target.value as TargetGroupe)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-semibold text-slate-900"
              >
                {TARGET_GROUPES.map((g) => (
                  <option key={g} value={g}>
                    {g === 'Tous' ? 'Tous (Groupes A et B)' : `Groupe ${g}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              Code École associé automatiquement :{' '}
              <span className="font-mono font-bold text-slate-700">
                {school?.codeEcole || 'Non configuré'}
              </span>
            </p>
            <button
              type="submit"
              disabled={creating}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold whitespace-nowrap"
            >
              {creating ? 'Création…' : 'Enregistrer la leçon'}
            </button>
          </div>
        </form>
      )}

      {/* 7. BARRE DE RECHERCHE ET FILTRES PROFESSIONNELS */}
      <section aria-label={t.lessonsFiltersBtn} className="space-y-3">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="relative flex-1">
            <Search
              className="w-5 h-5 text-[#1E3A8A] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label={t.lessonsSearchInputPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.lessonsSearchInputPlaceholder}
              className="w-full ps-12 pe-4 py-3 rounded-2xl border border-blue-100 bg-white shadow-[0_4px_16px_rgba(37,99,235,0.05)] focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm sm:text-base text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className="px-4 py-3 rounded-2xl border border-blue-100 bg-white hover:bg-blue-50/70 shadow-[0_4px_16px_rgba(37,99,235,0.05)] text-sm font-bold text-[#0F2C67] flex items-center gap-2 shrink-0 transition-colors"
          >
            <Filter className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <span>{t.lessonsFiltersBtn}</span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform duration-150 ${
                filtersOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {filtersOpen && (
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {/* Filtre 1 : Niveau (Verrouillé sur la classe de l'élève côté élève) */}
            <div className="relative inline-flex items-center">
              <GraduationCap
                className="w-4 h-4 text-blue-700 absolute start-3 pointer-events-none"
                aria-hidden="true"
              />
              {isStudentOnly && student ? (
                <select
                  aria-label={t.lessonsFilterAllLevels}
                  value={student.classe}
                  disabled
                  className="ps-9 pe-8 py-2 rounded-2xl border border-blue-100 bg-white text-xs sm:text-sm font-bold text-[#0F2C67] shadow-xs appearance-none cursor-not-allowed opacity-95"
                >
                  <option value={student.classe}>
                    {formatLevelForLang(student.classe, lang)}
                  </option>
                </select>
              ) : (
                <select
                  aria-label={t.lessonsFilterAllLevels}
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value as 'Toutes' | NiveauClasse)}
                  className="ps-9 pe-8 py-2 rounded-2xl border border-blue-100 bg-white hover:border-blue-300 text-xs sm:text-sm font-bold text-[#0F2C67] shadow-xs appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <option value="Toutes">{t.lessonsFilterAllLevels}</option>
                  {CLASSES.map((level) => (
                    <option key={level} value={level}>
                      {formatLevelForLang(level, lang)}
                    </option>
                  ))}
                </select>
              )}
              <ChevronDown
                className="w-3.5 h-3.5 text-slate-500 absolute end-2.5 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Filtre 2 : Année scolaire */}
            <div className="relative inline-flex items-center">
              <Calendar
                className="w-4 h-4 text-blue-700 absolute start-3 pointer-events-none"
                aria-hidden="true"
              />
              <select
                aria-label={t.lessonsFilterAllYears}
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="ps-9 pe-8 py-2 rounded-2xl border border-blue-100 bg-white hover:border-blue-300 text-xs sm:text-sm font-bold text-[#0F2C67] shadow-xs appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="Toutes">{t.lessonsFilterAllYears}</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-slate-500 absolute end-2.5 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Filtre 3 : Groupe */}
            <div className="relative inline-flex items-center">
              <Users
                className="w-4 h-4 text-blue-700 absolute start-3 pointer-events-none"
                aria-hidden="true"
              />
              <select
                aria-label={t.lessonsFilterAllGroups}
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value as 'Tous' | TargetGroupe)}
                className="ps-9 pe-8 py-2 rounded-2xl border border-blue-100 bg-white hover:border-blue-300 text-xs sm:text-sm font-bold text-[#0F2C67] shadow-xs appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="Tous">{t.lessonsFilterAllGroups}</option>
                <option value="A">{formatTargetGroupForLang('A', lang)}</option>
                <option value="B">{formatTargetGroupForLang('B', lang)}</option>
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-slate-500 absolute end-2.5 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Filtre 4 : Statut (Publiées / Toutes / Brouillons) */}
            <div className="relative inline-flex items-center">
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 absolute start-3 pointer-events-none"
                aria-hidden="true"
              />
              <select
                aria-label={t.lessonsFilterStatusPublished}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as LessonStatusFilter)}
                className="ps-9 pe-8 py-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 hover:border-emerald-300 text-xs sm:text-sm font-bold text-emerald-800 shadow-xs appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                <option value="all">{t.lessonsFilterStatusAll}</option>
                <option value="publie">{t.lessonsFilterStatusPublished}</option>
                {isProfMode && <option value="brouillon">{t.lessonsFilterStatusDraft}</option>}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-emerald-700 absolute end-2.5 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
        )}
      </section>

      {/* CÔTÉ PROF : Liste dédiée des Recherches ajoutées (conservée) */}
      {isProfMode &&
        displayedLessons.some((l) => Boolean(l.recherche_URL?.trim())) && (
          <section
            aria-label={t.lessonsRecherchesTitle}
            className="bg-white rounded-3xl border border-indigo-100 shadow-xs p-5 sm:p-6 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-[#0F2C67]">
                {t.lessonsRecherchesTitle}
              </h2>
              <button
                type="button"
                onClick={() =>
                  setRechercheModalTarget({
                    lesson: null,
                    classe: classFilter !== 'Toutes' ? classFilter : null,
                  })
                }
                className="px-3.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-extrabold transition-colors"
              >
                {t.lessonsAddRecherche}
              </button>
            </div>
            <div className="space-y-2">
              {displayedLessons
                .filter((l) => Boolean(l.recherche_URL?.trim()))
                .map((lesson) => (
                  <div
                    key={`recherche-row-${lesson.id}`}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <p className="text-sm font-bold text-slate-900 min-w-0">
                      <span dir="auto">{getTranslatedLessonTitle(lesson, lang)}</span>
                      <span className="text-slate-400 mx-1.5">-</span>
                      <span className="text-indigo-700">
                        {formatLevelForLang(lesson.classe, lang)}
                      </span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openLessonAtSubTab(lesson, 'recherche')}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {t.lessonsViewBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRechercheModalTarget({ lesson, classe: lesson.classe })
                        }
                        className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {t.lessonsEditBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecherche(lesson)}
                        className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {t.lessonsDeleteBtn}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        )}

      {/* 8. SECTION « MES APPRENTISSAGES » */}
      <section aria-labelledby="mes-apprentissages-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-blue-100/80 text-blue-600 flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6" aria-hidden="true" />
            </span>
            <h2
              id="mes-apprentissages-heading"
              className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2C67]"
            >
              {t.lessonsMyLearningTitle}
            </h2>
          </div>

          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs sm:text-sm font-bold shadow-2xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>{t.lessonsAvailableCount(displayedLessons.length)}</span>
          </span>
        </div>

        {/* 9–12. CARTES DES LEÇONS DYNAMIQUES */}
        {displayedLessons.length === 0 ? (
          <div className="bg-white rounded-3xl border border-blue-100 shadow-sm p-10 text-center">
            <div className="text-5xl mb-3">
              {isStudentOnly && student
                ? LEVEL_EMOJIS[student.classe]
                : classFilter !== 'Toutes'
                  ? LEVEL_EMOJIS[classFilter]
                  : '📚'}
            </div>
            <h3 className="font-display text-xl font-extrabold text-[#0F2C67]">
              {searchQuery.trim() ? t.lessonsEmptySearch : t.lessonsEmptyTitle}
            </h3>
            <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
              {isProfMode ? t.lessonsEmptySubProf : t.lessonsEmptySubStudent}
            </p>
          </div>
        ) : (
          <div className="space-y-4 sm:space-y-5">
            {displayedLessons.map((lesson, idx) => {
              const isHidden = lesson.masquee === true;
              const translatedTitle = getTranslatedLessonTitle(lesson, lang);
              const translatedResume = getTranslatedLessonResume(lesson, lang);
              const shortDescription = getLessonShortDescription(lesson, translatedResume);
              const schoolYear = getLessonSchoolYear(lesson.createdAt);
              const topic = getLessonIllustrationTopic(lesson.titre);

              const progress = computeLessonProgress({
                lesson,
                exercises,
                results,
                exerciseSubmissions,
                recherches,
                studentId: isStudentOnly ? student?.id : null,
                isProfMode,
                isResumeOpened: openedLessonSet.has(lesson.id),
              });

              const ctaLabel = isStudentOnly
                ? progress.completed
                  ? t.lessonsCtaReview
                  : progress.started
                    ? t.lessonsCtaContinue
                    : t.lessonsCtaStart
                : t.lessonsCtaStart;

              return (
                <article
                  key={lesson.id}
                  style={{ animationDelay: `${Math.min(idx, 6) * 55}ms` }}
                  className={`rounded-3xl border p-4 sm:p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(37,99,235,0.1)] animate-card-enter ${
                    isProfMode && isHidden
                      ? 'bg-amber-50/40 border-amber-300 shadow-sm'
                      : 'bg-white border-blue-100/90 shadow-[0_8px_28px_rgba(37,99,235,0.06)]'
                  }`}
                >
                  {/* Top Metadata Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-blue-50">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="px-2.5 py-1 rounded-xl bg-blue-50 border border-blue-100 text-xs font-extrabold text-blue-700">
                        {formatLevelForLang(lesson.classe, lang)}
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-sky-50 border border-sky-100 text-xs font-bold text-sky-800">
                        {schoolYear}
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-violet-50 border border-violet-100 text-xs font-bold text-violet-700">
                        {formatTargetGroupForLang(lesson.groupe, lang)}
                      </span>
                      {isProfMode && isHidden && (
                        <span className="px-2.5 py-1 rounded-xl bg-amber-100 border border-amber-300 text-xs font-extrabold text-amber-900">
                          {t.lessonsHiddenBadge}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold border ${
                          lesson.statut === 'publie'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                      >
                        {lesson.statut === 'publie' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Pencil className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                        )}
                        <span>
                          {lesson.statut === 'publie'
                            ? t.lessonsBadgePublished
                            : t.lessonsBadgeDraft}
                        </span>
                      </span>

                      <span className="px-2.5 py-1 rounded-xl bg-blue-50 border border-blue-100 text-xs font-extrabold text-blue-700">
                        {t.lessonsCardNumber(idx + 1)}
                      </span>
                    </div>
                  </div>

                  {/* Card Middle: Left Illustration + Center Info + Right 2x2 Sub-rubrics */}
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-center">
                    {/* Left Illustration */}
                    <div className="md:col-span-3">
                      <LessonIllustration
                        topic={topic}
                        className="w-full h-36 sm:h-40 md:h-44"
                      />
                    </div>

                    {/* Center Title, Description & Real Progression Bar */}
                    <div className="md:col-span-5 space-y-2.5 min-w-0">
                      <h3
                        dir="auto"
                        className="font-display text-xl sm:text-2xl font-extrabold text-[#0F2C67] leading-snug"
                      >
                        {translatedTitle}
                      </h3>

                      <p
                        dir="auto"
                        className="text-sm text-slate-600 leading-relaxed line-clamp-3"
                      >
                        {shortDescription}
                      </p>

                      {/* Real Progression Bar */}
                      <div className="pt-1 flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F2C67] shrink-0">
                          <BarChart3 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                          <span>
                            {isProfMode ? t.lessonsReadinessLabel : t.lessonsProgressLabel}
                          </span>
                        </span>
                        <div
                          role="progressbar"
                          aria-valuenow={progress.progressPercent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${t.lessonsProgressLabel} ${progress.progressPercent}%`}
                          className="flex-1 h-2.5 rounded-full bg-slate-100 border border-blue-100/60 overflow-hidden"
                        >
                          <div
                            style={{
                              width:
                                progress.progressPercent === 0
                                  ? '0%'
                                  : `${Math.max(6, progress.progressPercent)}%`,
                            }}
                            className={`h-full rounded-full transition-all duration-500 ${
                              progress.progressPercent === 100
                                ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                                : 'bg-gradient-to-r from-blue-500 to-blue-600'
                            }`}
                          />
                        </div>
                        <span className="text-xs font-extrabold text-[#0F2C67] tabular-nums shrink-0">
                          {progress.progressPercent}%
                        </span>
                      </div>
                    </div>

                    {/* Right 2x2 Interactive Sub-Rubric Tiles */}
                    <div className="md:col-span-4 grid grid-cols-2 gap-2.5">
                      {/* 1. Résumé (Bleu) */}
                      <button
                        type="button"
                        onClick={() => openLessonAtSubTab(lesson, 'resume')}
                        className="relative group rounded-2xl bg-[#EDF5FF] hover:bg-[#E0EEFF] border border-[#CFE2FF] p-3 text-center flex flex-col items-center justify-center gap-1.5 transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <span className="w-9 h-9 rounded-xl bg-white text-blue-600 shadow-2xs flex items-center justify-center group-hover:scale-105 transition-transform">
                          <BookOpen className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <span className="text-xs sm:text-[13px] font-bold text-[#0F2C67]">
                          {t.lessonsTabResume}
                        </span>
                        {progress.resumeDone && (
                          <span
                            className="absolute top-2 end-2 w-2 h-2 rounded-full bg-blue-600"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {/* 2. Exercices (Orange) */}
                      <button
                        type="button"
                        onClick={() => openLessonAtSubTab(lesson, 'exercice')}
                        className="relative group rounded-2xl bg-[#FFF6EA] hover:bg-[#FFEDD5] border border-[#FDE2B8] p-3 text-center flex flex-col items-center justify-center gap-1.5 transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                      >
                        <span className="w-9 h-9 rounded-xl bg-white text-amber-500 shadow-2xs flex items-center justify-center group-hover:scale-105 transition-transform">
                          <Puzzle className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <span className="text-xs sm:text-[13px] font-bold text-[#0F2C67]">
                          {t.lessonsTabExercisesPlural}
                        </span>
                        {(progress.exerciceDone || progress.hasExercice) && (
                          <span
                            className={`absolute top-2 end-2 w-2 h-2 rounded-full ${
                              progress.exerciceDone ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {/* 3. Évaluation (Vert) */}
                      <button
                        type="button"
                        onClick={() => openLessonAtSubTab(lesson, 'evaluation')}
                        className="relative group rounded-2xl bg-[#ECFDF3] hover:bg-[#DCFCE7] border border-[#BCEFD1] p-3 text-center flex flex-col items-center justify-center gap-1.5 transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                      >
                        <span className="w-9 h-9 rounded-xl bg-white text-emerald-600 shadow-2xs flex items-center justify-center group-hover:scale-105 transition-transform">
                          <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <span className="text-xs sm:text-[13px] font-bold text-[#0F2C67]">
                          {t.lessonsTabEvaluation}
                        </span>
                        {(progress.evaluationDone || progress.hasEvaluation) && (
                          <span
                            className="absolute top-2 end-2 w-2 h-2 rounded-full bg-emerald-600"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {/* 4. Recherche (Violet) */}
                      <button
                        type="button"
                        onClick={() => openLessonAtSubTab(lesson, 'recherche')}
                        className="relative group rounded-2xl bg-[#F6EEFF] hover:bg-[#EDE0FF] border border-[#E4CCFF] p-3 text-center flex flex-col items-center justify-center gap-1.5 transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                      >
                        <span className="w-9 h-9 rounded-xl bg-white text-violet-600 shadow-2xs flex items-center justify-center group-hover:scale-105 transition-transform">
                          <Search className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <span className="text-xs sm:text-[13px] font-bold text-[#0F2C67]">
                          {t.lessonsTabRecherche}
                        </span>
                        {(progress.rechercheDone || progress.hasRecherche) && (
                          <span
                            className="absolute top-2 end-2 w-2 h-2 rounded-full bg-violet-600"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Primary Action CTA Button */}
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => openLessonAtSubTab(lesson, 'resume')}
                      className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#1E40AF] hover:from-[#1D4ED8] hover:to-[#1E3A8A] text-white text-sm sm:text-base font-extrabold shadow-[0_6px_18px_rgba(37,99,235,0.28)] hover:shadow-[0_8px_22px_rgba(37,99,235,0.35)] active:scale-[0.99] transition-all flex items-center justify-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600"
                    >
                      <Play className="w-4 h-4 fill-current shrink-0 rtl:rotate-180" aria-hidden="true" />
                      <span>{ctaLabel}</span>
                      <ChevronRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Preserved Prof Quick Controls */}
                  {isProfMode && (
                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div
                        role="group"
                        aria-label={`Visibilité de ${lesson.titre}`}
                        className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5"
                      >
                        <button
                          type="button"
                          disabled={togglingVisibilityId === lesson.id}
                          aria-pressed={!isHidden}
                          onClick={() => handleToggleLessonVisibility(lesson, false)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            !isHidden
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {t.lessonsShowBtn}
                        </button>
                        <button
                          type="button"
                          disabled={togglingVisibilityId === lesson.id}
                          aria-pressed={isHidden}
                          onClick={() => handleToggleLessonVisibility(lesson, true)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            isHidden
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {t.lessonsHideBtn}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setRechercheModalTarget({ lesson, classe: lesson.classe })
                          }
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                            progress.hasRecherche
                              ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                          }`}
                        >
                          {progress.hasRecherche
                            ? `🔍 ${t.lessonsTabRecherche}`
                            : t.lessonsAddRecherche}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditLesson(lesson)}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          {t.lessonsEditBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLessonToDelete(lesson)}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          {t.lessonsDeleteBtn}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {isProfMode && rechercheModalTarget && (
        <ProfRechercheForm
          lessons={lessons}
          initialLesson={rechercheModalTarget.lesson}
          initialClasse={rechercheModalTarget.classe}
          onSave={handleSaveRecherche}
          onClose={() => setRechercheModalTarget(null)}
        />
      )}

      {isProfMode && editingLesson && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-lesson-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEditLesson}
            className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4"
          >
            <h3
              id="edit-lesson-modal-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              ✏️ Modifier la leçon
            </h3>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="edit-lesson-title"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Titre de la leçon
                </label>
                <input
                  id="edit-lesson-title"
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-semibold"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-lesson-classe"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Niveau / Classe
                  </label>
                  <select
                    id="edit-lesson-classe"
                    value={editClasse}
                    onChange={(e) => setEditClasse(e.target.value as NiveauClasse)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold"
                  >
                    {CLASSES.map((c) => (
                      <option key={c} value={c}>
                        {formatLevelForLang(c, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="edit-lesson-groupe"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    Groupe
                  </label>
                  <select
                    id="edit-lesson-groupe"
                    value={editGroupe}
                    onChange={(e) => setEditGroupe(e.target.value as TargetGroupe)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold"
                  >
                    {TARGET_GROUPES.map((g) => (
                      <option key={g} value={g}>
                        {g === 'Tous' ? 'Tous (Groupes A et B)' : `Groupe ${g}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingEditLesson}
                onClick={() => setEditingLesson(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingEditLesson || !editTitle.trim()}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {savingEditLesson ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {isProfMode && lessonToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-lesson-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-lesson-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Voulez-vous vraiment supprimer cette leçon ?
            </h3>
            <p className="text-sm text-slate-600">
              La leçon <strong>{lessonToDelete.titre}</strong> sera supprimée définitivement.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingLesson}
                onClick={() => setLessonToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
              >
                Non
              </button>
              <button
                type="button"
                disabled={deletingLesson}
                onClick={handleConfirmDeleteLesson}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {deletingLesson ? 'Suppression…' : 'Oui'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
