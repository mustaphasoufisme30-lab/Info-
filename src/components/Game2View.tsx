import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  Eye,
  Grid3x3,
  Layers,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type { GameAttemptDetail, GameResultRecord, NiveauClasse, School, Student } from '../types';
import {
  buildPreviewSrcDoc,
  computeGame2FinalScore,
  evaluateGame2Submission,
  getAutocompleteSuggestions,
  getChallengesForLevel,
  type Game2Phase,
} from '../utils/game2Logic';
import { playMalwareClearedFx, playSlotSuccessFx, playVictoryFx } from '../utils/game1Audio';
import { computeGameRoundXpAward } from '../utils/gamesCardsConfig';
import { isRealFirebaseAuthUid } from '../utils/xpLogic';
import { GAME_LEVELS } from '../utils/gamesSessionLogic';

interface Game2ViewProps {
  student: Student | null;
  school?: School | null;
  firebaseUserUid?: string | null;
  onRecordGameResult?: (
    record: GameResultRecord
  ) => Promise<{ ok: boolean; savedToFirestore: boolean; error?: string }>;
  onBackToGames: () => void;
  onBackHome: () => void;
}

const LEVEL_TO_DIFFICULTY: Record<NiveauClasse, 'facile' | 'moyen' | 'difficile'> = {
  '1APIC': 'facile',
  '2APIC': 'moyen',
  '3APIC': 'difficile',
};

const LEVEL_BRIEF: Record<NiveauClasse, string> = {
  '1APIC': 'Balises sémantiques, Flexbox simple, padding/border-radius et première carte responsive.',
  '2APIC': 'Accessibilité (nav, footer, alt), CSS Grid 2 colonnes, box-sizing et flex-wrap.',
  '3APIC': 'Audit HTML5 strict, grille 3 colonnes, colonnes Flexbox centrées et défi code-golf.',
};

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Game2View({
  student,
  school,
  firebaseUserUid,
  onRecordGameResult,
  onBackToGames,
  onBackHome,
}: Game2ViewProps) {
  const [phase, setPhase] = useState<Game2Phase>('menu');
  const [level, setLevel] = useState<NiveauClasse>(() => student?.classe ?? '1APIC');
  const [muted, setMuted] = useState(false);

  const challenges = useMemo(() => getChallengesForLevel(level), [level]);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeChallenge = challenges[activeIndex] ?? challenges[0];

  const [htmlCode, setHtmlCode] = useState(() => activeChallenge.starterHtml);
  const [cssCode, setCssCode] = useState(() => activeChallenge.starterCss);
  const [editorMode, setEditorMode] = useState<'html' | 'css'>('html');
  const [movesUsed, setMovesUsed] = useState(0);
  const [showGhostGrid, setShowGhostGrid] = useState(true);
  const [showDiffOverlay, setShowDiffOverlay] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [completedResults, setCompletedResults] = useState<
    Record<string, { matchPercent: number; cleanMarkupBonus: boolean; charCount: number; movesUsed: number }>
  >({});

  const [finalSummary, setFinalSummary] = useState<{
    score: number;
    percent: number;
    stars: 1 | 2 | 3;
    cleanBonusCount: number;
    earnedGameXp: number;
    savedState: 'idle' | 'saving' | 'saved' | 'local' | 'guest';
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const celebratedRef = useRef<Set<string>>(new Set());
  const roundCounterRef = useRef(0);

  // Sync student class while in menu
  useEffect(() => {
    if (phase === 'menu' && student?.classe && GAME_LEVELS.includes(student.classe)) {
      setLevel(student.classe);
    }
  }, [student?.id, student?.classe, phase]);

  // Stopwatch during gameplay
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const loadChallenge = useCallback(
    (index: number, targetLevel: NiveauClasse = level) => {
      const list = getChallengesForLevel(targetLevel);
      const ch = list[index] ?? list[0];
      setActiveIndex(index);
      setHtmlCode(ch.starterHtml);
      setCssCode(ch.starterCss);
      setEditorMode(ch.kind === 'semantic' ? 'html' : 'css');
      setMovesUsed(0);
      setShowHint(false);
      setShowAutocomplete(false);
    },
    [level]
  );

  const evaluation = useMemo(
    () =>
      evaluateGame2Submission({
        challenge: activeChallenge,
        html: htmlCode,
        css: cssCode,
      }),
    [activeChallenge, htmlCode, cssCode]
  );

  // Play gentle success chime once per solved challenge
  useEffect(() => {
    if (phase !== 'playing' || !evaluation.passedAll) return;
    if (celebratedRef.current.has(activeChallenge.id)) return;
    celebratedRef.current.add(activeChallenge.id);
    playSlotSuccessFx(muted);
  }, [phase, evaluation.passedAll, activeChallenge.id, muted]);

  const activeText = editorMode === 'html' ? htmlCode : cssCode;
  const setActiveText = editorMode === 'html' ? setHtmlCode : setCssCode;

  const suggestions = useMemo(
    () => getAutocompleteSuggestions(activeText, editorMode, 6),
    [activeText, editorMode]
  );

  const targetSrcDoc = useMemo(
    () => buildPreviewSrcDoc(activeChallenge.targetHtml, activeChallenge.targetCss, showGhostGrid),
    [activeChallenge.targetHtml, activeChallenge.targetCss, showGhostGrid]
  );

  const liveSrcDoc = useMemo(
    () => buildPreviewSrcDoc(htmlCode, cssCode, showGhostGrid),
    [htmlCode, cssCode, showGhostGrid]
  );

  const handleStartGame = () => {
    roundCounterRef.current += 1;
    celebratedRef.current.clear();
    setCompletedResults({});
    setElapsedSec(0);
    setFinalSummary(null);
    loadChallenge(0, level);
    setPhase('playing');
  };

  const handleChangeLevel = (nextLevel: NiveauClasse) => {
    setLevel(nextLevel);
    celebratedRef.current.clear();
    setCompletedResults({});
    setElapsedSec(0);
    setFinalSummary(null);
    loadChallenge(0, nextLevel);
  };

  const insertSnippet = (snippet: string, targetGroup?: 'html' | 'css') => {
    const mode = targetGroup ?? editorMode;
    if (mode !== editorMode) {
      setEditorMode(mode);
    }
    const setter = mode === 'html' ? setHtmlCode : setCssCode;
    setter((prev) => {
      if (mode === 'css') {
        const lastBrace = prev.indexOf('}');
        if (lastBrace !== -1 && snippet.includes(':')) {
          return `${prev.slice(0, lastBrace).trimEnd()}\n  ${snippet}\n${prev.slice(lastBrace)}`;
        }
      }
      return `${prev.trimEnd()}\n${snippet}`;
    });
    setMovesUsed((m) => m + 1);
    setShowAutocomplete(false);
    playMalwareClearedFx(muted);
  };

  const handleEditorKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${activeText.slice(0, start)}  ${activeText.slice(end)}`;
      setActiveText(next);
      window.requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 2;
        }
      });
    } else if (e.key === 'Escape') {
      setShowAutocomplete(false);
    } else if ((e.ctrlKey || e.metaKey) && e.key === ' ') {
      e.preventDefault();
      setShowAutocomplete(true);
    }
  };

  const handleValidateAndAdvance = async () => {
    const snapshot = {
      ...completedResults,
      [activeChallenge.id]: {
        matchPercent: evaluation.matchPercent,
        cleanMarkupBonus: evaluation.cleanMarkupBonus,
        charCount: evaluation.charCount,
        movesUsed,
      },
    };
    setCompletedResults(snapshot);

    if (activeIndex + 1 < challenges.length) {
      loadChallenge(activeIndex + 1, level);
      return;
    }

    // Complete mission & compute summary
    playVictoryFx(muted);
    const listStats = challenges.map((ch) => {
      const r = snapshot[ch.id];
      return {
        matchPercent: r ? r.matchPercent : 0,
        cleanMarkupBonus: r ? r.cleanMarkupBonus : false,
      };
    });
    const scoreRes = computeGame2FinalScore({
      challengeResults: listStats,
      totalChallenges: challenges.length,
    });
    const difficulty = LEVEL_TO_DIFFICULTY[level];
    const earnedGameXp = computeGameRoundXpAward({
      categoryId: 'html_css',
      difficulty,
      percent: scoreRes.percent,
      completed: true,
      thresholds: school?.gameUnlockThresholds,
    });

    setFinalSummary({
      ...scoreRes,
      earnedGameXp,
      savedState: student ? 'saving' : 'guest',
    });
    setPhase('summary');

    if (!student || !onRecordGameResult) return;
    const effectiveUid =
      firebaseUserUid && isRealFirebaseAuthUid(firebaseUserUid, student.id)
        ? firebaseUserUid
        : isRealFirebaseAuthUid(student.firebaseUid, student.id)
        ? student.firebaseUid
        : undefined;

    const attemptKey = `game2_html_css_${level}_${Date.now()}_${roundCounterRef.current}`;
    const details: GameAttemptDetail[] = challenges.map((ch) => {
      const r = snapshot[ch.id];
      return {
        activityId: ch.id,
        title: `${ch.order}. ${ch.title}`,
        correct: Boolean(r && r.matchPercent === 100),
        explanation: r?.cleanMarkupBonus
          ? `Bonus Clean Markup obtenu (${r.charCount} / ${ch.charBudget} car.).`
          : `Correspondance : ${r?.matchPercent ?? 0}% (${r?.charCount ?? 0} car.).`,
        feedbackSummary: `${r?.matchPercent ?? 0}%`,
      };
    });

    const correctCount = details.filter((d) => d.correct).length;
    const record: GameResultRecord = {
      id: attemptKey,
      studentId: student.id,
      studentUid: effectiveUid,
      categoryId: 'html_css',
      level,
      difficulty,
      score: scoreRes.score,
      correctCount,
      wrongCount: challenges.length - correctCount,
      total: challenges.length,
      percent: scoreRes.percent,
      stars: scoreRes.stars,
      durationSeconds: elapsedSec,
      encouragement:
        scoreRes.cleanBonusCount >= 3
          ? 'Code remarquable et minimaliste !'
          : scoreRes.percent >= 85
          ? 'Très belle maîtrise HTML/CSS !'
          : 'Continue d’ajuster tes propriétés CSS avec le calque Diff.',
      details,
      attemptKey,
      completedAt: new Date().toISOString(),
      gameXpEarned: earnedGameXp,
    };

    try {
      const res = await onRecordGameResult(record);
      setFinalSummary((cur) =>
        cur ? { ...cur, savedState: res.savedToFirestore ? 'saved' : 'local' } : cur
      );
    } catch {
      setFinalSummary((cur) => (cur ? { ...cur, savedState: 'local' } : cur));
    }
  };

  const switchChallengeTab = (idx: number) => {
    if (idx === activeIndex) return;
    setCompletedResults((prev) => {
      const existing = prev[activeChallenge.id];
      const bestPercent = Math.max(existing?.matchPercent ?? 0, evaluation.matchPercent);
      const bestClean = Boolean(existing?.cleanMarkupBonus || evaluation.cleanMarkupBonus);
      if (bestPercent === 0 && !existing) return prev;
      return {
        ...prev,
        [activeChallenge.id]: {
          matchPercent: bestPercent,
          cleanMarkupBonus: bestClean,
          charCount: evaluation.charCount,
          movesUsed,
        },
      };
    });
    loadChallenge(idx, level);
  };

  const lineCount = activeText.split('\n').length;
  const nextLevel: NiveauClasse | null =
    level === '1APIC' ? '2APIC' : level === '2APIC' ? '3APIC' : null;

  return (
    <div className="space-y-5 animate-card-enter" data-testid="game2-view">
      {/* Top navigation & level bar (never calls signOut) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            data-testid="game2-back-games-btn"
            onClick={onBackToGames}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-orange-300 hover:bg-orange-50 text-slate-700 hover:text-orange-700 text-sm font-bold transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            <span>Retour aux jeux</span>
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="hidden sm:inline-flex items-center px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-orange-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            Accueil
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Niveau scolaire"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            {GAME_LEVELS.map((lvl) => {
              const active = level === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`game2-level-${lvl}`}
                  onClick={() => handleChangeLevel(lvl)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#112A5C] text-white'
                      : 'text-slate-700 hover:text-orange-700 hover:bg-white/70'
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Activer les sons' : 'Couper les sons'}
            title={muted ? 'Activer les sons' : 'Couper les sons'}
            className="w-10 h-10 rounded-xl bg-white border border-slate-200 hover:border-orange-300 text-slate-700 flex items-center justify-center shrink-0 transition-colors"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-500" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-orange-600" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* MENU SCREEN */}
      {phase === 'menu' && (
        <section className="rounded-3xl overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#7C2D12] text-white p-6 sm:p-10 space-y-8">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs sm:text-sm font-bold text-orange-300">
              Jeu 2 · Défis HTML / CSS · Niveau {level}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight text-balance">
              Reconstruction Visuelle &amp; Code-Golf
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Reconstruis des cartes web réelles en écran partagé. Compare instantanément ton rendu
              avec le modèle grâce à la grille fantôme et au calque Diff, tout en respectant le
              budget de caractères pour décrocher les étoiles <strong>Clean Markup</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-amber-200 font-extrabold text-sm">
                <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Écran partagé &amp; Diff instantané</span>
              </div>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                Aperçu cible avec grille 16px, superposition fantôme et liste précise des écarts
                HTML/CSS en direct.
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-200 font-extrabold text-sm">
                <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Éditeur live &amp; Clean Markup</span>
              </div>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                Blocs rapides HTML/CSS, autocomplétion interactive et bonus d&apos;étoiles si ton
                code est propre, sémantique et compact.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/15">
            <p className="text-xs sm:text-sm text-slate-200">
              <strong>Programme {level} :</strong> {LEVEL_BRIEF[level]}
            </p>

            <button
              type="button"
              data-testid="game2-start-btn"
              onClick={handleStartGame}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold text-sm sm:text-base transition-all shadow-sm whitespace-nowrap shrink-0 min-h-[48px]"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Démarrer le défi</span>
            </button>
          </div>
        </section>
      )}

      {/* ACTIVE SPLIT-SCREEN GAMEPLAY */}
      {phase === 'playing' && (
        <div className="space-y-4">
          {/* Challenge tabs + HUD strip */}
          <section className="rounded-2xl bg-white border border-slate-200 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
              {challenges.map((ch, idx) => {
                const active = idx === activeIndex;
                const saved = completedResults[ch.id];
                return (
                  <button
                    key={ch.id}
                    type="button"
                    data-testid={`game2-challenge-tab-${idx}`}
                    onClick={() => switchChallengeTab(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      active
                        ? 'bg-orange-600 text-white'
                        : saved?.matchPercent === 100
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span>
                      {ch.order}. {ch.kindLabel}
                    </span>
                    {saved?.cleanMarkupBonus && (
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-bold tabular-nums text-slate-700 shrink-0">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-4 h-4 text-orange-600" aria-hidden="true" />
                <span>{formatTimer(elapsedSec)}</span>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span
                className={
                  evaluation.withinCharBudget ? 'text-slate-800' : 'text-rose-700'
                }
              >
                {evaluation.charCount}/{evaluation.charBudget} car.
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                {movesUsed}/{activeChallenge.moveBudget} clics
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span
                data-testid="game2-diff-score"
                className={
                  evaluation.passedAll ? 'text-emerald-700 font-extrabold' : 'text-[#112A5C] font-extrabold'
                }
              >
                {evaluation.matchPercent}%
              </span>
            </div>
          </section>

          {/* Objective header */}
          <div className="px-1 space-y-1">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#112A5C]">
              {activeChallenge.order}. {activeChallenge.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">{activeChallenge.objective}</p>
          </div>

          {/* SPLIT-SCREEN WORKBENCH (Left/Top: Target + Live Preview + Diff | Right/Bottom: Builder + Code Editor) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* LEFT / TOP: TARGET & LIVE PREVIEW WITH DIFF OVERLAY */}
            <section className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-extrabold text-[#112A5C]">
                  Comparaison visuelle
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="game2-grid-toggle"
                    aria-pressed={showGhostGrid}
                    onClick={() => setShowGhostGrid((g) => !g)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                      showGhostGrid
                        ? 'bg-blue-50 border-blue-300 text-blue-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Grid3x3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Grille 16px</span>
                  </button>
                  <button
                    type="button"
                    data-testid="game2-diff-toggle"
                    aria-pressed={showDiffOverlay}
                    onClick={() => setShowDiffOverlay((d) => !d)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                      showDiffOverlay
                        ? 'bg-orange-50 border-orange-300 text-orange-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Calque Diff</span>
                  </button>
                </div>
              </div>

              {/* Target Frame */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>Modèle cible</span>
                  <span className="text-slate-500">Référence visuelle</span>
                </div>
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white h-[168px]">
                  <iframe
                    data-testid="game2-target-frame"
                    title="Rendu cible HTML/CSS"
                    sandbox=""
                    srcDoc={targetSrcDoc}
                    className="w-full h-full border-0 block pointer-events-none"
                  />
                </div>
              </div>

              {/* Live Player Preview (+ optional onion-skin target Diff Overlay) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>Ton rendu en direct</span>
                  <span
                    className={
                      evaluation.passedAll ? 'text-emerald-700' : 'text-orange-700'
                    }
                  >
                    {evaluation.passedAll
                      ? evaluation.cleanMarkupBonus
                        ? 'Parfait · Bonus Clean Markup ★'
                        : 'Objectif atteint'
                      : `${evaluation.passedCount}/${evaluation.totalChecks} règles validées`}
                  </span>
                </div>
                <div
                  className={`relative rounded-2xl overflow-hidden border-2 bg-white h-[168px] transition-colors ${
                    evaluation.passedAll ? 'border-emerald-400' : 'border-slate-200'
                  }`}
                >
                  <iframe
                    data-testid="game2-preview-frame"
                    title="Ton aperçu HTML/CSS en direct"
                    sandbox=""
                    srcDoc={liveSrcDoc}
                    className="w-full h-full border-0 block pointer-events-none"
                  />
                  {showDiffOverlay && (
                    <iframe
                      aria-hidden="true"
                      tabIndex={-1}
                      title="Calque de différence cible"
                      sandbox=""
                      srcDoc={targetSrcDoc}
                      className="absolute inset-0 w-full h-full border-0 block pointer-events-none opacity-40 mix-blend-multiply"
                    />
                  )}
                </div>
              </div>

              {/* Instant DOM / CSS Diff Checklist */}
              <div
                data-testid="game2-diff-panel"
                className="space-y-2 pt-2 border-t border-slate-100"
              >
                <div className="flex items-center justify-between text-xs font-extrabold text-[#112A5C]">
                  <span>Analyse DOM &amp; CSS</span>
                  <span className="tabular-nums text-slate-600">
                    {evaluation.cleanMarkupBonus
                      ? 'Clean Markup ★'
                      : evaluation.cleanIssues.length > 0
                      ? evaluation.cleanIssues[0]
                      : !evaluation.withinCharBudget
                      ? 'Budget caractères dépassé'
                      : 'Règle propre'}
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {evaluation.mismatches.map((item) => (
                    <li
                      key={item.id}
                      className={`rounded-xl border px-3 py-2 text-xs flex items-start gap-2 ${
                        item.passed
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                          : 'bg-amber-50/70 border-amber-200 text-amber-950'
                      }`}
                    >
                      {item.passed ? (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">
                          {item.label}{' '}
                          <span className="font-normal opacity-80">
                            · {item.passed ? 'OK' : `${item.actualText} → ${item.expectedText}`}
                          </span>
                        </p>
                        {!item.passed && (
                          <p className="text-[11px] opacity-90 mt-0.5">{item.hint}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            {/* RIGHT / BOTTOM: INTERACTIVE BUILDER + LIVE CODE EDITOR WITH AUTOCOMPLETE */}
            <section className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
              {/* Editor toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Onglet de code"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorMode === 'html'}
                    data-testid="game2-tab-html"
                    onClick={() => {
                      setEditorMode('html');
                      setShowAutocomplete(false);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap ${
                      editorMode === 'html'
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-700 hover:bg-white/70'
                    }`}
                  >
                    index.html
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorMode === 'css'}
                    data-testid="game2-tab-css"
                    onClick={() => {
                      setEditorMode('css');
                      setShowAutocomplete(false);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap ${
                      editorMode === 'css'
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-700 hover:bg-white/70'
                    }`}
                  >
                    style.css
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="game2-autocomplete-btn"
                    onClick={() => setShowAutocomplete((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-blue-300 bg-slate-50 text-xs font-bold text-slate-700 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                    <span>Autocomplétion</span>
                  </button>
                  <button
                    type="button"
                    data-testid="game2-reset-code-btn"
                    onClick={() => {
                      setHtmlCode(activeChallenge.starterHtml);
                      setCssCode(activeChallenge.starterCss);
                      setMovesUsed(0);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Réinitialiser</span>
                  </button>
                </div>
              </div>

              {/* Interactive Tag / Property Builder Chips */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-600 inline-flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
                  <span>Constructeur rapide · touche une balise ou propriété pour l&apos;insérer</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeChallenge.builderChips.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      data-testid={`game2-builder-chip-${chip.id}`}
                      onClick={() => insertSnippet(chip.snippet, chip.group)}
                      className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-orange-400 hover:bg-orange-50 text-xs font-mono font-semibold text-slate-800 transition-colors whitespace-nowrap min-h-[36px]"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Autocomplete suggestions panel */}
              {showAutocomplete && suggestions.length > 0 && (
                <div
                  data-testid="game2-autocomplete-list"
                  className="rounded-2xl border border-blue-200 bg-blue-50/60 p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5"
                >
                  {suggestions.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => insertSnippet(s.insertText)}
                      className="text-start px-3 py-1.5 rounded-xl bg-white border border-blue-100 hover:border-blue-400 hover:bg-blue-50 transition-colors"
                    >
                      <p className="font-mono text-xs font-bold text-[#112A5C] truncate">
                        {s.label}
                      </p>
                      <p className="text-[11px] text-slate-600 truncate">{s.detail}</p>
                    </button>
                  ))}
                </div>
              )}

              {/* Dark Code Studio Textarea with Line Numbers */}
              <div className="flex-1 min-h-[270px] rounded-2xl overflow-hidden bg-[#0F172A] border border-slate-800 flex">
                <div
                  aria-hidden="true"
                  className="select-none py-3.5 px-2.5 bg-[#020617]/70 text-slate-500 font-mono text-xs leading-6 text-right tabular-nums min-w-[36px]"
                >
                  {Array.from({ length: Math.max(8, lineCount) }).map((_, i) => (
                    <div key={i}>{i + 1}</div>
                  ))}
                </div>
                <textarea
                  ref={textareaRef}
                  data-testid="game2-editor-textarea"
                  aria-label={`Éditeur de code ${editorMode.toUpperCase()}`}
                  spellCheck={false}
                  value={activeText}
                  onChange={(e) => {
                    setActiveText(e.target.value);
                    const val = e.target.value;
                    if (/[<a-zA-Z-]{2,}$/.test(val.slice(-16))) {
                      setShowAutocomplete(true);
                    }
                  }}
                  onKeyDown={handleEditorKeyDown}
                  className="flex-1 bg-transparent text-slate-100 font-mono text-xs sm:text-[13px] leading-6 p-3.5 outline-none resize-none focus:ring-inset focus:ring-1 focus:ring-orange-400/50"
                />
              </div>

              {/* Hint box */}
              <div className="space-y-2">
                {showHint && (
                  <p className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 text-xs text-sky-950 leading-relaxed">
                    <strong>Indice :</strong> {activeChallenge.hintText}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    data-testid="game2-solution-hint-btn"
                    onClick={() => setShowHint((h) => !h)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors whitespace-nowrap min-h-[40px]"
                  >
                    <Lightbulb className="w-4 h-4 text-amber-500" aria-hidden="true" />
                    <span>{showHint ? 'Masquer l’indice' : 'Afficher un indice'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="game2-next-btn"
                    onClick={handleValidateAndAdvance}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-extrabold transition-colors whitespace-nowrap min-h-[44px] ${
                      evaluation.passedAll
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                        : 'bg-[#112A5C] hover:bg-blue-900 text-white'
                    }`}
                  >
                    <span>
                      {activeIndex + 1 < challenges.length
                        ? evaluation.passedAll
                          ? 'Défi suivant'
                          : 'Passer au suivant'
                        : 'Terminer la série'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* SUMMARY SCREEN */}
      {phase === 'summary' && finalSummary && (
        <section
          data-testid="game2-summary"
          className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6 text-center"
        >
          <div className="space-y-3">
            <div className="inline-flex items-center justify-center gap-1.5 text-amber-400">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`w-9 h-9 ${
                    n <= finalSummary.stars ? 'fill-amber-400 text-amber-500' : 'text-slate-200'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#112A5C]">
              Série HTML / CSS terminée !
            </h2>
            <p className="text-sm text-slate-600">
              Score moyen :{' '}
              <strong className="text-[#112A5C] tabular-nums">{finalSummary.percent}%</strong> ·
              Temps : <strong className="tabular-nums">{formatTimer(elapsedSec)}</strong> · Niveau{' '}
              <strong>{level}</strong>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-start max-w-2xl mx-auto">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
              <p className="text-xs text-slate-500 font-semibold">Bonus Clean Markup</p>
              <p className="font-display text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                {finalSummary.cleanBonusCount} / {challenges.length}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
              <p className="text-xs text-emerald-800 font-semibold">Défis réussis à 100%</p>
              <p className="font-display text-xl font-extrabold text-emerald-900 tabular-nums mt-0.5">
                {
                  challenges.filter((ch) => completedResults[ch.id]?.matchPercent === 100).length
                }{' '}
                / {challenges.length}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5">
              <p className="text-xs text-amber-800 font-semibold inline-flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>XP Jeu gagnés</span>
              </p>
              <p className="font-display text-xl font-extrabold text-amber-900 tabular-nums mt-0.5">
                +{finalSummary.earnedGameXp} XP
              </p>
            </div>
          </div>

          <div className="text-xs font-semibold text-slate-600 flex items-center justify-center gap-1.5">
            {finalSummary.savedState === 'saved' && (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>Résultat enregistré dans ton suivi de jeux.</span>
              </>
            )}
            {finalSummary.savedState === 'local' && (
              <span>Résultat conservé pour cette session (mode hors ligne).</span>
            )}
            {finalSummary.savedState === 'saving' && <span>Enregistrement en cours…</span>}
            {finalSummary.savedState === 'guest' && (
              <span>Connecte-toi avec ton compte élève pour sauvegarder tes étoiles de jeu.</span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              data-testid="game2-restart-btn"
              onClick={handleStartGame}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-extrabold transition-colors whitespace-nowrap min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Rejouer</span>
            </button>

            {nextLevel && (
              <button
                type="button"
                onClick={() => {
                  setLevel(nextLevel);
                  loadChallenge(0, nextLevel);
                  setCompletedResults({});
                  setElapsedSec(0);
                  setFinalSummary(null);
                  setPhase('playing');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-extrabold transition-colors whitespace-nowrap min-h-[44px]"
              >
                <span>Niveau suivant ({nextLevel})</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onBackToGames}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold transition-colors whitespace-nowrap min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              <span>Retour aux jeux</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
