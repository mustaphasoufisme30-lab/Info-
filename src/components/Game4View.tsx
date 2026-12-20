import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  Clock,
  Crosshair,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  Star,
  StepForward,
  Terminal,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import type { GameAttemptDetail, GameResultRecord, NiveauClasse, School, Student } from '../types';
import {
  MAX_PY_STEPS,
  computeGame4FinalScore,
  getPythonMissionsForLevel,
  runPythonMission,
  type Game4Phase,
  type RoverDir,
  type TraceSnapshot,
} from '../utils/game4Logic';
import {
  playMalwareClearedFx,
  playPacketHopFx,
  playSlotSuccessFx,
  playSparkErrorFx,
  playVictoryFx,
} from '../utils/game1Audio';
import { computeGameRoundXpAward } from '../utils/gamesCardsConfig';
import { isRealFirebaseAuthUid } from '../utils/xpLogic';
import { GAME_LEVELS } from '../utils/gamesSessionLogic';

interface Game4ViewProps {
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
  '1APIC': 'Variables, f-strings, comparaisons et désarmement de première tourelle.',
  '2APIC': 'Boucles for, capteur scanner() et décisions tactiques if / elif / else.',
  '3APIC': 'Listes de commandes, len()/append() et boucle while autonome.',
};

const DIR_ROTATION_DEG: Record<RoverDir, number> = {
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

export function Game4View({
  student,
  school,
  firebaseUserUid,
  onRecordGameResult,
  onBackToGames,
  onBackHome,
}: Game4ViewProps) {
  const [phase, setPhase] = useState<Game4Phase>('menu');
  const [level, setLevel] = useState<NiveauClasse>(() => student?.classe ?? '1APIC');
  const [muted, setMuted] = useState(false);

  const missions = useMemo(() => getPythonMissionsForLevel(level), [level]);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeMission = missions[activeIndex] ?? missions[0];

  const [code, setCode] = useState(() => activeMission.starterCode);
  const [showHint, setShowHint] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Playback / Dry Run Trace state
  const [trace, setTrace] = useState<TraceSnapshot[] | null>(null);
  const [frameIndex, setFrameIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isDryRunMode, setIsDryRunMode] = useState(false);
  const [syntaxError, setSyntaxError] = useState<{ lineNumber: number; message: string } | null>(
    null
  );

  // Completed results per mission id
  const [missionResults, setMissionResults] = useState<
    Record<string, { won: boolean; batteryLeft: number; usedPrint: boolean }>
  >({});

  const [finalSummary, setFinalSummary] = useState<{
    score: number;
    percent: number;
    stars: 1 | 2 | 3;
    wonCount: number;
    earnedGameXp: number;
    savedState: 'idle' | 'saving' | 'saved' | 'local' | 'guest';
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const roundCounterRef = useRef(0);
  const handledFrameRef = useRef<string | null>(null);

  // Sync student class on menu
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
    setIsAutoPlaying(false);
    setTrace(null);
    setFrameIndex(0);
    setSyntaxError(null);
    handledFrameRef.current = null;
  }, []);

  const loadMission = useCallback(
    (index: number, targetLevel: NiveauClasse = level) => {
      const list = getPythonMissionsForLevel(targetLevel);
      const m = list[index] ?? list[0];
      stopPlayback();
      setIsDryRunMode(false);
      setActiveIndex(index);
      setCode(m.starterCode);
      setShowHint(false);
    },
    [level, stopPlayback]
  );

  const initialSnapshot: TraceSnapshot = useMemo(
    () => ({
      stepIndex: 0,
      lineNumber: 0,
      sourceLine: '# Prêt',
      actionSummary: 'En attente',
      rover: { ...activeMission.start },
      dir: activeMission.startDir,
      battery: activeMission.startBattery,
      cellsCollected: [],
      turretsDisarmed: [],
      variables: {
        batterie: String(activeMission.startBattery),
        cellules: String(activeMission.energyCells.length),
        direction: activeMission.startDir,
        position: `(${activeMission.start.x}, ${activeMission.start.y})`,
      },
      prints: [],
      status: 'running',
      message: 'Écris ton script Python puis clique sur Exécuter ou Dry Run (Trace).',
    }),
    [activeMission]
  );

  const currentSnapshot = useMemo(() => {
    if (!trace || trace.length === 0) return initialSnapshot;
    const idx = Math.min(Math.max(0, frameIndex), trace.length - 1);
    return trace[idx];
  }, [trace, frameIndex, initialSnapshot]);

  // Handle sound effects & recording victory on frame transitions
  useEffect(() => {
    if (!trace || trace.length === 0) return;
    const snap = trace[frameIndex];
    if (!snap) return;

    const key = `${activeMission.id}:${trace.length}:${frameIndex}:${snap.status}`;
    if (handledFrameRef.current === key) return;
    handledFrameRef.current = key;

    if (snap.status === 'won') {
      playVictoryFx(muted);
      const usedPrint = snap.prints.length > 0;
      setMissionResults((prev) => {
        const prevRec = prev[activeMission.id];
        return {
          ...prev,
          [activeMission.id]: {
            won: true,
            batteryLeft: Math.max(prevRec?.batteryLeft ?? 0, snap.battery),
            usedPrint: Boolean(prevRec?.usedPrint || usedPrint),
          },
        };
      });
    } else if (
      snap.status === 'hit_wall' ||
      snap.status === 'hit_turret' ||
      snap.status === 'battery_empty' ||
      snap.status === 'error'
    ) {
      playSparkErrorFx(muted);
    } else if (snap.actionSummary.includes('desarmer() réussi')) {
      playMalwareClearedFx(muted);
    } else if (frameIndex > 0) {
      playPacketHopFx(muted);
    }
  }, [trace, frameIndex, activeMission.id, muted]);

  // Auto-playback timer (paused when in Dry Run mode)
  useEffect(() => {
    if (!isAutoPlaying || isDryRunMode || !trace || trace.length === 0) return;
    if (frameIndex >= trace.length - 1) {
      setIsAutoPlaying(false);
      return;
    }
    const id = window.setTimeout(() => {
      setFrameIndex((prev) => Math.min(prev + 1, trace.length - 1));
    }, 420);
    return () => window.clearTimeout(id);
  }, [isAutoPlaying, isDryRunMode, trace, frameIndex]);

  const handleRun = (dryRun: boolean) => {
    stopPlayback();
    setIsDryRunMode(dryRun);
    const res = runPythonMission(activeMission, code);
    if (!res.ok && res.error && res.snapshots.length === 0) {
      setSyntaxError(res.error);
      playSparkErrorFx(muted);
      return;
    }
    setSyntaxError(res.error ?? null);
    setTrace(res.snapshots);
    if (dryRun) {
      setFrameIndex(res.snapshots.length > 1 ? 1 : 0);
      setIsAutoPlaying(false);
      playSlotSuccessFx(muted);
    } else {
      setFrameIndex(0);
      setIsAutoPlaying(true);
    }
  };

  const handleStep = (delta: 1 | -1) => {
    if (!trace || trace.length === 0) {
      handleRun(true);
      return;
    }
    setIsAutoPlaying(false);
    setFrameIndex((prev) => Math.max(0, Math.min(trace.length - 1, prev + delta)));
  };

  const handleInsertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setCode((prev) => `${prev.replace(/\s*$/, '')}\n${snippet}\n`);
      return;
    }
    const start = el.selectionStart ?? code.length;
    const end = el.selectionEnd ?? code.length;
    const before = code.slice(0, start);
    const after = code.slice(end);
    const prefix = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
    const updated = `${before}${prefix}${snippet}${after}`;
    setCode(updated);
    window.setTimeout(() => {
      el.focus();
      const pos = start + prefix.length + snippet.length;
      el.setSelectionRange(pos, pos);
    }, 0);
  };

  const handleEditorKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const updated = `${code.slice(0, start)}    ${code.slice(end)}`;
      setCode(updated);
      window.setTimeout(() => {
        el.setSelectionRange(start + 4, start + 4);
      }, 0);
    }
  };

  const handleStartLevel = (targetLevel: NiveauClasse = level) => {
    setLevel(targetLevel);
    setMissionResults({});
    setFinalSummary(null);
    setElapsedSec(0);
    loadMission(0, targetLevel);
    setPhase('playing');
  };

  const finishArena = async () => {
    const scoreRes = computeGame4FinalScore({
      results: missions.map((m) => {
        const r = missionResults[m.id];
        return {
          won: Boolean(r?.won),
          batteryLeft: r?.batteryLeft ?? 0,
          usedPrint: Boolean(r?.usedPrint),
        };
      }),
      totalMissions: missions.length,
    });

    const difficulty = LEVEL_TO_DIFFICULTY[level];
    const earnedGameXp = computeGameRoundXpAward({
      categoryId: 'python',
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
    const attemptKey = `python-${level}-${difficulty}-${Date.now()}-${roundCounterRef.current}`;
    const effectiveUid =
      firebaseUserUid && isRealFirebaseAuthUid(firebaseUserUid, student.id)
        ? firebaseUserUid
        : isRealFirebaseAuthUid(student.firebaseUid, student.id)
        ? student.firebaseUid
        : undefined;

    const details: GameAttemptDetail[] = missions.map((m) => {
      const r = missionResults[m.id];
      return {
        activityId: m.id,
        title: `${m.order}. ${m.title}`,
        correct: Boolean(r?.won),
        explanation: r?.won
          ? `Sortie atteinte avec ${r.batteryLeft} batterie restante${r.usedPrint ? ' et journal f-string.' : '.'}`
          : 'Mission non terminée sur cette manche.',
        feedbackSummary: r?.won ? 'Réussi' : 'À reprendre',
      };
    });

    const record: GameResultRecord = {
      id: attemptKey,
      studentId: student.id,
      studentUid: effectiveUid,
      categoryId: 'python',
      level,
      difficulty,
      score: scoreRes.score,
      correctCount: scoreRes.wonCount,
      wrongCount: missions.length - scoreRes.wonCount,
      total: missions.length,
      percent: scoreRes.percent,
      stars: scoreRes.stars,
      durationSeconds: elapsedSec,
      encouragement:
        scoreRes.percent >= 88
          ? 'Pilotage Python remarquable !'
          : scoreRes.percent >= 60
          ? 'Bonne maîtrise des boucles et capteurs !'
          : 'Utilise le mode Dry Run pour suivre chaque variable pas à pas.',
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

  // Code lines for synchronized line numbers + active trace highlight
  const codeLines = useMemo(() => code.replace(/\r\n/g, '\n').split('\n'), [code]);
  const activeLineNumber =
    syntaxError && !trace ? syntaxError.lineNumber : currentSnapshot.lineNumber;

  // SVG Arena geometry
  const cellSize = 72;
  const pad = 16;
  const svgW = activeMission.cols * cellSize + pad * 2;
  const svgH = activeMission.rows * cellSize + pad * 2;

  const isCurrentMissionWon =
    Boolean(missionResults[activeMission.id]?.won) || currentSnapshot.status === 'won';
  const isLastMission = activeIndex >= missions.length - 1;
  const nextLevel: NiveauClasse | null =
    level === '1APIC' ? '2APIC' : level === '2APIC' ? '3APIC' : null;

  const batteryMax = Math.max(
    activeMission.startBattery + activeMission.energyCells.length * activeMission.cellBatteryBonus,
    currentSnapshot.battery
  );
  const batteryPct = Math.max(0, Math.min(100, Math.round((currentSnapshot.battery / batteryMax) * 100)));

  const statusToneClass = syntaxError
    ? 'bg-rose-50 border-rose-200 text-rose-900'
    : currentSnapshot.status === 'won'
    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
    : currentSnapshot.status === 'hit_wall' ||
      currentSnapshot.status === 'hit_turret' ||
      currentSnapshot.status === 'battery_empty' ||
      currentSnapshot.status === 'error'
    ? 'bg-rose-50 border-rose-200 text-rose-900'
    : isDryRunMode
    ? 'bg-sky-50 border-sky-200 text-sky-950'
    : 'bg-slate-50 border-slate-200 text-slate-800';

  return (
    <div className="space-y-5 animate-card-enter" data-testid="game4-view">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToGames}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#306998] hover:bg-sky-50 text-slate-700 hover:text-[#306998] text-sm font-bold transition-colors whitespace-nowrap shrink-0"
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
            aria-label="Choisir le niveau Python"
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
                  data-testid={`game4-level-${lvl}`}
                  onClick={() => {
                    if (phase === 'playing') {
                      handleStartLevel(lvl);
                    } else {
                      setLevel(lvl);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#306998] text-[#FFD43B] shadow-xs'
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
          <div className="bg-gradient-to-br from-[#1E3A5F] via-[#306998] to-[#0F172A] text-white p-6 sm:p-10">
            <div className="max-w-3xl space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#FFD43B]">
                <Terminal className="w-4 h-4" aria-hidden="true" />
                <span>Jeu 4 · Arène tactique pilotée en Python</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight text-balance">
                Défis Python : Rover &amp; Tourelles
              </h1>
              <p className="text-sm sm:text-base text-sky-100 leading-relaxed max-w-2xl">
                Écris de courts scripts Python (variables, f-strings, conditions, boucles{' '}
                <code className="text-[#FFD43B] font-mono">for/while</code> et listes) pour collecter
                les cellules d&apos;énergie, désarmer les tourelles et atteindre le sas de sortie.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-testid="game4-start-btn"
                  onClick={() => handleStartLevel(level)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFD43B] hover:bg-amber-300 text-[#0F172A] font-extrabold text-sm sm:text-base shadow-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Démarrer l&apos;arène ({level})</span>
                </button>
                <span className="text-xs font-semibold text-sky-200">
                  {missions.length} missions tactiques · Séparé des notes /20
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
                        ? 'border-[#306998] bg-sky-50/70 ring-1 ring-[#306998]'
                        : 'border-slate-200 bg-white hover:border-sky-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-display font-extrabold text-base text-[#112A5C]">
                        {lvl}
                      </span>
                      <span className="text-xs font-bold text-[#306998]">2 missions</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{LEVEL_BRIEF[lvl]}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-[#112A5C]">Bac à sable Python sécurisé</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Exécution déterministe dans le navigateur avec garde-fou anti-boucle ({MAX_PY_STEPS}{' '}
                  étapes max).
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-[#112A5C]">Erreurs traduites en français</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Messages clairs avec numéro de ligne : deux-points manquants, indentation, « == »
                  ou variable inconnue.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-[#112A5C]">Mode Dry Run &amp; variables</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Trace chaque ligne exécutée pas à pas et inspecte l&apos;état des variables en
                  direct.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ========================= PLAYING ========================= */}
      {phase === 'playing' && (
        <div className="space-y-4">
          {/* Mission selector & telemetry bar */}
          <section className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {missions.map((m, idx) => {
                const active = idx === activeIndex;
                const won = Boolean(missionResults[m.id]?.won);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => loadMission(idx)}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#306998] text-white border-[#306998]'
                        : won
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {won && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    <span>
                      {m.order}. {m.title}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Battery gauge */}
              <div className="flex items-center gap-2">
                <BatteryCharging
                  className={`w-4 h-4 shrink-0 ${
                    currentSnapshot.battery <= 1 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                  aria-hidden="true"
                />
                <div className="w-24 h-2.5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      currentSnapshot.battery <= 1
                        ? 'bg-rose-500'
                        : currentSnapshot.battery <= 3
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${batteryPct}%` }}
                  />
                </div>
                <span className="text-xs font-extrabold tabular-nums text-slate-800">
                  {currentSnapshot.battery}
                </span>
              </div>

              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 tabular-nums">
                <Zap className="w-3.5 h-3.5 text-cyan-600" aria-hidden="true" />
                {currentSnapshot.cellsCollected.length}/{activeMission.energyCells.length}
              </span>

              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 tabular-nums">
                <Crosshair className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                {currentSnapshot.turretsDisarmed.length}/{activeMission.turrets.length}
              </span>

              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700 tabular-nums px-2.5 py-1.5 rounded-xl bg-slate-100 shrink-0">
                <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                {formatTimer(elapsedSec)}
              </span>
            </div>
          </section>

          {/* Main split-screen: Tactical Arena (left) + Python Editor & Inspector (right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* LEFT: Tactical Arena SVG + Console */}
            <section className="lg:col-span-6 rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3.5">
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-[#306998] uppercase tracking-wider">
                  {level} · {activeMission.conceptLabel}
                </p>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#112A5C]">
                  {activeMission.order}. {activeMission.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-snug">
                  {activeMission.objective}
                </p>
              </div>

              {/* SVG Tactical Arena */}
              <div className="rounded-2xl bg-[#0F172A] border border-slate-800 p-2 sm:p-3 overflow-hidden">
                <svg
                  data-testid="game4-arena"
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-auto max-h-[360px] mx-auto block select-none"
                  role="img"
                  aria-label={`Arène tactique Python : ${activeMission.title}`}
                >
                  {/* Grid Deck */}
                  {Array.from({ length: activeMission.rows }).map((_, r) =>
                    Array.from({ length: activeMission.cols }).map((__, c) => {
                      const isWall = activeMission.walls.some((w) => w.x === c && w.y === r);
                      const isGoal = activeMission.goal.x === c && activeMission.goal.y === r;
                      const tx = pad + c * cellSize;
                      const ty = pad + r * cellSize;

                      return (
                        <g key={`${c}-${r}`}>
                          <rect
                            x={tx + 2}
                            y={ty + 2}
                            width={cellSize - 4}
                            height={cellSize - 4}
                            rx={10}
                            fill={
                              isWall
                                ? '#334155'
                                : isGoal
                                ? '#064E3B'
                                : (r + c) % 2 === 0
                                ? '#1E293B'
                                : '#162033'
                            }
                            stroke={isGoal ? '#10B981' : isWall ? '#475569' : '#334155'}
                            strokeWidth={isGoal ? 2.5 : 1}
                          />

                          {/* Wall armor cross */}
                          {isWall && (
                            <path
                              d={`M ${tx + 14} ${ty + 14} L ${tx + cellSize - 14} ${ty + cellSize - 14} M ${tx + cellSize - 14} ${ty + 14} L ${tx + 14} ${ty + cellSize - 14}`}
                              stroke="#1E293B"
                              strokeWidth={3}
                              strokeLinecap="round"
                            />
                          )}

                          {/* Exit airlock marker */}
                          {isGoal && (
                            <g transform={`translate(${tx + cellSize / 2}, ${ty + cellSize / 2})`}>
                              <circle r={18} fill="none" stroke="#34D399" strokeWidth={2} strokeDasharray="5 3" />
                              <text
                                x={0}
                                y={4}
                                textAnchor="middle"
                                fontSize="10"
                                fontWeight="800"
                                fill="#A7F3D0"
                              >
                                EXIT
                              </text>
                            </g>
                          )}

                          {!isWall && (
                            <text
                              x={tx + 8}
                              y={ty + cellSize - 7}
                              fontSize="9"
                              fill="#64748B"
                              fontFamily="monospace"
                            >
                              {c},{r}
                            </text>
                          )}
                        </g>
                      );
                    })
                  )}

                  {/* Energy Cells */}
                  {activeMission.energyCells.map((cell) => {
                    const collected = currentSnapshot.cellsCollected.some(
                      (c) => c.x === cell.x && c.y === cell.y
                    );
                    if (collected) return null;
                    const cx = pad + cell.x * cellSize + cellSize / 2;
                    const cy = pad + cell.y * cellSize + cellSize / 2;
                    return (
                      <g key={`cell-${cell.x}-${cell.y}`} transform={`translate(${cx}, ${cy})`}>
                        <rect
                          x={-11}
                          y={-15}
                          width={22}
                          height={30}
                          rx={5}
                          fill="#0891B2"
                          stroke="#67E8F9"
                          strokeWidth={2}
                        />
                        <rect x={-5} y={-19} width={10} height={4} rx={1.5} fill="#67E8F9" />
                        <polygon points="1,-8 -5,1 0,1 -1,9 5,-1 0,-1" fill="#FEF08A" />
                      </g>
                    );
                  })}

                  {/* Turrets */}
                  {activeMission.turrets.map((t) => {
                    const disarmed = currentSnapshot.turretsDisarmed.some(
                      (d) => d.x === t.x && d.y === t.y
                    );
                    const cx = pad + t.x * cellSize + cellSize / 2;
                    const cy = pad + t.y * cellSize + cellSize / 2;
                    return (
                      <g key={`turret-${t.x}-${t.y}`} transform={`translate(${cx}, ${cy})`}>
                        <circle
                          r={18}
                          fill={disarmed ? '#065F46' : '#7F1D1D'}
                          stroke={disarmed ? '#34D399' : '#FB7185'}
                          strokeWidth={2.5}
                        />
                        {disarmed ? (
                          <path
                            d="M -7 0 L -2 5 L 8 -6"
                            stroke="#A7F3D0"
                            strokeWidth={3}
                            fill="none"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        ) : (
                          <>
                            <circle r={6} fill="#F43F5E" />
                            <line x1={-16} y1={0} x2={-8} y2={0} stroke="#FECDD3" strokeWidth={3} />
                            <line x1={8} y1={0} x2={16} y2={0} stroke="#FECDD3" strokeWidth={3} />
                            <line x1={0} y1={-16} x2={0} y2={-8} stroke="#FECDD3" strokeWidth={3} />
                            <line x1={0} y1={8} x2={0} y2={16} stroke="#FECDD3" strokeWidth={3} />
                          </>
                        )}
                      </g>
                    );
                  })}

                  {/* Tactical Rover / Drone */}
                  <g
                    style={{
                      transform: `translate(${
                        pad + currentSnapshot.rover.x * cellSize + cellSize / 2
                      }px, ${
                        pad + currentSnapshot.rover.y * cellSize + cellSize / 2
                      }px) rotate(${DIR_ROTATION_DEG[currentSnapshot.dir]}deg)`,
                      transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    {/* Headlamp cone */}
                    <polygon points="16,-6 32,-16 32,16 16,6" fill="#FFD43B" opacity={0.18} />
                    {/* Treads */}
                    <rect x={-16} y={-20} width={32} height={7} rx={3} fill="#475569" />
                    <rect x={-16} y={13} width={32} height={7} rx={3} fill="#475569" />
                    {/* Chassis */}
                    <rect
                      x={-16}
                      y={-13}
                      width={32}
                      height={26}
                      rx={7}
                      fill="#306998"
                      stroke="#FFD43B"
                      strokeWidth={2.5}
                    />
                    {/* Directional sensor visor */}
                    <rect x={4} y={-7} width={9} height={14} rx={3} fill="#FFD43B" />
                    <circle cx={-5} cy={0} r={4} fill="#38BDF8" />
                  </g>
                </svg>
              </div>

              {/* Status / French Error Message Banner */}
              <div
                role="status"
                data-testid="game4-status-msg"
                className={`rounded-2xl border px-4 py-3 flex items-start justify-between gap-2 text-xs sm:text-sm font-semibold ${statusToneClass}`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  {syntaxError ? (
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  ) : currentSnapshot.status === 'won' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : currentSnapshot.status === 'hit_wall' ||
                    currentSnapshot.status === 'hit_turret' ||
                    currentSnapshot.status === 'battery_empty' ||
                    currentSnapshot.status === 'error' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#306998] shrink-0 mt-0.5" />
                  )}
                  <span className="leading-snug">
                    {syntaxError ? syntaxError.message : currentSnapshot.message}
                  </span>
                </div>
                {trace && (
                  <span className="text-[11px] font-bold tabular-nums opacity-75 whitespace-nowrap shrink-0">
                    {frameIndex}/{trace.length - 1}
                  </span>
                )}
              </div>

              {/* Console Output (print / f-strings) */}
              <div className="rounded-2xl bg-slate-900 text-slate-100 p-3 font-mono text-xs space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-sans font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                    Sortie console (print)
                  </span>
                  <span>{currentSnapshot.prints.length} ligne(s)</span>
                </div>
                {currentSnapshot.prints.length === 0 ? (
                  <p className="text-slate-500 italic">Aucun message affiché pour le moment.</p>
                ) : (
                  currentSnapshot.prints.map((line, i) => (
                    <p key={i} className="text-emerald-300">
                      &gt; {line}
                    </p>
                  ))
                )}
              </div>

              {/* Hint / Example / Next Mission */}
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
                    data-testid="game4-load-solution-btn"
                    onClick={() => {
                      stopPlayback();
                      setCode(activeMission.solution);
                      playSlotSuccessFx(muted);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Charger l&apos;exemple</span>
                  </button>
                </div>

                {isCurrentMissionWon && (
                  <button
                    type="button"
                    data-testid="game4-next-btn"
                    onClick={() => {
                      if (isLastMission) {
                        void finishArena();
                      } else {
                        loadMission(activeIndex + 1);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{isLastMission ? 'Voir mes résultats' : 'Mission suivante'}</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                  </button>
                )}
              </div>

              {showHint && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950 font-medium leading-relaxed">
                  <strong>Indice :</strong> {activeMission.hint}
                </div>
              )}
            </section>

            {/* RIGHT: Python Editor + Variable State Inspector + Dry Run Trace */}
            <aside className="lg:col-span-6 space-y-4">
              <section className="rounded-3xl bg-white border border-slate-200 p-4 space-y-3">
                {/* Action Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="game4-run-btn"
                      onClick={() => handleRun(false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
                    >
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>Exécuter</span>
                    </button>

                    <button
                      type="button"
                      data-testid="game4-dryrun-btn"
                      onClick={() => handleRun(true)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors whitespace-nowrap shrink-0 ${
                        isDryRunMode
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200'
                      }`}
                    >
                      <StepForward className="w-4 h-4" aria-hidden="true" />
                      <span>Dry Run</span>
                    </button>

                    {trace && (
                      <>
                        <button
                          type="button"
                          data-testid="game4-step-btn"
                          disabled={frameIndex >= trace.length - 1}
                          onClick={() => handleStep(1)}
                          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#306998] hover:bg-[#255278] disabled:bg-slate-300 text-white text-xs font-bold whitespace-nowrap shrink-0"
                        >
                          <span>+1</span>
                        </button>
                        <button
                          type="button"
                          onClick={stopPlayback}
                          aria-label="Arrêter et réinitialiser"
                          className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 border border-slate-200 shrink-0"
                        >
                          <Square className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      stopPlayback();
                      setCode(activeMission.starterCode);
                    }}
                    title="Réinitialiser le code"
                    aria-label="Réinitialiser le code"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden xl:inline">Réinitialiser</span>
                  </button>
                </div>

                {/* Quick command snippets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeMission.snippets.map((sn) => (
                    <button
                      key={sn.label}
                      type="button"
                      onClick={() => handleInsertSnippet(sn.code)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 hover:text-[#306998] border border-slate-200 text-[11px] font-mono font-semibold text-slate-700 transition-colors"
                    >
                      + {sn.label}
                    </button>
                  ))}
                </div>

                {/* Monospace Python Editor with synchronized line numbers */}
                <div className="rounded-2xl overflow-hidden border border-slate-300 bg-[#0F172A] flex font-mono text-xs sm:text-sm leading-6">
                  <div
                    aria-hidden="true"
                    className="bg-slate-900 border-r border-slate-800 py-3 px-2.5 text-right select-none text-slate-500 min-w-[2.4rem]"
                  >
                    {codeLines.map((_, idx) => {
                      const ln = idx + 1;
                      const isActive = activeLineNumber === ln;
                      return (
                        <div
                          key={ln}
                          className={
                            isActive
                              ? syntaxError && !trace
                                ? 'text-rose-400 font-bold'
                                : 'text-[#FFD43B] font-bold'
                              : ''
                          }
                        >
                          {ln}
                        </div>
                      );
                    })}
                  </div>
                  <textarea
                    ref={textareaRef}
                    data-testid="game4-editor"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
                      if (syntaxError) setSyntaxError(null);
                    }}
                    onKeyDown={handleEditorKeyDown}
                    spellCheck={false}
                    rows={Math.max(9, Math.min(15, codeLines.length + 1))}
                    aria-label="Éditeur de script Python"
                    wrap="off"
                    className="flex-1 min-w-0 bg-transparent text-sky-100 p-3 outline-none resize-y leading-6 whitespace-pre overflow-x-auto selection:bg-sky-600/50"
                  />
                </div>
              </section>

              {/* Inline Variable State Inspector */}
              <section
                data-testid="game4-var-inspector"
                className="rounded-3xl bg-white border border-slate-200 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold text-[#112A5C]">
                    Inspecteur de variables (en direct)
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Ligne active : {activeLineNumber > 0 ? activeLineNumber : '—'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(currentSnapshot.variables).map(([name, value]) => (
                    <div
                      key={name}
                      className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 min-w-0"
                    >
                      <p className="text-[10px] font-mono font-bold text-[#306998] truncate">
                        {name}
                      </p>
                      <p className="text-xs font-mono font-extrabold text-slate-900 truncate tabular-nums">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Dry Run Trace Log */}
              {isDryRunMode && trace && trace.length > 0 && (
                <section
                  data-testid="game4-trace-log"
                  className="rounded-3xl bg-white border border-sky-200 p-4 space-y-2"
                >
                  <h3 className="font-display text-sm font-extrabold text-[#112A5C]">
                    Trace Dry Run (clique sur une étape pour inspecter)
                  </h3>
                  <ol className="max-h-[190px] overflow-y-auto space-y-1 pr-1">
                    {trace.map((step, i) => {
                      const active = i === frameIndex;
                      return (
                        <li key={i}>
                          <button
                            type="button"
                            onClick={() => setFrameIndex(i)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg font-mono text-[11px] flex items-center justify-between gap-2 transition-colors ${
                              active
                                ? 'bg-sky-600 text-white font-bold'
                                : 'bg-slate-50 hover:bg-sky-50 text-slate-700'
                            }`}
                          >
                            <span className="truncate">
                              <span className="opacity-70 mr-1.5">L{step.lineNumber}</span>
                              {step.actionSummary}
                            </span>
                            <span className="tabular-nums shrink-0 opacity-80">
                              ⚡{step.battery}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* ========================= SUMMARY ========================= */}
      {phase === 'summary' && finalSummary && (
        <section
          data-testid="game4-summary"
          className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 text-center space-y-5 max-w-2xl mx-auto"
        >
          <div className="w-16 h-16 rounded-2xl bg-sky-100 border border-sky-200 text-[#306998] flex items-center justify-center mx-auto">
            <Trophy className="w-8 h-8" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#112A5C]">
              Arène Python terminée ({level})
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
              <p className="text-[11px] font-bold text-slate-500">Missions</p>
              <p className="font-display text-xl font-extrabold text-emerald-700 tabular-nums">
                {finalSummary.wonCount}/{missions.length}
              </p>
            </div>
            <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3">
              <p className="text-[11px] font-bold text-[#306998]">XP Jeu</p>
              <p className="font-display text-xl font-extrabold text-[#306998] tabular-nums">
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
              data-testid="game4-restart-btn"
              onClick={() => handleStartLevel(level)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#306998] hover:bg-[#255278] text-white text-sm font-extrabold transition-colors whitespace-nowrap shrink-0"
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
