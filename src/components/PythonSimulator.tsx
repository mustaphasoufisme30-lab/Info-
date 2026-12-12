import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  CornerDownLeft,
  Eraser,
  Eye,
  Indent,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { PythonBehavioralTestCase } from '../utils/formationLogic';
import {
  computePythonEnterIndent,
  normalizePythonFormatting,
  tokenizePythonLine,
  type PythonEvaluationResult,
  type PythonToken,
} from '../utils/pythonLabEngine';
import { pythonSandbox, type PythonExecutionResponse } from '../utils/pythonSandboxClient';

interface PythonSimulatorProps {
  title?: string;
  subtitle?: string;
  initialCode: string;
  resetCode?: string;
  controlledCode?: string;
  onCodeChange?: (nextCode: string) => void;
  validationTests?: PythonBehavioralTestCase[];
  solutionCode?: string;
  explanation?: string;
  lockSolutionUntilPass?: boolean;
  alreadyPassed?: boolean;
  onEvaluated?: (result: PythonEvaluationResult, code: string) => void;
  testIdPrefix?: string;
}

function getPythonTokenClass(type: PythonToken['type']): string {
  switch (type) {
    case 'comment':
      return 'text-slate-400 italic';
    case 'string':
      return 'text-emerald-300';
    case 'keyword':
      return 'text-amber-300 font-semibold';
    case 'builtin':
      return 'text-sky-300 font-semibold';
    case 'number':
      return 'text-violet-300';
    case 'operator':
      return 'text-cyan-200';
    case 'text':
    default:
      return 'text-slate-100';
  }
}

export function PythonSimulator({
  title = 'Simulateur Python interactif',
  subtitle = 'Écris ton programme Python à gauche puis clique sur « Exécuter » pour observer le résultat dans la console à droite.',
  initialCode,
  resetCode,
  controlledCode,
  onCodeChange,
  validationTests,
  solutionCode,
  explanation,
  lockSolutionUntilPass = false,
  alreadyPassed = false,
  onEvaluated,
  testIdPrefix = 'python-sim',
}: PythonSimulatorProps) {
  const [internalCode, setInternalCode] = useState<string>(controlledCode ?? initialCode);
  const code = controlledCode !== undefined ? controlledCode : internalCode;

  const [mobilePane, setMobilePane] = useState<'editor' | 'console'>('editor');
  const [copied, setCopied] = useState<boolean>(false);

  const [sandboxReady, setSandboxReady] = useState<boolean>(false);
  const [sandboxLoading, setSandboxLoading] = useState<boolean>(false);
  const [sandboxInitError, setSandboxInitError] = useState<string | null>(null);

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [execState, setExecState] = useState<PythonExecutionResponse | null>(null);

  // Interactive input() session state
  const [collectedInputs, setCollectedInputs] = useState<string[]>([]);
  const [stdinDraft, setStdinDraft] = useState<string>('');
  const runningCodeRef = useRef<string>(code);
  const runSeedRef = useRef<number>(42);

  // Behavioral evaluation state (Exercices / Défis)
  const [evalResult, setEvalResult] = useState<PythonEvaluationResult | null>(null);
  const [showSolution, setShowSolution] = useState<boolean>(false);
  const [showRawTraceback, setShowRawTraceback] = useState<boolean>(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightPreRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const stdinInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = pythonSandbox.subscribeStatus((ready, loading, err) => {
      setSandboxReady(ready);
      setSandboxLoading(loading);
      setSandboxInitError(err);
    });
    // Preload Pyodide WebAssembly quietly inside isolated Web Worker
    void pythonSandbox.ensureInitialized().catch(() => {
      // Handled by subscription status
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (execState?.status === 'need_input') {
      stdinInputRef.current?.focus();
    }
  }, [execState]);

  const updateCode = (next: string) => {
    if (controlledCode === undefined) {
      setInternalCode(next);
    }
    onCodeChange?.(next);
  };

  const lines = useMemo(() => code.split('\n'), [code]);
  const tokenizedLines = useMemo(() => lines.map((line) => tokenizePythonLine(line)), [lines]);

  const syncEditorScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (highlightPreRef.current) {
      highlightPreRef.current.scrollTop = ta.scrollTop;
      highlightPreRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const executeProgramWithInputs = async (
    targetCode: string,
    inputs: string[],
    seed: number
  ) => {
    setIsRunning(true);
    setShowRawTraceback(false);
    try {
      const res = await pythonSandbox.runCode(targetCode, inputs, seed);
      setExecState(res);
    } finally {
      setIsRunning(false);
    }
  };

  const handleExecute = async () => {
    const seed = Math.floor(Math.random() * 90000) + 100;
    runningCodeRef.current = code;
    runSeedRef.current = seed;
    setCollectedInputs([]);
    setStdinDraft('');
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobilePane('console');
    }
    await executeProgramWithInputs(code, [], seed);
  };

  const handleSubmitStdin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRunning) return;
    const nextInputs = [...collectedInputs, stdinDraft];
    setCollectedInputs(nextInputs);
    setStdinDraft('');
    await executeProgramWithInputs(runningCodeRef.current, nextInputs, runSeedRef.current);
  };

  const handleResetCode = () => {
    const targetReset = resetCode ?? initialCode;
    updateCode(targetReset);
    setExecState(null);
    setCollectedInputs([]);
    setStdinDraft('');
    setEvalResult(null);
    setShowSolution(false);
    setShowRawTraceback(false);
  };

  const handleClear = () => {
    updateCode('');
    setExecState(null);
    setCollectedInputs([]);
    setStdinDraft('');
    setEvalResult(null);
    setShowSolution(false);
    setShowRawTraceback(false);
    textareaRef.current?.focus();
  };

  const handleAutoIndent = () => {
    updateCode(normalizePythonFormatting(code));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleResetEnvironment = async () => {
    setExecState(null);
    setCollectedInputs([]);
    setStdinDraft('');
    await pythonSandbox.resetEnvironment();
  };

  const handleVerifyAnswer = async () => {
    if (!validationTests || validationTests.length === 0) return;
    setIsVerifying(true);
    try {
      const result = await pythonSandbox.verifyCode(code, validationTests);
      setEvalResult(result);
      if (result.sampleOutput) {
        setExecState({
          status: result.passed ? 'done' : 'done',
          prompt: '',
          output: result.sampleOutput,
          rawError: '',
          friendlyError: '',
        });
      }
      onEvaluated?.(result, code);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;

    if (e.key === 'Tab') {
      e.preventDefault();
      const next = `${code.slice(0, start)}    ${code.slice(end)}`;
      updateCode(next);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 4;
      });
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const before = code.slice(0, start);
      const after = code.slice(end);
      const indent = computePythonEnterIndent(before);
      const insertion = `\n${indent}`;
      const next = `${before}${insertion}${after}`;
      updateCode(next);
      const cursor = start + insertion.length;
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = cursor;
      });
    }
  };

  const canRevealSolution =
    Boolean(solutionCode) &&
    (!lockSolutionUntilPass || alreadyPassed || Boolean(evalResult?.passed));

  return (
    <div
      className="bg-white rounded-3xl border border-blue-100 shadow-sm overflow-hidden"
      data-testid={`${testIdPrefix}-container`}
    >
      {/* En-tête du simulateur */}
      <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-[#EFF6FF] via-white to-[#FFFBEB] border-b border-blue-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-[#306998] text-[#FFD43B] inline-flex items-center justify-center shrink-0 shadow-xs">
            <Code2 className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
              {title}
            </h3>
            <p className="text-xs text-slate-600 leading-snug">{subtitle}</p>
          </div>
        </div>

        {/* Sélecteur Éditeur / Console sur mobile & tablette */}
        <div
          className="flex lg:hidden items-center gap-1 p-1 rounded-xl bg-white border border-blue-100 w-full sm:w-auto"
          role="tablist"
          aria-label="Basculer entre éditeur Python et console"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'editor'}
            data-testid={`${testIdPrefix}-mobile-tab-editor`}
            onClick={() => setMobilePane('editor')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
              mobilePane === 'editor'
                ? 'bg-[#306998] text-white shadow-xs'
                : 'text-slate-600 hover:bg-blue-50'
            }`}
          >
            Éditeur Python
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'console'}
            data-testid={`${testIdPrefix}-mobile-tab-console`}
            onClick={() => setMobilePane('console')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
              mobilePane === 'console'
                ? 'bg-[#306998] text-white shadow-xs'
                : 'text-slate-600 hover:bg-blue-50'
            }`}
          >
            Console Python
          </button>
        </div>
      </div>

      {/* Espace divisé : Éditeur (gauche) / Console Pyodide isolée (droite) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-blue-100">
        {/* ZONE GAUCHE — ÉDITEUR PYTHON */}
        <div
          className={`${
            mobilePane === 'editor' ? 'flex' : 'hidden'
          } lg:flex flex-col bg-[#0F172A] text-slate-100`}
        >
          {/* Barre d'outils éditeur */}
          <div className="px-3.5 py-2.5 bg-[#1E293B] border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#FFD43B]">
                Éditeur Python
              </span>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {lines.length} {lines.length > 1 ? 'lignes' : 'ligne'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid={`${testIdPrefix}-run-btn`}
                disabled={isRunning || isVerifying}
                onClick={() => void handleExecute()}
                className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors shadow-xs"
              >
                {isRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                )}
                <span>{isRunning ? 'Exécution…' : 'Exécuter'}</span>
              </button>

              <button
                type="button"
                data-testid={`${testIdPrefix}-indent-btn`}
                onClick={handleAutoIndent}
                title="Normaliser l'indentation (4 espaces)"
                className="px-2.5 py-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-100 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <Indent className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Indenter</span>
              </button>

              <button
                type="button"
                data-testid={`${testIdPrefix}-copy-btn`}
                onClick={() => void handleCopy()}
                className="px-2.5 py-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-100 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copied ? 'Copié ✓' : 'Copier le code'}</span>
              </button>

              <button
                type="button"
                data-testid={`${testIdPrefix}-reset-btn`}
                onClick={handleResetCode}
                className="px-2.5 py-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-100 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Réinitialiser</span>
              </button>

              <button
                type="button"
                data-testid={`${testIdPrefix}-clear-btn`}
                onClick={handleClear}
                className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 border border-rose-800/60 text-rose-200 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Effacer</span>
              </button>
            </div>
          </div>

          {/* Zone de code Python avec numéros de ligne + coloration syntaxique React */}
          <div className="relative flex h-[340px] sm:h-[390px] overflow-hidden font-mono text-[13px] leading-[1.6]">
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="w-10 sm:w-11 py-3 px-2 bg-[#0B1120] border-e border-slate-800 text-right text-slate-500 select-none overflow-hidden shrink-0 tabular-nums"
            >
              {lines.map((_, idx) => (
                <div key={idx} className="leading-[1.6]">
                  {idx + 1}
                </div>
              ))}
            </div>

            <div className="relative flex-1 min-w-0 h-full overflow-hidden">
              <pre
                ref={highlightPreRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 m-0 p-3 font-mono text-[13px] leading-[1.6] whitespace-pre overflow-hidden"
              >
                <code>
                  {tokenizedLines.map((lineTokens, lineIdx) => (
                    <span key={lineIdx} className="block">
                      {lineTokens.length === 0 ||
                      (lineTokens.length === 1 && lineTokens[0].value === '')
                        ? ' '
                        : lineTokens.map((tok, tokIdx) => (
                            <span key={tokIdx} className={getPythonTokenClass(tok.type)}>
                              {tok.value}
                            </span>
                          ))}
                    </span>
                  ))}
                </code>
              </pre>

              <textarea
                ref={textareaRef}
                data-testid={`${testIdPrefix}-textarea`}
                aria-label="Éditeur de code Python"
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                wrap="off"
                dir="ltr"
                value={code}
                onChange={(e) => updateCode(e.target.value)}
                onScroll={syncEditorScroll}
                onKeyDown={handleEditorKeyDown}
                placeholder="# Écris ton programme Python ici..."
                className="relative z-10 w-full h-full resize-none bg-transparent text-transparent caret-[#FFD43B] selection:bg-blue-500/35 p-3 font-mono text-[13px] leading-[1.6] whitespace-pre overflow-auto focus:outline-none placeholder:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* ZONE DROITE — CONSOLE PYTHON (PYODIDE ISOLÉ) */}
        <div
          className={`${
            mobilePane === 'console' ? 'flex' : 'hidden'
          } lg:flex flex-col bg-[#0B1120] text-slate-100`}
        >
          {/* Barre d'outils console */}
          <div className="px-3.5 py-2.5 bg-[#162032] border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-300">
                <Terminal className="w-3.5 h-3.5 text-[#FFD43B]" aria-hidden="true" />
                <span>Console Python</span>
              </span>
              <span className="text-[11px] font-medium text-emerald-300/90 inline-flex items-center gap-1 truncate">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {sandboxReady
                    ? 'Pyodide prêt (isolé)'
                    : sandboxLoading
                      ? 'Chargement Pyodide…'
                      : 'Bac à sable Web Worker'}
                </span>
              </span>
            </div>

            <button
              type="button"
              data-testid={`${testIdPrefix}-reset-env-btn`}
              onClick={() => void handleResetEnvironment()}
              disabled={sandboxLoading}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${sandboxLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Réinitialiser Python</span>
            </button>
          </div>

          {/* Corps de la console */}
          <div
            data-testid={`${testIdPrefix}-console`}
            className="flex-1 h-[340px] sm:h-[390px] min-h-[340px] p-4 flex flex-col justify-between overflow-y-auto gap-3"
          >
            <div className="space-y-3">
              {sandboxLoading && !sandboxReady && (
                <div
                  data-testid={`${testIdPrefix}-loading-banner`}
                  className="rounded-xl border border-sky-700/60 bg-sky-950/60 px-3.5 py-2.5 text-xs text-sky-100 flex items-center gap-2.5"
                >
                  <Loader2 className="w-4 h-4 animate-spin text-[#FFD43B] shrink-0" aria-hidden="true" />
                  <span>
                    Chargement de l’environnement Python (Pyodide WebAssembly)… Merci de patienter
                    quelques secondes.
                  </span>
                </div>
              )}

              {sandboxInitError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-700/70 bg-rose-950/70 px-3.5 py-2.5 text-xs text-rose-100 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{sandboxInitError}</span>
                </div>
              )}

              {!execState && !isRunning && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-400 leading-relaxed">
                  Clique sur <strong className="text-white">Exécuter</strong> pour lancer ton code
                  Python. Tous les affichages <code className="text-sky-300">print()</code> et les
                  saisies <code className="text-sky-300">input()</code> apparaîtront ici.
                </div>
              )}

              {execState?.output && (
                <pre
                  data-testid={`${testIdPrefix}-output`}
                  dir="ltr"
                  className="m-0 font-mono text-[13px] leading-relaxed text-slate-100 whitespace-pre-wrap break-words"
                >
                  {execState.output}
                </pre>
              )}

              {execState && execState.status === 'done' && !execState.output && (
                <p className="font-mono text-xs text-slate-400 italic">
                  (Aucune sortie print() produite par ce programme)
                </p>
              )}

              {/* Invite interactive input() inline dans la console */}
              {execState?.status === 'need_input' && (
                <form
                  onSubmit={(e) => void handleSubmitStdin(e)}
                  data-testid={`${testIdPrefix}-stdin-form`}
                  className="rounded-2xl border border-[#FFD43B]/60 bg-[#1E293B] p-3 space-y-2 animate-card-enter"
                >
                  <label
                    htmlFor={`${testIdPrefix}-stdin-field`}
                    className="block text-xs font-bold text-[#FFD43B]"
                  >
                    Saisie demandée par input() :{' '}
                    {execState.prompt ? (
                      <span className="text-white font-mono">{execState.prompt}</span>
                    ) : (
                      <span className="text-slate-300 font-normal">Tape ta réponse ci-dessous</span>
                    )}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={stdinInputRef}
                      id={`${testIdPrefix}-stdin-field`}
                      data-testid={`${testIdPrefix}-stdin-input`}
                      type="text"
                      value={stdinDraft}
                      onChange={(e) => setStdinDraft(e.target.value)}
                      placeholder="Saisis une valeur puis appuie sur Entrée…"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#0F172A] border border-slate-600 focus:border-[#FFD43B] focus:outline-none text-xs sm:text-sm font-mono text-white"
                    />
                    <button
                      type="submit"
                      data-testid={`${testIdPrefix}-stdin-submit`}
                      disabled={isRunning}
                      className="px-3.5 py-2 rounded-xl bg-[#FFD43B] hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 shrink-0"
                    >
                      <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Envoyer</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Erreur Python traduite clairement en français */}
              {execState && (execState.status === 'error' || execState.status === 'timeout') && (
                <div
                  role="alert"
                  data-testid={`${testIdPrefix}-error-banner`}
                  className="rounded-2xl border border-rose-700/80 bg-rose-950/75 p-3.5 space-y-2 text-xs text-rose-100"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle
                      className="w-4 h-4 text-rose-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="font-bold leading-relaxed">{execState.friendlyError}</p>
                  </div>
                  {execState.rawError && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowRawTraceback((p) => !p)}
                        className="text-[11px] font-semibold text-rose-300 hover:underline"
                      >
                        {showRawTraceback
                          ? 'Masquer le message Python détaillé'
                          : 'Voir le message Python détaillé'}
                      </button>
                      {showRawTraceback && (
                        <pre
                          dir="ltr"
                          className="mt-2 p-2.5 rounded-xl bg-[#0B1120] border border-rose-900/70 font-mono text-[11px] text-rose-200 whitespace-pre-wrap break-words overflow-x-auto"
                        >
                          {execState.rawError}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {execState?.status === 'done' && (
              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Programme exécuté avec succès</span>
                </span>
                <span className="text-slate-500 font-mono">Python 3 (WASM)</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Barre de validation comportementale (Exercices pratiques & Défis) */}
      {validationTests && validationTests.length > 0 && (
        <div className="p-4 sm:p-5 bg-[#F8FBFF] border-t border-blue-100 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid={`${testIdPrefix}-verify-btn`}
                disabled={isVerifying || isRunning}
                onClick={() => void handleVerifyAnswer()}
                className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs transition-colors"
              >
                {isVerifying ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{isVerifying ? 'Vérification Python…' : 'Vérifier ma réponse'}</span>
              </button>

              {canRevealSolution && (
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-toggle-solution-btn`}
                  onClick={() => setShowSolution((prev) => !prev)}
                  className="px-4 py-2.5 rounded-xl bg-white border border-blue-200 hover:border-blue-400 text-blue-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Eye className="w-4 h-4" aria-hidden="true" />
                  <span>{showSolution ? 'Masquer la correction' : 'Voir la correction'}</span>
                </button>
              )}

              {solutionCode && lockSolutionUntilPass && !canRevealSolution && (
                <span className="text-xs font-medium text-slate-500">
                  Valide d’abord ton programme à 20/20 pour débloquer la correction officielle.
                </span>
              )}
            </div>

            {evalResult && (
              <span
                data-testid={`${testIdPrefix}-score-badge`}
                className={`px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-extrabold tabular-nums ${
                  evalResult.passed
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                Score : {evalResult.score} / {evalResult.maxScore} ({evalResult.passedCount}/
                {evalResult.totalChecks} tests)
              </span>
            )}
          </div>

          {evalResult && (
            <div
              role="status"
              data-testid={`${testIdPrefix}-eval-feedback`}
              className={`rounded-2xl border p-4 space-y-3 animate-card-enter ${
                evalResult.passed
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-white border-amber-200'
              }`}
            >
              <p
                className={`text-sm font-extrabold ${
                  evalResult.passed ? 'text-emerald-900' : 'text-amber-900'
                }`}
              >
                {evalResult.summaryFeedback}
              </p>

              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {evalResult.checks.map((chk) => (
                  <li
                    key={chk.id}
                    className={`rounded-xl border px-3 py-2 text-xs flex items-start gap-2 ${
                      chk.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50/80 border-amber-200 text-amber-950'
                    }`}
                  >
                    {chk.ok ? (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertCircle
                        className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold leading-snug">{chk.label}</p>
                      {!chk.ok && (
                        <p className="text-[11px] text-amber-900/90 mt-0.5 leading-snug">
                          {chk.hint}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {evalResult.passed && explanation && (
                <div className="rounded-xl bg-white border border-emerald-200 px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed">
                  <strong className="text-emerald-800">Explication pédagogique : </strong>
                  {explanation}
                </div>
              )}
            </div>
          )}

          {showSolution && solutionCode && (
            <div
              data-testid={`${testIdPrefix}-solution-panel`}
              className="rounded-2xl bg-slate-900 text-slate-100 p-4 space-y-3 animate-card-enter"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#FFD43B]">
                  Correction recommandée
                </p>
                <button
                  type="button"
                  onClick={() => {
                    updateCode(solutionCode);
                    setExecState(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                >
                  Charger cette correction dans l&apos;éditeur
                </button>
              </div>
              <pre
                dir="ltr"
                className="text-xs font-mono text-sky-100 overflow-x-auto leading-relaxed"
              >
                <code>{solutionCode}</code>
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
