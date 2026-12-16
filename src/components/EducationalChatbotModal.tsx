import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { Student } from '../types';
import {
  ASSISTANT_STARTER_PROMPTS,
  validateAssistantMessage,
  type AssistantChatMessage,
} from '../utils/assistantLogic';
import {
  computeStudentQuotaState,
  createProfQuotaState,
  formatQuotaCounterText,
  formatQuotaExhaustedText,
  type AssistantQuotaInfo,
} from '../utils/assistantQuota';

interface EducationalChatbotModalProps {
  student?: Student | null;
  schoolDailyLimit?: number;
  isProfMode?: boolean;
  getProfIdToken?: () => Promise<string | null>;
  onClose: () => void;
}

interface ChatStreamMessage extends AssistantChatMessage {
  failed?: boolean;
}

export function EducationalChatbotModal({
  student = null,
  schoolDailyLimit,
  isProfMode = false,
  getProfIdToken,
  onClose,
}: EducationalChatbotModalProps) {
  const { lang, t } = useLanguage();
  const [messages, setMessages] = useState<ChatStreamMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedText, setLastFailedText] = useState<string | null>(null);
  const [quota, setQuota] = useState<AssistantQuotaInfo>(() =>
    isProfMode
      ? createProfQuotaState()
      : computeStudentQuotaState(
          student,
          schoolDailyLimit,
          new Date(),
          student ? 'student' : 'guest'
        )
  );
  const [syncingQuota, setSyncingQuota] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const getProfIdTokenRef = useRef(getProfIdToken);
  getProfIdTokenRef.current = getProfIdToken;

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  // Synchronisation serveur du quota au chargement et à chaque changement d'élève/limite
  useEffect(() => {
    let cancelled = false;
    setQuota(
      isProfMode
        ? createProfQuotaState()
        : computeStudentQuotaState(
            student,
            schoolDailyLimit,
            new Date(),
            student ? 'student' : 'guest'
          )
    );

    const syncQuotaFromServer = async () => {
      setSyncingQuota(true);
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (isProfMode && getProfIdTokenRef.current) {
          const token = await getProfIdTokenRef.current().catch(() => null);
          if (token) {
            headers.Authorization = `Bearer ${token}`;
          }
        }
        const response = await fetch('/api/assistant-chat', {
          method: 'POST',
          headers,
          credentials: 'same-origin',
          body: JSON.stringify({
            action: 'quota',
            lang,
            studentId: student?.id,
            studentCode: student?.codeEleve,
            studentNom: student?.nom,
            studentPrenom: student?.prenom,
          }),
        });
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const payload = (await response.json().catch(() => ({}))) as {
            quota?: AssistantQuotaInfo;
          };
          if (!cancelled && payload.quota) {
            setQuota(payload.quota);
          }
        }
      } catch {
        // Fallback sur les données Firestore temps réel si réseau indisponible
      } finally {
        if (!cancelled) {
          setSyncingQuota(false);
        }
      }
    };

    void syncQuotaFromServer();
    return () => {
      cancelled = true;
    };
  }, [
    student?.id,
    student?.codeEleve,
    student?.aiQuotaDate,
    student?.aiQuotaUsed,
    student?.aiQuotaLimit,
    schoolDailyLimit,
    isProfMode,
    lang,
  ]);

  const isExhausted = !quota.unlimited && quota.remaining <= 0;

  const sendMessage = async (rawText: string, retryExisting = false) => {
    if (isExhausted) {
      setErrorMsg(formatQuotaExhaustedText(quota.limit, lang));
      return;
    }

    const check = validateAssistantMessage(rawText);
    if (!check.ok) {
      setErrorMsg(check.error);
      return;
    }

    setErrorMsg(null);
    setLastFailedText(null);

    const validHistory = messages.filter((m) => !m.failed);
    const historySnapshot = validHistory.map((m) => ({
      role: m.role,
      text: m.text,
    }));

    const userMsgId = `user-${Date.now()}`;
    const userMsg: ChatStreamMessage = {
      id: userMsgId,
      role: 'user',
      text: check.message,
      createdAt: new Date().toISOString(),
    };

    if (retryExisting) {
      setMessages([...validHistory, userMsg]);
    } else {
      setMessages((prev) => [...prev.filter((m) => !m.failed), userMsg]);
      setInput('');
    }
    setSending(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (isProfMode && getProfIdToken) {
        const token = await getProfIdToken().catch(() => null);
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
      }

      const response = await fetch('/api/assistant-chat', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'chat',
          message: check.message,
          lang,
          history: historySnapshot,
          studentId: student?.id,
          studentCode: student?.codeEleve,
          studentNom: student?.nom,
          studentPrenom: student?.prenom,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const payload = isJson
        ? ((await response.json().catch(() => ({}))) as {
            reply?: string;
            error?: string;
            quota?: AssistantQuotaInfo;
            quotaExhausted?: boolean;
          })
        : {};

      if (payload.quota) {
        setQuota(payload.quota);
      }

      if (!response.ok || !payload.reply) {
        if (response.status === 429 || payload.quotaExhausted) {
          setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
          setLastFailedText(null);
          setErrorMsg(
            payload.error ||
              formatQuotaExhaustedText(payload.quota?.limit ?? quota.limit, lang)
          );
          return;
        }

        setMessages((prev) =>
          prev.map((m) => (m.id === userMsgId ? { ...m, failed: true } : m))
        );
        setLastFailedText(check.message);
        if (!isJson) {
          setErrorMsg(
            `Le service serveur de l'assistant IA est indisponible (HTTP ${response.status}). Vérifie le déploiement de /api/assistant-chat et réessaie.`
          );
        } else {
          setErrorMsg(
            payload.error ||
              "L'assistant IA n'a pas pu répondre pour le moment. Réessaie."
          );
        }
        return;
      }

      const botMsg: ChatStreamMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        text: payload.reply,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.id === userMsgId ? { ...m, failed: true } : m))
      );
      setLastFailedText(check.message);
      setErrorMsg("Erreur de connexion au serveur de l'assistant IA. Réessaie.");
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || isExhausted) return;
    void sendMessage(input);
  };

  const handleReset = () => {
    setMessages([]);
    setErrorMsg(null);
    setLastFailedText(null);
    setInput('');
    inputRef.current?.focus();
  };

  const starterPrompts = ASSISTANT_STARTER_PROMPTS[lang];
  const progressBarColor = isExhausted
    ? 'bg-rose-500'
    : quota.remaining <= 2
      ? 'bg-amber-500'
      : 'bg-gradient-to-r from-[#7E22FA] to-[#4F46E5]';
  const counterBadgeColor = isExhausted
    ? 'bg-rose-50 text-rose-700 border-rose-200'
    : quota.remaining <= 2
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-violet-50 text-violet-800 border-violet-200';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chatbot-modal-title"
        data-testid="educational-chatbot-modal"
        className="w-full max-w-2xl bg-white rounded-[24px] shadow-2xl border border-violet-200 overflow-hidden flex flex-col max-h-[88vh] animate-card-enter"
      >
        {/* Header violet fidèle à la carte Assistant IA */}
        <div className="bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#4F46E5] px-5 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/20 border border-white/25 flex items-center justify-center shrink-0">
              <Bot className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="chatbot-modal-title"
                className="font-display text-lg sm:text-xl font-extrabold text-white truncate"
              >
                {t.chatbotTitle}
              </h2>
              <p className="text-xs text-violet-100 truncate">{t.chatbotSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                aria-label={t.chatbotReset}
                title={t.chatbotReset}
                className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t.chatbotReset}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t.chatbotClose}
              data-testid="chatbot-close-btn"
              className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Bandeau quota journalier au-dessus de la zone de discussion */}
        <div
          data-testid="chatbot-quota-panel"
          className="px-4 sm:px-5 py-2.5 bg-white border-b border-violet-100 space-y-1.5"
        >
          {quota.unlimited ? (
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-700">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Mode Professeur · Questions illimitées</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold">
                ∞
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p
                  data-testid="chatbot-quota-counter"
                  className="text-xs sm:text-sm font-extrabold text-slate-800 tabular-nums"
                >
                  {formatQuotaCounterText(quota.remaining, quota.limit, lang)}
                </p>
                <span
                  className={`px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold tabular-nums shrink-0 ${counterBadgeColor}`}
                >
                  {syncingQuota ? '…' : `${quota.remaining}/${quota.limit}`}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={formatQuotaCounterText(quota.remaining, quota.limit, lang)}
                aria-valuemin={0}
                aria-valuemax={quota.limit}
                aria-valuenow={quota.remaining}
                data-testid="chatbot-quota-bar"
                className="w-full h-2 rounded-full bg-slate-100 overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
                  style={{ width: `${quota.percentRemaining}%` }}
                />
              </div>
            </>
          )}
        </div>

        {/* Conversation stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F8F7FF]">
          {/* Welcome message */}
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-violet-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Bot className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="max-w-[85%] rounded-2xl rounded-ss-xs bg-white border border-violet-100 px-4 py-3 text-sm text-slate-800 shadow-xs leading-relaxed">
              {t.chatbotWelcome}
            </div>
          </div>

          {/* Starter question suggestions */}
          {messages.length === 0 && !isExhausted && (
            <div className="ps-12 space-y-2">
              <p className="text-xs font-bold text-violet-800 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-violet-600" aria-hidden="true" />
                <span>{t.chatbotSuggestionsLabel}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending || isExhausted}
                    onClick={() => void sendMessage(prompt)}
                    className="text-start text-xs font-semibold text-violet-900 bg-white hover:bg-violet-50 disabled:opacity-50 border border-violet-200 hover:border-violet-400 rounded-xl px-3 py-2 transition-colors shadow-2xs"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-xs ${
                    isUser
                      ? 'bg-[#0B73E6] text-white'
                      : 'bg-violet-600 text-white'
                  }`}
                >
                  {isUser ? (
                    <User className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Bot className="w-4 h-4" aria-hidden="true" />
                  )}
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'bg-[#6D28D9] text-white rounded-se-xs shadow-sm'
                      : 'bg-white border border-violet-100 text-slate-800 rounded-ss-xs shadow-xs'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-violet-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="rounded-2xl rounded-ss-xs bg-white border border-violet-100 px-4 py-3 text-sm text-violet-700 font-semibold inline-flex items-center gap-2 shadow-xs">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>{t.chatbotThinking}</span>
              </div>
            </div>
          )}

          {isExhausted && (
            <div
              role="status"
              data-testid="chatbot-quota-exhausted"
              className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3.5 text-xs sm:text-sm font-bold text-amber-950 flex items-start gap-2.5 shadow-2xs"
            >
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formatQuotaExhaustedText(quota.limit, lang)}</span>
            </div>
          )}

          {errorMsg && !isExhausted && (
            <div
              role="alert"
              data-testid="chatbot-error-alert"
              className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-800 flex flex-wrap items-center justify-between gap-2.5"
            >
              <span>⚠️ {errorMsg}</span>
              {lastFailedText && !isExhausted && (
                <button
                  type="button"
                  disabled={sending || isExhausted}
                  onClick={() => void sendMessage(lastFailedText, true)}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Réessayer</span>
                </button>
              )}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input form */}
        <form
          onSubmit={handleFormSubmit}
          className="p-3.5 sm:p-4 bg-white border-t border-violet-100 flex items-center gap-2.5"
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            disabled={sending || isExhausted}
            placeholder={
              isExhausted
                ? formatQuotaExhaustedText(quota.limit, lang)
                : t.chatbotPlaceholder
            }
            aria-label={t.chatbotPlaceholder}
            data-testid="chatbot-input"
            className="flex-1 min-w-0 px-4 py-3 rounded-full border border-slate-300 bg-slate-50 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm text-slate-900 disabled:opacity-60 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={sending || isExhausted || !input.trim()}
            data-testid="chatbot-send-btn"
            className="min-h-[44px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#7E22FA] to-[#5B0FD6] hover:from-[#6D28D9] hover:to-[#4C1D95] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm inline-flex items-center gap-2 transition-all shadow-sm shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Send className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            <span>{t.chatbotSend}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
