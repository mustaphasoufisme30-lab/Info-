import type { AppLang } from './i18n';

export type AssistantRole = 'user' | 'assistant';

export interface AssistantChatMessage {
  id: string;
  role: AssistantRole;
  text: string;
  createdAt: string;
}

export interface AssistantHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

const MAX_MESSAGE_LENGTH = 1500;
const MAX_HISTORY_TURNS = 12;

export function normalizeAssistantLang(value: unknown): AppLang {
  if (value === 'ar' || value === 'en' || value === 'fr') return value;
  return 'fr';
}

export function sanitizeAssistantInput(raw: string): string {
  return (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_LENGTH);
}

export function validateAssistantMessage(
  raw: unknown
): { ok: true; message: string } | { ok: false; error: string } {
  const cleaned = typeof raw === 'string' ? sanitizeAssistantInput(raw) : '';
  if (!cleaned) {
    return {
      ok: false,
      error: 'Écris une question avant d’envoyer ton message.',
    };
  }
  return { ok: true, message: cleaned };
}

export function sanitizeAssistantHistory(rawHistory: unknown): AssistantHistoryTurn[] {
  if (!Array.isArray(rawHistory)) return [];
  const turns: AssistantHistoryTurn[] = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const rawRole = (item as { role?: unknown }).role;
    const rawText = (item as { text?: unknown }).text;
    if (typeof rawText !== 'string') continue;
    const text = rawText.trim().slice(0, MAX_MESSAGE_LENGTH);
    if (!text) continue;
    const role: 'user' | 'model' =
      rawRole === 'assistant' || rawRole === 'model' ? 'model' : 'user';
    turns.push({ role, text });
  }
  return turns.slice(-MAX_HISTORY_TURNS);
}

export function buildAssistantSystemInstruction(lang: AppLang): string {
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

export const ASSISTANT_STARTER_PROMPTS: Record<AppLang, readonly string[]> = {
  ar: [
    'كيف أستعمل الدالة =SI في برنامج Excel؟',
    'ما الفرق بين الوسم <h1> والوسم <p> في HTML؟',
    'اكتب لي مثالاً بسيطاً لحلقة for في Python.',
  ],
  fr: [
    'Comment utiliser la formule =SI() dans Excel ?',
    'Quelle est la structure de base d’une page HTML ?',
    'Explique-moi une boucle for en Python simplement.',
  ],
  en: [
    'How do I write an IF (=SI) formula in Excel?',
    'What is the structure of an HTML page?',
    'Explain a simple Python for loop with an example.',
  ],
};
