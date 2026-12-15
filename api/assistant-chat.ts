import { GoogleGenAI } from '@google/genai';

type AssistantLang = 'fr' | 'en' | 'ar';

interface ServerlessRequest {
  method?: string;
  body?: unknown;
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array | string>;
}

interface ServerlessResponse {
  statusCode?: number;
  status?: (code: number) => ServerlessResponse;
  json?: (body: unknown) => void;
  setHeader?: (name: string, value: string) => void;
  end?: (chunk?: string) => void;
}

const MAX_MESSAGE_LENGTH = 1500;
const MAX_HISTORY_TURNS = 12;

function normalizeLang(value: unknown): AssistantLang {
  if (value === 'ar' || value === 'en' || value === 'fr') return value;
  return 'fr';
}

function buildSystemInstruction(lang: AssistantLang): string {
  if (lang === 'ar') {
    return [
      'أنت المساعد التربوي الذكي لمنصة "Informatique Collège" لتلاميذ الإعدادي (1APIC و 2APIC و 3APIC).',
      'اشرح مفاهيم المعلوميات (Microsoft Word و Microsoft Excel و HTML والبرمجة بلغة Python ومكونات الحاسوب) بأسلوب بسيط وواضح ومشجع خطوة بخطوة.',
      'أجب باللغة العربية ما لم يكتب التلميذ بلغة أخرى، وقدم أمثلة تطبيقية مختصرة.',
    ].join(' ');
  }
  if (lang === 'en') {
    return [
      'You are the educational AI assistant for "Informatique Collège", helping middle school students (1APIC, 2APIC, 3APIC).',
      'Explain computing concepts (Microsoft Word, Microsoft Excel, HTML web creation, Python programming, and computer basics) clearly, warmly, and step by step.',
      'Keep answers concise (under 180 words unless the student asks for more) and include a small practical example when helpful.',
    ].join(' ');
  }
  return [
    'Tu es l’Assistant IA éducatif de la plateforme « Informatique Collège » (niveaux 1APIC, 2APIC et 3APIC).',
    'Tu aides les élèves et les parents avec bienveillance en informatique : Microsoft Word, Microsoft Excel (formules SI, SOMME, MOYENNE, RECHERCHEV), création de sites Web HTML, programmation Python et bases de l’ordinateur.',
    'Réponds en français clair, structuré et pédagogique avec de courts exemples pratiques adaptés aux collégiens (environ 150 mots maximum sauf demande détaillée).',
  ].join(' ');
}

function sanitizeHistory(
  rawHistory: unknown
): Array<{ role: 'user' | 'model'; text: string }> {
  if (!Array.isArray(rawHistory)) return [];
  const turns: Array<{ role: 'user' | 'model'; text: string }> = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const rawRole = (item as { role?: unknown }).role;
    const rawText = (item as { text?: unknown }).text;
    const failed = (item as { failed?: unknown }).failed;
    if (failed === true || typeof rawText !== 'string') continue;
    const text = rawText.trim().slice(0, MAX_MESSAGE_LENGTH);
    if (!text) continue;
    const role: 'user' | 'model' =
      rawRole === 'assistant' || rawRole === 'model' ? 'model' : 'user';
    const last = turns[turns.length - 1];
    if (last && last.role === role) {
      last.text = `${last.text}\n${text}`.slice(0, MAX_MESSAGE_LENGTH);
    } else {
      turns.push({ role, text });
    }
  }
  while (turns.length > 0 && turns[turns.length - 1].role === 'user') {
    turns.pop();
  }
  return turns.slice(-MAX_HISTORY_TURNS);
}

async function readRequestBody(req: ServerlessRequest): Promise<Record<string, unknown>> {
  let raw = req.body;
  if (raw === undefined && typeof req[Symbol.asyncIterator] === 'function') {
    const chunks: string[] = [];
    for await (const chunk of req as AsyncIterable<Uint8Array | string>) {
      chunks.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));
    }
    raw = chunks.join('');
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (raw && typeof raw === 'object') {
    return raw as Record<string, unknown>;
  }
  return {};
}

function sendJson(res: ServerlessResponse, statusCode: number, payload: unknown): void {
  res.setHeader?.('Content-Type', 'application/json; charset=utf-8');
  if (typeof res.status === 'function') {
    const chained = res.status(statusCode);
    if (typeof chained?.json === 'function') {
      chained.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.end?.(JSON.stringify(payload));
}

function extractInteractionText(interaction: {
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

function mapUpstreamError(rawMsg: string): { status: number; error: string } {
  if (/429|RESOURCE_EXHAUSTED/i.test(rawMsg)) {
    return {
      status: 429,
      error:
        "Le quota de requêtes de l'assistant IA est temporairement atteint. Réessaie dans quelques instants.",
    };
  }
  if (/401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)) {
    return {
      status: 502,
      error:
        'Erreur de configuration de la clé API Gemini (vérifie GEMINI_API_KEY ou VITE_GEMINI_API_KEY sur Vercel).',
    };
  }
  return {
    status: 502,
    error: "Impossible de joindre l'assistant IA pour le moment. Réessaie.",
  };
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  try {
    if (req.method === 'OPTIONS') {
      res.setHeader?.('Allow', 'POST, OPTIONS');
      if (typeof res.status === 'function') {
        const chained = res.status(204);
        if (typeof chained?.end === 'function') {
          chained.end();
          return;
        }
      }
      res.statusCode = 204;
      res.end?.();
      return;
    }

    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST, OPTIONS');
      sendJson(res, 405, { error: 'Méthode non autorisée.' });
      return;
    }

    const body = await readRequestBody(req);
    const cleanedMessage =
      typeof body.message === 'string'
        ? body.message.replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_LENGTH)
        : '';

    if (!cleanedMessage) {
      sendJson(res, 400, { error: 'Écris une question avant d’envoyer ton message.' });
      return;
    }

    const apiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.VITE_GEMINI_API_KEY ||
      process.env.VITE_API_KEY ||
      process.env.API_KEY ||
      ''
    ).trim();

    if (!apiKey) {
      sendJson(res, 503, {
        error:
          "L'assistant IA n'est pas encore configuré sur le serveur (clé GEMINI_API_KEY ou VITE_GEMINI_API_KEY manquante).",
      });
      return;
    }

    const lang = normalizeLang(body.lang);
    const history = sanitizeHistory(body.history);
    const systemInstruction = buildSystemInstruction(lang);

    const interactionInput = [
      ...history.map((item) => ({
        type: (item.role === 'model' ? 'model_output' : 'user_input') as
          | 'user_input'
          | 'model_output',
        content: [{ type: 'text' as const, text: item.text }],
      })),
      {
        type: 'user_input' as const,
        content: [{ type: 'text' as const, text: cleanedMessage }],
      },
    ];

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const models = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;
    let lastErrMsg = '';

    for (let i = 0; i < models.length; i += 1) {
      const model = models[i];
      try {
        const interaction = await ai.interactions.create({
          model,
          input: interactionInput,
          system_instruction: systemInstruction,
          ...(model === 'gemini-4-hydrogen'
            ? { generation_config: { thinking_level: 'low' as const } }
            : {}),
          store: false,
        });

        const reply = extractInteractionText(
          interaction as {
            output_text?: string;
            steps?: Array<{
              type?: string;
              content?: Array<{ type?: string; text?: string }>;
            }>;
          }
        );

        if (reply) {
          sendJson(res, 200, { reply });
          return;
        }
        sendJson(res, 502, {
          error: "L'assistant n'a retourné aucune réponse. Réessaie dans un instant.",
        });
        return;
      } catch (err) {
        lastErrMsg = err instanceof Error ? err.message : String(err);
        if (
          i < models.length - 1 &&
          /404|NOT_FOUND|not found|is not supported|unsupported/i.test(lastErrMsg)
        ) {
          continue;
        }
        if (!/404|NOT_FOUND|interactions/i.test(lastErrMsg)) {
          const mapped = mapUpstreamError(lastErrMsg);
          sendJson(res, mapped.status, { error: mapped.error });
          return;
        }
      }
    }

    // Fallback to generateContent with gemini-3.5-flash-lite if Interactions endpoint is unavailable for a given key
    try {
      const contents = [
        ...history.map((item) => ({
          role: item.role,
          parts: [{ text: item.text }],
        })),
        {
          role: 'user' as const,
          parts: [{ text: cleanedMessage }],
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
        sendJson(res, 200, { reply });
        return;
      }
      sendJson(res, 502, {
        error: "L'assistant n'a retourné aucune réponse. Réessaie dans un instant.",
      });
      return;
    } catch (fallbackErr) {
      const msg =
        fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
      const mapped = mapUpstreamError(msg || lastErrMsg);
      sendJson(res, mapped.status, { error: mapped.error });
    }
  } catch (fatalErr) {
    const msg = fatalErr instanceof Error ? fatalErr.message : 'Erreur interne serveur';
    sendJson(res, 500, {
      error: `Erreur serveur de l'assistant IA : ${msg.slice(0, 140)}`,
    });
  }
}
