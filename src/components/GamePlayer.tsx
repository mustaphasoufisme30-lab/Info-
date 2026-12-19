import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  KeyRound,
  MailWarning,
  Play,
  RotateCcw,
  ShieldCheck,
  Star,
  Table2,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { GameAttemptDetail, GameResultRecord, NiveauClasse } from '../types';
import type { GameCategoryDefinition } from '../utils/gamesSessionLogic';
import {
  computeGameEncouragement,
  computeGameStars,
  formatGameDuration,
  type StudentGameBadgeStatus,
  type StudentGameTrophyStatus,
} from '../utils/gamesRewardsLogic';
import {
  GAME_DIFFICULTIES,
  computeGameRoundSummary,
  evaluateGameActivity,
  evaluatePasswordStrength,
  getActivityKindLabel,
  type GameActivity,
  type GameAnswerPayload,
  type GameDifficulty,
  type OrderStepItem,
} from '../utils/gamesLogic';

interface GamePlayerProps {
  category: GameCategoryDefinition;
  level: NiveauClasse;
  difficulty: GameDifficulty;
  activities: GameActivity[];
  onNextDifficulty?: () => void;
  onNextCategory?: () => void;
  previousBest?: GameResultRecord | null;
  onRoundComplete?: (summary: {
    roundId: string;
    categoryId: string;
    correctCount: number;
    wrongCount: number;
    total: number;
    percent: number;
    stars: 0 | 1 | 2 | 3;
    durationSeconds: number;
    details: GameAttemptDetail[];
  }) =>
    | Promise<{
        isNewPersonalBest?: boolean;
        newlyUnlockedBadges?: StudentGameBadgeStatus[];
        newlyUnlockedTrophies?: StudentGameTrophyStatus[];
        savedToFirestore?: boolean;
      } | void>
    | {
        isNewPersonalBest?: boolean;
        newlyUnlockedBadges?: StudentGameBadgeStatus[];
        newlyUnlockedTrophies?: StudentGameTrophyStatus[];
        savedToFirestore?: boolean;
      }
    | void;
}

type PlayerPhase = 'intro' | 'playing' | 'summary';

function getScratchToneClasses(tone?: OrderStepItem['tone']): string {
  switch (tone) {
    case 'event':
      return 'bg-[#FFBF00] text-slate-900 border-[#D99B00]';
    case 'motion':
      return 'bg-[#4C97FF] text-white border-[#2E72D2]';
    case 'looks':
      return 'bg-[#9966FF] text-white border-[#7742DF]';
    case 'control':
      return 'bg-[#FFAB19] text-slate-900 border-[#D58500]';
    case 'sensing':
      return 'bg-[#5CB1D6] text-white border-[#3688AD]';
    case 'variable':
      return 'bg-[#FF8C1A] text-white border-[#CF6900]';
    default:
      return 'bg-slate-50 text-slate-900 border-slate-200';
  }
}

export function GamePlayer({
  category,
  level,
  difficulty,
  activities,
  onNextDifficulty,
  onNextCategory,
  previousBest = null,
  onRoundComplete,
}: GamePlayerProps) {
  const [phase, setPhase] = useState<PlayerPhase>('intro');
  const [stepIndex, setStepIndex] = useState(0);
  const [history, setHistory] = useState<GameAttemptDetail[]>([]);
  const [roundDurationSeconds, setRoundDurationSeconds] = useState(0);
  const [roundRewardsFeedback, setRoundRewardsFeedback] = useState<{
    isNewPersonalBest: boolean;
    newlyUnlockedBadges: StudentGameBadgeStatus[];
    newlyUnlockedTrophies: StudentGameTrophyStatus[];
    saveNotice: string | null;
  } | null>(null);
  const roundStartedAtRef = useRef<number>(Date.now());
  const roundIdRef = useRef<string>('');
  const savedRoundIdRef = useRef<string>('');

  // Per-step working states
  const [mcqSelected, setMcqSelected] = useState<number | null>(null);
  const [matchSelectedLeft, setMatchSelectedLeft] = useState<string | null>(null);
  const [matchMapping, setMatchMapping] = useState<Record<string, string>>({});
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [codeInput, setCodeInput] = useState('');
  const [cssChoiceId, setCssChoiceId] = useState<string | null>(null);
  const [bugLineIndex, setBugLineIndex] = useState<number | null>(null);

  const [validationResult, setValidationResult] = useState<{
    correct: boolean;
    feedbackSummary: string;
  } | null>(null);

  // Bonus interactive password tester for Cybersécurité
  const [samplePassword, setSamplePassword] = useState('');
  const passwordStrength = useMemo(
    () => evaluatePasswordStrength(samplePassword),
    [samplePassword]
  );

  const currentActivity = activities[stepIndex] ?? activities[0];
  const difficultyMeta =
    GAME_DIFFICULTIES.find((d) => d.id === difficulty) ?? GAME_DIFFICULTIES[0];

  // Reset cleanly whenever category / level / difficulty changes
  useEffect(() => {
    setPhase('intro');
    setStepIndex(0);
    setHistory([]);
    setRoundDurationSeconds(0);
    setRoundRewardsFeedback(null);
    savedRoundIdRef.current = '';
    resetStepState(activities[0]);
  }, [category.id, level, difficulty, activities]);

  function resetStepState(activity?: GameActivity) {
    setValidationResult(null);
    setMcqSelected(null);
    setMatchSelectedLeft(null);
    setMatchMapping({});
    setCodeInput('');
    setBugLineIndex(null);
    if (activity?.kind === 'order') {
      setOrderedIds([...activity.initialOrderIds]);
    } else {
      setOrderedIds([]);
    }
    if (activity?.kind === 'css_preview') {
      setCssChoiceId(activity.choices[0]?.id ?? null);
    } else {
      setCssChoiceId(null);
    }
  }

  // Deterministic right-column shuffle for matching questions (readable & stable)
  const shuffledRightPairs = useMemo(() => {
    if (!currentActivity || currentActivity.kind !== 'match') return [];
    const pairs = [...currentActivity.pairs];
    // Deterministic permutation so pairs never start aligned row-for-row
    if (pairs.length >= 2) {
      return [...pairs.slice(1), pairs[0]].map((p, idx) =>
        idx % 2 === 1 && pairs.length >= 4 && idx + 1 < pairs.length ? p : p
      );
    }
    return pairs;
  }, [currentActivity]);

  // Reverse alternate right pair for even better mixing
  const displayRightPairs = useMemo(() => {
    if (shuffledRightPairs.length === 4) {
      return [
        shuffledRightPairs[1],
        shuffledRightPairs[3],
        shuffledRightPairs[0],
        shuffledRightPairs[2],
      ];
    }
    return shuffledRightPairs;
  }, [shuffledRightPairs]);

  const handleStartGame = () => {
    setStepIndex(0);
    setHistory([]);
    setRoundDurationSeconds(0);
    setRoundRewardsFeedback(null);
    roundStartedAtRef.current = Date.now();
    roundIdRef.current =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    savedRoundIdRef.current = '';
    resetStepState(activities[0]);
    setPhase('playing');
  };

  const canValidateCurrent = useMemo(() => {
    if (!currentActivity || validationResult) return false;
    switch (currentActivity.kind) {
      case 'mcq':
        return mcqSelected !== null;
      case 'match':
        return currentActivity.pairs.every((p) => Boolean(matchMapping[p.id]));
      case 'order':
        return orderedIds.length === currentActivity.correctOrder.length;
      case 'fill_code':
        return codeInput.trim().length > 0;
      case 'css_preview':
        return cssChoiceId !== null;
      case 'bug_spot':
        return bugLineIndex !== null;
    }
  }, [
    currentActivity,
    validationResult,
    mcqSelected,
    matchMapping,
    orderedIds,
    codeInput,
    cssChoiceId,
    bugLineIndex,
  ]);

  const handleValidate = () => {
    if (!currentActivity || !canValidateCurrent) return;
    let payload: GameAnswerPayload;
    switch (currentActivity.kind) {
      case 'mcq':
        payload = { kind: 'mcq', selectedIndex: mcqSelected! };
        break;
      case 'match':
        payload = { kind: 'match', mapping: matchMapping };
        break;
      case 'order':
        payload = { kind: 'order', orderedIds };
        break;
      case 'fill_code':
        payload = { kind: 'fill_code', text: codeInput };
        break;
      case 'css_preview':
        payload = { kind: 'css_preview', choiceId: cssChoiceId! };
        break;
      case 'bug_spot':
        payload = { kind: 'bug_spot', lineIndex: bugLineIndex! };
        break;
    }
    const evaluated = evaluateGameActivity(currentActivity, payload);
    setValidationResult(evaluated);
    setHistory((prev) => [
      ...prev,
      {
        activityId: currentActivity.id,
        title: currentActivity.title,
        correct: evaluated.correct,
        explanation: currentActivity.explanation,
        feedbackSummary: evaluated.feedbackSummary,
      },
    ]);
  };

  const handleNext = () => {
    if (stepIndex + 1 < activities.length) {
      const nextIdx = stepIndex + 1;
      setStepIndex(nextIdx);
      resetStepState(activities[nextIdx]);
    } else {
      const elapsedSeconds = Math.max(
        1,
        Math.round((Date.now() - roundStartedAtRef.current) / 1000)
      );
      const summaryData = computeGameRoundSummary(history);
      const stars = computeGameStars(summaryData.percent);
      const activeRoundId =
        roundIdRef.current || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      setRoundDurationSeconds(elapsedSeconds);
      setPhase('summary');

      if (savedRoundIdRef.current === activeRoundId) return;
      savedRoundIdRef.current = activeRoundId;

      const maybeResult = onRoundComplete?.({
        roundId: activeRoundId,
        categoryId: category.id,
        correctCount: summaryData.correctCount,
        wrongCount: summaryData.wrongCount,
        total: summaryData.total,
        percent: summaryData.percent,
        stars,
        durationSeconds: elapsedSeconds,
        details: history,
      });

      Promise.resolve(maybeResult).then((feedback) => {
        if (!feedback) return;
        setRoundRewardsFeedback({
          isNewPersonalBest: Boolean(feedback.isNewPersonalBest),
          newlyUnlockedBadges: feedback.newlyUnlockedBadges ?? [],
          newlyUnlockedTrophies: feedback.newlyUnlockedTrophies ?? [],
          saveNotice:
            feedback.savedToFirestore === false
              ? 'Résultat affiché pour cette session (synchronisation Firestore en attente).'
              : 'Résultat enregistré dans votre suivi ludique (hors XP pédagogiques).',
        });
      });
    }
  };

  const moveOrderItem = (index: number, direction: -1 | 1) => {
    if (validationResult) return;
    const target = index + direction;
    if (target < 0 || target >= orderedIds.length) return;
    setOrderedIds((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const handleMatchRightClick = (rightId: string) => {
    if (validationResult || !matchSelectedLeft) return;
    setMatchMapping((prev) => {
      const next = { ...prev };
      // Release any previous left item that held this rightId
      for (const [k, v] of Object.entries(next)) {
        if (v === rightId) delete next[k];
      }
      next[matchSelectedLeft] = rightId;
      return next;
    });
    setMatchSelectedLeft(null);
  };

  const summary = useMemo(() => computeGameRoundSummary(history), [history]);

  if (!currentActivity) return null;

  return (
    <div className="space-y-5">
      <div
        data-testid="game-player-card"
        className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-xs"
      >
        {/* Player Top Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">
              Catégorie {category.order} · {level} · {difficultyMeta.label}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#112A5C] truncate">
              {category.order}. {category.title}
            </h2>
          </div>

          {phase === 'playing' && (
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs font-bold text-slate-600 tabular-nums">
                Défi {stepIndex + 1} / {activities.length}
              </span>
              <div className="w-24 sm:w-32 h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{
                    width: `${((stepIndex + (validationResult ? 1 : 0)) / activities.length) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* PHASE 1: INTRO & CONSIGNES + BOUTON COMMENCER */}
        {phase === 'intro' && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="space-y-2 max-w-2xl">
              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                Prêt à relever le défi {category.title} ?
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {category.description} Cette série propose <strong>{activities.length} activités interactives</strong> adaptées au niveau <strong>{level}</strong> en difficulté <strong>{difficultyMeta.label}</strong>.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {activities.map((act, idx) => (
                <div
                  key={act.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1"
                >
                  <p className="text-xs font-semibold text-slate-500">
                    Étape {idx + 1} · {getActivityKindLabel(act.kind)}
                  </p>
                  <p className="text-sm font-bold text-[#112A5C] leading-snug">
                    {act.title}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                data-testid="game-start-btn"
                onClick={handleStartGame}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold text-sm sm:text-base shadow-sm transition-all whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Commencer</span>
              </button>
              <p className="text-xs text-slate-500">
                Correction et explication après chaque réponse · Mode entraînement
              </p>
            </div>
          </div>
        )}

        {/* PHASE 2: PLAYING (ALL 6 REAL INTERACTIVE MECHANICS) */}
        {phase === 'playing' && (
          <div className="p-5 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-blue-700">
                {getActivityKindLabel(currentActivity.kind)}
              </p>
              <h3 className="font-display text-xl font-extrabold text-slate-900">
                {currentActivity.title}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {currentActivity.instruction}
              </p>
            </div>

            {/* Optional Excel Table Preview */}
            {currentActivity.tablePreview && (
              <div className="overflow-x-auto rounded-2xl border border-slate-300 bg-white">
                <div className="px-3 py-1.5 bg-emerald-50 border-b border-emerald-200 flex items-center gap-2 text-xs font-bold text-emerald-800">
                  <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Feuille de calcul</span>
                </div>
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 text-xs font-bold">
                      <th className="w-10 border-b border-e border-slate-300 py-1.5 text-center">#</th>
                      {currentActivity.tablePreview.columns.map((col) => (
                        <th
                          key={col}
                          className="border-b border-e last:border-e-0 border-slate-300 py-1.5 px-3 text-center"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {currentActivity.tablePreview.rows.map((row) => (
                      <tr key={row.rowNum} className="hover:bg-slate-50">
                        <td className="border-b last:border-b-0 border-e border-slate-300 py-2 text-center text-xs font-bold text-slate-500 bg-slate-50 tabular-nums">
                          {row.rowNum}
                        </td>
                        {row.cells.map((cell, ci) => (
                          <td
                            key={`${row.rowNum}-${ci}`}
                            className="border-b last:border-b-0 border-e last:border-e-0 border-slate-300 py-2 px-3 font-mono text-xs sm:text-sm text-slate-800"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Optional Phishing Email / SMS Preview */}
            {currentActivity.emailPreview && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50/50 p-4 space-y-1.5 text-sm">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
                  <MailWarning className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{currentActivity.emailPreview.badge ?? 'Message reçu à analyser'}</span>
                </div>
                <p className="text-xs text-slate-600">
                  <strong>De :</strong> <span className="font-mono">{currentActivity.emailPreview.from}</span>
                </p>
                <p className="text-xs text-slate-600">
                  <strong>Objet :</strong> {currentActivity.emailPreview.subject}
                </p>
                <p className="text-sm text-slate-800 pt-1">{currentActivity.emailPreview.body}</p>
              </div>
            )}

            {/* MECHANIC 1: MCQ */}
            {currentActivity.kind === 'mcq' && (
              <div className="space-y-4">
                {currentActivity.codeSnippet && (
                  <pre className="rounded-2xl bg-slate-900 text-slate-100 p-4 text-xs sm:text-sm font-mono overflow-x-auto leading-relaxed">
                    <code>{currentActivity.codeSnippet}</code>
                  </pre>
                )}
                <p className="text-sm sm:text-base font-bold text-slate-900">
                  {currentActivity.prompt}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentActivity.options.map((opt, idx) => {
                    const isPicked = mcqSelected === idx;
                    const isCorrect = idx === currentActivity.correctIndex;
                    let cls =
                      'bg-slate-50 border-slate-200 text-slate-800 hover:bg-blue-50 hover:border-blue-300';
                    if (validationResult) {
                      if (isCorrect) {
                        cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold';
                      } else if (isPicked) {
                        cls = 'bg-rose-50 border-rose-500 text-rose-900 font-bold';
                      } else {
                        cls = 'bg-slate-50 border-slate-200 text-slate-500 opacity-75';
                      }
                    } else if (isPicked) {
                      cls = 'bg-blue-50 border-blue-600 text-blue-900 font-bold ring-2 ring-blue-200';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(validationResult)}
                        onClick={() => setMcqSelected(idx)}
                        data-testid={`mcq-opt-${idx}`}
                        className={`min-h-[48px] text-start px-4 py-3 rounded-xl border text-sm transition-all flex items-center justify-between gap-2 ${cls}`}
                      >
                        <span>{opt}</span>
                        {validationResult && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                        )}
                        {validationResult && isPicked && !isCorrect && (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MECHANIC 2: MATCH PAIRS (tap-to-pair, 100% mobile & desktop friendly) */}
            {currentActivity.kind === 'match' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  1) Touche un élément à gauche · 2) Touche sa correspondance à droite.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left column */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-600">Éléments</p>
                    {currentActivity.pairs.map((pair, idx) => {
                      const isActive = matchSelectedLeft === pair.id;
                      const mappedRightId = matchMapping[pair.id];
                      const isRight = validationResult && mappedRightId === pair.id;
                      const isWrong = validationResult && mappedRightId !== pair.id;

                      let cls = 'bg-white border-slate-200 hover:border-blue-400';
                      if (isRight) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                      else if (isWrong) cls = 'bg-rose-50 border-rose-500 text-rose-900';
                      else if (isActive) cls = 'bg-blue-50 border-blue-600 ring-2 ring-blue-200';
                      else if (mappedRightId) cls = 'bg-sky-50 border-sky-400';

                      return (
                        <button
                          key={pair.id}
                          type="button"
                          disabled={Boolean(validationResult)}
                          onClick={() =>
                            setMatchSelectedLeft((prev) => (prev === pair.id ? null : pair.id))
                          }
                          className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border text-start text-sm font-semibold transition-all flex items-center justify-between gap-2 ${cls}`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-md bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                              {idx + 1}
                            </span>
                            <span className="truncate">{pair.left}</span>
                          </span>
                          {mappedRightId && !validationResult && (
                            <span className="text-[11px] font-bold text-blue-700 shrink-0">
                              Associé
                            </span>
                          )}
                          {isRight && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                          )}
                          {isWrong && (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Right column */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-600">Définitions / Rôles</p>
                    {displayRightPairs.map((pair) => {
                      const assignedLeftEntry = Object.entries(matchMapping).find(
                        ([, rId]) => rId === pair.id
                      );
                      const assignedLeftIdx = assignedLeftEntry
                        ? currentActivity.pairs.findIndex((p) => p.id === assignedLeftEntry[0])
                        : -1;
                      const isCorrectHere =
                        validationResult && assignedLeftEntry?.[0] === pair.id;
                      const isWrongHere =
                        validationResult && assignedLeftEntry && assignedLeftEntry[0] !== pair.id;

                      let cls = matchSelectedLeft
                        ? 'bg-blue-50/40 border-blue-300 hover:bg-blue-50 hover:border-blue-600'
                        : 'bg-slate-50 border-slate-200';
                      if (isCorrectHere) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                      else if (isWrongHere) cls = 'bg-rose-50 border-rose-500 text-rose-900';
                      else if (assignedLeftIdx >= 0) cls = 'bg-sky-50 border-sky-400';

                      return (
                        <button
                          key={pair.id}
                          type="button"
                          disabled={Boolean(validationResult) || !matchSelectedLeft}
                          onClick={() => handleMatchRightClick(pair.id)}
                          className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border text-start text-sm transition-all flex items-center justify-between gap-2 ${cls}`}
                        >
                          <span className="leading-snug">{pair.right}</span>
                          {assignedLeftIdx >= 0 && (
                            <span className="w-6 h-6 rounded-md bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                              {assignedLeftIdx + 1}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {validationResult && !validationResult.correct && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                    <p className="font-bold text-slate-800">Associations attendues :</p>
                    {currentActivity.pairs.map((p) => (
                      <p key={p.id} className="text-slate-600">
                        <strong>{p.left}</strong> → {p.right}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MECHANIC 3: ORDER (Scratch blocks / algorithms / code lines) */}
            {currentActivity.kind === 'order' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Utilise les flèches Monter / Descendre pour placer chaque étape dans le bon ordre.
                </p>
                <div className="space-y-2">
                  {orderedIds.map((id, idx) => {
                    const step = currentActivity.correctOrder.find((s) => s.id === id);
                    if (!step) return null;
                    const expectedId = currentActivity.correctOrder[idx]?.id;
                    const posCorrect = validationResult && id === expectedId;
                    const posWrong = validationResult && id !== expectedId;
                    const toneCls = step.tone
                      ? getScratchToneClasses(step.tone)
                      : posCorrect
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                        : posWrong
                          ? 'bg-rose-50 border-rose-500 text-rose-900'
                          : 'bg-slate-50 border-slate-200 text-slate-900';

                    return (
                      <div
                        key={step.id}
                        className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-all ${toneCls}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 h-6 rounded-md bg-black/15 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-bold leading-snug">{step.label}</span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!validationResult ? (
                            <>
                              <button
                                type="button"
                                aria-label={`Monter l'étape ${idx + 1}`}
                                disabled={idx === 0}
                                onClick={() => moveOrderItem(idx, -1)}
                                className="w-9 h-9 rounded-lg bg-white/85 hover:bg-white text-slate-800 border border-black/10 disabled:opacity-35 flex items-center justify-center transition-colors"
                              >
                                <ArrowUp className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Descendre l'étape ${idx + 1}`}
                                disabled={idx === orderedIds.length - 1}
                                onClick={() => moveOrderItem(idx, 1)}
                                className="w-9 h-9 rounded-lg bg-white/85 hover:bg-white text-slate-800 border border-black/10 disabled:opacity-35 flex items-center justify-center transition-colors"
                              >
                                <ArrowDown className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </>
                          ) : posCorrect ? (
                            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {validationResult && !validationResult.correct && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                    <p className="font-bold text-slate-800">Ordre correct attendu :</p>
                    {currentActivity.correctOrder.map((s, i) => (
                      <p key={s.id} className="text-slate-600">
                        <strong>{i + 1}.</strong> {s.label}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MECHANIC 4: FILL CODE / FORMULA */}
            {currentActivity.kind === 'fill_code' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 sm:p-5 font-mono text-sm space-y-3">
                  <label htmlFor="game-fill-code-input" className="block text-xs text-slate-300 font-sans font-bold">
                    {currentActivity.inputLabel}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {currentActivity.codeBefore && (
                      <span className="whitespace-pre text-sky-300">{currentActivity.codeBefore}</span>
                    )}
                    <input
                      id="game-fill-code-input"
                      data-testid="game-fill-code-input"
                      type="text"
                      disabled={Boolean(validationResult)}
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && canValidateCurrent) handleValidate();
                      }}
                      placeholder={currentActivity.placeholder}
                      className="min-w-[160px] flex-1 max-w-xs px-3 py-2 rounded-lg bg-slate-800 border border-slate-600 focus:border-sky-400 focus:outline-none text-white font-mono text-sm"
                    />
                    {currentActivity.codeAfter && (
                      <span className="whitespace-pre text-emerald-300">{currentActivity.codeAfter}</span>
                    )}
                  </div>
                </div>

                {currentActivity.quickTokens && !validationResult && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">Raccourcis :</span>
                    {currentActivity.quickTokens.map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        onClick={() =>
                          setCodeInput((prev) => {
                            if (tok.startsWith('=')) return tok;
                            const isFormulaBuilder =
                              currentActivity.quickTokens?.some((t) => t.startsWith('=')) ?? false;
                            return isFormulaBuilder ? `${prev}${tok}` : tok;
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-xs font-mono font-bold text-slate-800 transition-colors"
                      >
                        {tok}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MECHANIC 5: LIVE CSS PREVIEW */}
            {currentActivity.kind === 'css_preview' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-6 space-y-2.5">
                  <p className="text-xs font-bold text-slate-600">Choisis la règle CSS :</p>
                  {currentActivity.choices.map((choice) => {
                    const selected = cssChoiceId === choice.id;
                    const isRight = validationResult && choice.id === currentActivity.correctChoiceId;
                    const isWrong =
                      validationResult && selected && choice.id !== currentActivity.correctChoiceId;
                    let cls = 'bg-slate-50 border-slate-200 hover:border-blue-300';
                    if (isRight) cls = 'bg-emerald-50 border-emerald-500';
                    else if (isWrong) cls = 'bg-rose-50 border-rose-500';
                    else if (selected) cls = 'bg-blue-50 border-blue-600 ring-2 ring-blue-200';

                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={Boolean(validationResult)}
                        onClick={() => setCssChoiceId(choice.id)}
                        className={`w-full text-start p-3.5 rounded-xl border transition-all space-y-1 ${cls}`}
                      >
                        <p className="text-sm font-bold text-slate-900">{choice.label}</p>
                        <code className="block text-xs font-mono text-slate-600 break-words">
                          {choice.cssRuleText}
                        </code>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                    <Eye className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    <span>Aperçu en direct</span>
                  </div>

                  <div className="min-h-[120px] rounded-xl bg-white border border-dashed border-slate-300 p-4 flex items-center justify-center">
                    {(() => {
                      const activeChoice =
                        currentActivity.choices.find((c) => c.id === cssChoiceId) ??
                        currentActivity.choices[0];
                      if (currentActivity.previewKind === 'row') {
                        return (
                          <div
                            className="w-full transition-all duration-200"
                            style={activeChoice.previewStyle}
                          >
                            {['HTML', 'CSS', 'JS'].map((item) => (
                              <div
                                key={item}
                                className="flex-1 text-center py-2.5 px-3 rounded-lg bg-blue-600 text-white text-xs font-bold mb-1 last:mb-0"
                              >
                                {item}
                              </div>
                            ))}
                          </div>
                        );
                      }
                      return (
                        <div
                          className="transition-all duration-200 text-sm text-center"
                          style={activeChoice.previewStyle}
                        >
                          {currentActivity.previewText}
                        </div>
                      );
                    })()}
                  </div>

                  <p className="text-xs text-slate-600">{currentActivity.targetDescription}</p>
                </div>
              </div>
            )}

            {/* MECHANIC 6: BUG SPOT / PHISHING LINE DETECTOR */}
            {currentActivity.kind === 'bug_spot' && (
              <div className="space-y-3">
                <p className="text-sm font-bold text-slate-900">{currentActivity.prompt}</p>
                <div className="rounded-2xl border border-slate-300 overflow-hidden bg-slate-900 divide-y divide-slate-700/80">
                  {currentActivity.lines.map((line, idx) => {
                    const isPicked = bugLineIndex === idx;
                    const isRight = validationResult && idx === currentActivity.correctLineIndex;
                    const isWrong =
                      validationResult && isPicked && idx !== currentActivity.correctLineIndex;

                    let rowCls = 'hover:bg-slate-800 text-slate-100';
                    if (isRight) rowCls = 'bg-emerald-900/70 text-emerald-100';
                    else if (isWrong) rowCls = 'bg-rose-900/70 text-rose-100';
                    else if (isPicked) rowCls = 'bg-blue-900/80 text-white';

                    return (
                      <button
                        key={line}
                        type="button"
                        disabled={Boolean(validationResult)}
                        onClick={() => setBugLineIndex(idx)}
                        className={`w-full text-start px-4 py-3 font-mono text-xs sm:text-sm flex items-center justify-between gap-3 transition-colors ${rowCls}`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span className="text-slate-400 text-xs font-bold tabular-nums shrink-0">
                            {idx + 1}.
                          </span>
                          <span className="break-words">{line}</span>
                        </span>
                        {isRight && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                        )}
                        {isWrong && (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Correction & Explication after validation */}
            {validationResult && (
              <div
                data-testid="game-feedback-box"
                className={`rounded-2xl p-4 border text-sm space-y-1 ${
                  validationResult.correct
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                <p className="font-extrabold flex items-center gap-2">
                  {validationResult.correct ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
                  )}
                  <span>{validationResult.feedbackSummary}</span>
                </p>
                <p className="text-xs sm:text-sm leading-relaxed">{currentActivity.explanation}</p>
              </div>
            )}

            {/* Player Action Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleStartGame}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Recommencer</span>
              </button>

              {!validationResult ? (
                <button
                  type="button"
                  data-testid="game-validate-btn"
                  disabled={!canValidateCurrent}
                  onClick={handleValidate}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-sm transition-colors whitespace-nowrap"
                >
                  <span>Valider ma réponse</span>
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="game-next-btn"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors whitespace-nowrap"
                >
                  <span>
                    {stepIndex + 1 < activities.length
                      ? 'Défi suivant'
                      : 'Voir le résultat final'}
                  </span>
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* PHASE 3: RÉSULTAT FINAL + RÉCOMPENSES LUDIQUES + EXPLICATION DES ERREURS */}
        {phase === 'summary' && (() => {
          const starsEarned = computeGameStars(summary.percent);
          const encouragementText = computeGameEncouragement({
            percent: summary.percent,
            total: summary.total,
            isNewBest: roundRewardsFeedback?.isNewPersonalBest,
          });
          const wrongEntries = history.filter((entry) => !entry.correct);
          const bestDisplay =
            roundRewardsFeedback?.isNewPersonalBest
              ? `${summary.correctCount}/${summary.total} (${summary.percent}%)`
              : previousBest
              ? `${previousBest.correctCount}/${previousBest.total} (${previousBest.percent}%)`
              : `${summary.correctCount}/${summary.total} (${summary.percent}%)`;

          return (
            <div data-testid="game-summary-screen" className="p-6 sm:p-8 space-y-6">
              {/* Header: Score, Stars, Personal Best, Encouragement */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0B73E6] to-[#0E3F8A] text-amber-300 flex items-center justify-center shrink-0">
                    <Trophy className="w-8 h-8" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-500">
                      Résultat final · {category.title} · {level} ({difficultyMeta.label})
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#112A5C] tabular-nums">
                        {summary.correctCount} / {summary.total} ({summary.percent}%)
                      </h3>
                      <span
                        data-testid="game-summary-stars"
                        className="inline-flex items-center gap-1"
                        aria-label={`${starsEarned} étoiles sur 3`}
                      >
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`w-6 h-6 ${
                              n <= starsEarned
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-700">{encouragementText}</p>
                  </div>
                </div>

                {roundRewardsFeedback?.isNewPersonalBest && (
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-extrabold shrink-0">
                    <Award className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    <span>Nouveau record personnel !</span>
                  </div>
                )}
              </div>

              {/* 5 crisp stat cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <p className="text-[11px] font-bold text-emerald-800">Bonnes réponses</p>
                  <p
                    data-testid="game-summary-correct"
                    className="font-display text-2xl font-extrabold text-emerald-900 tabular-nums"
                  >
                    {summary.correctCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
                  <p className="text-[11px] font-bold text-rose-800">Mauvaises réponses</p>
                  <p
                    data-testid="game-summary-wrong"
                    className="font-display text-2xl font-extrabold text-rose-900 tabular-nums"
                  >
                    {summary.wrongCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5">
                  <p className="text-[11px] font-bold text-blue-800">Réussite</p>
                  <p
                    data-testid="game-summary-percent"
                    className="font-display text-2xl font-extrabold text-blue-950 tabular-nums"
                  >
                    {summary.percent}%
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-[11px] font-bold text-slate-600 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Temps</span>
                  </p>
                  <p
                    data-testid="game-summary-duration"
                    className="font-display text-xl font-extrabold text-slate-900 tabular-nums"
                  >
                    {formatGameDuration(roundDurationSeconds)}
                  </p>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5 col-span-2 sm:col-span-1">
                  <p className="text-[11px] font-bold text-amber-800">Meilleur score</p>
                  <p className="font-display text-lg font-extrabold text-amber-950 tabular-nums">
                    {bestDisplay}
                  </p>
                </div>
              </div>

              {/* Newly unlocked ludic trophies / badges */}
              {roundRewardsFeedback &&
                (roundRewardsFeedback.newlyUnlockedTrophies.length > 0 ||
                  roundRewardsFeedback.newlyUnlockedBadges.length > 0) && (
                  <div
                    data-testid="game-summary-new-rewards"
                    className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-blue-50 p-4 space-y-2.5"
                  >
                    <p className="text-xs font-extrabold text-[#112A5C]">
                      Nouvelles récompenses ludiques débloquées (hors XP) :
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {roundRewardsFeedback.newlyUnlockedTrophies.map((t) => (
                        <span
                          key={t.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-xs font-bold text-amber-950"
                        >
                          <span aria-hidden="true">{t.emoji}</span>
                          <span>{t.title}</span>
                        </span>
                      ))}
                      {roundRewardsFeedback.newlyUnlockedBadges.map((b) => (
                        <span
                          key={b.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-100 border border-blue-200 text-xs font-bold text-blue-950"
                        >
                          <span aria-hidden="true">{b.emoji}</span>
                          <span>{b.title}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {/* Detailed review & explanation of mistakes */}
              <div className="space-y-2.5">
                <h4 className="font-display text-sm font-extrabold text-[#112A5C]">
                  {wrongEntries.length > 0
                    ? `Explication des erreurs (${wrongEntries.length}) et bilan complet`
                    : 'Bilan complet : aucune erreur, bravo !'}
                </h4>
                <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 overflow-hidden">
                  {history.map((entry, idx) => (
                    <div
                      key={`${entry.activityId}-${idx}`}
                      className={`p-4 space-y-1.5 ${
                        entry.correct ? 'bg-white' : 'bg-amber-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-bold text-slate-900">
                          {idx + 1}. {entry.title}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-extrabold shrink-0 ${
                            entry.correct ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {entry.correct ? (
                            <>
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              <span>Réussi</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-4 h-4" aria-hidden="true" />
                              <span>À revoir</span>
                            </>
                          )}
                        </span>
                      </div>
                      {!entry.correct && (
                        <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
                          <strong>Explication :</strong> {entry.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Absolute separation notice */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>
                    Séparation absolue : <strong>0 XP pédagogique ajouté</strong>. Ce score, ces étoiles, trophées et badges ne débloquent aucune catégorie et ne modifient aucune note scolaire.
                  </span>
                </span>
                {roundRewardsFeedback?.saveNotice && (
                  <span className="text-slate-500">{roundRewardsFeedback.saveNotice}</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-testid="game-restart-btn"
                  onClick={handleStartGame}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Recommencer</span>
                </button>

                {onNextDifficulty && (
                  <button
                    type="button"
                    onClick={onNextDifficulty}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-sm transition-colors whitespace-nowrap"
                  >
                    <span>Difficulté suivante</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                  </button>
                )}

                {onNextCategory && (
                  <button
                    type="button"
                    onClick={onNextCategory}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-[#112A5C] font-bold text-sm transition-colors whitespace-nowrap"
                  >
                    <span>Catégorie suivante</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Bonus Interactive Tool: Real-time Password Strength Tester in Cybersécurité */}
      {category.id === 'cybersecurite' && (
        <section
          data-testid="cyber-password-tester"
          className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold text-[#112A5C]">
                Atelier pratique : testeur de mot de passe
              </h3>
              <p className="text-xs text-slate-500">
                Invente un mot de passe fictif pour tester sa robustesse (ne saisis jamais ton vrai mot de passe).
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="text"
              data-testid="cyber-password-input"
              value={samplePassword}
              onChange={(e) => setSamplePassword(e.target.value)}
              placeholder="Ex : College@2026!"
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 focus:border-blue-600 focus:outline-none text-sm font-mono"
            />
            <span
              className={`text-xs font-extrabold whitespace-nowrap inline-flex items-center gap-1.5 ${
                passwordStrength.score >= 4
                  ? 'text-emerald-700'
                  : passwordStrength.score >= 2
                    ? 'text-amber-700'
                    : 'text-rose-700'
              }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Niveau : {passwordStrength.label}</span>
            </span>
          </div>

          <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                passwordStrength.score >= 4
                  ? 'bg-emerald-600'
                  : passwordStrength.score >= 2
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
              }`}
              style={{ width: `${(passwordStrength.score / 4) * 100}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600">
            <span className={passwordStrength.checks.minLength ? 'text-emerald-700 font-bold' : ''}>
              {passwordStrength.checks.minLength ? '✓' : '○'} 10+ caractères
            </span>
            <span
              className={
                passwordStrength.checks.hasUpper && passwordStrength.checks.hasLower
                  ? 'text-emerald-700 font-bold'
                  : ''
              }
            >
              {passwordStrength.checks.hasUpper && passwordStrength.checks.hasLower ? '✓' : '○'}{' '}
              Maj. et min.
            </span>
            <span className={passwordStrength.checks.hasDigit ? 'text-emerald-700 font-bold' : ''}>
              {passwordStrength.checks.hasDigit ? '✓' : '○'} Chiffres
            </span>
            <span className={passwordStrength.checks.hasSymbol ? 'text-emerald-700 font-bold' : ''}>
              {passwordStrength.checks.hasSymbol ? '✓' : '○'} Symbole (!@#)
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
