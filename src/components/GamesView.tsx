import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Gamepad2,
  Lock,
  LogIn,
  ShieldCheck,
  Trophy,
  User,
} from 'lucide-react';
import type {
  Atelier,
  CustomGameActivityRecord,
  GameResultRecord,
  NiveauClasse,
  Result,
  School,
  ScratchProject,
  Student,
} from '../types';
import { evaluateStudentBadges, getRobotixLevel } from '../utils/robotixLogic';
import { computeOfficialXpBreakdown, isRealFirebaseAuthUid } from '../utils/xpLogic';
import {
  GAME_CATEGORIES,
  GAME_LEVELS,
  getCategoryById,
  type GameCategoryId,
  type StudentConnectionSource,
} from '../utils/gamesSessionLogic';
import {
  computeGameCategoryUnlocks,
  type GameCategoryUnlockStatus,
} from '../utils/gamesUnlockLogic';
import { ALL_GAME_ACTIVITIES } from '../utils/gamesCatalog';
import { mergeGameActivitiesWithCustom } from '../utils/gamesAdminLogic';
import {
  GAME_DIFFICULTIES,
  buildGameRound,
  type GameDifficulty,
} from '../utils/gamesLogic';
import { useLanguage } from '../context/LanguageContext';
import { formatLevelForLang } from '../utils/i18n';
import { StudentAvatar } from './StudentAvatar';
import { GamePlayer } from './GamePlayer';
import { GameRewardsPanel } from './GameRewardsPanel';
import {
  buildGameComboKey,
  buildGameResultRecord,
  computeStudentGameRewardsSummary,
  evaluateNewGameResult,
} from '../utils/gamesRewardsLogic';
import {
  GAME_CARDS_CONFIG,
  computeGameRoundXpAward,
  computeStudentGameXpProgress,
  resolveEffectiveCategoryStatuses,
  type GameCardConfig,
} from '../utils/gamesCardsConfig';
import { GameCategoryCardsGrid } from './GameCategoryCardsGrid';

const JEUX_DEFIS_IMAGE_SRC = '/assets/aistudio/file_00000000d1ac82109a9a0b596717bcf9_eb305d30.png';

interface GamesViewProps {
  student: Student | null;
  school?: School | null;
  connectionSource: StudentConnectionSource;
  firebaseUserUid?: string | null;
  results: Result[];
  ateliers: Atelier[];
  scratchProjects: ScratchProject[];
  gameResults?: GameResultRecord[];
  customGameActivities?: CustomGameActivityRecord[];
  answers: Record<string, number>;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onResetPractice: () => void;
  onRecordGameResult?: (
    record: GameResultRecord
  ) => Promise<{ ok: boolean; savedToFirestore: boolean; error?: string }>;
  onSyncGameUnlocks?: (studentId: string) => Promise<unknown>;
  onOpenExistingLogin: () => void;
  onOpenProfile: () => void;
  onBackHome: () => void;
  onLaunchGame1?: () => void;
  onLaunchGame2?: () => void;
  onLaunchGame3?: () => void;
  onLaunchGame4?: () => void;
}

export function GamesView({
  student,
  school,
  connectionSource,
  firebaseUserUid,
  results,
  ateliers,
  scratchProjects,
  gameResults = [],
  customGameActivities = [],
  onRecordGameResult,
  onSyncGameUnlocks,
  onOpenExistingLogin,
  onOpenProfile,
  onBackHome,
  onLaunchGame1,
  onLaunchGame2,
  onLaunchGame3,
  onLaunchGame4,
}: GamesViewProps) {
  const { lang } = useLanguage();
  const [selectedLevel, setSelectedLevel] = useState<NiveauClasse>(
    () => student?.classe ?? '1APIC'
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<GameDifficulty>('facile');
  const [selectedCategory, setSelectedCategory] = useState<GameCategoryId>('culture');
  const [lockedNotice, setLockedNotice] = useState<GameCategoryUnlockStatus | null>(null);
  const [lockedCardNotice, setLockedCardNotice] = useState<GameCardConfig | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const lastSyncKeyRef = useRef<string>('');
  const playerSectionRef = useRef<HTMLDivElement>(null);

  const studentGameResults = useMemo(() => {
    if (!student) return [];
    const realUid =
      firebaseUserUid && isRealFirebaseAuthUid(firebaseUserUid, student.id)
        ? firebaseUserUid
        : isRealFirebaseAuthUid(student.firebaseUid, student.id)
        ? student.firebaseUid
        : null;
    return gameResults.filter(
      (r) =>
        r.studentId === student.id ||
        Boolean(realUid && r.studentUid && r.studentUid === realUid)
    );
  }, [gameResults, student, firebaseUserUid]);

  const gameRewardsSummary = useMemo(
    () => computeStudentGameRewardsSummary(studentGameResults),
    [studentGameResults]
  );

  // Automatically sync level selector to the connected student's class
  useEffect(() => {
    if (student?.classe && GAME_LEVELS.includes(student.classe)) {
      setSelectedLevel(student.classe);
    }
  }, [student?.id, student?.classe]);

  const xpBreakdown = useMemo(() => {
    if (!student) return null;
    return computeOfficialXpBreakdown({
      studentId: student.id,
      results,
      xpActivities: student.xpActivities,
    });
  }, [student, results]);

  const officialXp = student ? (xpBreakdown?.totalXp ?? student.points ?? 0) : 0;
  const levelInfo = useMemo(() => getRobotixLevel(officialXp), [officialXp]);

  const unlockState = useMemo(
    () =>
      computeGameCategoryUnlocks({
        officialXp,
        thresholds: school?.gameUnlockThresholds,
        persistedUnlockedIds: student?.unlockedGameCategories,
      }),
    [officialXp, school?.gameUnlockThresholds, student?.unlockedGameCategories]
  );

  // Automatic unlock status per category: unlocks as soon as the student earns the official XP threshold
  // (e.g. Hiba Mahfoud with 47 XP automatically unlocks Culture informatique at 40 XP)
  const unlockById = useMemo(() => {
    const map = {} as Record<GameCategoryId, GameCategoryUnlockStatus>;
    for (const st of unlockState.categories) {
      map[st.id] = st;
    }
    return map;
  }, [unlockState.categories]);

  // Teacher overrides take immediate precedence over automatic XP unlocking:
  // - 'open'   => accessible immediately for students & game tests (even if XP < threshold)
  // - 'locked' => locked immediately for students (even if XP >= threshold)
  // - unset    => automatic XP unlocking (e.g. Hiba Mahfoud with 47 XP auto-unlocks Culture 40 XP)
  const { statuses: categoryStatuses, overrides: teacherOverrides } = useMemo(
    () =>
      resolveEffectiveCategoryStatuses({
        hasStudent: Boolean(student),
        unlockById,
        teacherOverrides: school?.gameCategoryStatuses,
      }),
    [student, unlockById, school?.gameCategoryStatuses]
  );

  // Dedicated gameXp progress synced dynamically with live teacher thresholds
  const gameXpProgress = useMemo(
    () => computeStudentGameXpProgress(studentGameResults, school?.gameUnlockThresholds),
    [studentGameResults, school?.gameUnlockThresholds]
  );

  // Silently ask the server to verify official Firestore XP & permanently persist newly unlocked categories
  useEffect(() => {
    if (!student || !onSyncGameUnlocks || !unlockState.needsPersistenceSync) return;
    if (connectionSource !== 'firebase_uid') return;
    const syncKey = `${student.id}:${unlockState.unlockedIds.join(',')}`;
    if (lastSyncKeyRef.current === syncKey) return;
    lastSyncKeyRef.current = syncKey;
    void onSyncGameUnlocks(student.id);
  }, [
    student,
    onSyncGameUnlocks,
    connectionSource,
    unlockState.needsPersistenceSync,
    unlockState.unlockedIds,
  ]);

  // Keep selectedCategory pointing to an open category whenever statuses change
  useEffect(() => {
    if (categoryStatuses[selectedCategory] !== 'open') {
      const firstOpen = GAME_CARDS_CONFIG.find((c) => categoryStatuses[c.id] === 'open');
      if (firstOpen) {
        setSelectedCategory(firstOpen.id);
      }
    }
  }, [selectedCategory, categoryStatuses]);

  const unlockedBadgesCount = useMemo(() => {
    if (!student) return 0;
    const evaluation = evaluateStudentBadges({
      studentId: student.id,
      results,
      ateliers,
      scratchProjects,
      xpActivities: student.xpActivities,
      existingEarnedDates: student.badgeEarnedDates,
    });
    return evaluation.unlockedBadges.length;
  }, [student, results, ateliers, scratchProjects]);

  // Playable whenever effective status is 'open' (either teacher explicitly opened it for testing,
  // or logged-in student met the XP threshold). Saving XP still strictly requires a connected student.
  const canPlaySelected = categoryStatuses[selectedCategory] === 'open';

  const activeCategoryDef = useMemo(
    () => getCategoryById(selectedCategory),
    [selectedCategory]
  );

  const mergedActivities = useMemo(
    () => mergeGameActivitiesWithCustom(ALL_GAME_ACTIVITIES, customGameActivities),
    [customGameActivities]
  );

  const activeRoundActivities = useMemo(
    () =>
      buildGameRound(mergedActivities, {
        category: selectedCategory,
        level: selectedLevel,
        difficulty: selectedDifficulty,
      }),
    [mergedActivities, selectedCategory, selectedLevel, selectedDifficulty]
  );

  const handleOpenCard = (card: GameCardConfig) => {
    setLockedCardNotice(null);
    setLockedNotice(null);
    if (card.id === 'culture' && onLaunchGame1) {
      onLaunchGame1();
      return;
    }
    if (card.id === 'html_css' && onLaunchGame2) {
      onLaunchGame2();
      return;
    }
    if (card.id === 'scratch' && onLaunchGame3) {
      onLaunchGame3();
      return;
    }
    if (card.id === 'python' && onLaunchGame4) {
      onLaunchGame4();
      return;
    }
    setSelectedCategory(card.id);
    if (typeof window !== 'undefined' && playerSectionRef.current) {
      playerSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAttemptLockedCard = (card: GameCardConfig) => {
    setLockedCardNotice(card);
    setLockedNotice(null);
  };

  const handleNextDifficulty = () => {
    const idx = GAME_DIFFICULTIES.findIndex((d) => d.id === selectedDifficulty);
    if (idx >= 0 && idx + 1 < GAME_DIFFICULTIES.length) {
      setSelectedDifficulty(GAME_DIFFICULTIES[idx + 1].id);
    }
  };

  const nextOpenCard = useMemo(() => {
    const openCards = GAME_CARDS_CONFIG.filter((c) => categoryStatuses[c.id] === 'open');
    if (openCards.length <= 1) return null;
    const idx = openCards.findIndex((c) => c.id === selectedCategory);
    return openCards[(idx + 1) % openCards.length] ?? null;
  }, [categoryStatuses, selectedCategory]);

  const handleNextCategory = () => {
    if (nextOpenCard) {
      handleOpenCard(nextOpenCard);
    }
  };

  const nextTarget = unlockState.nextLockedCategory;

  return (
    <div className="space-y-6 animate-card-enter" data-testid="games-view">
      {/* Top bar: internal navigation only (never calls signOut) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          data-testid="games-back-home-btn"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-sm font-bold transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
          <span>Retour à l&apos;accueil</span>
        </button>

        {student && (
          <button
            type="button"
            data-testid="games-open-profile-btn"
            onClick={onOpenProfile}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-700 text-sm font-bold transition-colors whitespace-nowrap"
          >
            <User className="w-4 h-4" aria-hidden="true" />
            <span>Voir mon profil &amp; XP</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Hero banner: connected student & single official XP counter, or login invitation */}
      <section className="rounded-3xl overflow-hidden bg-gradient-to-br from-[#0B73E6] via-[#0962C9] to-[#0E3F8A] text-white p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 text-amber-300 flex items-center justify-center shrink-0">
                <Trophy className="w-6 h-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-blue-100">
                  8 catégories progressives · 1APIC, 2APIC et 3APIC
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight text-balance">
                  Jeux et défis informatiques
                </h1>
              </div>
            </div>

            {student ? (
              <div className="flex items-center gap-3.5 pt-1">
                <StudentAvatar
                  avatar={student.avatar}
                  photoUrl={student.photo_URL}
                  alt={`${student.prenom} ${student.nom}`}
                  sizeClass="w-12 h-12"
                  textClass="text-2xl"
                  roundedClass="rounded-xl"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">
                    {student.prenom} {student.nom} · {formatLevelForLang(student.classe, lang)} ·{' '}
                    {student.groupe}
                  </p>
                  <p className="text-xs text-blue-100 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {connectionSource === 'firebase_uid'
                        ? `Compte Firebase Authentication connecté${firebaseUserUid ? ' · UID lié' : ''}`
                        : 'Session élève existante active'}
                    </span>
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm sm:text-base text-blue-100 leading-relaxed max-w-2xl">
                Les 8 catégories se débloquent dans l&apos;ordre grâce à tes XP pédagogiques officiels (leçons, exercices, évaluations et activités validées). Connecte-toi pour voir ta progression.
              </p>
            )}
          </div>

          <div className="lg:col-span-5 flex lg:justify-end">
            {student ? (
              <div
                data-testid="games-official-xp-card"
                className="w-full max-w-sm rounded-2xl bg-white/15 border border-white/25 px-5 py-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-blue-100">
                    XP pédagogiques officiels
                  </span>
                  <Trophy className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-display text-3xl font-extrabold tabular-nums">
                    {officialXp} XP
                  </span>
                  <span className="text-xs font-bold text-blue-100">
                    {levelInfo.emoji} {levelInfo.nom}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-300 transition-all duration-300"
                    style={{ width: `${levelInfo.progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-blue-100">
                  <span className="inline-flex items-center gap-1">
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    {unlockedBadgesCount} badge{unlockedBadgesCount > 1 ? 's' : ''}
                  </span>
                  <span className="tabular-nums font-semibold">
                    {unlockState.unlockedCount} / {unlockState.totalCount} débloquées
                  </span>
                </div>
              </div>
            ) : (
              <div className="w-full max-w-sm rounded-2xl bg-white text-slate-900 p-4 flex items-center gap-4">
                {!heroImgFailed ? (
                  <img
                    src={JEUX_DEFIS_IMAGE_SRC}
                    alt="Jeux et défis informatiques : 1APIC, 2APIC et 3APIC — les 8 catégories de défis"
                    width={1536}
                    height={1024}
                    loading="eager"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-28 aspect-[3/2] rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <Gamepad2 className="w-8 h-8" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 space-y-2" data-testid="games-login-required">
                  <p className="text-xs font-bold text-[#112A5C] leading-snug">
                    Déjà inscrit sur Informatique Collège ?
                  </p>
                  <button
                    type="button"
                    data-testid="games-open-existing-login-btn"
                    onClick={onOpenExistingLogin}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Se connecter</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Progressive unlocking banner: next category target & XP bar */}
      <section
        data-testid="games-unlock-progress-banner"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                student && unlockState.allUnlocked
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-blue-50 text-blue-700 border border-blue-200'
              }`}
            >
              {student && unlockState.allUnlocked ? (
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#112A5C]">
                {!student
                  ? `Prochaine catégorie : 1. ${GAME_CATEGORIES[0].title} (${unlockState.thresholds.culture} XP)`
                  : unlockState.allUnlocked
                  ? 'Toutes les catégories sont débloquées définitivement !'
                  : `Prochaine catégorie : ${nextTarget?.order}. ${nextTarget?.category.title}`}
              </h2>
              <p className="text-xs text-slate-600">
                Déverrouillage strict dans l&apos;ordre 1 → 8 · Les jeux n&apos;attribuent jamais de XP pédagogiques.
              </p>
            </div>
          </div>

          <span className="text-xs sm:text-sm font-extrabold text-[#112A5C] tabular-nums shrink-0">
            {student
              ? nextTarget
                ? `${officialXp} / ${nextTarget.threshold} XP`
                : `${unlockState.unlockedCount} / ${unlockState.totalCount} débloquées`
              : `0 / ${unlockState.totalCount} débloquées`}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="h-2.5 rounded-full bg-slate-100 border border-slate-200/80 overflow-hidden">
            <div
              data-testid="games-unlock-progress-fill"
              className={`h-full rounded-full transition-all duration-300 ${
                student && unlockState.allUnlocked ? 'bg-emerald-600' : 'bg-blue-600'
              }`}
              style={{
                width: `${
                  !student ? 0 : nextTarget ? nextTarget.progressPercent : 100
                }%`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            {!student ? (
              <span>
                Connecte-toi avec ton compte élève pour vérifier automatiquement tes XP officiels.
              </span>
            ) : nextTarget ? (
              <span className="font-semibold text-slate-700">
                Il te manque <strong className="text-blue-700 tabular-nums">{nextTarget.xpMissing} XP</strong>{' '}
                pour débloquer <strong>{nextTarget.order}. {nextTarget.category.title}</strong>.
              </span>
            ) : (
              <span className="font-semibold text-emerald-700">
                Bravo ! Tu as débloqué l&apos;ensemble des 8 catégories définitivement.
              </span>
            )}
            <span className="tabular-nums text-slate-500">
              {student
                ? `${unlockState.unlockedCount} / ${unlockState.totalCount} catégories accessibles`
                : `Seuil de départ : ${unlockState.thresholds.culture} XP`}
            </span>
          </div>
        </div>
      </section>

      {/* Level (1APIC/2APIC/3APIC) + Difficulty (Facile/Moyen/Difficile) selectors */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs sm:text-sm font-bold text-slate-700 whitespace-nowrap">
            Niveau :
          </span>
          <div
            role="tablist"
            aria-label="Niveau scolaire"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            {GAME_LEVELS.map((lvl) => {
              const active = selectedLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`games-level-${lvl}`}
                  onClick={() => setSelectedLevel(lvl)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:text-blue-700 hover:bg-white/70'
                  }`}
                >
                  {formatLevelForLang(lvl, lang)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs sm:text-sm font-bold text-slate-700 whitespace-nowrap">
            Difficulté :
          </span>
          <div
            role="tablist"
            aria-label="Difficulté du défi"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            {GAME_DIFFICULTIES.map((diff) => {
              const active = selectedDifficulty === diff.id;
              return (
                <button
                  key={diff.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`games-diff-${diff.id}`}
                  onClick={() => setSelectedDifficulty(diff.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#112A5C] text-white shadow-xs'
                      : 'text-slate-700 hover:text-blue-700 hover:bg-white/70'
                  }`}
                >
                  {diff.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* The 8 required categories in exact order — 2 columns desktop/tablet, 1 column mobile */}
      <section aria-label="Les 8 catégories de défis" className="space-y-4">
        <div className="max-w-[1160px] mx-auto flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#112A5C]">
            Les 8 catégories dans l&apos;ordre
          </h2>
          <p className="text-xs text-slate-600 font-medium tabular-nums">
            Jusqu&apos;à {gameXpProgress.totalMaxXp.toLocaleString('fr-FR')} XP · Déverrouillage automatique selon tes XP
          </p>
        </div>

        <GameCategoryCardsGrid
          statuses={categoryStatuses}
          selectedCategory={selectedCategory}
          hasStudent={Boolean(student)}
          gameXpProgress={gameXpProgress}
          thresholds={unlockState.thresholds}
          unlockById={unlockById}
          teacherOverrides={teacherOverrides}
          officialXp={officialXp}
          onOpenCategory={handleOpenCard}
          onAttemptLocked={handleAttemptLockedCard}
        />

        {/* Clear explanatory feedback when clicking a locked category (never grants access) */}
        {lockedCardNotice && (() => {
          const info = unlockById[lockedCardNotice.id];
          const requiredXp = info?.threshold ?? unlockState.thresholds[lockedCardNotice.id];
          const lockedByTeacher = teacherOverrides[lockedCardNotice.id] === 'locked';
          return (
            <div
              role="status"
              data-testid="games-locked-notice"
              className="max-w-[1160px] mx-auto rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-800"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Lock className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-snug">
                  <strong>
                    {lockedCardNotice.order}. {lockedCardNotice.title} ({requiredXp} XP)
                  </strong>{' '}
                  {lockedByTeacher ? (
                    <>
                      est actuellement <strong>verrouillée par le professeur</strong>. Choisis une
                      catégorie affichant le bouton vert <strong>Commencer</strong>.
                    </>
                  ) : !student ? (
                    'est verrouillée. Connecte-toi avec ton compte élève pour vérifier tes XP officiels et débloquer automatiquement tes catégories.'
                  ) : info?.hasEnoughXpButBlocked && info.blockedByOrder !== null ? (
                    <>
                      est encore verrouillée. Même avec <strong>{officialXp} XP</strong>, débloque
                      d&apos;abord{' '}
                      <strong>
                        {info.blockedByOrder}. {info.blockedByCategoryTitle} (
                        {info.blockedByThreshold} XP)
                      </strong>
                      .
                    </>
                  ) : (
                    <>
                      est encore verrouillée. Tu as <strong>{officialXp} XP</strong> officiels : il
                      te manque encore{' '}
                      <strong className="tabular-nums">{info?.xpMissing ?? requiredXp} XP</strong>{' '}
                      pour la débloquer automatiquement.
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLockedCardNotice(null)}
                className="text-xs font-bold text-slate-600 hover:text-slate-900 underline whitespace-nowrap"
              >
                Fermer
              </button>
            </div>
          );
        })()}

        {/* Legacy notice safeguard if triggered */}
        {lockedNotice && !lockedCardNotice && (
          <div
            role="status"
            className="max-w-[1160px] mx-auto rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-950"
          >
            <strong>
              {lockedNotice.order}. {lockedNotice.category.title}
            </strong>{' '}
            est actuellement verrouillée.
          </div>
        )}
      </section>

      {/* Active Interactive Game Player (ONLY for unlocked categories) */}
      <div ref={playerSectionRef} className="scroll-mt-4">
        {canPlaySelected ? (
          <GamePlayer
            category={activeCategoryDef}
            level={selectedLevel}
            difficulty={selectedDifficulty}
            activities={activeRoundActivities}
            previousBest={
              gameRewardsSummary.bestScoresByCombo[
                buildGameComboKey(selectedCategory, selectedLevel, selectedDifficulty)
              ] ?? null
            }
            onNextDifficulty={
              selectedDifficulty !== 'difficile' ? handleNextDifficulty : undefined
            }
            onNextCategory={nextOpenCard ? handleNextCategory : undefined}
            onRoundComplete={async (summary) => {
              if (!student) return;
              const effectiveUid =
                firebaseUserUid && isRealFirebaseAuthUid(firebaseUserUid, student.id)
                  ? firebaseUserUid
                  : isRealFirebaseAuthUid(student.firebaseUid, student.id)
                  ? student.firebaseUid
                  : undefined;

              const tempRecord = buildGameResultRecord({
                studentId: student.id,
                studentUid: effectiveUid,
                roundId: summary.roundId,
                categoryId: summary.categoryId as GameCategoryId,
                level: selectedLevel,
                difficulty: selectedDifficulty,
                durationSeconds: summary.durationSeconds,
                details: summary.details,
              });
              const evalFeedback = evaluateNewGameResult(studentGameResults, tempRecord);
              const earnedGameXp = computeGameRoundXpAward({
                categoryId: summary.categoryId as GameCategoryId,
                difficulty: selectedDifficulty,
                percent: tempRecord.percent,
                completed: true,
                thresholds: school?.gameUnlockThresholds,
              });
              const finalRecord: GameResultRecord = {
                ...buildGameResultRecord({
                  studentId: student.id,
                  studentUid: effectiveUid,
                  roundId: summary.roundId,
                  categoryId: summary.categoryId as GameCategoryId,
                  level: selectedLevel,
                  difficulty: selectedDifficulty,
                  durationSeconds: summary.durationSeconds,
                  details: summary.details,
                  isNewBest: evalFeedback.isNewPersonalBest,
                }),
                gameXpEarned: earnedGameXp,
              };

              let savedToFirestore = false;
              if (onRecordGameResult) {
                const saveRes = await onRecordGameResult(finalRecord);
                savedToFirestore = saveRes.savedToFirestore;
              }
              return {
                isNewPersonalBest: evalFeedback.isNewPersonalBest,
                newlyUnlockedBadges: evalFeedback.newlyUnlockedBadges,
                newlyUnlockedTrophies: evalFeedback.newlyUnlockedTrophies,
                savedToFirestore,
              };
            }}
          />
        ) : (
          <section
            data-testid="games-locked-panel"
            className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 text-center space-y-4"
          >
            <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="max-w-lg mx-auto space-y-2">
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#112A5C]">
                {!student
                  ? 'Connecte-toi pour débloquer les jeux'
                  : `Encore ${nextTarget?.xpMissing ?? unlockState.thresholds.culture} XP pour démarrer`}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {!student
                  ? 'Les catégories se déverrouillent dans l’ordre selon ton total officiel de XP pédagogiques.'
                  : `Gagne des XP officiels avec tes leçons étudiées et validées, tes exercices, tes évaluations et tes activités validées par le professeur. Les jeux n’attribuent jamais de XP.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {!student ? (
                <button
                  type="button"
                  onClick={onOpenExistingLogin}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Se connecter avec mon compte</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors"
                >
                  <User className="w-4 h-4" aria-hidden="true" />
                  <span>Voir mon profil &amp; mes XP</span>
                </button>
              )}
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                <span>Retour à l&apos;accueil</span>
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Dedicated Isolated Game Rewards & History Panel */}
      {student && <GameRewardsPanel records={studentGameResults} />}
    </div>
  );
}
