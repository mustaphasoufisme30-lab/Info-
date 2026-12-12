import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Eraser,
  Eye,
  Indent,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildSafeSandboxedSrcdoc,
  evaluateHtmlSubmission,
  formatHtmlIndentation,
  tokenizeHtmlLine,
  type HtmlEvaluationResult,
  type HtmlToken,
  type HtmlValidationRule,
} from '../utils/htmlLabEngine';

interface HtmlSimulatorProps {
  title?: string;
  subtitle?: string;
  initialCode: string;
  resetCode?: string;
  controlledCode?: string;
  onCodeChange?: (nextCode: string) => void;
  validationRules?: HtmlValidationRule[];
  solutionCode?: string;
  explanation?: string;
  lockSolutionUntilPass?: boolean;
  alreadyPassed?: boolean;
  onEvaluated?: (result: HtmlEvaluationResult, code: string) => void;
  testIdPrefix?: string;
}

function getTokenClass(type: HtmlToken['type']): string {
  switch (type) {
    case 'doctype':
      return 'text-amber-300 font-semibold';
    case 'comment':
      return 'text-slate-400 italic';
    case 'tag':
      return 'text-sky-400 font-semibold';
    case 'attr':
      return 'text-emerald-300';
    case 'string':
      return 'text-amber-200';
    case 'text':
    default:
      return 'text-slate-100';
  }
}

export function HtmlSimulator({
  title = 'Simulateur HTML interactif',
  subtitle = 'Écris ou modifie ton code HTML à gauche puis clique sur « Exécuter » pour observer le rendu réel à droite.',
  initialCode,
  resetCode,
  controlledCode,
  onCodeChange,
  validationRules,
  solutionCode,
  explanation,
  lockSolutionUntilPass = false,
  alreadyPassed = false,
  onEvaluated,
  testIdPrefix = 'html-sim',
}: HtmlSimulatorProps) {
  const [internalCode, setInternalCode] = useState<string>(controlledCode ?? initialCode);
  const code = controlledCode !== undefined ? controlledCode : internalCode;

  const [executedCode, setExecutedCode] = useState<string>(controlledCode ?? initialCode);
  const [previewTick, setPreviewTick] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [evalResult, setEvalResult] = useState<HtmlEvaluationResult | null>(null);
  const [showSolution, setShowSolution] = useState<boolean>(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightPreRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isFullscreen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isFullscreen]);

  const updateCode = (next: string) => {
    if (controlledCode === undefined) {
      setInternalCode(next);
    }
    onCodeChange?.(next);
  };

  const lines = useMemo(() => code.split('\n'), [code]);
  const tokenizedLines = useMemo(
    () => lines.map((line) => tokenizeHtmlLine(line)),
    [lines]
  );

  const safeSrcdoc = useMemo(
    () => buildSafeSandboxedSrcdoc(executedCode),
    [executedCode]
  );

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

  const handleExecute = () => {
    setExecutedCode(code);
    setPreviewTick((n) => n + 1);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobilePane('preview');
    }
  };

  const handleRefreshPreview = () => {
    setExecutedCode(code);
    setPreviewTick((n) => n + 1);
  };

  const handleReset = () => {
    const targetReset = resetCode ?? initialCode;
    updateCode(targetReset);
    setExecutedCode(targetReset);
    setEvalResult(null);
    setShowSolution(false);
    setPreviewTick((n) => n + 1);
  };

  const handleClear = () => {
    updateCode('');
    setExecutedCode('');
    setEvalResult(null);
    setShowSolution(false);
    setPreviewTick((n) => n + 1);
    textareaRef.current?.focus();
  };

  const handleAutoIndent = () => {
    const formatted = formatHtmlIndentation(code);
    updateCode(formatted);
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

  const handleVerifyAnswer = () => {
    if (!validationRules) return;
    setExecutedCode(code);
    setPreviewTick((n) => n + 1);
    const result = evaluateHtmlSubmission(code, validationRules);
    setEvalResult(result);
    onEvaluated?.(result, code);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;

    if (e.key === 'Tab') {
      e.preventDefault();
      const next = `${code.slice(0, start)}  ${code.slice(end)}`;
      updateCode(next);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 2;
      });
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const before = code.slice(0, start);
      const after = code.slice(end);
      const lastLine = before.split('\n').pop() ?? '';
      const baseIndentMatch = lastLine.match(/^\s*/);
      let nextIndent = baseIndentMatch ? baseIndentMatch[0] : '';
      if (/<[a-zA-Z0-9-]+(?:\s[^>]*)?>\s*$/.test(lastLine.trim()) && !/\/>$/.test(lastLine.trim()) && !/^<(?:!doctype|br|hr|img|input|meta|link)\b/i.test(lastLine.trim())) {
        nextIndent += '  ';
      }
      const insertion = `\n${nextIndent}`;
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
      {/* En-tête simulateur + actions principales */}
      <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-[#EFF6FF] via-white to-[#F0F7FF] border-b border-blue-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-blue-600 text-white inline-flex items-center justify-center shrink-0 shadow-xs">
            <Code2 className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900">
              {title}
            </h3>
            <p className="text-xs text-slate-600 leading-snug">{subtitle}</p>
          </div>
        </div>

        {/* Sélecteur Éditeur / Aperçu sur mobile & tablette */}
        <div
          className="flex lg:hidden items-center gap-1 p-1 rounded-xl bg-white border border-blue-100 w-full sm:w-auto"
          role="tablist"
          aria-label="Basculer entre éditeur et aperçu"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'editor'}
            data-testid={`${testIdPrefix}-mobile-tab-editor`}
            onClick={() => setMobilePane('editor')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
              mobilePane === 'editor'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-blue-50'
            }`}
          >
            Éditeur HTML
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'preview'}
            data-testid={`${testIdPrefix}-mobile-tab-preview`}
            onClick={() => setMobilePane('preview')}
            className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
              mobilePane === 'preview'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-blue-50'
            }`}
          >
            Aperçu en direct
          </button>
        </div>
      </div>

      {/* Espace divisé Éditeur (gauche) / Résultat sandboxed (droite) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-blue-100">
        {/* ZONE GAUCHE — ÉDITEUR HTML */}
        <div
          className={`${
            mobilePane === 'editor' ? 'flex' : 'hidden'
          } lg:flex flex-col bg-[#0F172A] text-slate-100`}
        >
          {/* Barre d'outils éditeur */}
          <div className="px-3.5 py-2.5 bg-[#1E293B] border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
                Éditeur HTML
              </span>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {lines.length} {lines.length > 1 ? 'lignes' : 'ligne'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid={`${testIdPrefix}-run-btn`}
                onClick={handleExecute}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Exécuter</span>
              </button>

              <button
                type="button"
                data-testid={`${testIdPrefix}-indent-btn`}
                onClick={handleAutoIndent}
                title="Réindenter le code HTML"
                className="px-2.5 py-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-100 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <Indent className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Indenter</span>
              </button>

              <button
                type="button"
                data-testid={`${testIdPrefix}-copy-btn`}
                onClick={handleCopy}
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
                onClick={handleReset}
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

          {/* Zone de code avec numéros de ligne + coloration syntaxique + textarea */}
          <div className="relative flex h-[340px] sm:h-[390px] overflow-hidden font-mono text-[13px] leading-[1.6]">
            {/* Numéros de lignes */}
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

            {/* Superposition coloration syntaxique + saisie */}
            <div className="relative flex-1 min-w-0 h-full overflow-hidden">
              <pre
                ref={highlightPreRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 m-0 p-3 font-mono text-[13px] leading-[1.6] whitespace-pre overflow-hidden"
              >
                <code>
                  {tokenizedLines.map((lineTokens, lineIdx) => (
                    <span key={lineIdx} className="block">
                      {lineTokens.length === 0 || (lineTokens.length === 1 && lineTokens[0].value === '')
                        ? ' '
                        : lineTokens.map((tok, tokIdx) => (
                            <span key={tokIdx} className={getTokenClass(tok.type)}>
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
                aria-label="Éditeur de code HTML"
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                wrap="off"
                value={code}
                onChange={(e) => updateCode(e.target.value)}
                onScroll={syncEditorScroll}
                onKeyDown={handleEditorKeyDown}
                placeholder="Écris ton code HTML ici..."
                className="relative z-10 w-full h-full resize-none bg-transparent text-transparent caret-sky-300 selection:bg-blue-500/35 p-3 font-mono text-[13px] leading-[1.6] whitespace-pre overflow-auto focus:outline-none placeholder:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* ZONE DROITE — RÉSULTAT EN DIRECT (IFRAME SANDBOXED) */}
        <div
          className={`${
            mobilePane === 'preview' ? 'flex' : 'hidden'
          } lg:flex flex-col bg-slate-50`}
        >
          {/* Barre d'outils aperçu */}
          <div className="px-3.5 py-2.5 bg-white border-b border-blue-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-blue-800">
                <Eye className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                <span>Résultat</span>
              </span>
              <span className="text-[11px] font-medium text-slate-500 inline-flex items-center gap-1 truncate">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                <span className="truncate">Aperçu isolé sécurisé</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid={`${testIdPrefix}-refresh-btn`}
                onClick={handleRefreshPreview}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-slate-700 hover:text-blue-700 text-xs font-bold inline-flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Actualiser</span>
              </button>

              <button
                type="button"
                data-testid={`${testIdPrefix}-fullscreen-btn`}
                onClick={() => setIsFullscreen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-bold inline-flex items-center gap-1 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Plein écran</span>
              </button>
            </div>
          </div>

          <div className="flex-1 bg-white h-[340px] sm:h-[390px] min-h-[340px]">
            <iframe
              key={`${testIdPrefix}-preview-${previewTick}`}
              data-testid={`${testIdPrefix}-iframe`}
              title="Aperçu en direct de la page HTML"
              sandbox="allow-forms"
              referrerPolicy="no-referrer"
              srcDoc={safeSrcdoc}
              className="w-full h-full border-0 bg-white"
            />
          </div>
        </div>
      </div>

      {/* Barre de validation pédagogique (uniquement lorsque des règles sont fournies : Pratiquer HTML / Défis HTML) */}
      {validationRules && validationRules.length > 0 && (
        <div className="p-4 sm:p-5 bg-[#F8FBFF] border-t border-blue-100 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid={`${testIdPrefix}-verify-btn`}
                onClick={handleVerifyAnswer}
                className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs transition-colors"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Vérifier ma réponse</span>
              </button>

              {canRevealSolution && (
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-toggle-solution-btn`}
                  onClick={() => setShowSolution((prev) => !prev)}
                  className="px-4 py-2.5 rounded-xl bg-white border border-blue-200 hover:border-blue-400 text-blue-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Eye className="w-4 h-4" aria-hidden="true" />
                  <span>{showSolution ? 'Masquer la solution' : 'Voir la solution'}</span>
                </button>
              )}

              {solutionCode && lockSolutionUntilPass && !canRevealSolution && (
                <span className="text-xs font-medium text-slate-500">
                  Valide d’abord le défi pour débloquer le corrigé officiel.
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
                {evalResult.totalChecks} critères)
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
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold leading-snug">{chk.label}</p>
                      {!chk.ok && <p className="text-[11px] text-amber-900/90 mt-0.5">{chk.hint}</p>}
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
                <p className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
                  Solution recommandée
                </p>
                <button
                  type="button"
                  onClick={() => {
                    updateCode(solutionCode);
                    setExecutedCode(solutionCode);
                    setPreviewTick((n) => n + 1);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                >
                  Charger cette solution dans l&apos;éditeur
                </button>
              </div>
              <pre className="text-xs font-mono text-sky-100 overflow-x-auto leading-relaxed">
                <code>{solutionCode}</code>
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Modale Plein écran pour l'aperçu HTML */}
      {isFullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu HTML en plein écran"
          data-testid={`${testIdPrefix}-fullscreen-modal`}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs p-3 sm:p-6 flex flex-col"
        >
          <div className="bg-white rounded-2xl border border-blue-200 shadow-2xl flex-1 flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-[#EFF6FF] border-b border-blue-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <span className="font-display text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  Aperçu en plein écran
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefreshPreview}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:text-blue-700 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Actualiser</span>
                </button>
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-close-fullscreen-btn`}
                  onClick={() => setIsFullscreen(false)}
                  aria-label="Fermer le plein écran"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Quitter</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  aria-label="Fermer"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <iframe
              key={`${testIdPrefix}-fs-${previewTick}`}
              title="Aperçu HTML plein écran"
              sandbox="allow-forms"
              referrerPolicy="no-referrer"
              srcDoc={safeSrcdoc}
              className="flex-1 w-full border-0 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
