import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Code2,
  Copy,
  Eye,
  Flame,
  Globe,
  HelpCircle,
  Layers,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  Wrench,
} from 'lucide-react';
import {
  HTML_CHALLENGES,
  HTML_CHAPTERS,
  HTML_COURSE_OBJECTIVES,
  HTML_PRACTICE_EXERCISES,
  INITIAL_HTML_CODE,
} from '../data/htmlFormationData';
import {
  computeTrackStats,
  evaluateQuizSet,
  markFormationItemCompleted,
  resolveResumeLessonId,
  toggleFormationCompleted,
  type FormationTrackProgress,
  type HtmlPracticeLevel,
  type WebLabProgress,
} from '../utils/formationLogic';
import type { HtmlEvaluationResult } from '../utils/htmlLabEngine';
import { webChapterToPdfSpec } from '../utils/formationPdf';
import { FormationPdfDownloadButton } from './FormationPdfDownloadButton';
import { HtmlSimulator } from './HtmlSimulator';

export type WebFormationSubTab = 'course' | 'simulator' | 'practice' | 'challenges';

interface HtmlFormationViewProps {
  trackProgress: FormationTrackProgress;
  webLabProgress: WebLabProgress;
  onUpdateTrackProgress: (next: FormationTrackProgress) => void;
  onUpdateWebLabProgress: (next: WebLabProgress) => void;
}

const PRACTICE_LEVEL_TABS: {
  id: 'all' | HtmlPracticeLevel;
  label: string;
  count: number;
}[] = [
  { id: 'all', label: 'Tous les niveaux', count: 13 },
  { id: 'debutant', label: 'Niveau 1 · Débutant', count: 5 },
  { id: 'intermediaire', label: 'Niveau 2 · Intermédiaire', count: 4 },
  { id: 'avance', label: 'Niveau 3 · Avancé', count: 4 },
];

const LEVEL_BADGE_CLASS: Record<HtmlPracticeLevel, string> = {
  debutant: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  intermediaire: 'bg-blue-50 text-blue-800 border-blue-200',
  avance: 'bg-indigo-50 text-indigo-800 border-indigo-200',
};

const LEVEL_LABEL: Record<HtmlPracticeLevel, string> = {
  debutant: 'Niveau 1 · Débutant',
  intermediaire: 'Niveau 2 · Intermédiaire',
  avance: 'Niveau 3 · Avancé',
};

const DIFFICULTY_BADGE_CLASS: Record<'Facile' | 'Intermédiaire' | 'Avancé', string> = {
  Facile: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Intermédiaire: 'bg-blue-50 text-blue-800 border-blue-200',
  Avancé: 'bg-indigo-50 text-indigo-800 border-indigo-200',
};

export function HtmlFormationView({
  trackProgress,
  webLabProgress,
  onUpdateTrackProgress,
  onUpdateWebLabProgress,
}: HtmlFormationViewProps) {
  const chapterIds = HTML_CHAPTERS.map((c) => c.id);
  const stats = computeTrackStats(chapterIds, trackProgress);
  const defaultChapterId = resolveResumeLessonId(chapterIds, trackProgress);

  const [subTab, setSubTab] = useState<WebFormationSubTab>('course');
  const [selectedChapterId, setSelectedChapterId] = useState<string>(defaultChapterId);
  const [showExerciseSolutions, setShowExerciseSolutions] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bannerImgError, setBannerImgError] = useState(false);

  // État Simulateur libre
  const [simulatorInitialCode, setSimulatorInitialCode] = useState<string>(
    webLabProgress.activeSimulatorCode?.trim()
      ? webLabProgress.activeSimulatorCode
      : INITIAL_HTML_CODE
  );
  const [simulatorSourceLabel, setSimulatorSourceLabel] = useState<string>(
    'Modèle de démarrage · Ma première page'
  );
  const [simulatorSessionKey, setSimulatorSessionKey] = useState<number>(0);

  // État Pratiquer HTML
  const [practiceFilter, setPracticeFilter] = useState<'all' | HtmlPracticeLevel>('all');
  const [selectedPracticeId, setSelectedPracticeId] = useState<string>(
    HTML_PRACTICE_EXERCISES[0].id
  );

  // État Défis HTML
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>(HTML_CHALLENGES[0].id);

  const readerRef = useRef<HTMLElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);

  const activeChapterIndex = Math.max(
    0,
    HTML_CHAPTERS.findIndex((c) => c.id === selectedChapterId)
  );
  const activeChapter = HTML_CHAPTERS[activeChapterIndex] ?? HTML_CHAPTERS[0];

  const filteredExercises =
    practiceFilter === 'all'
      ? HTML_PRACTICE_EXERCISES
      : HTML_PRACTICE_EXERCISES.filter((ex) => ex.level === practiceFilter);

  const activeExercise =
    HTML_PRACTICE_EXERCISES.find((ex) => ex.id === selectedPracticeId) ??
    HTML_PRACTICE_EXERCISES[0];

  const activeChallenge =
    HTML_CHALLENGES.find((ch) => ch.id === selectedChallengeId) ?? HTML_CHALLENGES[0];

  const passedExercisesCount = HTML_PRACTICE_EXERCISES.filter(
    (ex) => webLabProgress.exercises[ex.id]?.passed
  ).length;
  const passedChallengesCount = HTML_CHALLENGES.filter(
    (ch) => webLabProgress.challenges[ch.id]?.passed
  ).length;

  const primaryCtaLabel =
    stats.ctaMode === 'review'
      ? 'Revoir la formation'
      : stats.ctaMode === 'continue'
        ? 'Continuer la formation'
        : 'Commencer la formation';

  const scrollToRef = (ref: React.RefObject<HTMLElement | null>) => {
    setTimeout(() => {
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const openChapter = (chapterId: string, scroll = true) => {
    setSubTab('course');
    setSelectedChapterId(chapterId);
    onUpdateTrackProgress({
      ...trackProgress,
      started: true,
      lastVisitedId: chapterId,
    });
    if (scroll) {
      scrollToRef(readerRef);
    }
  };

  const handlePrimaryCta = () => {
    const target = defaultChapterId || HTML_CHAPTERS[0].id;
    openChapter(target, true);
  };

  const handleToggleCompleted = (chapterId: string) => {
    const next = toggleFormationCompleted(trackProgress, chapterId);
    onUpdateTrackProgress({ ...next, lastVisitedId: chapterId });
  };

  const handleCompleteAndNext = (currentId: string, nextId?: string) => {
    const marked = markFormationItemCompleted(trackProgress, currentId);
    const targetId = nextId ?? currentId;
    setSelectedChapterId(targetId);
    onUpdateTrackProgress({
      ...marked,
      started: true,
      lastVisitedId: targetId,
    });
    scrollToRef(readerRef);
  };

  const handleQuizAnswer = (questionId: string, optionIndex: number) => {
    onUpdateTrackProgress({
      ...trackProgress,
      started: true,
      quizAnswers: {
        ...trackProgress.quizAnswers,
        [questionId]: optionIndex,
      },
    });
  };

  const handleCopySnippet = async (id: string, snippet: string) => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleLaunchInSimulator = (code: string, label: string) => {
    setSimulatorInitialCode(code);
    setSimulatorSourceLabel(label);
    setSimulatorSessionKey((n) => n + 1);
    setSubTab('simulator');
    onUpdateWebLabProgress({
      ...webLabProgress,
      activeSimulatorCode: code,
    });
    scrollToRef(workspaceRef);
  };

  const handlePracticeEvaluated = (exerciseId: string, result: HtmlEvaluationResult, code: string) => {
    const prevEntry = webLabProgress.exercises[exerciseId];
    onUpdateWebLabProgress({
      ...webLabProgress,
      exercises: {
        ...webLabProgress.exercises,
        [exerciseId]: {
          passed: Boolean(prevEntry?.passed) || result.passed,
          score: Math.max(prevEntry?.score ?? 0, result.score),
          maxScore: result.maxScore,
          updatedAt: new Date().toISOString(),
          lastCode: code,
        },
      },
    });
  };

  const handleChallengeEvaluated = (
    challengeId: string,
    result: HtmlEvaluationResult,
    code: string
  ) => {
    const prevEntry = webLabProgress.challenges[challengeId];
    onUpdateWebLabProgress({
      ...webLabProgress,
      challenges: {
        ...webLabProgress.challenges,
        [challengeId]: {
          passed: Boolean(prevEntry?.passed) || result.passed,
          score: Math.max(prevEntry?.score ?? 0, result.score),
          maxScore: result.maxScore,
          updatedAt: new Date().toISOString(),
          lastCode: code,
        },
      },
    });
  };

  return (
    <div className="space-y-7" data-testid="html-formation-view">
      {/* Grande Bannière LMS HTML */}
      <section className="relative overflow-hidden rounded-3xl p-6 sm:p-8 text-white shadow-lg bg-gradient-to-br from-[#0F2C67] via-[#1E3A8A] to-[#0284C7] shadow-blue-950/15 animate-card-enter">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -end-20 w-72 h-72 rounded-full bg-white/10 blur-2xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-blue-100">
              <span className="px-2.5 py-0.5 rounded-lg bg-white/15 border border-white/25 text-white font-bold">
                Niveau : Débutant
              </span>
              <span aria-hidden="true">·</span>
              <span>13 Chapitres complets</span>
              <span aria-hidden="true">·</span>
              <span>Simulateur &amp; 5 Défis HTML</span>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-white leading-tight">
              Formation HTML – Apprendre à créer des sites Web de A à Z
            </h1>

            <p className="text-blue-100/95 text-sm sm:text-base leading-relaxed max-w-2xl">
              Découvre le langage HTML depuis zéro : structure d&apos;une page Web, balises de texte,
              liens, images, listes, tableaux, formulaires, HTML5 sémantique et pratique directe
              dans le simulateur intégré.
            </p>

            {/* Progression globale des chapitres + ateliers pratiques */}
            <div className="rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20 p-4 space-y-2.5 max-w-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold">
                <span>Progression des chapitres</span>
                <span className="tabular-nums" data-testid="html-progress-summary">
                  {stats.completedCount} / {stats.total} chapitres ({stats.percent}%)
                </span>
              </div>
              <div
                className="h-2.5 w-full rounded-full bg-white/25 overflow-hidden"
                role="progressbar"
                aria-valuenow={stats.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progression des chapitres HTML"
              >
                <div
                  className="h-full rounded-full bg-white transition-all duration-300"
                  style={{ width: `${stats.percent}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-blue-100 pt-0.5">
                <span className="tabular-nums">
                  Pratique validée : {passedExercisesCount}/{HTML_PRACTICE_EXERCISES.length}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Défis réussis : {passedChallengesCount}/{HTML_CHALLENGES.length}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                data-testid="formation-primary-cta"
                onClick={handlePrimaryCta}
                className="px-5 py-3 rounded-xl bg-white text-[#1E3A8A] hover:bg-blue-50 font-extrabold text-sm transition-transform hover:-translate-y-0.5 shadow-sm inline-flex items-center gap-2 whitespace-nowrap"
              >
                {stats.ctaMode === 'review' ? (
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                )}
                <span>{primaryCtaLabel}</span>
              </button>

              <button
                type="button"
                data-testid="html-banner-open-simulator"
                onClick={() => {
                  setSubTab('simulator');
                  scrollToRef(workspaceRef);
                }}
                className="px-4 py-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold text-sm transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Code2 className="w-4 h-4" aria-hidden="true" />
                <span>Ouvrir le simulateur</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-[420px] rounded-2xl border-2 border-white/25 overflow-hidden shadow-md bg-white/10 aspect-[16/9] flex items-center justify-center">
              {!bannerImgError ? (
                <img
                  src="/src/assets/images/banner_html_course_1797080784633.jpg"
                  alt="Illustration Formation Création de sites Web HTML"
                  width={1280}
                  height={720}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-6 text-center text-white">
                  <Globe className="w-12 h-12 mx-auto mb-2" aria-hidden="true" />
                  <p className="font-display font-bold">Création de sites Web · HTML5</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Navigation interne de la formation HTML : Cours / Simulateur / Pratiquer / Défis */}
      <section ref={workspaceRef} className="scroll-mt-36 space-y-6">
        <div
          className="bg-white rounded-2xl border border-blue-100 p-1.5 shadow-xs grid grid-cols-2 lg:grid-cols-4 gap-1.5"
          role="tablist"
          aria-label="Espaces de la formation HTML"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'course'}
            data-testid="web-subtab-course"
            onClick={() => setSubTab('course')}
            className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 ${
              subTab === 'course'
                ? 'bg-[#1E3A8A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-blue-50 hover:text-blue-800'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cours (13 chapitres)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'simulator'}
            data-testid="web-subtab-simulator"
            onClick={() => setSubTab('simulator')}
            className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 ${
              subTab === 'simulator'
                ? 'bg-[#1E3A8A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-blue-50 hover:text-blue-800'
            }`}
          >
            <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Simulateur HTML</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'practice'}
            data-testid="web-subtab-practice"
            onClick={() => setSubTab('practice')}
            className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 ${
              subTab === 'practice'
                ? 'bg-[#1E3A8A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-blue-50 hover:text-blue-800'
            }`}
          >
            <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Pratiquer HTML ({passedExercisesCount}/13)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'challenges'}
            data-testid="web-subtab-challenges"
            onClick={() => setSubTab('challenges')}
            className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 ${
              subTab === 'challenges'
                ? 'bg-[#1E3A8A] text-white shadow-xs'
                : 'text-slate-600 hover:bg-blue-50 hover:text-blue-800'
            }`}
          >
            <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Défis HTML ({passedChallengesCount}/5)</span>
          </button>
        </div>

        {/* ONGLET 1 : COURS COMPLET EN 13 CHAPITRES */}
        {subTab === 'course' && (
          <div className="space-y-7">
            {/* Objectifs de la formation */}
            <section className="bg-white rounded-3xl border border-blue-100 p-5 sm:p-6 animate-card-enter">
              <div className="flex items-center gap-2.5 mb-4">
                <span className="w-9 h-9 rounded-xl inline-flex items-center justify-center border bg-blue-50 border-blue-100 text-blue-700">
                  <Target className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                    Objectifs de la formation
                  </h2>
                  <p className="text-xs text-slate-500">
                    Ce que tu sauras réaliser en autonomie à la fin des 13 chapitres
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {HTML_COURSE_OBJECTIVES.map((obj, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 rounded-2xl bg-slate-50/80 border border-slate-100 p-3.5 text-sm text-slate-700 leading-snug"
                  >
                    <CheckCircle2
                      className="w-4 h-4 mt-0.5 shrink-0 text-blue-600"
                      aria-hidden="true"
                    />
                    <span>{obj}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Programme complet en 13 chapitres */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-blue-700" aria-hidden="true" />
                  <span>Programme complet en 13 chapitres</span>
                </h2>
                <span className="text-xs font-semibold text-slate-500">
                  Clique sur un chapitre pour lire le cours et tester le code
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {HTML_CHAPTERS.map((chap) => {
                  const isDone = trackProgress.completedIds.includes(chap.id);
                  const isCurrent = activeChapter.id === chap.id;
                  const quizStats = evaluateQuizSet(chap.quiz, trackProgress.quizAnswers);

                  return (
                    <button
                      key={chap.id}
                      type="button"
                      data-testid={`web-chapter-card-${chap.number}`}
                      onClick={() => openChapter(chap.id, true)}
                      className={`text-start rounded-2xl border p-4 transition-all hover:-translate-y-0.5 ${
                        isCurrent
                          ? 'bg-blue-50/75 border-blue-500 shadow-sm'
                          : 'bg-white border-blue-100 hover:border-blue-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 border border-blue-100 text-xs font-extrabold text-blue-800">
                          Chapitre {chap.number}
                        </span>
                        <span
                          className={`text-xs font-bold flex items-center gap-1 ${
                            isDone ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {isDone && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                          <span>{isDone ? 'Terminé' : `${chap.durationMin} min`}</span>
                        </span>
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                        {chap.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                        {chap.topics.slice(0, 4).join(' · ')}
                      </p>
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-500 tabular-nums">
                          Quiz : {quizStats.correctCount}/{quizStats.total}
                        </span>
                        <span className="font-bold text-blue-700 inline-flex items-center gap-1">
                          <span>Ouvrir</span>
                          <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Zone de lecture détaillée (liste latérale + chapitre actif) */}
            <section
              ref={readerRef}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start scroll-mt-36"
            >
              {/* Liste des 13 chapitres */}
              <aside className="lg:col-span-4 bg-white rounded-3xl border border-blue-100 p-4 sm:p-5 space-y-3 lg:sticky lg:top-36">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <h3 className="font-display text-base font-extrabold text-slate-900">
                    Sommaire HTML (13 chapitres)
                  </h3>
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    {stats.completedCount}/{stats.total}
                  </span>
                </div>

                <div className="space-y-1.5 max-h-[480px] overflow-y-auto pe-1">
                  {HTML_CHAPTERS.map((chap) => {
                    const isCurrent = chap.id === activeChapter.id;
                    const isDone = trackProgress.completedIds.includes(chap.id);

                    return (
                      <button
                        key={chap.id}
                        type="button"
                        data-testid={`web-chapter-item-${chap.number}`}
                        onClick={() => openChapter(chap.id, true)}
                        className={`w-full text-start px-3 py-2.5 rounded-xl border transition-colors flex items-start gap-2.5 ${
                          isCurrent
                            ? 'bg-blue-50 border-blue-400 text-blue-950'
                            : 'bg-white border-transparent hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-lg text-xs font-extrabold inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${
                            isDone
                              ? 'bg-emerald-600 text-white'
                              : isCurrent
                                ? 'bg-[#1E3A8A] text-white'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isDone ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : chap.number}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold leading-snug line-clamp-2">
                            {chap.title}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {chap.durationMin} min · {isDone ? 'Terminé' : 'À étudier'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Contenu complet du chapitre actif */}
              <article className="lg:col-span-8 bg-white rounded-3xl border border-blue-100 p-5 sm:p-7 space-y-6">
                <div className="space-y-3 pb-5 border-b border-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-bold text-blue-700">
                      Formation HTML · Chapitre {activeChapter.number} / {HTML_CHAPTERS.length}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{activeChapter.durationMin} min</span>
                    </span>
                  </div>

                  <h2
                    className="font-display text-xl sm:text-2xl font-extrabold text-slate-900"
                    data-testid="active-formation-title"
                  >
                    Chapitre {activeChapter.number} : {activeChapter.title}
                  </h2>

                  <p className="text-sm text-slate-600 leading-relaxed">{activeChapter.summary}</p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="toggle-lesson-complete-btn"
                      onClick={() => handleToggleCompleted(activeChapter.id)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors inline-flex items-center gap-1.5 ${
                        trackProgress.completedIds.includes(activeChapter.id)
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-[#1E3A8A] border-[#1E3A8A] text-white hover:bg-blue-800'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {trackProgress.completedIds.includes(activeChapter.id)
                          ? 'Chapitre terminé ✓'
                          : 'Marquer ce chapitre comme terminé'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="web-chapter-try-simulator-btn"
                      onClick={() =>
                        handleLaunchInSimulator(
                          activeChapter.codeExample,
                          `Chapitre ${activeChapter.number} · ${activeChapter.title}`
                        )
                      }
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Code2 className="w-4 h-4" aria-hidden="true" />
                      <span>Tester dans le simulateur</span>
                    </button>

                    <FormationPdfDownloadButton
                      track="web"
                      buildSpec={() => webChapterToPdfSpec(activeChapter)}
                    />
                  </div>
                </div>

                {/* 1. Explication claire du cours */}
                <div className="space-y-3">
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    <span>Explication claire du cours</span>
                  </h3>
                  <div className="space-y-2.5 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                    {activeChapter.explanation.map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </div>
                </div>

                {/* 2. Illustration pédagogique des balises */}
                <div className="rounded-2xl border border-blue-100 bg-[#F4F8FF] p-4 sm:p-5 space-y-3">
                  <h3 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-blue-700" aria-hidden="true" />
                    <span>{activeChapter.illustrationTitle}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeChapter.illustrationElements.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-white border border-blue-100 p-3 flex flex-col gap-1"
                      >
                        <code className="text-xs font-mono font-bold text-blue-800 break-all">
                          {item.tag}
                        </code>
                        <span className="text-xs text-slate-600 leading-snug">{item.role}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Exemple pratique de code HTML + Résultat attendu */}
                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-900 text-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
                      Exemple pratique HTML
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopySnippet(activeChapter.id, activeChapter.codeExample)
                        }
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 inline-flex items-center gap-1"
                      >
                        {copiedId === activeChapter.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedId === activeChapter.id ? 'Copié ✓' : 'Copier'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleLaunchInSimulator(
                            activeChapter.codeExample,
                            `Chapitre ${activeChapter.number} · ${activeChapter.title}`
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white inline-flex items-center gap-1"
                      >
                        <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                        <span>Exécuter</span>
                      </button>
                    </div>
                  </div>
                  <pre className="p-4 bg-[#0B1120] text-sky-100 font-mono text-xs overflow-x-auto leading-relaxed m-0">
                    <code>{activeChapter.codeExample}</code>
                  </pre>
                  <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-1">
                    <p className="text-xs font-extrabold text-slate-900">
                      Résultat attendu : {activeChapter.previewSummary}
                    </p>
                    <p className="text-xs text-slate-600">{activeChapter.expectedResult}</p>
                  </div>
                </div>

                {/* 4. Astuce pratique & Erreur à éviter */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
                      <Lightbulb className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span>Astuce pratique</span>
                    </div>
                    <p className="text-xs sm:text-sm text-emerald-900/90 leading-relaxed">
                      {activeChapter.tip}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
                      <AlertTriangle
                        className="w-4 h-4 text-amber-600 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Erreur à éviter</span>
                    </div>
                    <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
                      {activeChapter.mistakeToAvoid}
                    </p>
                  </div>
                </div>

                {/* 5. Exercices corrigés du chapitre */}
                <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 space-y-4">
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    <span>Exercices corrigés du chapitre</span>
                  </h3>

                  <div className="space-y-4">
                    {activeChapter.correctedExercises.map((ex, idx) => {
                      const exKey = `${activeChapter.id}-ex-${idx}`;
                      const isShown = Boolean(showExerciseSolutions[exKey]);

                      return (
                        <div
                          key={exKey}
                          className="rounded-2xl bg-white border border-blue-100 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-bold text-sm text-slate-900">{ex.title}</p>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleLaunchInSimulator(ex.starterCode, ex.title)
                                }
                                className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-blue-700 inline-flex items-center gap-1"
                              >
                                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Essayer</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setShowExerciseSolutions((prev) => ({
                                    ...prev,
                                    [exKey]: !prev[exKey],
                                  }))
                                }
                                className="px-3 py-1.5 rounded-lg bg-white border border-blue-200 hover:border-blue-400 text-xs font-bold text-blue-700 inline-flex items-center gap-1"
                              >
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{isShown ? 'Masquer le corrigé' : 'Afficher le corrigé'}</span>
                              </button>
                            </div>
                          </div>

                          <p className="text-xs sm:text-sm text-slate-700">{ex.instructions}</p>

                          {isShown && (
                            <div className="rounded-xl bg-slate-900 text-sky-100 p-3.5 space-y-2 animate-card-enter">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold uppercase text-emerald-300">
                                  Correction HTML
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleLaunchInSimulator(ex.solutionCode, `Corrigé · ${ex.title}`)
                                  }
                                  className="text-[11px] font-bold text-sky-300 hover:underline"
                                >
                                  Tester la correction →
                                </button>
                              </div>
                              <pre className="text-xs font-mono overflow-x-auto leading-relaxed">
                                <code>{ex.solutionCode}</code>
                              </pre>
                              <p className="text-xs text-emerald-200">
                                Résultat : {ex.expectedResult}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 6. Quiz de validation du chapitre */}
                <div className="pt-2 border-t border-slate-100 space-y-4">
                  {(() => {
                    const summary = evaluateQuizSet(
                      activeChapter.quiz,
                      trackProgress.quizAnswers
                    );
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-8 h-8 rounded-xl inline-flex items-center justify-center bg-blue-50 text-blue-700 border border-blue-200">
                              <HelpCircle className="w-4 h-4" aria-hidden="true" />
                            </span>
                            <div>
                              <h3 className="font-display text-base font-extrabold text-slate-900">
                                Quiz de validation (correction immédiate)
                              </h3>
                              <p className="text-xs text-slate-500">
                                Vérifie ta maîtrise du chapitre avant de passer au suivant.
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-bold tabular-nums px-3 py-1 rounded-lg border ${
                              summary.answeredCount === summary.total &&
                              summary.correctCount === summary.total
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            Score : {summary.correctCount} / {summary.total}
                          </span>
                        </div>

                        <div className="space-y-3">
                          {activeChapter.quiz.map((q, qIdx) => {
                            const chosen = trackProgress.quizAnswers[q.id];
                            const hasAnswered = typeof chosen === 'number';
                            const isCorrect = hasAnswered && chosen === q.correctIndex;

                            return (
                              <div
                                key={q.id}
                                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                              >
                                <p className="text-sm font-bold text-slate-900 leading-snug">
                                  {qIdx + 1}. {q.question}
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {q.options.map((opt, optIdx) => {
                                    const isSelected = chosen === optIdx;
                                    const isRightOption = optIdx === q.correctIndex;
                                    let btnClass =
                                      'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/40';
                                    if (hasAnswered) {
                                      if (isRightOption) {
                                        btnClass =
                                          'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold';
                                      } else if (isSelected && !isRightOption) {
                                        btnClass =
                                          'bg-rose-50 border-rose-400 text-rose-900 font-semibold';
                                      } else {
                                        btnClass = 'bg-white/70 border-slate-200 text-slate-400';
                                      }
                                    }
                                    return (
                                      <button
                                        key={optIdx}
                                        type="button"
                                        onClick={() => handleQuizAnswer(q.id, optIdx)}
                                        aria-pressed={isSelected}
                                        className={`px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm text-start transition-colors flex items-center justify-between gap-2 ${btnClass}`}
                                      >
                                        <span>{opt}</span>
                                        {hasAnswered && isRightOption && (
                                          <CheckCircle2
                                            className="w-4 h-4 text-emerald-600 shrink-0"
                                            aria-hidden="true"
                                          />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                                {hasAnswered && (
                                  <div
                                    role="status"
                                    className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                                      isCorrect
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                        : 'bg-amber-50 border-amber-200 text-amber-900'
                                    }`}
                                  >
                                    <span className="font-extrabold">
                                      {isCorrect ? 'Bravo ! ' : 'À retenir : '}
                                    </span>
                                    {q.explanation}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* Navigation Chapitre précédent / suivant */}
                <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={activeChapterIndex === 0}
                    onClick={() => {
                      const prev = HTML_CHAPTERS[activeChapterIndex - 1];
                      if (prev) openChapter(prev.id, true);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs sm:text-sm font-bold text-slate-700 inline-flex items-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                    <span>Chapitre précédent</span>
                  </button>

                  {activeChapterIndex < HTML_CHAPTERS.length - 1 ? (
                    <button
                      type="button"
                      data-testid="formation-next-btn"
                      onClick={() =>
                        handleCompleteAndNext(
                          activeChapter.id,
                          HTML_CHAPTERS[activeChapterIndex + 1].id
                        )
                      }
                      className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs"
                    >
                      <span>Terminer et passer au chapitre {activeChapter.number + 1}</span>
                      <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="formation-finish-btn"
                      onClick={() => handleCompleteAndNext(activeChapter.id)}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs"
                    >
                      <Award className="w-4 h-4" aria-hidden="true" />
                      <span>Valider la fin du cours HTML</span>
                    </button>
                  )}
                </div>
              </article>
            </section>
          </div>
        )}

        {/* ONGLET 2 : SIMULATEUR HTML LIBRE */}
        {subTab === 'simulator' && (
          <div className="space-y-4 animate-card-enter" data-testid="web-simulator-panel">
            <div className="bg-white rounded-2xl border border-blue-100 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 text-blue-700 inline-flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 truncate">
                    {simulatorSourceLabel}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Modifie librement le code HTML, utilise Tab pour indenter et clique sur « Exécuter ».
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSimulatorInitialCode(INITIAL_HTML_CODE);
                  setSimulatorSourceLabel('Modèle de démarrage · Ma première page');
                  setSimulatorSessionKey((n) => n + 1);
                  onUpdateWebLabProgress({
                    ...webLabProgress,
                    activeSimulatorCode: INITIAL_HTML_CODE,
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-blue-800"
              >
                Charger « Ma première page »
              </button>
            </div>

            <HtmlSimulator
              key={`free-sim-${simulatorSessionKey}`}
              title="Simulateur HTML5 en direct"
              subtitle="Zone gauche : éditeur HTML coloré · Zone droite : rendu visuel sécurisé."
              initialCode={simulatorInitialCode}
              resetCode={INITIAL_HTML_CODE}
              onCodeChange={(nextCode) =>
                onUpdateWebLabProgress({
                  ...webLabProgress,
                  activeSimulatorCode: nextCode,
                })
              }
              testIdPrefix="free-sim"
            />
          </div>
        )}

        {/* ONGLET 3 : PRATIQUER HTML (3 NIVEAUX, 13 EXERCICES GUIDÉS) */}
        {subTab === 'practice' && (
          <div className="space-y-5 animate-card-enter" data-testid="web-practice-panel">
            {/* Filtre par niveau */}
            <div className="bg-white rounded-3xl border border-blue-100 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                    Pratiquer HTML · 3 niveaux progressifs
                  </h2>
                  <p className="text-xs text-slate-500">
                    Choisis un exercice, écris le HTML demandé dans le simulateur puis clique sur « Vérifier ma réponse ».
                  </p>
                </div>
                <span className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 tabular-nums">
                  {passedExercisesCount} / {HTML_PRACTICE_EXERCISES.length} validés
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {PRACTICE_LEVEL_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`practice-filter-${tab.id}`}
                    onClick={() => {
                      setPracticeFilter(tab.id);
                      const firstInLevel =
                        tab.id === 'all'
                          ? HTML_PRACTICE_EXERCISES[0]
                          : HTML_PRACTICE_EXERCISES.find((e) => e.level === tab.id);
                      if (firstInLevel) {
                        setSelectedPracticeId(firstInLevel.id);
                      }
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                      practiceFilter === tab.id
                        ? 'bg-[#1E3A8A] border-[#1E3A8A] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredExercises.map((ex) => {
                  const entry = webLabProgress.exercises[ex.id];
                  const isActive = ex.id === activeExercise.id;

                  return (
                    <button
                      key={ex.id}
                      type="button"
                      data-testid={`practice-card-${ex.number}`}
                      onClick={() => setSelectedPracticeId(ex.id)}
                      className={`text-start rounded-2xl border p-3.5 transition-all ${
                        isActive
                          ? 'bg-blue-50 border-blue-500 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${LEVEL_BADGE_CLASS[ex.level]}`}
                        >
                          {LEVEL_LABEL[ex.level]}
                        </span>
                        {entry?.passed ? (
                          <span className="text-[11px] font-extrabold text-emerald-700 inline-flex items-center gap-1 tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            {entry.score}/{entry.maxScore}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {ex.durationMin} min
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-extrabold text-slate-900">
                        {ex.number}. {ex.title}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1">{ex.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Consigne de l'exercice sélectionné + Simulateur avec Vérifier ma réponse */}
            <div className="bg-white rounded-3xl border border-blue-100 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${LEVEL_BADGE_CLASS[activeExercise.level]}`}
                  >
                    {LEVEL_LABEL[activeExercise.level]}
                  </span>
                  <h3
                    className="font-display text-lg font-extrabold text-slate-900"
                    data-testid="active-practice-title"
                  >
                    Exercice {activeExercise.number} : {activeExercise.title}
                  </h3>
                </div>
                <span className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {activeExercise.durationMin} min
                </span>
              </div>

              <p className="text-sm text-slate-700">{activeExercise.description}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <p className="text-xs font-extrabold text-slate-900">Consignes à respecter :</p>
                  <ul className="list-disc ps-5 space-y-1 text-xs text-slate-700">
                    {activeExercise.instructions.map((inst, i) => (
                      <li key={i}>{inst}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl bg-blue-50/60 border border-blue-100 p-3.5 space-y-1.5">
                  <p className="text-xs font-extrabold text-blue-900">Résultat visuel attendu :</p>
                  <p className="text-xs text-blue-950/90 leading-relaxed">
                    {activeExercise.expectedVisualNote}
                  </p>
                </div>
              </div>
            </div>

            <HtmlSimulator
              key={activeExercise.id}
              title={`Atelier guidé · ${activeExercise.title}`}
              subtitle="Modifie le code puis clique sur « Exécuter » et « Vérifier ma réponse »."
              initialCode={
                webLabProgress.exercises[activeExercise.id]?.lastCode ?? activeExercise.starterCode
              }
              resetCode={activeExercise.starterCode}
              validationRules={activeExercise.rules}
              solutionCode={activeExercise.solutionCode}
              explanation={activeExercise.explanation}
              alreadyPassed={Boolean(webLabProgress.exercises[activeExercise.id]?.passed)}
              onEvaluated={(res, code) => handlePracticeEvaluated(activeExercise.id, res, code)}
              testIdPrefix="practice-sim"
            />
          </div>
        )}

        {/* ONGLET 4 : DÉFIS HTML (5 DÉFIS PROGRESSIFS) */}
        {subTab === 'challenges' && (
          <div className="space-y-5 animate-card-enter" data-testid="web-challenges-panel">
            <div className="bg-white rounded-3xl border border-blue-100 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                    <Flame className="w-5 h-5 text-amber-500" aria-hidden="true" />
                    <span>Défis HTML · 5 missions progressives</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Relève chaque défi en autonomie. La solution complète se débloque automatiquement une fois le défi validé à 20/20 !
                  </p>
                </div>
                <span className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 tabular-nums">
                  {passedChallengesCount} / {HTML_CHALLENGES.length} défis réussis
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {HTML_CHALLENGES.map((ch) => {
                  const entry = webLabProgress.challenges[ch.id];
                  const isActive = ch.id === activeChallenge.id;

                  return (
                    <button
                      key={ch.id}
                      type="button"
                      data-testid={`challenge-card-${ch.number}`}
                      onClick={() => setSelectedChallengeId(ch.id)}
                      className={`text-start rounded-2xl border p-3.5 transition-all ${
                        isActive
                          ? 'bg-blue-50 border-blue-500 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${DIFFICULTY_BADGE_CLASS[ch.difficulty]}`}
                        >
                          {ch.difficulty}
                        </span>
                        {entry?.passed ? (
                          <span className="text-[11px] font-extrabold text-emerald-700 inline-flex items-center gap-0.5 tabular-nums">
                            <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                            {entry.score}/20
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {ch.durationMin} min
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
                        {ch.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Fiche détaillée du Défi actif */}
            <div className="bg-white rounded-3xl border border-blue-100 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${DIFFICULTY_BADGE_CLASS[activeChallenge.difficulty]}`}
                  >
                    Difficulté : {activeChallenge.difficulty}
                  </span>
                  <h3
                    className="font-display text-lg sm:text-xl font-extrabold text-slate-900"
                    data-testid="active-challenge-title"
                  >
                    {activeChallenge.title}
                  </h3>
                </div>
                <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                    Temps indicatif : {activeChallenge.durationMin} min
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 tabular-nums">
                    Score :{' '}
                    {webLabProgress.challenges[activeChallenge.id]
                      ? `${webLabProgress.challenges[activeChallenge.id].score}/20`
                      : '— / 20'}
                  </span>
                </div>
              </div>

              <p className="text-sm text-slate-700">{activeChallenge.description}</p>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
                <p className="text-xs font-extrabold text-slate-900">Objectifs du défi :</p>
                <ul className="list-disc ps-5 space-y-1 text-xs sm:text-sm text-slate-700">
                  {activeChallenge.objectives.map((obj, idx) => (
                    <li key={idx}>{obj}</li>
                  ))}
                </ul>
              </div>

              {activeChallenge.visualModelTitle && activeChallenge.visualModelItems && (
                <div
                  data-testid="challenge-visual-model-card"
                  className="rounded-2xl border-2 border-dashed border-blue-300 bg-[#F4F8FF] p-4 space-y-3"
                >
                  <p className="text-xs font-extrabold uppercase tracking-wider text-blue-800">
                    {activeChallenge.visualModelTitle}
                  </p>
                  <div className="rounded-xl bg-white border border-blue-200 overflow-hidden shadow-xs">
                    <div className="bg-[#0F2C67] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm">
                        Portail Sciences &amp; Web
                      </span>
                      <span className="text-xs text-blue-200">Programme | Équipe</span>
                    </div>
                    <div className="p-4 space-y-2 text-xs text-slate-700">
                      {activeChallenge.visualModelItems.map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <HtmlSimulator
              key={activeChallenge.id}
              title={`Espace Défi · ${activeChallenge.title}`}
              subtitle="Relève le défi puis clique sur « Vérifier ma réponse » pour obtenir ton score sur 20."
              initialCode={
                webLabProgress.challenges[activeChallenge.id]?.lastCode ??
                activeChallenge.starterCode
              }
              resetCode={activeChallenge.starterCode}
              validationRules={activeChallenge.rules}
              solutionCode={activeChallenge.solutionCode}
              explanation={activeChallenge.explanation}
              lockSolutionUntilPass={true}
              alreadyPassed={Boolean(webLabProgress.challenges[activeChallenge.id]?.passed)}
              onEvaluated={(res, code) =>
                handleChallengeEvaluated(activeChallenge.id, res, code)
              }
              testIdPrefix="challenge-sim"
            />
          </div>
        )}
      </section>
    </div>
  );
}
