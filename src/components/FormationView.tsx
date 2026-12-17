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
  Compass,
  Copy,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  Globe,
  HelpCircle,
  Info,
  Layers,
  Lightbulb,
  ListChecks,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Table,
  Target,
  Terminal,
  type LucideIcon,
} from 'lucide-react';
import type { FormationTrack } from '../types';
import {
  EXCEL_CHAPTERS,
  EXCEL_COURSE_OBJECTIVES,
} from '../data/excelFormationData';
import {
  WORD_CHAPTERS,
  WORD_COURSE_OBJECTIVES,
  WORD_LESSONS,
} from '../data/wordFormationData';
import {
  computeChapterProgress,
  computeTrackStats,
  evaluateQuizSet,
  getFormationPath,
  markFormationItemCompleted,
  resolveResumeLessonId,
  toggleFormationCompleted,
  type FormationProgressMap,
  type FormationQuizQuestion,
  type FormationTrackProgress,
  type PythonLabProgress,
  type WebLabProgress,
} from '../utils/formationLogic';
import { ExcelChapterMockup, WordLessonMockup } from './FormationMockups';
import { FormationPdfDownloadButton } from './FormationPdfDownloadButton';
import { HtmlFormationView } from './HtmlFormationView';
import { PythonFormationView } from './PythonFormationView';
import { excelChapterToPdfSpec, wordLessonToPdfSpec } from '../utils/formationPdf';

interface FormationViewProps {
  track: FormationTrack;
  progressMap: FormationProgressMap;
  onUpdateTrackProgress: (track: FormationTrack, next: FormationTrackProgress) => void;
  onUpdateWebLabProgress: (next: WebLabProgress) => void;
  onUpdatePythonLabProgress: (next: PythonLabProgress) => void;
  onSwitchTrack: (track: FormationTrack) => void;
  onBackHome: () => void;
}

const WORD_CHAPTER_ICONS: LucideIcon[] = [
  Compass,
  FileText,
  Table,
  Layers,
  CheckCircle2,
];

const EXCEL_CHAPTER_ICONS: LucideIcon[] = [
  Table,
  Code2,
  Compass,
  Filter,
  Search,
  Layers,
  ListChecks,
  FileSpreadsheet,
  Award,
];

function InteractiveQuizDeck({
  questions,
  answers,
  accent,
  onSelectOption,
}: {
  questions: FormationQuizQuestion[];
  answers: Record<string, number>;
  accent: 'blue' | 'emerald';
  onSelectOption: (questionId: string, optionIndex: number) => void;
}) {
  const summary = evaluateQuizSet(questions, answers);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`w-8 h-8 rounded-xl inline-flex items-center justify-center ${
              accent === 'blue'
                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
          >
            <HelpCircle className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Quiz de validation (correction immédiate)
            </h3>
            <p className="text-xs text-slate-500">
              Clique sur une réponse pour vérifier immédiatement ta compréhension.
            </p>
          </div>
        </div>
        <span
          className={`text-xs font-bold tabular-nums px-3 py-1 rounded-lg border ${
            summary.answeredCount === summary.total && summary.correctCount === summary.total
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-slate-50 text-slate-700 border-slate-200'
          }`}
        >
          Score : {summary.correctCount} / {summary.total}
        </span>
      </div>

      <div className="space-y-3">
        {questions.map((q, qIndex) => {
          const chosen = answers[q.id];
          const hasAnswered = typeof chosen === 'number';
          const isCorrect = hasAnswered && chosen === q.correctIndex;

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
            >
              <p className="text-sm font-bold text-slate-900 leading-snug">
                {qIndex + 1}. {q.question}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, optIdx) => {
                  const isSelected = chosen === optIdx;
                  const isRightOption = optIdx === q.correctIndex;

                  let btnClass =
                    'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/40';
                  if (hasAnswered) {
                    if (isRightOption) {
                      btnClass = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold';
                    } else if (isSelected && !isRightOption) {
                      btnClass = 'bg-rose-50 border-rose-400 text-rose-900 font-semibold';
                    } else {
                      btnClass = 'bg-white/70 border-slate-200 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => onSelectOption(q.id, optIdx)}
                      aria-pressed={isSelected}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm text-start transition-colors flex items-center justify-between gap-2 ${btnClass}`}
                    >
                      <span>{opt}</span>
                      {hasAnswered && isRightOption && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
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
    </div>
  );
}

export function FormationView({
  track,
  progressMap,
  onUpdateTrackProgress,
  onUpdateWebLabProgress,
  onUpdatePythonLabProgress,
  onSwitchTrack,
  onBackHome,
}: FormationViewProps) {
  const isWord = track === 'word';
  const isExcel = track === 'excel';
  const trackProgress = progressMap[track];
  const itemIds = isWord
    ? WORD_LESSONS.map((l) => l.id)
    : EXCEL_CHAPTERS.map((c) => c.id);
  const stats = computeTrackStats(itemIds, trackProgress);
  const defaultActiveId = resolveResumeLessonId(itemIds, trackProgress);

  const [selectedWordId, setSelectedWordId] = useState<string>(() =>
    resolveResumeLessonId(
      WORD_LESSONS.map((l) => l.id),
      progressMap.word
    )
  );
  const [selectedExcelId, setSelectedExcelId] = useState<string>(() =>
    resolveResumeLessonId(
      EXCEL_CHAPTERS.map((c) => c.id),
      progressMap.excel
    )
  );
  const [selectedWordChapterId, setSelectedWordChapterId] = useState<string>('all');
  const [showWordExerciseSolution, setShowWordExerciseSolution] = useState<Record<string, boolean>>({});
  const [showExcelSolutions, setShowExcelSolutions] = useState<Record<string, boolean>>({});
  const [copiedSyntaxId, setCopiedSyntaxId] = useState<string | null>(null);
  const [bannerImgErr, setBannerImgErr] = useState<Record<'word' | 'excel', boolean>>({
    word: false,
    excel: false,
  });

  const readerRef = useRef<HTMLElement>(null);

  const activeWordIndex = Math.max(
    0,
    WORD_LESSONS.findIndex((l) => l.id === selectedWordId)
  );
  const activeWordLesson = WORD_LESSONS[activeWordIndex] ?? WORD_LESSONS[0];

  const activeExcelIndex = Math.max(
    0,
    EXCEL_CHAPTERS.findIndex((c) => c.id === selectedExcelId)
  );
  const activeExcelChapter = EXCEL_CHAPTERS[activeExcelIndex] ?? EXCEL_CHAPTERS[0];

  const scrollToReader = () => {
    readerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openItem = (itemId: string, scroll = true) => {
    if (isWord) {
      setSelectedWordId(itemId);
    } else {
      setSelectedExcelId(itemId);
    }
    onUpdateTrackProgress(track, {
      ...trackProgress,
      started: true,
      lastVisitedId: itemId,
    });
    if (scroll) {
      setTimeout(scrollToReader, 60);
    }
  };

  const handlePrimaryCta = () => {
    const targetId = defaultActiveId || itemIds[0];
    if (targetId) {
      openItem(targetId, true);
    }
  };

  const handleToggleCompleted = (itemId: string) => {
    const next = toggleFormationCompleted(trackProgress, itemId);
    onUpdateTrackProgress(track, { ...next, lastVisitedId: itemId });
  };

  const handleCompleteAndNext = (currentId: string, nextId?: string) => {
    const marked = markFormationItemCompleted(trackProgress, currentId);
    const targetId = nextId ?? currentId;
    if (isWord) {
      setSelectedWordId(targetId);
    } else {
      setSelectedExcelId(targetId);
    }
    onUpdateTrackProgress(track, {
      ...marked,
      started: true,
      lastVisitedId: targetId,
    });
    setTimeout(scrollToReader, 60);
  };

  const handleQuizAnswer = (questionId: string, optionIndex: number) => {
    onUpdateTrackProgress(track, {
      ...trackProgress,
      started: true,
      quizAnswers: {
        ...trackProgress.quizAnswers,
        [questionId]: optionIndex,
      },
    });
  };

  const handleCopyFormula = async (id: string, formula: string) => {
    try {
      await navigator.clipboard.writeText(formula);
      setCopiedSyntaxId(id);
      setTimeout(() => setCopiedSyntaxId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const wordLessonsInFilter =
    selectedWordChapterId === 'all'
      ? WORD_LESSONS
      : WORD_LESSONS.filter((l) => l.chapterId === selectedWordChapterId);

  const primaryCtaLabel =
    stats.ctaMode === 'review'
      ? 'Revoir la formation'
      : stats.ctaMode === 'continue'
        ? 'Continuer la formation'
        : 'Commencer la formation';

  const bannerImageSrc = isWord
    ? '/src/assets/images/banner_word_course_1797006897222.jpg'
    : '/src/assets/images/banner_excel_course_1797006897326.jpg';

  return (
    <div className="space-y-7 pb-12" data-testid={`formation-view-${track}`}>
      {/* Barre supérieure contextuelle : Fil d'Ariane + Bascule Word / Excel / Web / Python */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="/"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onBackHome();
            }
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-300 text-xs sm:text-sm font-bold text-slate-700 hover:text-blue-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
          <span>Retour à l&apos;accueil</span>
        </a>

        <nav
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-slate-200 shadow-xs"
          aria-label="Choisir une formation"
        >
          <a
            href={getFormationPath('word')}
            data-testid="formation-switch-word"
            aria-current={isWord ? 'page' : undefined}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                onSwitchTrack('word');
              }
            }}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
              isWord
                ? 'bg-[#185ABD] text-white shadow-xs'
                : 'text-slate-600 hover:text-blue-700 hover:bg-blue-50'
            }`}
          >
            <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Microsoft Word</span>
          </a>
          <a
            href={getFormationPath('excel')}
            data-testid="formation-switch-excel"
            aria-current={isExcel ? 'page' : undefined}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                onSwitchTrack('excel');
              }
            }}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
              isExcel
                ? 'bg-[#107C41] text-white shadow-xs'
                : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Microsoft Excel</span>
          </a>
          <a
            href={getFormationPath('web')}
            data-testid="formation-switch-web"
            aria-current={track === 'web' ? 'page' : undefined}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                onSwitchTrack('web');
              }
            }}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
              track === 'web'
                ? 'bg-[#1E3A8A] text-white shadow-xs'
                : 'text-slate-600 hover:text-blue-800 hover:bg-blue-50'
            }`}
          >
            <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Création de sites Web</span>
          </a>
          <a
            href={getFormationPath('python')}
            data-testid="formation-switch-python"
            aria-current={track === 'python' ? 'page' : undefined}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                onSwitchTrack('python');
              }
            }}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap ${
              track === 'python'
                ? 'bg-[#306998] text-white shadow-xs'
                : 'text-slate-600 hover:text-blue-800 hover:bg-blue-50'
            }`}
          >
            <Terminal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Python</span>
          </a>
        </nav>
      </div>

      {track === 'web' ? (
        <HtmlFormationView
          trackProgress={progressMap.web}
          webLabProgress={progressMap.webLab}
          onUpdateTrackProgress={(next) => onUpdateTrackProgress('web', next)}
          onUpdateWebLabProgress={onUpdateWebLabProgress}
        />
      ) : track === 'python' ? (
        <PythonFormationView
          trackProgress={progressMap.python}
          pythonLabProgress={progressMap.pythonLab}
          onUpdateTrackProgress={(next) => onUpdateTrackProgress('python', next)}
          onUpdatePythonLabProgress={onUpdatePythonLabProgress}
        />
      ) : (
        <>

      {/* Grande Bannière LMS avec titre, progression, CTA et illustration */}
      <section
        className={`relative overflow-hidden rounded-3xl p-6 sm:p-8 text-white shadow-lg animate-card-enter ${
          isWord
            ? 'bg-gradient-to-br from-[#0F2C67] via-[#185ABD] to-[#2563EB] shadow-blue-900/15'
            : 'bg-gradient-to-br from-[#064E3B] via-[#107C41] to-[#0D9488] shadow-emerald-950/15'
        }`}
      >
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-white/90">
              <span>Formation Certifiante Collège</span>
              <span aria-hidden="true">·</span>
              <span>{isWord ? '20 Leçons progressives' : '9 Chapitres complets'}</span>
              <span aria-hidden="true">·</span>
              <span>Accès libre &amp; interactif</span>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-white leading-tight">
              {isWord ? 'Formation Microsoft Word' : 'Formation Microsoft Excel'}
            </h1>

            <p className="text-white/90 text-sm sm:text-base leading-relaxed max-w-2xl">
              {isWord
                ? 'Apprends Microsoft Word de A à Z : interface, mise en forme, tableaux, images, mise en page, tabulations, révision orthographique et exportation PDF.'
                : 'Maîtrise Microsoft Excel avec des exemples concrets (notes, bulletins, stocks, ventes) : tableaux, formules, SI, tri/filtrage, RECHERCHEV/X, SOMME.SI, NB.SI et fonctions .ENS.'}
            </p>

            {/* Barre de progression globale de la formation */}
            <div className="rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20 p-4 space-y-2 max-w-xl">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-bold">
                <span>Progression de la formation</span>
                <span className="tabular-nums" data-testid="formation-progress-summary">
                  {stats.completedCount} / {stats.total}{' '}
                  {isWord ? 'leçons' : 'chapitres'} ({stats.percent}%)
                </span>
              </div>
              <div
                className="h-2.5 w-full rounded-full bg-white/25 overflow-hidden"
                role="progressbar"
                aria-valuenow={stats.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progression de la formation"
              >
                <div
                  className="h-full rounded-full bg-white transition-all duration-300"
                  style={{ width: `${stats.percent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                data-testid="formation-primary-cta"
                onClick={handlePrimaryCta}
                className={`px-5 py-3 rounded-xl bg-white font-extrabold text-sm transition-transform hover:-translate-y-0.5 shadow-sm inline-flex items-center gap-2 whitespace-nowrap ${
                  isWord
                    ? 'text-[#185ABD] hover:bg-blue-50'
                    : 'text-[#107C41] hover:bg-emerald-50'
                }`}
              >
                {stats.ctaMode === 'review' ? (
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                )}
                <span>{primaryCtaLabel}</span>
              </button>

              <span className="text-xs font-semibold text-white/85">
                {stats.remainingCount === 0
                  ? 'Bravo ! Formation terminée à 100 %'
                  : `Encore ${stats.remainingCount} ${
                      isWord
                        ? stats.remainingCount > 1
                          ? 'leçons restantes'
                          : 'leçon restante'
                        : stats.remainingCount > 1
                          ? 'chapitres restants'
                          : 'chapitre restant'
                    }`}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-[420px] rounded-2xl border-2 border-white/25 overflow-hidden shadow-md bg-white/10 aspect-[16/9] flex items-center justify-center">
              {!bannerImgErr[track] ? (
                <img
                  src={bannerImageSrc}
                  alt={isWord ? 'Illustration Formation Microsoft Word' : 'Illustration Formation Microsoft Excel'}
                  width={1280}
                  height={720}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerImgErr((prev) => ({ ...prev, [track]: true }))}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-6 text-center text-white">
                  {isWord ? (
                    <FileText className="w-12 h-12 mx-auto mb-2" aria-hidden="true" />
                  ) : (
                    <FileSpreadsheet className="w-12 h-12 mx-auto mb-2" aria-hidden="true" />
                  )}
                  <p className="font-display font-bold">
                    {isWord ? 'Microsoft Word' : 'Microsoft Excel'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Objectifs pédagogiques de la formation */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 animate-card-enter animate-delay-1">
        <div className="flex items-center gap-2.5 mb-4">
          <span
            className={`w-9 h-9 rounded-xl inline-flex items-center justify-center border ${
              isWord
                ? 'bg-blue-50 border-blue-100 text-blue-700'
                : 'bg-emerald-50 border-emerald-100 text-emerald-700'
            }`}
          >
            <Target className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
              Objectifs de la formation
            </h2>
            <p className="text-xs text-slate-500">
              Compétences pratiques acquises à l&apos;issue du parcours
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(isWord ? WORD_COURSE_OBJECTIVES : EXCEL_COURSE_OBJECTIVES).map((obj, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2.5 rounded-2xl bg-slate-50/80 border border-slate-100 p-3.5 text-sm text-slate-700 leading-snug"
            >
              <CheckCircle2
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  isWord ? 'text-blue-600' : 'text-emerald-600'
                }`}
                aria-hidden="true"
              />
              <span>{obj}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Cartes de chapitres avec icônes et progression par chapitre */}
      <section className="space-y-4 animate-card-enter animate-delay-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <BookOpen
              className={`w-5 h-5 ${isWord ? 'text-blue-600' : 'text-emerald-600'}`}
              aria-hidden="true"
            />
            <span>
              {isWord ? 'Programme en 5 chapitres (20 leçons)' : 'Programme complet en 9 chapitres'}
            </span>
          </h2>
          {isWord && selectedWordChapterId !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedWordChapterId('all')}
              className="text-xs font-bold text-blue-600 hover:text-blue-800"
            >
              Afficher les 20 leçons
            </button>
          )}
        </div>

        {isWord ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {WORD_CHAPTERS.map((chap, idx) => {
              const Icon = WORD_CHAPTER_ICONS[idx % WORD_CHAPTER_ICONS.length];
              const chapLessons = WORD_LESSONS.filter((l) => l.chapterId === chap.id);
              const chapProg = computeChapterProgress(
                chapLessons.map((l) => l.id),
                trackProgress.completedIds
              );
              const isSelected = selectedWordChapterId === chap.id;

              return (
                <button
                  key={chap.id}
                  type="button"
                  onClick={() => {
                    setSelectedWordChapterId(isSelected ? 'all' : chap.id);
                    if (chapLessons[0]) openItem(chapLessons[0].id, false);
                  }}
                  className={`text-start rounded-2xl border p-4 transition-all hover:-translate-y-0.5 ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-400 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 text-blue-700 inline-flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-bold text-slate-500 tabular-nums">
                      {chapProg.completed}/{chapProg.total}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-blue-700">Chapitre {chap.number}</p>
                  <h3 className="font-display text-sm font-extrabold text-slate-900 mt-0.5 line-clamp-2">
                    {chap.title}
                  </h3>
                  <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all"
                      style={{ width: `${chapProg.percent}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {EXCEL_CHAPTERS.map((chap, idx) => {
              const Icon = EXCEL_CHAPTER_ICONS[idx % EXCEL_CHAPTER_ICONS.length];
              const isDone = trackProgress.completedIds.includes(chap.id);
              const isCurrent = activeExcelChapter.id === chap.id;
              const quizStats = evaluateQuizSet(chap.quiz, trackProgress.quizAnswers);

              return (
                <button
                  key={chap.id}
                  type="button"
                  data-testid={`excel-chapter-card-${chap.number}`}
                  onClick={() => openItem(chap.id, true)}
                  className={`text-start rounded-2xl border p-4 transition-all hover:-translate-y-0.5 ${
                    isCurrent
                      ? 'bg-emerald-50/70 border-emerald-500 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 inline-flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" aria-hidden="true" />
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
                  <p className="text-xs font-bold text-emerald-700">Chapitre {chap.number}</p>
                  <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                    {chap.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">
                    {chap.topics.slice(0, 3).join(' · ')}
                  </p>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500 tabular-nums">
                      Quiz : {quizStats.correctCount}/{quizStats.total}
                    </span>
                    <span className="font-bold text-emerald-700 inline-flex items-center gap-1">
                      <span>Ouvrir</span>
                      <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Espace principal : Liste latérale des leçons/chapitres + Zone de lecture confortable */}
      <section
        ref={readerRef}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start scroll-mt-36"
      >
        {/* Colonne gauche : Sommaire interactif avec suivi visuel */}
        <aside className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3 lg:sticky lg:top-36">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <h3 className="font-display text-base font-extrabold text-slate-900">
              {isWord ? 'Liste des 20 leçons Word' : 'Liste des 9 chapitres Excel'}
            </h3>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              {stats.completedCount}/{stats.total}
            </span>
          </div>

          <div className="space-y-1.5 max-h-[460px] overflow-y-auto pe-1">
            {isWord
              ? wordLessonsInFilter.map((lesson) => {
                  const isCurrent = lesson.id === activeWordLesson.id;
                  const isDone = trackProgress.completedIds.includes(lesson.id);

                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      data-testid={`word-lesson-item-${lesson.number}`}
                      onClick={() => openItem(lesson.id, true)}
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
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : lesson.number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold leading-snug line-clamp-2">{lesson.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {lesson.durationMin} min · {isDone ? 'Terminée' : 'À lire'}
                        </p>
                      </div>
                    </button>
                  );
                })
              : EXCEL_CHAPTERS.map((chap) => {
                  const isCurrent = chap.id === activeExcelChapter.id;
                  const isDone = trackProgress.completedIds.includes(chap.id);

                  return (
                    <button
                      key={chap.id}
                      type="button"
                      data-testid={`excel-chapter-item-${chap.number}`}
                      onClick={() => openItem(chap.id, true)}
                      className={`w-full text-start px-3 py-2.5 rounded-xl border transition-colors flex items-start gap-2.5 ${
                        isCurrent
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                          : 'bg-white border-transparent hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg text-xs font-extrabold inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${
                          isDone
                            ? 'bg-emerald-600 text-white'
                            : isCurrent
                              ? 'bg-[#107C41] text-white'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : chap.number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold leading-snug line-clamp-2">{chap.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {chap.durationMin} min · {isDone ? 'Terminé' : 'À étudier'}
                        </p>
                      </div>
                    </button>
                  );
                })}
          </div>
        </aside>

        {/* Colonne droite : Contenu complet de la leçon Word ou du chapitre Excel */}
        <article className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 space-y-6">
          {isWord ? (
            <>
              {/* En-tête de la leçon Word */}
              <div className="space-y-3 pb-5 border-b border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-bold text-blue-700">
                    {activeWordLesson.chapterTitle} · Leçon {activeWordLesson.number} /{' '}
                    {WORD_LESSONS.length}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{activeWordLesson.durationMin} min</span>
                  </span>
                </div>

                <h2
                  className="font-display text-xl sm:text-2xl font-extrabold text-slate-900"
                  data-testid="active-formation-title"
                >
                  {activeWordLesson.number}. {activeWordLesson.title}
                </h2>

                <p className="text-sm text-slate-600 leading-relaxed">
                  {activeWordLesson.summary}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="toggle-lesson-complete-btn"
                    onClick={() => handleToggleCompleted(activeWordLesson.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors inline-flex items-center gap-1.5 ${
                      trackProgress.completedIds.includes(activeWordLesson.id)
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {trackProgress.completedIds.includes(activeWordLesson.id)
                        ? 'Leçon terminée ✓'
                        : 'Marquer comme terminée'}
                    </span>
                  </button>

                  <FormationPdfDownloadButton
                    track="word"
                    buildSpec={() => wordLessonToPdfSpec(activeWordLesson)}
                  />

                  {activeWordLesson.shortcut && (
                    <span className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
                      {activeWordLesson.shortcut}
                    </span>
                  )}
                </div>
              </div>

              {/* 1. Explication détaillée en français simple */}
              <div className="space-y-3">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-600" aria-hidden="true" />
                  <span>Explication claire du cours</span>
                </h3>
                <div className="space-y-2.5 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                  {activeWordLesson.explanation.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </div>

              {/* 2. Illustration représentative de Microsoft Word */}
              <div className="space-y-2">
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  Capture guidée de Microsoft Word
                </h3>
                <WordLessonMockup lesson={activeWordLesson} />
              </div>

              {/* 3. Exemples pratiques étape par étape */}
              <div className="space-y-3">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-blue-600" aria-hidden="true" />
                  <span>Exemples pratiques étape par étape</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeWordLesson.steps.map((step, i) => (
                    <div
                      key={i}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1"
                    >
                      <p className="text-xs font-extrabold text-blue-700">
                        Étape {i + 1} · {step.title}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-700 leading-snug">
                        {step.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4. Encadrés Astuces & Erreurs à éviter */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
                    <Lightbulb className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>Astuce pratique</span>
                  </div>
                  <p className="text-xs sm:text-sm text-emerald-900/90 leading-relaxed">
                    {activeWordLesson.tip}
                  </p>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                    <span>Erreur à éviter</span>
                  </div>
                  <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
                    {activeWordLesson.mistakeToAvoid}
                  </p>
                </div>
              </div>

              {/* 5. Exercice d'application + Résultat visuel */}
              <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    <span>Exercice d&apos;application : {activeWordLesson.exercise.title}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setShowWordExerciseSolution((prev) => ({
                        ...prev,
                        [activeWordLesson.id]: !prev[activeWordLesson.id],
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg bg-white border border-blue-200 hover:border-blue-400 text-xs font-bold text-blue-700 inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {showWordExerciseSolution[activeWordLesson.id]
                        ? 'Masquer le corrigé'
                        : 'Afficher le corrigé'}
                    </span>
                  </button>
                </div>

                <ul className="space-y-1.5 text-sm text-slate-700 list-disc ps-5">
                  {activeWordLesson.exercise.instructions.map((inst, i) => (
                    <li key={i}>{inst}</li>
                  ))}
                </ul>

                {showWordExerciseSolution[activeWordLesson.id] && (
                  <div className="rounded-xl bg-white border border-emerald-200 p-4 space-y-2 animate-card-enter">
                    <p className="text-xs font-extrabold text-emerald-800">
                      Correction pas à pas :
                    </p>
                    {activeWordLesson.exercise.solutionSteps.map((sol, i) => (
                      <p key={i} className="text-xs sm:text-sm text-slate-700">
                        {sol}
                      </p>
                    ))}
                  </div>
                )}

                {/* Résultat visuel attendu */}
                <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-1.5">
                  <p className="text-xs font-extrabold text-slate-800">
                    Résultat visuel attendu : {activeWordLesson.visualResultTitle}
                  </p>
                  <p className="text-xs text-slate-600">{activeWordLesson.exercise.expectedResult}</p>
                  <div className="mt-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 space-y-1">
                    {activeWordLesson.visualResultLines.map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                </div>
              </div>

              {/* 6. Quiz rapide de la leçon */}
              <div className="pt-2 border-t border-slate-100">
                <InteractiveQuizDeck
                  questions={activeWordLesson.quiz}
                  answers={trackProgress.quizAnswers}
                  accent="blue"
                  onSelectOption={handleQuizAnswer}
                />
              </div>

              {/* Navigation Précédente / Suivante */}
              <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={activeWordIndex === 0}
                  onClick={() => {
                    const prev = WORD_LESSONS[activeWordIndex - 1];
                    if (prev) openItem(prev.id, true);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs sm:text-sm font-bold text-slate-700 inline-flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                  <span>Leçon précédente</span>
                </button>

                {activeWordIndex < WORD_LESSONS.length - 1 ? (
                  <button
                    type="button"
                    data-testid="formation-next-btn"
                    onClick={() =>
                      handleCompleteAndNext(
                        activeWordLesson.id,
                        WORD_LESSONS[activeWordIndex + 1].id
                      )
                    }
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs"
                  >
                    <span>Terminer et passer à la leçon {activeWordLesson.number + 1}</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="formation-finish-btn"
                    onClick={() => handleCompleteAndNext(activeWordLesson.id)}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs"
                  >
                    <Award className="w-4 h-4" aria-hidden="true" />
                    <span>Valider la fin de la formation Word</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              {/* En-tête Chapitre Excel */}
              <div className="space-y-3 pb-5 border-b border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-bold text-emerald-700">
                    Formation Excel · Chapitre {activeExcelChapter.number} / {EXCEL_CHAPTERS.length}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{activeExcelChapter.durationMin} min</span>
                  </span>
                </div>

                <h2
                  className="font-display text-xl sm:text-2xl font-extrabold text-slate-900"
                  data-testid="active-formation-title"
                >
                  Chapitre {activeExcelChapter.number} : {activeExcelChapter.title}
                </h2>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  {activeExcelChapter.topics.map((topic, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5">
                      {i > 0 && <span aria-hidden="true">·</span>}
                      <span>{topic}</span>
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="toggle-lesson-complete-btn"
                    onClick={() => handleToggleCompleted(activeExcelChapter.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors inline-flex items-center gap-1.5 ${
                      trackProgress.completedIds.includes(activeExcelChapter.id)
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-[#107C41] border-[#107C41] text-white hover:bg-emerald-800'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {trackProgress.completedIds.includes(activeExcelChapter.id)
                        ? 'Chapitre terminé ✓'
                        : 'Marquer ce chapitre comme terminé'}
                    </span>
                  </button>

                  <FormationPdfDownloadButton
                    track="excel"
                    buildSpec={() => excelChapterToPdfSpec(activeExcelChapter)}
                  />
                </div>
              </div>

              {/* 1. Introduction & Objectifs */}
              <div className="rounded-2xl bg-slate-50/80 border border-slate-200 p-4 sm:p-5 space-y-3">
                <h3 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  <span>1. Introduction &amp; objectifs d&apos;apprentissage</span>
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeExcelChapter.intro}
                </p>
                <ul className="space-y-1 text-xs sm:text-sm text-slate-700 list-disc ps-5">
                  {activeExcelChapter.objectives.map((obj, i) => (
                    <li key={i}>{obj}</li>
                  ))}
                </ul>
              </div>

              {/* 2. Explication détaillée & Note version Excel */}
              <div className="space-y-3">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  <span>2. Explication détaillée de la fonctionnalité</span>
                </h3>
                <div className="space-y-2.5 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                  {activeExcelChapter.explanation.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 flex items-start gap-2.5 text-xs text-blue-950">
                  <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong>Versions d&apos;Excel :</strong> {activeExcelChapter.versionNote}
                  </span>
                </div>
              </div>

              {/* 3. Syntaxe exacte des formules en français */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-extrabold text-emerald-950 flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>3. {activeExcelChapter.syntaxTitle}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyFormula(
                        activeExcelChapter.id,
                        activeExcelChapter.syntaxFormula
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-white border border-emerald-200 hover:border-emerald-400 text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {copiedSyntaxId === activeExcelChapter.id ? 'Copié !' : 'Copier'}
                    </span>
                  </button>
                </div>

                <div
                  className="rounded-xl bg-slate-900 text-emerald-300 px-4 py-3 font-mono text-xs sm:text-sm font-semibold overflow-x-auto"
                  dir="ltr"
                >
                  {activeExcelChapter.syntaxFormula}
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {activeExcelChapter.syntaxArgs.map((arg, i) => (
                    <div
                      key={i}
                      className="rounded-xl bg-white border border-emerald-100 px-3.5 py-2 text-xs text-slate-700"
                    >
                      <strong className="font-mono text-emerald-800">{arg.name}</strong> :{' '}
                      {arg.description}
                    </div>
                  ))}
                </div>
              </div>

              {/* 4 & 5. Illustration Excel + Tableau d'exemple réaliste */}
              <div className="space-y-2">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                  4. Illustration Excel &amp; tableau d&apos;exemple concret
                </h3>
                <ExcelChapterMockup chapter={activeExcelChapter} />
              </div>

              {/* 6. Démonstration étape par étape */}
              <div className="space-y-3">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                  5. Démonstration étape par étape
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeExcelChapter.steps.map((step, i) => (
                    <div
                      key={i}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1"
                    >
                      <p className="text-xs font-extrabold text-emerald-800">
                        Étape {i + 1} · {step.title}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-700 leading-snug">
                        {step.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 7. Résultat attendu + Astuce & Erreur */}
              <div className="space-y-3">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1">
                  <p className="text-xs font-extrabold text-emerald-900">
                    6. Résultat attendu
                  </p>
                  <p className="text-sm font-medium text-emerald-950">
                    {activeExcelChapter.expectedResult}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-1">
                    <div className="flex items-center gap-2 text-blue-900 font-extrabold text-sm">
                      <Lightbulb className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                      <span>Astuce Excel</span>
                    </div>
                    <p className="text-xs sm:text-sm text-blue-950/90 leading-relaxed">
                      {activeExcelChapter.tip}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-1">
                    <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                      <span>Erreur à éviter</span>
                    </div>
                    <p className="text-xs sm:text-sm text-amber-950/90 leading-relaxed">
                      {activeExcelChapter.mistakeToAvoid}
                    </p>
                  </div>
                </div>
              </div>

              {/* 8. Exercices corrigés */}
              <div className="space-y-3">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
                  7. Exercices pratiques corrigés
                </h3>
                <div className="space-y-3">
                  {activeExcelChapter.correctedExercises.map((ex, idx) => {
                    const key = `${activeExcelChapter.id}-ex-${idx}`;
                    const isOpen = Boolean(showExcelSolutions[key]);
                    return (
                      <div
                        key={key}
                        className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-bold text-sm text-slate-900">{ex.title}</h4>
                          <button
                            type="button"
                            onClick={() =>
                              setShowExcelSolutions((prev) => ({ ...prev, [key]: !isOpen }))
                            }
                            className="px-3 py-1.5 rounded-lg bg-white border border-emerald-200 hover:border-emerald-400 text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isOpen ? 'Masquer la solution' : 'Voir le corrigé'}</span>
                          </button>
                        </div>
                        <p className="text-xs text-slate-600">{ex.scenario}</p>
                        <p className="text-xs sm:text-sm font-semibold text-slate-800">
                          Question : {ex.question}
                        </p>

                        {isOpen && (
                          <div className="rounded-xl bg-white border border-emerald-200 p-3.5 space-y-1.5 animate-card-enter">
                            <p className="text-xs font-bold text-emerald-800">Formule exacte :</p>
                            <code
                              dir="ltr"
                              className="block rounded-lg bg-slate-900 text-emerald-300 px-3 py-2 font-mono text-xs overflow-x-auto"
                            >
                              {ex.expectedFormula}
                            </code>
                            <p className="text-xs text-slate-700">
                              <strong>Résultat :</strong> {ex.expectedOutput} — {ex.explanation}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 9. Quiz du chapitre */}
              <div className="pt-2 border-t border-slate-100">
                <InteractiveQuizDeck
                  questions={activeExcelChapter.quiz}
                  answers={trackProgress.quizAnswers}
                  accent="emerald"
                  onSelectOption={handleQuizAnswer}
                />
              </div>

              {/* Navigation Chapitre précédent / suivant */}
              <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={activeExcelIndex === 0}
                  onClick={() => {
                    const prev = EXCEL_CHAPTERS[activeExcelIndex - 1];
                    if (prev) openItem(prev.id, true);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs sm:text-sm font-bold text-slate-700 inline-flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                  <span>Chapitre précédent</span>
                </button>

                {activeExcelIndex < EXCEL_CHAPTERS.length - 1 ? (
                  <button
                    type="button"
                    data-testid="formation-next-btn"
                    onClick={() =>
                      handleCompleteAndNext(
                        activeExcelChapter.id,
                        EXCEL_CHAPTERS[activeExcelIndex + 1].id
                      )
                    }
                    className="px-5 py-2.5 rounded-xl bg-[#107C41] hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs"
                  >
                    <span>Terminer et passer au chapitre {activeExcelChapter.number + 1}</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="formation-finish-btn"
                    onClick={() => handleCompleteAndNext(activeExcelChapter.id)}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs"
                  >
                    <Award className="w-4 h-4" aria-hidden="true" />
                    <span>Valider la fin de la formation Excel</span>
                  </button>
                )}
              </div>
            </>
          )}
        </article>
      </section>
        </>
      )}
    </div>
  );
}
