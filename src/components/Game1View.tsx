import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Globe,
  Play,
  RotateCcw,
  ShieldCheck,
  Star,
  Thermometer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameAttemptDetail, GameResultRecord, NiveauClasse, School, Student } from '../types';
import {
  HARDWARE_PARTS,
  computeGame1FinalScore,
  type Game1Phase,
  type HardwarePartId,
  type SlotAttemptEvaluation,
} from '../utils/game1Logic';
import { playVictoryFx } from '../utils/game1Audio';
import { computeGameRoundXpAward } from '../utils/gamesCardsConfig';
import { isRealFirebaseAuthUid } from '../utils/xpLogic';
import { GAME_LEVELS } from '../utils/gamesSessionLogic';
import { Game1HardwareBench } from './Game1HardwareBench';
import { Game1NetworkLab } from './Game1NetworkLab';

interface Game1ViewProps {
  student: Student | null;
  school?: School | null;
  firebaseUserUid?: string | null;
  onRecordGameResult?: (
    record: GameResultRecord
  ) => Promise<{ ok: boolean; savedToFirestore: boolean; error?: string }>;
  onBackToGames: () => void;
  onBackHome: () => void;
}

interface NetworkOutcome {
  routeLatencyMs: number;
  optimalLatencyMs: number;
  correctMatches: number;
  totalMatches: number;
  malwareCleared: number;
  totalMalware: number;
}

const LEVEL_BRIEF: Record<NiveauClasse, { label: string; focus: string }> = {
  '1APIC': {
    label: '1APIC',
    focus: 'Composants essentiels, système d’exploitation et réseau local simple (LAN).',
  },
  '2APIC': {
    label: '2APIC',
    focus: 'Stockage NVMe, périphériques, topologie étoile et passerelle fibre optique.',
  },
  '3APIC': {
    label: '3APIC',
    focus: 'Dépannage thermique, ordre d’alimentation, protocoles et optimisation de latence.',
  },
};

const LEVEL_TO_DIFFICULTY: Record<NiveauClasse, 'facile' | 'moyen' | 'difficile'> = {
  '1APIC': 'facile',
  '2APIC': 'moyen',
  '3APIC': 'difficile',
};

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Game1View({
  student,
  school,
  firebaseUserUid,
  onRecordGameResult,
  onBackToGames,
  onBackHome,
}: Game1ViewProps) {
  const [phase, setPhase] = useState<Game1Phase>('menu');
  const [level, setLevel] = useState<NiveauClasse>(() => student?.classe ?? '1APIC');
  const [muted, setMuted] = useState(false);

  // Core live simulation metrics
  const [stability, setStability] = useState(100);
  const [temperatureC, setTemperatureC] = useState(38);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Phase A state
  const [installedParts, setInstalledParts] = useState<HardwarePartId[]>([]);
  const [hardwareMistakes, setHardwareMistakes] = useState(0);
  const [mistakeNotes, setMistakeNotes] = useState<GameAttemptDetail[]>([]);

  // Phase B outcome + summary state
  const [networkOutcome, setNetworkOutcome] = useState<NetworkOutcome | null>(null);
  const [finalSummary, setFinalSummary] = useState<{
    score: number;
    percent: number;
    stars: 1 | 2 | 3;
    earnedGameXp: number;
    savedState: 'idle' | 'saving' | 'saved' | 'local' | 'guest';
  } | null>(null);
  const roundCounterRef = useRef(0);

  // Sync default level once student connects
  useEffect(() => {
    if (phase === 'menu' && student?.classe && GAME_LEVELS.includes(student.classe)) {
      setLevel(student.classe);
    }
  }, [student?.id, student?.classe, phase]);

  // Run mission stopwatch during active play
  useEffect(() => {
    if (phase !== 'hardware' && phase !== 'network') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Trigger Game Over immediately if stability hits 0
  useEffect(() => {
    if ((phase === 'hardware' || phase === 'network') && stability <= 0) {
      setStability(0);
      setPhase('gameover');
    }
  }, [phase, stability]);

  const resetRunState = useCallback(() => {
    setStability(100);
    setTemperatureC(38);
    setElapsedSec(0);
    setInstalledParts([]);
    setHardwareMistakes(0);
    setMistakeNotes([]);
    setNetworkOutcome(null);
    setFinalSummary(null);
  }, []);

  const handleStartMission = () => {
    roundCounterRef.current += 1;
    resetRunState();
    setPhase('hardware');
  };

  const handleChangeLevel = (nextLevel: NiveauClasse) => {
    setLevel(nextLevel);
    if (phase !== 'menu') {
      roundCounterRef.current += 1;
      resetRunState();
      setPhase('hardware');
    }
  };

  const handleInstallPart = useCallback(
    (partId: HardwarePartId, tempDelta: number, stabilityDelta: number) => {
      setInstalledParts((prev) => (prev.includes(partId) ? prev : [...prev, partId]));
      setTemperatureC((prev) => Math.max(30, Math.min(98, prev + tempDelta)));
      setStability((prev) => Math.max(0, Math.min(100, prev + stabilityDelta)));
    },
    []
  );

  const handleHardwareMistake = useCallback((evalRes: SlotAttemptEvaluation) => {
    setHardwareMistakes((prev) => prev + 1);
    setTemperatureC((prev) => Math.max(30, Math.min(98, prev + evalRes.tempDelta)));
    setStability((prev) => Math.max(0, Math.min(100, prev + evalRes.stabilityDelta)));
    setMistakeNotes((prev) => [
      ...prev.slice(-4),
      {
        activityId: `hw-${evalRes.partId}-${evalRes.slotId}`,
        title: `${evalRes.partId.toUpperCase()} → ${evalRes.slotId.toUpperCase()}`,
        correct: false,
        explanation: evalRes.diagnostic,
        feedbackSummary: evalRes.title,
      },
    ]);
  }, []);

  // Stable callback so malware drain interval inside Game1NetworkLab never resets on rerender
  const handleDrainStability = useCallback((delta: number) => {
    setStability((prev) => Math.max(0, Math.min(100, prev + delta)));
  }, []);

  const handleCompleteNetwork = useCallback(
    async (outcome: NetworkOutcome) => {
      playVictoryFx(muted);
      setNetworkOutcome(outcome);

      const scoreRes = computeGame1FinalScore({
        hardwareMistakes,
        routeLatencyMs: outcome.routeLatencyMs,
        optimalLatencyMs: outcome.optimalLatencyMs,
        correctMatches: outcome.correctMatches,
        totalMatches: outcome.totalMatches,
        malwareCleared: outcome.malwareCleared,
        totalMalware: outcome.totalMalware,
        stabilityPercent: stability,
      });

      const difficulty = LEVEL_TO_DIFFICULTY[level];
      const earnedGameXp = computeGameRoundXpAward({
        categoryId: 'culture',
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

      const completedAt = new Date().toISOString();
      const attemptKey = `game1_culture_${level}_${Date.now()}_${roundCounterRef.current}`;
      const correctCount =
        HARDWARE_PARTS.length + outcome.correctMatches + outcome.malwareCleared;
      const wrongCount = hardwareMistakes;
      const total = correctCount + wrongCount;

      const details: GameAttemptDetail[] = [
        {
          activityId: 'game1-hw-bench',
          title: 'Phase A · Assemblage PC 2.5D',
          correct: hardwareMistakes === 0,
          explanation:
            hardwareMistakes === 0
              ? 'Assemblage parfait sans étincelle ni surchauffe.'
              : `${hardwareMistakes} erreur(s) de compatibilité détectée(s) pendant le montage.`,
          feedbackSummary: `${HARDWARE_PARTS.length}/5 composants installés`,
        },
        {
          activityId: 'game1-net-route',
          title: 'Phase B · Routage LAN/WAN',
          correct: outcome.routeLatencyMs <= outcome.optimalLatencyMs,
          explanation: `Latence obtenue : ${outcome.routeLatencyMs} ms (optimal : ${outcome.optimalLatencyMs} ms).`,
          feedbackSummary: `${outcome.routeLatencyMs} ms`,
        },
        {
          activityId: 'game1-net-proto',
          title: 'Phase B · DHCP / DNS / IP & Sécurité',
          correct:
            outcome.correctMatches === outcome.totalMatches &&
            outcome.malwareCleared === outcome.totalMalware,
          explanation: `${outcome.correctMatches}/${outcome.totalMatches} protocoles associés · ${outcome.malwareCleared}/${outcome.totalMalware} menaces neutralisées.`,
          feedbackSummary: 'Défense réseau validée',
        },
        ...mistakeNotes,
      ];

      const record: GameResultRecord = {
        id: attemptKey,
        studentId: student.id,
        studentUid: effectiveUid,
        categoryId: 'culture',
        level,
        difficulty,
        score: scoreRes.score,
        correctCount,
        wrongCount,
        total,
        percent: scoreRes.percent,
        stars: scoreRes.stars,
        durationSeconds: elapsedSec,
        encouragement:
          scoreRes.stars === 3
            ? 'Excellent travail d’ingénieur informatique !'
            : scoreRes.stars === 2
            ? 'Très bonne mission ! Réessaie pour atteindre 3 étoiles.'
            : 'Bien joué ! Surveille la compatibilité et la latence pour progresser.',
        details,
        attemptKey,
        completedAt,
        gameXpEarned: earnedGameXp,
      };

      try {
        const res = await onRecordGameResult(record);
        setFinalSummary((cur) =>
          cur
            ? {
                ...cur,
                savedState: res.savedToFirestore ? 'saved' : 'local',
              }
            : cur
        );
      } catch {
        setFinalSummary((cur) => (cur ? { ...cur, savedState: 'local' } : cur));
      }
    },
    [
      muted,
      hardwareMistakes,
      stability,
      level,
      school?.gameUnlockThresholds,
      student,
      onRecordGameResult,
      firebaseUserUid,
      mistakeNotes,
      elapsedSec,
    ]
  );

  const nextLevel: NiveauClasse | null =
    level === '1APIC' ? '2APIC' : level === '2APIC' ? '3APIC' : null;

  return (
    <div className="space-y-5 animate-card-enter" data-testid="game1-view">
      {/* Top navigation bar (never calls signOut) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            data-testid="game1-back-games-btn"
            onClick={onBackToGames}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-sm font-bold transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            <span>Retour aux jeux</span>
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="hidden sm:inline-flex items-center px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-blue-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            Accueil
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Niveau du jeu"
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
                  data-testid={`game1-level-${lvl}`}
                  onClick={() => handleChangeLevel(lvl)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#112A5C] text-white'
                      : 'text-slate-700 hover:text-blue-700 hover:bg-white/70'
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
            className="w-10 h-10 rounded-xl bg-white border border-slate-200 hover:border-blue-300 text-slate-700 flex items-center justify-center shrink-0 transition-colors"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-500" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-blue-600" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Live HUD strip during active gameplay */}
      {(phase === 'hardware' || phase === 'network') && (
        <section
          aria-label="Indicateurs de mission"
          className="rounded-2xl bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-extrabold text-[#112A5C] whitespace-nowrap">
              {phase === 'hardware' ? 'Étape 1/2 · Matériel' : 'Étape 2/2 · Réseau & OS'}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-xs font-bold text-slate-600 whitespace-nowrap">{level}</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-bold tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <Clock className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>{formatTimer(elapsedSec)}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <Thermometer
                className={`w-4 h-4 ${temperatureC >= 70 ? 'text-rose-600' : 'text-sky-600'}`}
                aria-hidden="true"
              />
              <span className={temperatureC >= 70 ? 'text-rose-700' : ''}>{temperatureC} °C</span>
            </span>

            <div className="flex items-center gap-2 min-w-[145px]">
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${
                  stability <= 35 ? 'text-rose-600' : 'text-emerald-600'
                }`}
                aria-hidden="true"
              />
              <div className="flex-1 h-2 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    stability <= 35
                      ? 'bg-rose-600'
                      : stability <= 65
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                  }`}
                  style={{ width: `${stability}%` }}
                />
              </div>
              <span
                data-testid="game1-stability-value"
                className={`font-extrabold ${stability <= 35 ? 'text-rose-700' : 'text-slate-800'}`}
              >
                {stability}%
              </span>
            </div>
          </div>
        </section>
      )}

      {/* MENU SCREEN */}
      {phase === 'menu' && (
        <section className="rounded-3xl overflow-hidden bg-gradient-to-br from-[#0B2336] via-[#113158] to-[#0E4A5A] text-white p-6 sm:p-10 space-y-8">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs sm:text-sm font-bold text-sky-300">
              Jeu 1 · Culture informatique · Niveau {level}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight text-balance">
              Atelier PC 2.5D &amp; Routage Réseau
            </h1>
            <p className="text-sm sm:text-base text-sky-100/90 leading-relaxed">
              Assemble un ordinateur pièce par pièce sur une carte mère isométrique, puis configure
              et sécurise le réseau avant que la barre de stabilité n&apos;atteigne 0%.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sky-200 font-extrabold text-sm">
                <Cpu className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Phase A · Hardware Bench</span>
              </div>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                Glisse ou touche <strong>PSU, CPU, RAM, SSD, GPU</strong> vers leur emplacement exact.
                Une mauvaise broche déclenche une étincelle et un diagnostic précis.
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-200 font-extrabold text-sm">
                <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Phase B · OS &amp; Network Lab</span>
              </div>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                Achemine le paquet à latence minimale, associe <strong>DHCP / DNS / IP</strong> et
                neutralise les popups malveillants à temps.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/15">
            <p className="text-xs sm:text-sm text-sky-100">
              <strong>Programme {LEVEL_BRIEF[level].label} :</strong> {LEVEL_BRIEF[level].focus}
            </p>

            <button
              type="button"
              data-testid="game1-start-btn"
              onClick={handleStartMission}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm sm:text-base transition-all shadow-sm whitespace-nowrap shrink-0 min-h-[48px]"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Démarrer la mission</span>
            </button>
          </div>
        </section>
      )}

      {/* PHASE A: HARDWARE BENCH */}
      {phase === 'hardware' && (
        <section className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6">
          <Game1HardwareBench
            level={level}
            muted={muted}
            temperatureC={temperatureC}
            stability={stability}
            installedParts={installedParts}
            onInstallPart={handleInstallPart}
            onMistake={handleHardwareMistake}
            onProceedToNetwork={() => setPhase('network')}
          />
        </section>
      )}

      {/* PHASE B: OS & NETWORK LAB */}
      {phase === 'network' && (
        <section className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6">
          <Game1NetworkLab
            level={level}
            muted={muted}
            stability={stability}
            onDrainStability={handleDrainStability}
            onComplete={handleCompleteNetwork}
          />
        </section>
      )}

      {/* VICTORY SUMMARY SCREEN */}
      {phase === 'summary' && finalSummary && (
        <section
          data-testid="game1-summary"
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
              Mission Culture informatique terminée !
            </h2>
            <p className="text-sm text-slate-600">
              Score final :{' '}
              <strong className="text-[#112A5C] tabular-nums">{finalSummary.percent}%</strong> ·
              Temps : <strong className="tabular-nums">{formatTimer(elapsedSec)}</strong> · Niveau{' '}
              <strong>{level}</strong>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-start">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
              <p className="text-xs text-slate-500 font-semibold">Erreurs matériel</p>
              <p className="font-display text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                {hardwareMistakes}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
              <p className="text-xs text-slate-500 font-semibold">Latence réseau</p>
              <p className="font-display text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                {networkOutcome?.routeLatencyMs ?? 0} ms
              </p>
              <p className="text-[11px] text-slate-500">
                Optimal : {networkOutcome?.optimalLatencyMs ?? 0} ms
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
              <p className="text-xs text-slate-500 font-semibold">Protocoles &amp; sécurité</p>
              <p className="font-display text-xl font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {networkOutcome?.correctMatches ?? 0}/{networkOutcome?.totalMatches ?? 0}
              </p>
              <p className="text-[11px] text-slate-500">
                {networkOutcome?.malwareCleared ?? 0}/{networkOutcome?.totalMalware ?? 0} menaces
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
              <p className="text-[11px] text-amber-800">Séparé des notes /20</p>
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
              data-testid="game1-restart-btn"
              onClick={handleStartMission}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-extrabold transition-colors whitespace-nowrap min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Rejouer</span>
            </button>

            {nextLevel && (
              <button
                type="button"
                onClick={() => handleChangeLevel(nextLevel)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold transition-colors whitespace-nowrap min-h-[44px]"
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

      {/* GAME OVER SCREEN */}
      {phase === 'gameover' && (
        <section
          data-testid="game1-gameover"
          className="rounded-3xl bg-white border border-rose-200 p-6 sm:p-8 text-center space-y-5"
        >
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-display text-2xl font-extrabold text-rose-900">
              Stabilité tombée à 0%
            </h2>
            <p className="text-sm text-slate-600">
              {phase === 'gameover' && installedParts.length < HARDWARE_PARTS.length
                ? 'Trop d’étincelles pendant le montage matériel. Vérifie chaque emplacement avant de déposer la pièce.'
                : 'Les alertes malveillantes ou les erreurs réseau ont saturé le système. Nettoie les popups rapidement !'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              data-testid="game1-restart-btn"
              onClick={handleStartMission}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Rejouer</span>
            </button>
            <button
              type="button"
              onClick={onBackToGames}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-extrabold transition-colors min-h-[44px]"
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
