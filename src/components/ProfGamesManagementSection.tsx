import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Gamepad2,
  History,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Star,
  Trash2,
  Trophy,
  Unlock,
  X,
} from 'lucide-react';
import type {
  CustomGameActivityRecord,
  GameResultRecord,
  NiveauClasse,
  Result,
  School,
  Student,
} from '../types';
import { GAME_CATEGORIES, GAME_LEVELS, getCategoryById, type GameCategoryId } from '../utils/gamesSessionLogic';
import { GAME_DIFFICULTIES, type GameDifficulty } from '../utils/gamesLogic';
import { ALL_GAME_ACTIVITIES } from '../utils/gamesCatalog';
import {
  DEFAULT_GAME_UNLOCK_THRESHOLDS,
  MAX_GAME_UNLOCK_XP,
  MIN_GAME_UNLOCK_XP,
  sanitizeGameUnlockThresholds,
  validateGameUnlockThresholds,
} from '../utils/gamesUnlockLogic';
import {
  DELETE_HISTORY_CONFIRM_MESSAGE,
  DELETE_HISTORY_CONFIRM_WORD,
  STUDENTS_PER_GAMES_PAGE,
  buildStudentGamesAdminOverview,
  isDeleteHistoryConfirmationValid,
  paginateGamesList,
  validateCustomGameActivityInput,
  type StudentGamesAdminRow,
} from '../utils/gamesAdminLogic';
import { formatShortDate } from '../utils/robotixLogic';
import {
  GAME_CARDS_CONFIG,
  sanitizeGameCategoryOverrides,
  setSingleCategoryOverride,
  type GameCategoryOverridesMap,
} from '../utils/gamesCardsConfig';
import { StudentAvatar } from './StudentAvatar';

interface ProfGamesManagementSectionProps {
  students: Student[];
  results: Result[];
  school: School | null;
  gameResults: GameResultRecord[];
  customGameActivities: CustomGameActivityRecord[];
  profEmail: string | null;
  onUpdateSchoolGameThresholds?: (
    thresholds: Record<string, number | string>,
    schoolId?: string
  ) => Promise<void>;
  onUpdateSchoolGameCategoryStatuses?: (
    statuses: GameCategoryOverridesMap,
    schoolId?: string
  ) => Promise<void>;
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
}

type GamesAdminSubTab = 'students' | 'thresholds' | 'activities';

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return m > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}

export function ProfGamesManagementSection({
  students,
  results,
  school,
  gameResults,
  customGameActivities,
  profEmail,
  onUpdateSchoolGameThresholds,
  onUpdateSchoolGameCategoryStatuses,
  onSaveCustomGameActivity,
  onDeleteCustomGameActivity,
  onResetStudentGameProgress,
  onDeleteAllGameHistory,
}: ProfGamesManagementSectionProps) {
  const [subTab, setSubTab] = useState<GamesAdminSubTab>('students');

  // Student list search, filter & pagination (5 par page)
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'Toutes' | NiveauClasse>('Toutes');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const studentsListTopRef = useRef<HTMLElement | null>(null);

  // Reset progress confirmation modal (never uses window.confirm)
  const [studentToReset, setStudentToReset] = useState<StudentGamesAdminRow | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);

  // Delete game history confirmation modal (requires typing SUPPRIMER)
  const [historyDeleteTarget, setHistoryDeleteTarget] = useState<
    { scope: 'student'; student: StudentGamesAdminRow } | { scope: 'all' } | null
  >(null);
  const [deleteHistoryInput, setDeleteHistoryInput] = useState('');
  const [deletingHistory, setDeletingHistory] = useState(false);

  // XP thresholds editor
  const [thresholdDrafts, setThresholdDrafts] = useState<Record<string, string>>(() => {
    const initial = sanitizeGameUnlockThresholds(school?.gameUnlockThresholds);
    return Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  });
  const [savingThresholds, setSavingThresholds] = useState(false);
  const [thresholdsFeedback, setThresholdsFeedback] = useState<string | null>(null);

  useEffect(() => {
    const synced = sanitizeGameUnlockThresholds(school?.gameUnlockThresholds);
    setThresholdDrafts(
      Object.fromEntries(Object.entries(synced).map(([k, v]) => [k, String(v)]))
    );
  }, [school?.gameUnlockThresholds]);

  // Independent teacher override per category ('open' | 'locked' | omitted='auto' XP)
  const [categoryOverrides, setCategoryOverrides] = useState<GameCategoryOverridesMap>(() =>
    sanitizeGameCategoryOverrides(school?.gameCategoryStatuses)
  );
  const [savingCategoryStatusId, setSavingCategoryStatusId] = useState<GameCategoryId | null>(null);
  const [categoryStatusFeedback, setCategoryStatusFeedback] = useState<string | null>(null);

  useEffect(() => {
    setCategoryOverrides(sanitizeGameCategoryOverrides(school?.gameCategoryStatuses));
  }, [school?.gameCategoryStatuses]);

  const handleSetCategoryMode = async (
    categoryId: GameCategoryId,
    mode: 'auto' | 'open' | 'locked'
  ) => {
    if (!onUpdateSchoolGameCategoryStatuses) return;
    const prev = categoryOverrides;
    const next = setSingleCategoryOverride(prev, categoryId, mode);
    const cardCfg = GAME_CARDS_CONFIG.find((c) => c.id === categoryId);
    setCategoryOverrides(next);
    setSavingCategoryStatusId(categoryId);
    setCategoryStatusFeedback(null);
    try {
      await onUpdateSchoolGameCategoryStatuses(next, school?.id);
      const label =
        mode === 'open'
          ? 'Ouverte (accessible immédiatement chez les élèves)'
          : mode === 'locked'
          ? 'Verrouillée (bloquée immédiatement chez les élèves)'
          : 'Automatique (selon le seuil XP officiel)';
      setCategoryStatusFeedback(
        `${cardCfg?.order ?? ''}. ${cardCfg?.title ?? categoryId} : ${label}.`
      );
    } catch (err) {
      setCategoryOverrides(prev);
      setCategoryStatusFeedback(
        err instanceof Error ? err.message : 'Impossible de mettre à jour le statut.'
      );
    } finally {
      setSavingCategoryStatusId(null);
    }
  };

  // Custom activities & questions CRUD state
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [formCategory, setFormCategory] = useState<GameCategoryId>('culture');
  const [formLevel, setFormLevel] = useState<NiveauClasse>('1APIC');
  const [formDifficulty, setFormDifficulty] = useState<GameDifficulty>('facile');
  const [formKind, setFormKind] = useState<'mcq' | 'fill_code'>('mcq');
  const [formTitle, setFormTitle] = useState('');
  const [formInstruction, setFormInstruction] = useState('');
  const [formExplanation, setFormExplanation] = useState('');
  const [formPrompt, setFormPrompt] = useState('');
  const [formCodeSnippet, setFormCodeSnippet] = useState('');
  const [formOptions, setFormOptions] = useState<string[]>(['', '', '']);
  const [formCorrectIndex, setFormCorrectIndex] = useState(0);
  const [formCodeBefore, setFormCodeBefore] = useState('');
  const [formCodeAfter, setFormCodeAfter] = useState('');
  const [formCanonicalAnswer, setFormCanonicalAnswer] = useState('');
  const [formAcceptedExtra, setFormAcceptedExtra] = useState('');
  const [savingActivity, setSavingActivity] = useState(false);
  const [activityFeedback, setActivityFeedback] = useState<string | null>(null);
  const [activityToDelete, setActivityToDelete] = useState<CustomGameActivityRecord | null>(null);
  const [deletingActivity, setDeletingActivity] = useState(false);
  const [activityFilterCat, setActivityFilterCat] = useState<'toutes' | GameCategoryId>('toutes');

  const overviewRows = useMemo(
    () =>
      buildStudentGamesAdminOverview({
        students,
        results,
        gameResults,
        thresholds: school?.gameUnlockThresholds,
        search: searchQuery,
        levelFilter,
      }),
    [students, results, gameResults, school?.gameUnlockThresholds, searchQuery, levelFilter]
  );

  const pagination = useMemo(
    () => paginateGamesList(overviewRows, currentPage, STUDENTS_PER_GAMES_PAGE),
    [overviewRows, currentPage]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, levelFilter]);

  useEffect(() => {
    if (currentPage > pagination.totalPages) {
      setCurrentPage(pagination.totalPages);
    }
  }, [currentPage, pagination.totalPages]);

  const handlePageChange = (nextPage: number) => {
    const target = Math.min(pagination.totalPages, Math.max(1, nextPage));
    setCurrentPage(target);
    studentsListTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const selectedRow = useMemo(() => {
    if (!selectedStudentId) return null;
    return overviewRows.find((r) => r.student.id === selectedStudentId) ?? null;
  }, [overviewRows, selectedStudentId]);

  const recentGlobalHistory = useMemo(() => {
    const studentMap = new Map(students.map((s) => [s.id, s]));
    return [...gameResults]
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
      .slice(0, 15)
      .map((rec) => ({
        record: rec,
        student: studentMap.get(rec.studentId) ?? null,
      }));
  }, [gameResults, students]);

  const filteredCustomActivities = useMemo(() => {
    if (activityFilterCat === 'toutes') return customGameActivities;
    return customGameActivities.filter((a) => a.category === activityFilterCat);
  }, [customGameActivities, activityFilterCat]);

  const resetActivityForm = () => {
    setEditingActivityId(null);
    setFormCategory('culture');
    setFormLevel('1APIC');
    setFormDifficulty('facile');
    setFormKind('mcq');
    setFormTitle('');
    setFormInstruction('');
    setFormExplanation('');
    setFormPrompt('');
    setFormCodeSnippet('');
    setFormOptions(['', '', '']);
    setFormCorrectIndex(0);
    setFormCodeBefore('');
    setFormCodeAfter('');
    setFormCanonicalAnswer('');
    setFormAcceptedExtra('');
  };

  const startEditActivity = (act: CustomGameActivityRecord) => {
    setEditingActivityId(act.id);
    setFormCategory(act.category);
    setFormLevel(act.level);
    setFormDifficulty(act.difficulty);
    setFormKind(act.kind);
    setFormTitle(act.title);
    setFormInstruction(act.instruction);
    setFormExplanation(act.explanation);
    setFormPrompt(act.prompt ?? '');
    setFormCodeSnippet(act.codeSnippet ?? '');
    setFormOptions(
      act.options && act.options.length >= 2 ? [...act.options] : ['', '', '']
    );
    setFormCorrectIndex(act.correctIndex ?? 0);
    setFormCodeBefore(act.codeBefore ?? '');
    setFormCodeAfter(act.codeAfter ?? '');
    setFormCanonicalAnswer(act.canonicalAnswer ?? '');
    setFormAcceptedExtra(
      (act.acceptedAnswers ?? [])
        .filter((a) => a !== act.canonicalAnswer)
        .join(', ')
    );
    setActivityFeedback(null);
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveCustomGameActivity) return;
    setActivityFeedback(null);

    const validation = validateCustomGameActivityInput(
      {
        id: editingActivityId ?? undefined,
        category: formCategory,
        level: formLevel,
        difficulty: formDifficulty,
        kind: formKind,
        title: formTitle,
        instruction: formInstruction,
        explanation: formExplanation,
        prompt: formPrompt,
        codeSnippet: formCodeSnippet,
        options: formOptions,
        correctIndex: formCorrectIndex,
        codeBefore: formCodeBefore,
        codeAfter: formCodeAfter,
        canonicalAnswer: formCanonicalAnswer,
        acceptedAnswers: formAcceptedExtra
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      },
      { updatedBy: profEmail ?? 'professeur' }
    );

    if (!validation.ok) {
      setActivityFeedback(`⚠️ ${validation.error}`);
      return;
    }

    setSavingActivity(true);
    try {
      await onSaveCustomGameActivity(validation.record);
      setActivityFeedback(
        editingActivityId
          ? '✅ Activité mise à jour et disponible dans les jeux.'
          : '✅ Nouvelle activité ajoutée et disponible dans les jeux.'
      );
      resetActivityForm();
    } catch (err) {
      setActivityFeedback(
        `⚠️ ${
          err instanceof Error
            ? err.message
            : "Impossible d'enregistrer l'activité personnalisée."
        }`
      );
    } finally {
      setSavingActivity(false);
    }
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSchoolGameThresholds) return;
    setThresholdsFeedback(null);
    const validation = validateGameUnlockThresholds(thresholdDrafts);
    if (!validation.ok) {
      setThresholdsFeedback(`⚠️ ${validation.error}`);
      return;
    }
    setSavingThresholds(true);
    try {
      await onUpdateSchoolGameThresholds(validation.thresholds, school?.id);
      setThresholdsFeedback(
        '✅ Seuils de déverrouillage enregistrés et appliqués immédiatement.'
      );
    } catch (err) {
      setThresholdsFeedback(
        `⚠️ ${
          err instanceof Error
            ? err.message
            : 'Impossible de sauvegarder les seuils XP.'
        }`
      );
    } finally {
      setSavingThresholds(false);
    }
  };

  const handleConfirmReset = async () => {
    if (!studentToReset || !onResetStudentGameProgress) return;
    setResetting(true);
    setResetFeedback(null);
    try {
      const res = await onResetStudentGameProgress(studentToReset.student.id);
      setResetFeedback(
        `✅ Progression de jeu réinitialisée pour ${studentToReset.student.prenom} ${studentToReset.student.nom} (${res.deletedCount} résultat${res.deletedCount > 1 ? 's' : ''} supprimé${res.deletedCount > 1 ? 's' : ''}). Les XP pédagogiques et les notes restent intacts.`
      );
      setStudentToReset(null);
    } catch (err) {
      setResetFeedback(
        `⚠️ ${
          err instanceof Error
            ? err.message
            : 'Impossible de réinitialiser la progression de jeu.'
        }`
      );
    } finally {
      setResetting(false);
    }
  };

  const handleConfirmDeleteHistory = async () => {
    if (!historyDeleteTarget) return;
    if (!isDeleteHistoryConfirmationValid(deleteHistoryInput)) return;

    setDeletingHistory(true);
    setResetFeedback(null);
    try {
      if (historyDeleteTarget.scope === 'all') {
        if (!onDeleteAllGameHistory) return;
        await onDeleteAllGameHistory();
      } else {
        if (!onResetStudentGameProgress) return;
        await onResetStudentGameProgress(historyDeleteTarget.student.student.id);
      }
      setHistoryDeleteTarget(null);
      setDeleteHistoryInput('');
      setResetFeedback('Historique supprimé');
    } catch (err) {
      setResetFeedback(
        `⚠️ ${
          err instanceof Error
            ? err.message
            : "Impossible de supprimer l'historique des jeux et défis."
        }`
      );
    } finally {
      setDeletingHistory(false);
    }
  };

  const totalStarsAll = useMemo(
    () => gameResults.reduce((acc, r) => acc + r.stars, 0),
    [gameResults]
  );

  return (
    <div data-testid="prof-games-management-section" className="space-y-6">
      {/* Header summary card */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
              <Gamepad2 className="w-6 h-6 text-blue-600 shrink-0" aria-hidden="true" />
              <span>Gestion des jeux et défis informatiques</span>
            </h2>
            <p className="text-sm text-slate-600 max-w-3xl">
              Suivi des élèves, état des 8 catégories progressives, historique des défis, seuils XP
              et gestion des questions. Les récompenses de jeux restent strictement séparées des XP
              pédagogiques et des notes scolaires.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="rounded-2xl bg-blue-50 border border-blue-200 px-3.5 py-2 text-center">
              <p className="text-[11px] font-bold text-blue-700">Élèves</p>
              <p className="font-display text-lg font-extrabold text-blue-950 tabular-nums">
                {students.length}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-center">
              <p className="text-[11px] font-bold text-amber-800">Défis joués</p>
              <p className="font-display text-lg font-extrabold text-amber-950 tabular-nums">
                {gameResults.length}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-center">
              <p className="text-[11px] font-bold text-emerald-800">Étoiles</p>
              <p className="font-display text-lg font-extrabold text-emerald-950 tabular-nums">
                {totalStarsAll}
              </p>
            </div>
          </div>
        </div>

        {/* Sub-navigation inside the teacher games management section */}
        <div
          role="tablist"
          aria-label="Sections de gestion des jeux"
          className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100"
        >
          <button
            type="button"
            role="tab"
            data-testid="prof-games-subtab-students"
            aria-selected={subTab === 'students'}
            onClick={() => setSubTab('students')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              subTab === 'students'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Trophy className="w-4 h-4" aria-hidden="true" />
            <span>Élèves, scores &amp; historique</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="prof-games-subtab-thresholds"
            aria-selected={subTab === 'thresholds'}
            onClick={() => setSubTab('thresholds')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              subTab === 'thresholds'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>Seuils XP des catégories</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="prof-games-subtab-activities"
            aria-selected={subTab === 'activities'}
            onClick={() => setSubTab('activities')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors ${
              subTab === 'activities'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Activités &amp; questions ({customGameActivities.length})</span>
          </button>
        </div>
      </section>

      {/* SUB-TAB 1 : ÉLÈVES, XP OFFICIELS, 8 CATÉGORIES, SCORES, HISTORIQUE & RESET */}
      {subTab === 'students' && (
        <div className="space-y-6">
          {resetFeedback && (
            <div
              role="status"
              data-testid="prof-games-reset-feedback"
              className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-800 flex items-center justify-between gap-3"
            >
              <span>{resetFeedback}</span>
              <button
                type="button"
                aria-label="Fermer le message"
                onClick={() => setResetFeedback(null)}
                className="p-1 rounded-lg hover:bg-slate-200 text-slate-600"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Filters */}
          <section
            ref={studentsListTopRef}
            className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4 scroll-mt-4"
          >
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="prof-games-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un élève (nom, prénom, code élève, groupe)..."
                  aria-label="Rechercher un élève"
                  className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-medium text-slate-900"
                />
              </div>

              <div
                role="group"
                aria-label="Filtrer par niveau scolaire"
                className="flex flex-wrap items-center gap-1.5"
              >
                {(['Toutes', ...GAME_LEVELS] as const).map((lvl) => {
                  const active = levelFilter === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      data-testid={`prof-games-filter-${lvl}`}
                      aria-pressed={active}
                      onClick={() => setLevelFilter(lvl)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      {lvl === 'Toutes' ? 'Tous niveaux' : lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            {overviewRows.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center text-sm text-slate-500">
                Aucun élève trouvé pour ces critères.
              </div>
            ) : (
              <div className="space-y-3" data-testid="prof-games-students-list">
                {pagination.pageItems.map((row) => {
                  const isSelected = selectedStudentId === row.student.id;
                  return (
                    <article
                      key={row.student.id}
                      data-testid={`prof-games-student-${row.student.id}`}
                      className={`rounded-2xl border p-4 transition-colors ${
                        isSelected
                          ? 'border-blue-400 bg-blue-50/40'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <StudentAvatar
                            avatar={row.student.avatar}
                            photoUrl={row.student.photo_URL}
                            alt={`${row.student.prenom} ${row.student.nom}`}
                            sizeClass="w-11 h-11"
                            textClass="text-2xl"
                            roundedClass="rounded-xl"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">
                              {row.student.prenom} {row.student.nom}
                            </p>
                            <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="font-bold text-blue-700">
                                {row.student.classe}
                              </span>
                              <span>· {row.student.groupe}</span>
                              {row.student.codeEleve && (
                                <span className="font-mono text-slate-500">
                                  · {row.student.codeEleve}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
                          <span className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 font-extrabold text-blue-800">
                            {row.officialXp} XP officiels
                          </span>
                          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 font-extrabold text-emerald-800">
                            {row.unlockState.unlockedCount}/8 débloquées
                          </span>
                          <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 font-bold text-amber-900 inline-flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                            <span>
                              {row.rewardsSummary.totalChallenges} défi
                              {row.rewardsSummary.totalChallenges > 1 ? 's' : ''} ·{' '}
                              {row.rewardsSummary.totalStars}★
                            </span>
                          </span>
                          {row.bestPercentOverall !== null && (
                            <span className="px-3 py-1.5 rounded-xl bg-slate-100 font-bold text-slate-800">
                              Record {row.bestPercentOverall}%
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-testid={`prof-games-toggle-detail-${row.student.id}`}
                            onClick={() =>
                              setSelectedStudentId((prev) =>
                                prev === row.student.id ? null : row.student.id
                              )
                            }
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                              isSelected
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-slate-50 hover:bg-blue-50 text-slate-800 border-slate-200'
                            }`}
                          >
                            {isSelected ? 'Masquer détail' : 'Voir catégories & historique'}
                          </button>

                          {onResetStudentGameProgress && (
                            <>
                              <button
                                type="button"
                                data-testid={`prof-games-reset-btn-${row.student.id}`}
                                disabled={row.gameRecords.length === 0}
                                onClick={() => {
                                  setResetFeedback(null);
                                  setStudentToReset(row);
                                }}
                                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-45 disabled:cursor-not-allowed text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Réinitialiser jeux</span>
                              </button>
                              <button
                                type="button"
                                data-testid={`prof-games-delete-history-btn-${row.student.id}`}
                                disabled={row.gameRecords.length === 0}
                                onClick={() => {
                                  setResetFeedback(null);
                                  setDeleteHistoryInput('');
                                  setHistoryDeleteTarget({
                                    scope: 'student',
                                    student: row,
                                  });
                                }}
                                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Supprimer l&apos;historique</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Compact 8-category status row */}
                      <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
                        {row.unlockState.categories.map((catStatus) => (
                          <div
                            key={catStatus.id}
                            title={`${catStatus.order}. ${catStatus.category.title} (${catStatus.threshold} XP) — ${
                              catStatus.unlocked ? 'Débloquée' : 'Verrouillée'
                            }`}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 min-w-0 ${
                              catStatus.unlocked
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-slate-50 border-slate-200 text-slate-500'
                            }`}
                          >
                            {catStatus.unlocked ? (
                              <Unlock className="w-3 h-3 shrink-0" aria-hidden="true" />
                            ) : (
                              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                            )}
                            <span className="truncate">
                              {catStatus.order}. {catStatus.category.title.replace(/^Défis\s+/i, '')}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Expanded detail: rewards + full game history */}
                      {isSelected && (
                        <div className="mt-4 pt-4 border-t border-blue-200/70 space-y-4">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                            <div className="rounded-xl bg-white border border-slate-200 p-3">
                              <p className="text-[11px] font-bold text-slate-500">
                                XP pédagogiques
                              </p>
                              <p className="font-display text-lg font-extrabold text-blue-700 tabular-nums">
                                {row.officialXp} XP
                              </p>
                              <p className="text-[10px] text-slate-500">Lecture seule</p>
                            </div>
                            <div className="rounded-xl bg-white border border-slate-200 p-3">
                              <p className="text-[11px] font-bold text-slate-500">Étoiles jeux</p>
                              <p className="font-display text-lg font-extrabold text-amber-600 tabular-nums">
                                {row.rewardsSummary.totalStars} ★
                              </p>
                            </div>
                            <div className="rounded-xl bg-white border border-slate-200 p-3">
                              <p className="text-[11px] font-bold text-slate-500">Trophées jeux</p>
                              <p className="font-display text-lg font-extrabold text-emerald-700 tabular-nums">
                                {row.rewardsSummary.unlockedTrophies.length}
                              </p>
                            </div>
                            <div className="rounded-xl bg-white border border-slate-200 p-3">
                              <p className="text-[11px] font-bold text-slate-500">Badges jeux</p>
                              <p className="font-display text-lg font-extrabold text-purple-700 tabular-nums">
                                {row.rewardsSummary.unlockedBadges.length}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <h4 className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                              <History className="w-4 h-4 text-blue-600" aria-hidden="true" />
                              <span>
                                Historique des défis réalisés ({row.gameRecords.length})
                              </span>
                            </h4>
                            {row.gameRecords.length === 0 ? (
                              <p className="text-xs text-slate-500 bg-white border border-slate-200 rounded-xl p-3">
                                Aucun défi de jeu terminé pour cet élève.
                              </p>
                            ) : (
                              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                                {row.gameRecords.map((rec) => {
                                  const catDef = getCategoryById(rec.categoryId as GameCategoryId);
                                  return (
                                    <div
                                      key={rec.id}
                                      className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <span className="font-bold text-slate-900">
                                          {catDef ? `${catDef.order}. ${catDef.title}` : rec.categoryId}
                                        </span>
                                        <span className="text-slate-500 ms-2">
                                          {rec.level} · {rec.difficulty}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-3 tabular-nums">
                                        <span className="font-extrabold text-blue-700">
                                          {rec.correctCount}/{rec.total} ({rec.percent}%)
                                        </span>
                                        <span className="text-amber-600 font-bold">
                                          {'★'.repeat(rec.stars)}
                                          {'☆'.repeat(Math.max(0, 3 - rec.stars))}
                                        </span>
                                        <span className="text-slate-500">
                                          {formatDuration(rec.durationSeconds)}
                                        </span>
                                        <span className="text-slate-400">
                                          {formatShortDate(rec.completedAt)}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {overviewRows.length > 0 && (
              <nav
                aria-label="Pagination des élèves"
                data-testid="prof-games-pagination"
                className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-center gap-3"
              >
                <button
                  type="button"
                  data-testid="prof-games-page-prev"
                  disabled={pagination.currentPage <= 1}
                  onClick={() => handlePageChange(pagination.currentPage - 1)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm font-bold text-slate-800 transition-colors whitespace-nowrap"
                >
                  ◀ Précédent
                </button>
                <span
                  data-testid="prof-games-page-indicator"
                  className="text-xs sm:text-sm font-bold text-slate-700 tabular-nums px-2"
                >
                  Page {pagination.currentPage} sur {pagination.totalPages}
                </span>
                <button
                  type="button"
                  data-testid="prof-games-page-next"
                  disabled={pagination.currentPage >= pagination.totalPages}
                  onClick={() => handlePageChange(pagination.currentPage + 1)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm font-bold text-slate-800 transition-colors whitespace-nowrap"
                >
                  Suivant ▶
                </button>
              </nav>
            )}
          </section>

          {/* Global recent challenges history */}
          <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-600" aria-hidden="true" />
                <span>Derniers défis réalisés (tous élèves)</span>
              </h3>
              {onDeleteAllGameHistory && (
                <button
                  type="button"
                  data-testid="prof-games-delete-all-history-btn"
                  disabled={gameResults.length === 0}
                  onClick={() => {
                    setResetFeedback(null);
                    setDeleteHistoryInput('');
                    setHistoryDeleteTarget({ scope: 'all' });
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Supprimer tout l&apos;historique</span>
                </button>
              )}
            </div>
            {recentGlobalHistory.length === 0 ? (
              <p className="text-sm text-slate-500">Aucun résultat de jeu enregistré pour le moment.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pe-3 font-bold text-start">Élève</th>
                      <th className="py-2 pe-3 font-bold text-start">Niveau</th>
                      <th className="py-2 pe-3 font-bold text-start">Catégorie</th>
                      <th className="py-2 pe-3 font-bold text-start">Score</th>
                      <th className="py-2 pe-3 font-bold text-start">Étoiles</th>
                      <th className="py-2 font-bold text-start">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentGlobalHistory.map(({ record, student }) => {
                      const catDef = getCategoryById(record.categoryId as GameCategoryId);
                      return (
                        <tr key={record.id}>
                          <td className="py-2.5 pe-3 font-bold text-slate-900 whitespace-nowrap">
                            {student ? `${student.prenom} ${student.nom}` : record.studentId}
                          </td>
                          <td className="py-2.5 pe-3 text-slate-600 whitespace-nowrap">
                            {record.level}
                          </td>
                          <td className="py-2.5 pe-3 text-slate-700 whitespace-nowrap">
                            {catDef ? `${catDef.order}. ${catDef.title}` : record.categoryId}
                          </td>
                          <td className="py-2.5 pe-3 font-extrabold text-blue-700 tabular-nums whitespace-nowrap">
                            {record.correctCount}/{record.total} ({record.percent}%)
                          </td>
                          <td className="py-2.5 pe-3 text-amber-600 font-bold whitespace-nowrap">
                            {'★'.repeat(record.stars)}
                            {'☆'.repeat(Math.max(0, 3 - record.stars))}
                          </td>
                          <td className="py-2.5 text-slate-500 tabular-nums whitespace-nowrap">
                            {formatShortDate(record.completedAt)}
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

      {/* SUB-TAB 2 : STATUTS INDÉPENDANTS & SEUILS XP DES 8 CATÉGORIES */}
      {subTab === 'thresholds' && (
        <div className="space-y-6">
          <section
            data-testid="prof-games-statuses-panel"
            className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-8 space-y-5"
          >
            <div className="space-y-1">
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                Contrôle immédiat d&apos;accès des 8 catégories (élèves &amp; tests)
              </h3>
              <p className="text-sm text-slate-600 max-w-2xl">
                Tout élève qui atteint ou dépasse le seuil XP d&apos;une catégorie est{' '}
                <strong>débloqué automatiquement</strong>. <strong>Ouvrir</strong> rend la catégorie
                accessible immédiatement même avant le seuil (idéal pour tester les jeux).{' '}
                <strong>Verrouiller / Auto (XP)</strong> la maintient verrouillée tant que le seuil
                XP officiel n&apos;est pas atteint.
              </p>
            </div>

            {categoryStatusFeedback && (
              <div
                role="status"
                data-testid="prof-games-statuses-feedback"
                className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm font-semibold text-slate-800"
              >
                {categoryStatusFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {GAME_CARDS_CONFIG.map((card) => {
                const mode: 'auto' | 'open' | 'locked' = categoryOverrides[card.id] ?? 'auto';
                const busy = savingCategoryStatusId === card.id;
                const liveThreshold = sanitizeGameUnlockThresholds(school?.gameUnlockThresholds)[
                  card.id
                ];
                return (
                  <div
                    key={card.id}
                    data-testid={`prof-cat-status-${card.id}`}
                    data-mode={mode}
                    className={`rounded-2xl border p-4 flex flex-col gap-3 ${
                      mode === 'open'
                        ? 'border-emerald-300 bg-emerald-50/70'
                        : mode === 'locked'
                        ? 'border-slate-300 bg-slate-100'
                        : 'border-blue-200 bg-blue-50/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-extrabold text-slate-900 truncate">
                          {card.order}. {card.title}
                        </p>
                        <p className="text-xs text-slate-600 tabular-nums">
                          Seuil : {liveThreshold} XP · Mode :{' '}
                          <strong
                            className={
                              mode === 'open'
                                ? 'text-emerald-700'
                                : mode === 'locked'
                                ? 'text-slate-700'
                                : 'text-blue-700'
                            }
                          >
                            {mode === 'open'
                              ? 'Ouverte (prof)'
                              : mode === 'locked'
                              ? 'Verrouillée (prof)'
                              : 'Auto (XP)'}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy || !onUpdateSchoolGameCategoryStatuses}
                        data-testid={`prof-cat-open-${card.id}`}
                        aria-pressed={mode === 'open'}
                        onClick={() => void handleSetCategoryMode(card.id, 'open')}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap disabled:opacity-60 ${
                          mode === 'open'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                        }`}
                      >
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ouvrir</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy || !onUpdateSchoolGameCategoryStatuses}
                        data-testid={`prof-cat-lock-${card.id}`}
                        aria-pressed={mode === 'locked'}
                        onClick={() => void handleSetCategoryMode(card.id, 'locked')}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap disabled:opacity-60 ${
                          mode === 'locked'
                            ? 'bg-slate-800 text-white shadow-xs'
                            : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Verrouiller</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy || !onUpdateSchoolGameCategoryStatuses}
                        data-testid={`prof-cat-auto-${card.id}`}
                        aria-pressed={mode === 'auto'}
                        onClick={() => void handleSetCategoryMode(card.id, 'auto')}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap disabled:opacity-60 ${
                          mode === 'auto'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-white border border-blue-200 text-blue-700 hover:bg-blue-50'
                        }`}
                      >
                        <span>Auto (XP)</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

        <section
          data-testid="prof-games-thresholds-panel"
          className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-8 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                Seuils XP de déverrouillage séquentiel (1 → 8)
              </h3>
              <p className="text-sm text-slate-600 max-w-2xl">
                Seul un professeur autorisé peut modifier ces seuils. Les élèves doivent toujours
                débloquer les catégories dans l&apos;ordre exact 1 → 8 avec leurs XP pédagogiques
                officiels.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setThresholdsFeedback(null);
                setThresholdDrafts(
                  Object.fromEntries(
                    Object.entries(DEFAULT_GAME_UNLOCK_THRESHOLDS).map(([k, v]) => [k, String(v)])
                  )
                );
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Valeurs par défaut</span>
            </button>
          </div>

          {thresholdsFeedback && (
            <div
              role="status"
              data-testid="prof-games-thresholds-feedback"
              className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm font-semibold text-slate-800"
            >
              {thresholdsFeedback}
            </div>
          )}

          <form onSubmit={handleSaveThresholds} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {GAME_CATEGORIES.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                >
                  <label
                    htmlFor={`games-admin-threshold-${cat.id}`}
                    className="block text-xs font-extrabold text-slate-800"
                  >
                    {cat.order}. {cat.title}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`games-admin-threshold-${cat.id}`}
                      type="number"
                      min={MIN_GAME_UNLOCK_XP}
                      max={MAX_GAME_UNLOCK_XP}
                      step={1}
                      required
                      value={
                        thresholdDrafts[cat.id] ??
                        String(DEFAULT_GAME_UNLOCK_THRESHOLDS[cat.id])
                      }
                      onChange={(e) =>
                        setThresholdDrafts((prev) => ({
                          ...prev,
                          [cat.id]: e.target.value,
                        }))
                      }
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
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingThresholds || !onUpdateSchoolGameThresholds}
                className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>
                  {savingThresholds ? 'Sauvegarde…' : 'Enregistrer les seuils XP'}
                </span>
              </button>
            </div>
          </form>
        </section>
        </div>
      )}

      {/* SUB-TAB 3 : AJOUTER / MODIFIER / SUPPRIMER DES ACTIVITÉS & QUESTIONS */}
      {subTab === 'activities' && (
        <div
          data-testid="prof-games-activities-panel"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          {/* Form */}
          <form
            onSubmit={handleSaveActivity}
            className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                {editingActivityId
                  ? 'Modifier l’activité'
                  : 'Ajouter une activité ou question'}
              </h3>
              {editingActivityId && (
                <button
                  type="button"
                  onClick={resetActivityForm}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 underline"
                >
                  Annuler l&apos;édition
                </button>
              )}
            </div>

            {activityFeedback && (
              <div
                role="status"
                data-testid="prof-games-activity-feedback"
                className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs sm:text-sm font-semibold text-slate-800"
              >
                {activityFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Catégorie
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as GameCategoryId)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold"
                >
                  {GAME_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.order}. {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Niveau</label>
                <select
                  value={formLevel}
                  onChange={(e) => setFormLevel(e.target.value as NiveauClasse)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold"
                >
                  {GAME_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Difficulté
                </label>
                <select
                  value={formDifficulty}
                  onChange={(e) => setFormDifficulty(e.target.value as GameDifficulty)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold"
                >
                  {GAME_DIFFICULTIES.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFormKind('mcq')}
                className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold border ${
                  formKind === 'mcq'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Question QCM
              </button>
              <button
                type="button"
                onClick={() => setFormKind('fill_code')}
                className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold border ${
                  formKind === 'fill_code'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Code / formule à compléter
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Titre de l&apos;activité
              </label>
              <input
                type="text"
                required
                data-testid="prof-games-activity-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex : Reconnaître la mémoire RAM"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Consigne</label>
              <input
                type="text"
                required
                value={formInstruction}
                onChange={(e) => setFormInstruction(e.target.value)}
                placeholder="Ex : Choisis la bonne définition."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-medium"
              />
            </div>

            {formKind === 'mcq' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Question posée
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={formPrompt}
                    onChange={(e) => setFormPrompt(e.target.value)}
                    placeholder="Ex : Quel composant stocke temporairement les données en cours d'exécution ?"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Extrait de code (optionnel)
                  </label>
                  <input
                    type="text"
                    value={formCodeSnippet}
                    onChange={(e) => setFormCodeSnippet(e.target.value)}
                    placeholder="Ex : print(2 + 3)"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">
                      Propositions (coche la bonne réponse)
                    </span>
                    {formOptions.length < 6 && (
                      <button
                        type="button"
                        onClick={() => setFormOptions((prev) => [...prev, ''])}
                        className="text-xs font-bold text-blue-600 hover:underline"
                      >
                        + Ajouter un choix
                      </button>
                    )}
                  </div>
                  {formOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correct-option"
                        checked={formCorrectIndex === idx}
                        onChange={() => setFormCorrectIndex(idx)}
                        aria-label={`Marquer le choix ${idx + 1} comme bonne réponse`}
                        className="w-4 h-4 accent-emerald-600 shrink-0"
                      />
                      <input
                        type="text"
                        required
                        value={opt}
                        onChange={(e) =>
                          setFormOptions((prev) =>
                            prev.map((item, i) => (i === idx ? e.target.value : item))
                          )
                        }
                        placeholder={`Proposition ${idx + 1}`}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm"
                      />
                      {formOptions.length > 2 && (
                        <button
                          type="button"
                          aria-label={`Retirer le choix ${idx + 1}`}
                          onClick={() => {
                            setFormOptions((prev) => prev.filter((_, i) => i !== idx));
                            setFormCorrectIndex((prev) =>
                              prev >= idx ? Math.max(0, prev - 1) : prev
                            );
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Code avant le trou
                    </label>
                    <input
                      type="text"
                      value={formCodeBefore}
                      onChange={(e) => setFormCodeBefore(e.target.value)}
                      placeholder="Ex : =SOMME("
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Code après le trou
                    </label>
                    <input
                      type="text"
                      value={formCodeAfter}
                      onChange={(e) => setFormCodeAfter(e.target.value)}
                      placeholder="Ex : )"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Réponse exacte attendue
                  </label>
                  <input
                    type="text"
                    required
                    value={formCanonicalAnswer}
                    onChange={(e) => setFormCanonicalAnswer(e.target.value)}
                    placeholder="Ex : A1:A5"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Autres variantes acceptées (séparées par des virgules, optionnel)
                  </label>
                  <input
                    type="text"
                    value={formAcceptedExtra}
                    onChange={(e) => setFormAcceptedExtra(e.target.value)}
                    placeholder="Ex : a1:a5, A1 : A5"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Explication pédagogique (affichée après la réponse)
              </label>
              <textarea
                rows={2}
                required
                value={formExplanation}
                onChange={(e) => setFormExplanation(e.target.value)}
                placeholder="Ex : La RAM est une mémoire volatile qui conserve les programmes actifs."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm font-medium"
              />
            </div>

            <button
              type="submit"
              data-testid="prof-games-activity-save-btn"
              disabled={savingActivity || !onSaveCustomGameActivity}
              className="w-full px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>
                {savingActivity
                  ? 'Enregistrement…'
                  : editingActivityId
                  ? 'Mettre à jour l’activité'
                  : 'Ajouter cette activité aux jeux'}
              </span>
            </button>
          </form>

          {/* Existing custom activities list */}
          <section className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900">
                  Activités personnalisées ({customGameActivities.length})
                </h3>
                <p className="text-xs text-slate-500">
                  +{ALL_GAME_ACTIVITIES.length} activités intégrées de base (non modifiables).
                </p>
              </div>
              <select
                aria-label="Filtrer les activités par catégorie"
                value={activityFilterCat}
                onChange={(e) =>
                  setActivityFilterCat(e.target.value as 'toutes' | GameCategoryId)
                }
                className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold"
              >
                <option value="toutes">Toutes catégories</option>
                {GAME_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.order}. {c.title}
                  </option>
                ))}
              </select>
            </div>

            {filteredCustomActivities.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center text-sm text-slate-500">
                Aucune activité personnalisée pour ce filtre. Utilise le formulaire pour ajouter
                une question.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
                {filteredCustomActivities.map((act) => {
                  const catDef = getCategoryById(act.category);
                  return (
                    <div
                      key={act.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-blue-700">
                            {catDef ? `${catDef.order}. ${catDef.title}` : act.category} ·{' '}
                            {act.level} · {act.difficulty} ·{' '}
                            {act.kind === 'mcq' ? 'QCM' : 'Code à compléter'}
                          </p>
                          <p className="font-bold text-slate-900 text-sm">{act.title}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`Modifier ${act.title}`}
                            onClick={() => startEditActivity(act)}
                            className="p-2 rounded-xl bg-white border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-blue-700"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          {onDeleteCustomGameActivity && (
                            <button
                              type="button"
                              aria-label={`Supprimer ${act.title}`}
                              onClick={() => setActivityToDelete(act)}
                              className="p-2 rounded-xl bg-white border border-slate-200 hover:border-rose-300 text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {act.kind === 'mcq'
                          ? act.prompt
                          : `${act.codeBefore ?? ''} [ ___ ] ${act.codeAfter ?? ''} → ${
                              act.canonicalAnswer ?? ''
                            }`}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* CONFIRMATION MODAL : RÉINITIALISATION EXCEPTIONNELLE DE LA PROGRESSION DE JEU */}
      {studentToReset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-reset-games-title"
          data-testid="prof-games-reset-modal"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-reset-games-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Réinitialiser la progression de jeu ?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Tu vas supprimer les <strong>{studentToReset.gameRecords.length} résultat(s) de jeu</strong>{' '}
              de{' '}
              <strong>
                {studentToReset.student.prenom} {studentToReset.student.nom}
              </strong>{' '}
              ({studentToReset.student.classe}).
            </p>
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
              <span>
                Les <strong>XP pédagogiques officiels ({studentToReset.officialXp} XP)</strong>,
                les notes scolaires, les évaluations et les catégories débloquées restent{' '}
                <strong>totalement intacts</strong>.
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setStudentToReset(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
              >
                Annuler
              </button>
              <button
                type="button"
                data-testid="prof-games-reset-confirm-btn"
                disabled={resetting}
                onClick={handleConfirmReset}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {resetting ? 'Réinitialisation…' : 'Confirmer la réinitialisation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL : SUPPRESSION HISTORIQUE DES JEUX / DÉFIS */}
      {historyDeleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-history-title"
          data-testid="prof-games-delete-history-modal"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-history-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              {historyDeleteTarget.scope === 'all'
                ? "Supprimer tout l'historique ?"
                : "Supprimer l'historique ?"}
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              {DELETE_HISTORY_CONFIRM_MESSAGE}
            </p>
            <p className="text-xs font-semibold text-slate-600">
              {historyDeleteTarget.scope === 'all' ? (
                <>
                  Cible : <strong>tous les élèves ({gameResults.length} défi{gameResults.length > 1 ? 's' : ''})</strong>
                </>
              ) : (
                <>
                  Élève :{' '}
                  <strong>
                    {historyDeleteTarget.student.student.prenom}{' '}
                    {historyDeleteTarget.student.student.nom}
                  </strong>{' '}
                  ({historyDeleteTarget.student.gameRecords.length} défi
                  {historyDeleteTarget.student.gameRecords.length > 1 ? 's' : ''})
                </>
              )}
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="delete-history-confirm-input"
                className="block text-xs font-bold text-slate-700"
              >
                Tape <span className="font-mono text-rose-700">{DELETE_HISTORY_CONFIRM_WORD}</span> pour valider :
              </label>
              <input
                id="delete-history-confirm-input"
                type="text"
                autoComplete="off"
                data-testid="prof-games-delete-history-input"
                disabled={deletingHistory}
                value={deleteHistoryInput}
                onChange={(e) => setDeleteHistoryInput(e.target.value)}
                placeholder={DELETE_HISTORY_CONFIRM_WORD}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-200 text-sm font-mono text-slate-900"
              />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                data-testid="prof-games-delete-history-cancel-btn"
                disabled={deletingHistory}
                onClick={() => {
                  setHistoryDeleteTarget(null);
                  setDeleteHistoryInput('');
                }}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
              >
                Annuler
              </button>
              <button
                type="button"
                data-testid="prof-games-delete-history-confirm-btn"
                disabled={deletingHistory || !isDeleteHistoryConfirmationValid(deleteHistoryInput)}
                onClick={() => void handleConfirmDeleteHistory()}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-bold"
              >
                {deletingHistory ? 'Suppression…' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL : SUPPRESSION ACTIVITÉ PERSONNALISÉE */}
      {activityToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-activity-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-activity-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Supprimer cette activité ?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              L&apos;activité <strong>{activityToDelete.title}</strong> sera retirée des jeux et
              défis. Les résultats passés des élèves restent conservés.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingActivity}
                onClick={() => setActivityToDelete(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deletingActivity}
                onClick={async () => {
                  if (!onDeleteCustomGameActivity) return;
                  setDeletingActivity(true);
                  try {
                    await onDeleteCustomGameActivity(activityToDelete.id);
                    if (editingActivityId === activityToDelete.id) {
                      resetActivityForm();
                    }
                    setActivityToDelete(null);
                  } finally {
                    setDeletingActivity(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {deletingActivity ? 'Suppression…' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
