import { GoogleGenAI } from '@google/genai';
import {
  buildAssistantInteractionInput,
  buildAssistantSystemInstruction,
  normalizeAssistantLang,
  sanitizeAssistantHistory,
  validateAssistantMessage,
} from './assistantLogic';

export const ASSISTANT_MODELS = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;

export interface AssistantServerResult {
  status: number;
  body: { reply: string } | { error: string };
}

export function resolveServerGeminiApiKey(
  env: Record<string, string | undefined> = process.env
): string {
  return (
    env.GEMINI_API_KEY ||
    env.VITE_GEMINI_API_KEY ||
    env.VITE_API_KEY ||
    env.API_KEY ||
    ''
  ).trim();
}

export function parseAssistantRequestBody(rawBody: unknown): Record<string, unknown> {
  if (typeof rawBody === 'string') {
    try {
      const parsed = JSON.parse(rawBody);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (rawBody && typeof rawBody === 'object') {
    return rawBody as Record<string, unknown>;
  }
  return {};
}

function isModelUnavailableError(message: string): boolean {
  return /404|NOT_FOUND|not found|is not supported|unsupported model/i.test(message);
}

function extractTextFromInteraction(interaction: {
  output_text?: string;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
}): string {
  const direct = interaction.output_text?.trim();
  if (direct) return direct;
  if (!Array.isArray(interaction.steps)) return '';
  for (let i = interaction.steps.length - 1; i >= 0; i -= 1) {
    const step = interaction.steps[i];
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      const joined = step.content
        .filter((part) => part?.type === 'text' && typeof part.text === 'string')
        .map((part) => part.text ?? '')
        .join('')
        .trim();
      if (joined) return joined;
    }
  }
  return '';
}

export function mapAssistantUpstreamError(rawMsg: string): AssistantServerResult {
  if (/429|RESOURCE_EXHAUSTED/i.test(rawMsg)) {
    return {
      status: 429,
      body: {
        error:
          "Le quota de requêtes de l'assistant IA est temporairement atteint. Réessaie dans quelques instants.",
      },
    };
  }
  if (/401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)) {
    return {
      status: 502,
      body: {
        error:
          'Erreur de configuration de la clé API Gemini (vérifie GEMINI_API_KEY ou VITE_GEMINI_API_KEY dans les paramètres).',
      },
    };
  }
  return {
    status: 502,
    body: {
      error: "Impossible de joindre l'assistant IA pour le moment. Réessaie.",
    },
  };
}

export async function handleAssistantChatRequest(
  rawBody: unknown,
  env: Record<string, string | undefined> = process.env
): Promise<AssistantServerResult> {
  const body = parseAssistantRequestBody(rawBody);
  const validation = validateAssistantMessage(body.message);
  if (!validation.ok) {
    return { status: 400, body: { error: validation.error } };
  }

  const apiKey = resolveServerGeminiApiKey(env);
  if (!apiKey) {
    return {
      status: 503,
      body: {
        error:
          "L'assistant IA n'est pas encore configuré sur le serveur (clé GEMINI_API_KEY manquante).",
      },
    };
  }

  const lang = normalizeAssistantLang(body.lang);
  const history = sanitizeAssistantHistory(body.history);
  const input = buildAssistantInteractionInput(history, validation.message);
  const systemInstruction = buildAssistantSystemInstruction(lang);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  let lastErrorMsg = '';
  for (let i = 0; i < ASSISTANT_MODELS.length; i += 1) {
    const model = ASSISTANT_MODELS[i];
    try {
      const interaction = await ai.interactions.create({
        model,
        input,
        system_instruction: systemInstruction,
        ...(model === 'gemini-4-hydrogen'
          ? { generation_config: { thinking_level: 'low' } }
          : {}),
        store: false,
      });

      const reply = extractTextFromInteraction(
        interaction as {
          output_text?: string;
          steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
        }
      );

      if (!reply) {
        return {
          status: 502,
          body: {
            error: "L'assistant n'a retourné aucune réponse. Réessaie dans un instant.",
          },
        };
      }

      return { status: 200, body: { reply } };
    } catch (err) {
      lastErrorMsg = err instanceof Error ? err.message : String(err);
      const hasFallback = i < ASSISTANT_MODELS.length - 1;
      if (hasFallback && isModelUnavailableError(lastErrorMsg)) {
        continue;
      }
      if (!/404|NOT_FOUND|interactions/i.test(lastErrorMsg)) {
        return mapAssistantUpstreamError(lastErrorMsg);
      }
    }
  }

  try {
    const contents = [
      ...history.map((item) => ({
        role: item.role,
        parts: [{ text: item.text }],
      })),
      {
        role: 'user' as const,
        parts: [{ text: validation.message }],
      },
    ];
    const fallbackRes = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents,
      config: {
        systemInstruction,
      },
    });
    const reply = fallbackRes.text?.trim();
    if (reply) {
      return { status: 200, body: { reply } };
    }
    return {
      status: 502,
      body: {
        error: "L'assistant n'a retourné aucune réponse. Réessaie dans un instant.",
      },
    };
  } catch (fallbackErr) {
    const msg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
    return mapAssistantUpstreamError(msg || lastErrorMsg);
  }
}
