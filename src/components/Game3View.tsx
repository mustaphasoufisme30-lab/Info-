import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Clock,
  Flag,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  Star,
  StepForward,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type { GameAttemptDetail, GameResultRecord, NiveauClasse, School, Student } from '../types';
import {
  MAX_EXECUTION_STEPS,
  SCRATCH_BLOCK_DEFS,
  computeGame3FinalScore,
  getScratchPuzzlesForLevel,
  runScratchProgram,
  type Direction,
  type ExecutionSnapshot,
  type Game3Phase,
  type ProgramBlockInstance,
  type ScratchBlockType,
} from '../utils/game3Logic';
import {
  playPacketHopFx,
  playSlotSuccessFx,
  playSparkErrorFx,
  playVictoryFx,
} from '../utils/game1Audio';
import { computeGameRoundXpAward } from '../utils/gamesCardsConfig';
import { isRealFirebaseAuthUid } from '../utils/xpLogic';
import { GAME_LEVELS } from '../utils/gamesSessionLogic';

interface Game3ViewProps {
  student: Student | null;
  school?: School | null;
  firebaseUserUid?: string | null;
  onRecordGameResult?: (
    record: GameResultRecord
  ) => Promise<{ ok: boolean; savedToFirestore: boolean; error?: string }>;
  onBackToGames: () => void;
  onBackHome: () => void;
}

type RunSpeedMode = 'normal' | 'slow' | 'step';

const LEVEL_TO_DIFFICULTY: Record<NiveauClasse, 'facile' | 'moyen' | 'difficile'> = {
  '1APIC': 'facile',
  '2APIC': 'moyen',
  '3APIC': 'difficile',
};

const LEVEL_BRIEF: Record<NiveauClasse, string> = {
  '1APIC': 'Séquences simples : enchaîner avancer, tourner et ramasser les pièces.',
  '2APIC': 'Boucles, capteurs si/sinon, drone mobile et signal de porte [Ouvrir].',
  '3APIC': 'Clones éclaireurs, variables en direct et bloc personnalisé contourner().',
};

const DIR_ROTATION_DEG: Record<Direction, number> = {
  E: 0,
  S: 90,
  W: 180,
  N: -90,
};

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Game3View({
  student,
  school,
  firebaseUserUid,
  onRecordGameResult,
  onBackToGames,
  onBackHome,
}: Game3ViewProps) {
  const [phase, setPhase] = useState<Game3Phase>('menu');
  const [level, setLevel] = useState<NiveauClasse>(() => student?.classe ?? '1APIC');
  const [muted, setMuted] = useState(false);

  const puzzles = useMemo(() => getScratchPuzzlesForLevel(level), [level]);
  const [activeIndex, setActiveIndex] = useState(0);
  const activePuzzle = puzzles[activeIndex] ?? puzzles[0];

  const [program, setProgram] = useState<ProgramBlockInstance[]>([]);
  const [speedMode, setSpeedMode] = useState<RunSpeedMode>('normal');
  const [showHint, setShowHint] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Playback state
  const [snapshots, setSnapshots] = useState<ExecutionSnapshot[] | null>(null);
  const [frameIndex, setFrameIndex] = useState(0);
  const [isPlayingRun, setIsPlayingRun] = useState(false);
  const [isPausedAtBp, setIsPausedAtBp] = useState(false);

  // Results per puzzle id
  const [puzzleResults, setPuzzleResults] = useState<
    Record<string, { won: boolean; coinsAll: boolean; optimal: boolean; blocksUsed: number }>
  >({});

  const [finalSummary, setFinalSummary] = useState<{
    score: number;
    percent: number;
    stars: 1 | 2 | 3;
    wonCount: number;
    earnedGameXp: number;
    savedState: 'idle' | 'saving' | 'saved' | 'local' | 'guest';
  } | null>(null);

  const blockUidCounterRef = useRef(1);
  const roundCounterRef = useRef(0);
  const handledTerminalFrameRef = useRef<string | null>(null);

  // Sync student level while on menu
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

  const stopPlayback = useCallback(() => {
    setIsPlayingRun(false);
    setIsPausedAtBp(false);
    setSnapshots(null);
    setFrameIndex(0);
    handledTerminalFrameRef.current = null;
  }, []);

  const resetForPuzzle = useCallback(
    (index: number, clearBlocks = true) => {
      stopPlayback();
      setActiveIndex(index);
      setShowHint(false);
      if (clearBlocks) {
        setProgram([]);
      }
    },
    [stopPlayback]
  );

  // Current rendered snapshot (falls back to idle start state)
  const initialSnapshot: ExecutionSnapshot = useMemo(
    () => ({
      stepIndex: 0,
      activeBlockUid: null,
      activeBlockLabel: 'Prêt',
      isBreakpoint: false,
      mascot: { ...activePuzzle.start },
      dir: activePuzzle.startDir,
      clones: [],
      coinsCollected: [],
      gateOpen: !activePuzzle.gate,
      hazards: activePuzzle.hazards.map((h) => h.path[0]),
      variables: {
        pas: 0,
        score: 0,
        boucles: 0,
        clones: 0,
        signal: 0,
        piecesRestantes: activePuzzle.coins.length,
      },
      status: 'running',
      message: 'Emboîte des blocs depuis la palette puis clique sur Exécuter.',
    }),
    [activePuzzle]
  );

  const currentSnapshot = useMemo(() => {
    if (!snapshots || snapshots.length === 0) return initialSnapshot;
    const clamped = Math.min(Math.max(0, frameIndex), snapshots.length - 1);
    return snapshots[clamped];
  }, [snapshots, frameIndex, initialSnapshot]);

  // Handle sounds and recording win when arriving at terminal frame
  useEffect(() => {
    if (!snapshots || snapshots.length === 0) return;
    const snap = snapshots[frameIndex];
    if (!snap) return;

    const frameKey = `${activePuzzle.id}:${snapshots.length}:${frameIndex}:${snap.status}`;
    if (handledTerminalFrameRef.current === frameKey) return;

    if (frameIndex > 0 && snap.status === 'running') {
      handledTerminalFrameRef.current = frameKey;
      playPacketHopFx(muted);
      return;
    }

    if (snap.status === 'won') {
      handledTerminalFrameRef.current = frameKey;
      playVictoryFx(muted);
      const coinsAll = snap.coinsCollected.length >= activePuzzle.coins.length;
      const optimal = program.length <= activePuzzle.optimalBlocks;
      setPuzzleResults((prev) => {
        const existing = prev[activePuzzle.id];
        if (existing?.won && existing.coinsAll && existing.optimal) return prev;
        return {
          ...prev,
          [activePuzzle.id]: {
            won: true,
            coinsAll: Boolean(existing?.coinsAll || coinsAll),
            optimal: Boolean(existing?.optimal || optimal),
            blocksUsed: program.length,
          },
        };
      });
    } else if (
      snap.status === 'hit_wall' ||
      snap.status === 'hit_hazard' ||
      snap.status === 'hit_gate' ||
      snap.status === 'loop_guard'
    ) {
      handledTerminalFrameRef.current = frameKey;
      playSparkErrorFx(muted);
    }
  }, [snapshots, frameIndex, activePuzzle, program.length, muted]);

  // Automated frame stepping timer (honors speedMode & breakpoints)
  useEffect(() => {
    if (!isPlayingRun || !snapshots || snapshots.length === 0) return;
    if (speedMode === 'step') {
      setIsPlayingRun(false);
      return;
    }
    if (frameIndex >= snapshots.length - 1) {
      setIsPlayingRun(false);
      return;
    }

    const delayMs = speedMode === 'slow' ? 980 : 480;
    const timer = window.setTimeout(() => {
      const nextIdx = frameIndex + 1;
      const nextSnap = snapshots[nextIdx];
      setFrameIndex(nextIdx);

      // Pause automatically if entering a breakpoint (before reaching terminal end)
      if (nextSnap?.isBreakpoint && nextIdx < snapshots.length - 1 && nextSnap.status === 'running') {
        setIsPlayingRun(false);
        setIsPausedAtBp(true);
        playSlotSuccessFx(muted);
      } else if (nextIdx >= snapshots.length - 1) {
        setIsPlayingRun(false);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [isPlayingRun, snapshots, frameIndex, speedMode, muted]);

  const handleAddBlock = (type: ScratchBlockType) => {
    if (program.length >= activePuzzle.maxBlocks) return;
    stopPlayback();
    const uid = `blk-${blockUidCounterRef.current++}`;
    setProgram((prev) => [...prev, { uid, type, breakpoint: false }]);
    playPacketHopFx(muted);
  };

  const handleRemoveBlock = (uid: string) => {
    stopPlayback();
    setProgram((prev) => prev.filter((b) => b.uid !== uid));
  };

  const handleMoveBlock = (index: number, delta: -1 | 1) => {
    stopPlayback();
    setProgram((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const handleToggleBreakpoint = (uid: string) => {
    setProgram((prev) =>
      prev.map((b) => (b.uid === uid ? { ...b, breakpoint: !b.breakpoint } : b))
    );
  };

  const handleClearProgram = () => {
    stopPlayback();
    setProgram([]);
  };

  const handleLoadSolution = () => {
    stopPlayback();
    const built = activePuzzle.solution.map((type) => ({
      uid: `blk-${blockUidCounterRef.current++}`,
      type,
      breakpoint: false,
    }));
    setProgram(built);
    playSlotSuccessFx(muted);
  };

  const handleRunGreenFlag = () => {
    if (program.length === 0) return;
    handledTerminalFrameRef.current = null;
    const frames = runScratchProgram(activePuzzle, program);
    setSnapshots(frames);
    setFrameIndex(0);
    setIsPausedAtBp(false);
    if (speedMode === 'step') {
      setIsPlayingRun(false);
      // Advance straight to frame 1 so student sees immediate first block highlight
      if (frames.length > 1) {
        setFrameIndex(1);
      }
    } else {
      setIsPlayingRun(true);
    }
  };

  const handleResumeFromPause = () => {
    if (!snapshots || frameIndex >= snapshots.length - 1) return;
    setIsPausedAtBp(false);
    setIsPlayingRun(true);
  };

  const handleStepForward = () => {
    if (!snapshots) {
      if (program.length === 0) return;
      handledTerminalFrameRef.current = null;
      const frames = runScratchProgram(activePuzzle, program);
      setSnapshots(frames);
      setFrameIndex(frames.length > 1 ? 1 : 0);
      setIsPlayingRun(false);
      setIsPausedAtBp(false);
      return;
    }
    if (frameIndex < snapshots.length - 1) {
      setIsPlayingRun(false);
      setIsPausedAtBp(false);
      setFrameIndex((prev) => Math.min(prev + 1, snapshots.length - 1));
    }
  };

  const handleStartLevel = (targetLevel: NiveauClasse = level) => {
    setLevel(targetLevel);
    setPuzzleResults({});
    setFinalSummary(null);
    setElapsedSec(0);
    setProgram([]);
    stopPlayback();
    setActiveIndex(0);
    setShowHint(false);
    setPhase('playing');
  };

  const finishMission = async () => {
    const scoreRes = computeGame3FinalScore({
      puzzleResults: puzzles.map((p) => {
        const r = puzzleResults[p.id];
        return {
          won: Boolean(r?.won),
          coinsAll: Boolean(r?.coinsAll),
          optimal: Boolean(r?.optimal),
        };
      }),
      totalPuzzles: puzzles.length,
    });

    const difficulty = LEVEL_TO_DIFFICULTY[level];
    const earnedGameXp = computeGameRoundXpAward({
      categoryId: 'scratch',
      difficulty,
      percent: scoreRes.percent,
      completed: true,
      thresholds: school?.gameUnlockThresholds,
    });

    setFinalSummary({
      score: scoreRes.score,
      percent: scoreRes.percent,
      stars: scoreRes.stars,
      wonCount: scoreRes.wonCount,
      earnedGameXp,
      savedState: student && onRecordGameResult ? 'saving' : 'guest',
    });
    setPhase('summary');
    playVictoryFx(muted);

    if (!student || !onRecordGameResult) return;

    roundCounterRef.current += 1;
    const attemptKey = `scratch-${level}-${difficulty}-${Date.now()}-${roundCounterRef.current}`;
    const effectiveUid =
      firebaseUserUid && isRealFirebaseAuthUid(firebaseUserUid, student.id)
        ? firebaseUserUid
        : isRealFirebaseAuthUid(student.firebaseUid, student.id)
        ? student.firebaseUid
        : undefined;

    const details: GameAttemptDetail[] = puzzles.map((p) => {
      const r = puzzleResults[p.id];
      return {
        activityId: p.id,
        title: `${p.order}. ${p.title}`,
        correct: Boolean(r?.won),
        explanation: r?.won
          ? r.coinsAll && r.optimal
            ? `Réussi avec toutes les pièces et script optimal (${r.blocksUsed}/${p.optimalBlocks} blocs).`
            : `Réussi en ${r.blocksUsed} blocs.`
          : 'Mission non terminée sur cette manche.',
        feedbackSummary: r?.won ? 'Réussi' : 'À reprendre',
      };
    });

    const record: GameResultRecord = {
      id: attemptKey,
      studentId: student.id,
      studentUid: effectiveUid,
      categoryId: 'scratch',
      level,
      difficulty,
      score: scoreRes.score,
      correctCount: scoreRes.wonCount,
      wrongCount: puzzles.length - scoreRes.wonCount,
      total: puzzles.length,
      percent: scoreRes.percent,
      stars: scoreRes.stars,
      durationSeconds: elapsedSec,
      encouragement:
        scoreRes.percent >= 88
          ? 'Excellent esprit algorithmique Scratch !'
          : scoreRes.percent >= 60
          ? 'Très bon travail sur les blocs et boucles !'
          : 'Utilise le mode ralenti et les points d’arrêt pour déboguer ton script.',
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

  // Stage SVG dimensions
  const cellSize = 72;
  const pad = 16;
  const svgW = activePuzzle.cols * cellSize + pad * 2;
  const svgH = activePuzzle.rows * cellSize + pad * 2;

  const isRunFinished =
    snapshots !== null &&
    frameIndex >= snapshots.length - 1 &&
    currentSnapshot.status !== 'running';
  const currentPuzzleWon = Boolean(puzzleResults[activePuzzle.id]?.won) || currentSnapshot.status === 'won';
  const isLastPuzzle = activeIndex >= puzzles.length - 1;

  const statusToneClass =
    currentSnapshot.status === 'won'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
      : currentSnapshot.status === 'hit_wall' ||
        currentSnapshot.status === 'hit_hazard' ||
        currentSnapshot.status === 'hit_gate' ||
        currentSnapshot.status === 'loop_guard'
      ? 'bg-rose-50 border-rose-200 text-rose-900'
      : isPausedAtBp
      ? 'bg-amber-50 border-amber-300 text-amber-950'
      : 'bg-slate-50 border-slate-200 text-slate-800';

  const nextLevel: NiveauClasse | null =
    level === '1APIC' ? '2APIC' : level === '2APIC' ? '3APIC' : null;

  return (
    <div className="space-y-5 animate-card-enter" data-testid="game3-view">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToGames}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-amber-300 hover:bg-amber-50 text-slate-700 hover:text-amber-800 text-sm font-bold transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            <span>Retour aux jeux</span>
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors whitespace-nowrap shrink-0"
          >
            <span>Accueil</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Choisir le niveau Scratch"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200"
          >
            {GAME_LEVELS.map((lvl) => {
              const active = level === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`game3-level-${lvl}`}
                  onClick={() => {
                    if (phase === 'playing') {
                      handleStartLevel(lvl);
                    } else {
                      setLevel(lvl);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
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
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* ========================= MENU ========================= */}
      {phase === 'menu' && (
        <section className="rounded-3xl overflow-hidden bg-white border border-slate-200 shadow-sm">
          <div className="bg-gradient-to-br from-[#F59E0B] via-[#EA580C] to-[#7C2D12] text-white p-6 sm:p-10">
            <div className="max-w-3xl space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-100">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Jeu 3 · Programmation visuelle inspirée de Scratch</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight text-balance">
                Défis Scratch : Labyrinthe &amp; Blocs
              </h1>
              <p className="text-sm sm:text-base text-amber-50 leading-relaxed max-w-2xl">
                Emboîte des blocs visuels (avancer, tourner, répéter, si/sinon, message, clones et
                blocs personnalisés) pour guider la mascotte jusqu&apos;au drapeau vert tout en
                surveillant les variables en direct.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-testid="game3-start-btn"
                  onClick={() => handleStartLevel(level)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-[#9A3412] hover:bg-amber-50 font-extrabold text-sm sm:text-base shadow-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <Flag className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  <span>Démarrer le défi ({level})</span>
                </button>
                <span className="text-xs font-semibold text-amber-100">
                  {puzzles.length} missions progressives · Séparé des notes /20
                </span>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {GAME_LEVELS.map((lvl) => {
                const selected = level === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevel(lvl)}
                    className={`text-left rounded-2xl p-4 border transition-all ${
                      selected
                        ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-400'
                        : 'border-slate-200 bg-white hover:border-amber-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-display font-extrabold text-base text-[#112A5C]">
                        {lvl}
                      </span>
                      <span className="text-xs font-bold text-amber-700">2 défis</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{LEVEL_BRIEF[lvl]}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-[#112A5C]">Surbrillance &amp; ralenti</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Chaque bloc s&apos;illumine pendant l&apos;exécution. Active le mode ralenti ou
                  pas à pas pour observer chaque mouvement.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-[#112A5C]">Points d&apos;arrêt</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Clique sur le point rouge d&apos;un bloc pour mettre le script en pause à cet
                  endroit précis et inspecter les variables.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-[#112A5C]">Garde-fou anti-boucle</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Protection automatique à {MAX_EXECUTION_STEPS} étapes maximum pour éviter toute
                  boucle infinie.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ========================= PLAYING ========================= */}
      {phase === 'playing' && (
        <div className="space-y-4">
          {/* Mission toolbar */}
          <section className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {puzzles.map((pz, idx) => {
                const active = idx === activeIndex;
                const won = Boolean(puzzleResults[pz.id]?.won);
                return (
                  <button
                    key={pz.id}
                    type="button"
                    onClick={() => resetForPuzzle(idx, true)}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#112A5C] text-white border-[#112A5C]'
                        : won
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {won && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    <span>
                      {pz.order}. {pz.title}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
                {(
                  [
                    { id: 'normal', label: 'Normal' },
                    { id: 'slow', label: 'Ralenti' },
                    { id: 'step', label: 'Pas à pas' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSpeedMode(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      speedMode === opt.id
                        ? 'bg-white text-[#112A5C] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700 tabular-nums px-2.5 py-1.5 rounded-xl bg-slate-100 shrink-0">
                <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                {formatTimer(elapsedSec)}
              </span>
            </div>
          </section>

          {/* Live Variable Watch HUD */}
          <section
            data-testid="game3-var-hud"
            aria-label="Inspecteur de variables en direct"
            className="rounded-2xl bg-[#112A5C] text-white px-4 py-3 grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-center"
          >
            <div>
              <p className="text-[11px] font-semibold text-blue-200 uppercase tracking-wide">pas</p>
              <p className="font-display text-lg font-extrabold tabular-nums">
                {currentSnapshot.variables.pas}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-blue-200 uppercase tracking-wide">
                score
              </p>
              <p className="font-display text-lg font-extrabold tabular-nums text-amber-300">
                {currentSnapshot.variables.score}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-blue-200 uppercase tracking-wide">
                pièces
              </p>
              <p className="font-display text-lg font-extrabold tabular-nums text-emerald-300">
                {currentSnapshot.coinsCollected.length}/{activePuzzle.coins.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-blue-200 uppercase tracking-wide">
                boucles
              </p>
              <p className="font-display text-lg font-extrabold tabular-nums">
                {currentSnapshot.variables.boucles}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-blue-200 uppercase tracking-wide">
                clones
              </p>
              <p className="font-display text-lg font-extrabold tabular-nums text-purple-300">
                {currentSnapshot.variables.clones}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-blue-200 uppercase tracking-wide">
                signal
              </p>
              <p className="font-display text-lg font-extrabold tabular-nums text-yellow-300">
                {currentSnapshot.variables.signal}
              </p>
            </div>
          </section>

          {/* Main split-screen: Stage (left) + Block Builder (right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* LEFT: Animated SVG Stage */}
            <section className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-extrabold text-amber-700 uppercase tracking-wider">
                    {level} · {activePuzzle.conceptLabel}
                  </p>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#112A5C]">
                    {activePuzzle.order}. {activePuzzle.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">{activePuzzle.objective}</p>
                </div>

                {/* Primary Run Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isPausedAtBp ? (
                    <button
                      type="button"
                      onClick={handleResumeFromPause}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
                    >
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>Reprendre</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="game3-run-btn"
                      disabled={program.length === 0 || isPlayingRun}
                      onClick={handleRunGreenFlag}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
                    >
                      <Flag className="w-4 h-4" aria-hidden="true" />
                      <span>Exécuter</span>
                    </button>
                  )}

                  {(speedMode === 'step' || isPausedAtBp || (snapshots && !isRunFinished)) && (
                    <button
                      type="button"
                      data-testid="game3-step-btn"
                      disabled={program.length === 0 || isRunFinished}
                      onClick={handleStepForward}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
                    >
                      <StepForward className="w-4 h-4" aria-hidden="true" />
                      <span>Suivant</span>
                    </button>
                  )}

                  {snapshots && (
                    <button
                      type="button"
                      onClick={stopPlayback}
                      aria-label="Arrêter et remettre au départ"
                      className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 border border-slate-200 shrink-0"
                    >
                      <Square className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* SVG Canvas */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-2 sm:p-3 overflow-hidden">
                <svg
                  data-testid="game3-stage"
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-auto max-h-[380px] mx-auto block select-none"
                  role="img"
                  aria-label={`Scène Scratch ${activePuzzle.title}`}
                >
                  {/* Grid background tiles */}
                  {Array.from({ length: activePuzzle.rows }).map((_, r) =>
                    Array.from({ length: activePuzzle.cols }).map((__, c) => {
                      const isWall = activePuzzle.walls.some((w) => w.x === c && w.y === r);
                      const isGoal = activePuzzle.goal.x === c && activePuzzle.goal.y === r;
                      const isGate =
                        activePuzzle.gate &&
                        activePuzzle.gate.x === c &&
                        activePuzzle.gate.y === r;
                      const tx = pad + c * cellSize;
                      const ty = pad + r * cellSize;

                      return (
                        <g key={`${c}-${r}`}>
                          <rect
                            x={tx + 2}
                            y={ty + 2}
                            width={cellSize - 4}
                            height={cellSize - 4}
                            rx={12}
                            fill={
                              isWall
                                ? '#334155'
                                : isGoal
                                ? '#ECFDF5'
                                : isGate && !currentSnapshot.gateOpen
                                ? '#FEF3C7'
                                : (r + c) % 2 === 0
                                ? '#FFFFFF'
                                : '#F1F5F9'
                            }
                            stroke={
                              isWall
                                ? '#1E293B'
                                : isGoal
                                ? '#10B981'
                                : isGate && !currentSnapshot.gateOpen
                                ? '#D97706'
                                : '#E2E8F0'
                            }
                            strokeWidth={isGoal || (isGate && !currentSnapshot.gateOpen) ? 2.5 : 1}
                            strokeDasharray={isGate && currentSnapshot.gateOpen ? '6 4' : undefined}
                          />

                          {/* Wall bevel lines */}
                          {isWall && (
                            <>
                              <rect
                                x={tx + 10}
                                y={ty + 10}
                                width={cellSize - 20}
                                height={cellSize - 20}
                                rx={6}
                                fill="#475569"
                              />
                              <line
                                x1={tx + 14}
                                y1={ty + cellSize / 2}
                                x2={tx + cellSize - 14}
                                y2={ty + cellSize / 2}
                                stroke="#1E293B"
                                strokeWidth={2}
                              />
                            </>
                          )}

                          {/* Goal finish flag */}
                          {isGoal && (
                            <g transform={`translate(${tx + cellSize / 2}, ${ty + cellSize / 2})`}>
                              <line
                                x1={-10}
                                y1={18}
                                x2={-10}
                                y2={-18}
                                stroke="#065F46"
                                strokeWidth={4}
                                strokeLinecap="round"
                              />
                              <polygon points="-8,-16 18,-6 -8,4" fill="#10B981" />
                              <polygon points="-8,-16 5,-11 -8,-6" fill="#059669" />
                            </g>
                          )}

                          {/* Gate barrier */}
                          {isGate && !currentSnapshot.gateOpen && (
                            <g transform={`translate(${tx + cellSize / 2}, ${ty + cellSize / 2})`}>
                              <line
                                x1={-22}
                                y1={-12}
                                x2={22}
                                y2={-12}
                                stroke="#B45309"
                                strokeWidth={5}
                                strokeLinecap="round"
                              />
                              <line
                                x1={-22}
                                y1={12}
                                x2={22}
                                y2={12}
                                stroke="#B45309"
                                strokeWidth={5}
                                strokeLinecap="round"
                              />
                              <rect x={-10} y={-8} width={20} height={16} rx={4} fill="#D97706" />
                              <circle cx={0} cy={0} r={3} fill="#FEF3C7" />
                            </g>
                          )}

                          {/* Small coordinate hint */}
                          {!isWall && (
                            <text
                              x={tx + 8}
                              y={ty + cellSize - 7}
                              fontSize="9"
                              fill="#94A3B8"
                              fontFamily="monospace"
                            >
                              {c},{r}
                            </text>
                          )}
                        </g>
                      );
                    })
                  )}

                  {/* Coins */}
                  {activePuzzle.coins.map((coin) => {
                    const collected = currentSnapshot.coinsCollected.some(
                      (c) => c.x === coin.x && c.y === coin.y
                    );
                    if (collected) return null;
                    const cx = pad + coin.x * cellSize + cellSize / 2;
                    const cy = pad + coin.y * cellSize + cellSize / 2;
                    return (
                      <g key={`coin-${coin.x}-${coin.y}`}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={14}
                          fill="#FBBF24"
                          stroke="#B45309"
                          strokeWidth={2.5}
                        />
                        <circle cx={cx} cy={cy} r={8} fill="#FDE68A" />
                        <text
                          x={cx}
                          y={cy + 4}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="800"
                          fill="#92400E"
                        >
                          ★
                        </text>
                      </g>
                    );
                  })}

                  {/* Clone target marker (before clone spawns) */}
                  {activePuzzle.cloneTarget && currentSnapshot.clones.length === 0 && (
                    <circle
                      cx={pad + activePuzzle.cloneTarget.x * cellSize + cellSize / 2}
                      cy={pad + activePuzzle.cloneTarget.y * cellSize + cellSize / 2}
                      r={24}
                      fill="none"
                      stroke="#9333EA"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                    />
                  )}

                  {/* Ghost Clones */}
                  {currentSnapshot.clones.map((cl, idx) => {
                    const cx = pad + cl.x * cellSize + cellSize / 2;
                    const cy = pad + cl.y * cellSize + cellSize / 2;
                    return (
                      <g
                        key={`clone-${idx}`}
                        transform={`translate(${cx}, ${cy})`}
                        opacity={0.82}
                      >
                        <circle r={17} fill="#9333EA" stroke="#581C87" strokeWidth={2} />
                        <circle cx={-5} cy={-3} r={2.5} fill="#FFFFFF" />
                        <circle cx={5} cy={-3} r={2.5} fill="#FFFFFF" />
                        <path
                          d="M -6 5 Q 0 10 6 5"
                          stroke="#FFFFFF"
                          strokeWidth={2}
                          fill="none"
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  })}

                  {/* Moving Hazards (Patrol Drones) */}
                  {currentSnapshot.hazards.map((hz, idx) => {
                    const cx = pad + hz.x * cellSize + cellSize / 2;
                    const cy = pad + hz.y * cellSize + cellSize / 2;
                    return (
                      <g
                        key={`hz-${idx}`}
                        style={{
                          transform: `translate(${cx}px, ${cy}px)`,
                          transition: 'transform 380ms ease-in-out',
                        }}
                      >
                        <circle r={19} fill="#E11D48" stroke="#881337" strokeWidth={2.5} />
                        <polygon points="-8,-18 -2,-26 4,-18" fill="#BE123C" />
                        <rect x={-10} y={-5} width={20} height={8} rx={4} fill="#FFE4E6" />
                        <circle cx={-4} cy={-1} r={2.5} fill="#881337" />
                        <circle cx={4} cy={-1} r={2.5} fill="#881337" />
                      </g>
                    );
                  })}

                  {/* Mascot Sprite (Scratch-inspired orange cat/bot) */}
                  <g
                    style={{
                      transform: `translate(${
                        pad + currentSnapshot.mascot.x * cellSize + cellSize / 2
                      }px, ${
                        pad + currentSnapshot.mascot.y * cellSize + cellSize / 2
                      }px) rotate(${DIR_ROTATION_DEG[currentSnapshot.dir]}deg)`,
                      transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    {/* Cat ears */}
                    <polygon
                      points="-12,-14 -4,-23 2,-13"
                      fill="#F97316"
                      stroke="#9A3412"
                      strokeWidth={2}
                    />
                    <polygon
                      points="-12,14 -4,23 2,13"
                      fill="#F97316"
                      stroke="#9A3412"
                      strokeWidth={2}
                    />
                    {/* Body/Head */}
                    <circle r={20} fill="#FB923C" stroke="#9A3412" strokeWidth={2.5} />
                    {/* Directional visor facing East (0 deg) */}
                    <circle cx={7} cy={-6} r={3.2} fill="#FFFFFF" />
                    <circle cx={8} cy={-6} r={1.6} fill="#0F172A" />
                    <circle cx={7} cy={6} r={3.2} fill="#FFFFFF" />
                    <circle cx={8} cy={6} r={1.6} fill="#0F172A" />
                    <polygon points="15,-4 23,0 15,4" fill="#FDE047" stroke="#9A3412" strokeWidth={1} />
                  </g>
                </svg>
              </div>

              {/* Execution Feedback Banner */}
              <div
                role="status"
                data-testid="game3-status-msg"
                className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold ${statusToneClass}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {currentSnapshot.status === 'won' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : currentSnapshot.status === 'loop_guard' ? (
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : currentSnapshot.status === 'hit_wall' ||
                    currentSnapshot.status === 'hit_hazard' ||
                    currentSnapshot.status === 'hit_gate' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : isPausedAtBp ? (
                    <Pause className="w-4 h-4 text-amber-700 shrink-0" />
                  ) : (
                    <Flag className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                  <span>
                    {isPausedAtBp
                      ? `Point d’arrêt atteint · ${currentSnapshot.message}`
                      : currentSnapshot.message}
                  </span>
                </div>

                <span className="text-[11px] font-bold tabular-nums opacity-75 shrink-0">
                  Étape {currentSnapshot.stepIndex} / {MAX_EXECUTION_STEPS}
                </span>
              </div>

              {/* Hint / Example / Next Puzzle bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{showHint ? 'Masquer l’indice' : 'Indice'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="game3-load-solution-btn"
                    onClick={handleLoadSolution}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Charger l&apos;exemple</span>
                  </button>
                </div>

                {currentPuzzleWon && (
                  <button
                    type="button"
                    data-testid="game3-next-btn"
                    onClick={() => {
                      if (isLastPuzzle) {
                        void finishMission();
                      } else {
                        resetForPuzzle(activeIndex + 1, true);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{isLastPuzzle ? 'Voir mes résultats' : 'Défi suivant'}</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                  </button>
                )}
              </div>

              {showHint && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950 font-medium leading-relaxed">
                  <strong>Indice :</strong> {activePuzzle.hint} (Script optimal :{' '}
                  {activePuzzle.optimalBlocks} blocs.)
                </div>
              )}
            </section>

            {/* RIGHT: Block Palette + Program Timeline */}
            <aside className="lg:col-span-5 space-y-4">
              {/* Block Palette */}
              <section className="rounded-3xl bg-white border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold text-[#112A5C]">
                    Palette de blocs
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Touchez pour emboîter
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2">
                  {activePuzzle.palette.map((blockType) => {
                    const def = SCRATCH_BLOCK_DEFS[blockType];
                    const disabled = program.length >= activePuzzle.maxBlocks;
                    return (
                      <button
                        key={blockType}
                        type="button"
                        data-testid={`game3-palette-${blockType}`}
                        disabled={disabled}
                        onClick={() => handleAddBlock(blockType)}
                        style={{ backgroundColor: disabled ? '#CBD5E1' : def.colorHex }}
                        title={def.description}
                        className="text-left px-3 py-2.5 rounded-xl text-white font-bold text-xs shadow-xs hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed transition-all min-h-[42px]"
                      >
                        <span className="block truncate">{def.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Snapped Program Timeline */}
              <section
                data-testid="game3-timeline"
                className="rounded-3xl bg-white border border-slate-200 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-[#112A5C]">
                      Script (quand drapeau vert cliqué)
                    </h3>
                    <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      {program.length} / {activePuzzle.maxBlocks} blocs · optimal :{' '}
                      {activePuzzle.optimalBlocks}
                    </p>
                  </div>
                  {program.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearProgram}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 text-xs font-bold shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Vider</span>
                    </button>
                  )}
                </div>

                {program.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500 font-medium">
                    Aucun bloc pour l&apos;instant. Clique sur un bloc de la palette ci-dessus pour
                    construire ton programme Scratch.
                  </div>
                ) : (
                  <ol className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                    {program.map((blk, idx) => {
                      const def = SCRATCH_BLOCK_DEFS[blk.type];
                      const isActive = currentSnapshot.activeBlockUid === blk.uid;
                      return (
                        <li
                          key={blk.uid}
                          className={`flex items-center gap-1.5 rounded-xl p-1 transition-all ${
                            isActive ? 'ring-2 ring-amber-400 bg-amber-50' : 'bg-transparent'
                          }`}
                        >
                          {/* Breakpoint dot toggle */}
                          <button
                            type="button"
                            onClick={() => handleToggleBreakpoint(blk.uid)}
                            aria-pressed={Boolean(blk.breakpoint)}
                            aria-label={`Point d’arrêt sur bloc ${idx + 1}`}
                            title="Point d’arrêt (met le jeu en pause sur ce bloc)"
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                              blk.breakpoint
                                ? 'bg-rose-600 border-rose-700 text-white'
                                : 'bg-slate-100 border-slate-300 text-slate-400 hover:border-rose-400'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                blk.breakpoint ? 'bg-white' : 'bg-slate-400'
                              }`}
                            />
                          </button>

                          {/* Color-coded snapped block */}
                          <div
                            style={{ backgroundColor: def.colorHex }}
                            className="flex-1 min-w-0 px-3 py-2 rounded-xl text-white text-xs font-bold flex items-center justify-between gap-2 shadow-xs"
                          >
                            <span className="truncate">
                              <span className="opacity-75 tabular-nums mr-1.5">{idx + 1}.</span>
                              {def.shortLabel}
                            </span>
                            {isActive && (
                              <span className="text-[10px] font-extrabold bg-white/25 px-1.5 py-0.5 rounded shrink-0">
                                EN COURS
                              </span>
                            )}
                          </div>

                          {/* Reorder & Remove */}
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveBlock(idx, -1)}
                              aria-label="Monter le bloc"
                              className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-35 text-slate-700 flex items-center justify-center"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === program.length - 1}
                              onClick={() => handleMoveBlock(idx, 1)}
                              aria-label="Descendre le bloc"
                              className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-35 text-slate-700 flex items-center justify-center"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveBlock(blk.uid)}
                              aria-label="Supprimer le bloc"
                              className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}

                <p className="text-[11px] text-slate-500 leading-snug pt-1 border-t border-slate-100">
                  Astuce : clique sur le cercle à gauche d&apos;un bloc pour poser un point
                  d&apos;arrêt rouge et observer les variables à ce moment précis.
                </p>
              </section>
            </aside>
          </div>
        </div>
      )}

      {/* ========================= SUMMARY ========================= */}
      {phase === 'summary' && finalSummary && (
        <section
          data-testid="game3-summary"
          className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 text-center space-y-5 max-w-2xl mx-auto"
        >
          <div className="w-16 h-16 rounded-2xl bg-amber-100 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Trophy className="w-8 h-8" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#112A5C]">
              Mission Scratch terminée ({level})
            </h2>
            <div className="flex items-center justify-center gap-1.5 pt-1">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`w-7 h-7 ${
                    n <= finalSummary.stars
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-200 fill-slate-100'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] font-bold text-slate-500">Score</p>
              <p className="font-display text-xl font-extrabold text-[#112A5C] tabular-nums">
                {finalSummary.percent}%
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] font-bold text-slate-500">Défis réussis</p>
              <p className="font-display text-xl font-extrabold text-emerald-700 tabular-nums">
                {finalSummary.wonCount}/{puzzles.length}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3">
              <p className="text-[11px] font-bold text-amber-800">XP Jeu</p>
              <p className="font-display text-xl font-extrabold text-amber-700 tabular-nums">
                +{finalSummary.earnedGameXp}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            {finalSummary.savedState === 'saved'
              ? 'Résultat enregistré dans ton espace de suivi jeux (indépendant de tes notes scolaires /20 et de tes XP pédagogiques).'
              : finalSummary.savedState === 'saving'
              ? 'Enregistrement du résultat en cours…'
              : finalSummary.savedState === 'local'
              ? 'Résultat enregistré localement (indépendant de tes notes /20).'
              : 'Mode invité : connecte-toi pour enregistrer ton meilleur score et tes étoiles.'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              data-testid="game3-restart-btn"
              onClick={() => handleStartLevel(level)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Rejouer ({level})</span>
            </button>

            {nextLevel && (
              <button
                type="button"
                onClick={() => handleStartLevel(nextLevel)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
              >
                <span>Niveau suivant ({nextLevel})</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onBackToGames}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors whitespace-nowrap shrink-0"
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
