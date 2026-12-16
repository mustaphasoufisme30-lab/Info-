import type { AppLang } from './i18n';

export const DEFAULT_AI_DAILY_QUOTA = 5;
export const MIN_AI_DAILY_QUOTA = 1;
export const MAX_AI_DAILY_QUOTA = 100;
export const CASABLANCA_TIMEZONE = 'Africa/Casablanca';

export interface StudentAiQuotaInput {
  aiQuotaDate?: string | null;
  aiQuotaUsed?: number | null;
  aiQuotaLimit?: number | null;
  aiLastUsedAt?: string | null;
}

export interface AssistantQuotaInfo {
  role: 'student' | 'prof' | 'guest';
  unlimited: boolean;
  dateKey: string;
  timezone: string;
  used: number;
  limit: number;
  remaining: number;
  exhausted: boolean;
  percentRemaining: number;
  lastUsedAt: string | null;
}

export function getCasablancaDateKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CASABLANCA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function sanitizeDailyQuotaLimit(
  value: unknown,
  fallback: number = DEFAULT_AI_DAILY_QUOTA
): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const rounded = Math.floor(value);
    if (rounded >= MIN_AI_DAILY_QUOTA && rounded <= MAX_AI_DAILY_QUOTA) {
      return rounded;
    }
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      const rounded = Math.floor(parsed);
      if (rounded >= MIN_AI_DAILY_QUOTA && rounded <= MAX_AI_DAILY_QUOTA) {
        return rounded;
      }
    }
  }
  return fallback;
}

export function parseOptionalDailyQuotaLimit(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(parsed)) return undefined;
  const rounded = Math.floor(parsed);
  if (rounded < MIN_AI_DAILY_QUOTA || rounded > MAX_AI_DAILY_QUOTA) return undefined;
  return rounded;
}

export function resolveEffectiveDailyLimit(
  studentLimit?: number | null,
  schoolLimit?: number | null
): number {
  const studentOverride = parseOptionalDailyQuotaLimit(studentLimit);
  if (studentOverride !== undefined) return studentOverride;
  const schoolDefault = parseOptionalDailyQuotaLimit(schoolLimit);
  if (schoolDefault !== undefined) return schoolDefault;
  return DEFAULT_AI_DAILY_QUOTA;
}

export function computeStudentQuotaState(
  student: StudentAiQuotaInput | null | undefined,
  schoolLimit?: number | null,
  now: Date = new Date(),
  role: 'student' | 'guest' = 'student'
): AssistantQuotaInfo {
  const dateKey = getCasablancaDateKey(now);
  const limit = resolveEffectiveDailyLimit(student?.aiQuotaLimit, schoolLimit);
  const isSameDay = typeof student?.aiQuotaDate === 'string' && student.aiQuotaDate === dateKey;
  const rawUsed =
    isSameDay && typeof student?.aiQuotaUsed === 'number' && Number.isFinite(student.aiQuotaUsed)
      ? Math.max(0, Math.floor(student.aiQuotaUsed))
      : 0;
  const remaining = Math.max(0, limit - rawUsed);
  const exhausted = remaining <= 0;
  const percentRemaining =
    limit > 0 ? Math.max(0, Math.min(100, Math.round((remaining / limit) * 100))) : 0;
  const lastUsedAt =
    typeof student?.aiLastUsedAt === 'string' && student.aiLastUsedAt.trim()
      ? student.aiLastUsedAt.trim()
      : null;

  return {
    role,
    unlimited: false,
    dateKey,
    timezone: CASABLANCA_TIMEZONE,
    used: rawUsed,
    limit,
    remaining,
    exhausted,
    percentRemaining,
    lastUsedAt,
  };
}

export function createProfQuotaState(now: Date = new Date()): AssistantQuotaInfo {
  return {
    role: 'prof',
    unlimited: true,
    dateKey: getCasablancaDateKey(now),
    timezone: CASABLANCA_TIMEZONE,
    used: 0,
    limit: 999,
    remaining: 999,
    exhausted: false,
    percentRemaining: 100,
    lastUsedAt: null,
  };
}

export function formatQuotaCounterText(
  remaining: number,
  limit: number,
  lang: AppLang = 'fr'
): string {
  const safeRemaining = Math.max(0, Math.floor(remaining));
  const safeLimit = Math.max(1, Math.floor(limit));
  if (lang === 'ar') {
    return `الأسئلة المتاحة اليوم : ${safeRemaining}/${safeLimit}`;
  }
  if (lang === 'en') {
    return `Questions available today: ${safeRemaining}/${safeLimit}`;
  }
  return `Questions disponibles aujourd'hui : ${safeRemaining}/${safeLimit}`;
}

export function formatQuotaExhaustedText(limit: number, lang: AppLang = 'fr'): string {
  const safeLimit = Math.max(1, Math.floor(limit));
  if (lang === 'ar') {
    return `لقد استعملت أسئلتك الـ ${safeLimit} لهذا اليوم. عُد غداً لمواصلة التعلّم مع مساعد Robotix!`;
  }
  if (lang === 'en') {
    return `You have used your ${safeLimit} questions for today. Come back tomorrow to keep learning with your Robotix assistant!`;
  }
  return `Tu as utilisé tes ${safeLimit} questions du jour. Reviens demain pour continuer à apprendre avec ton assistant Robotix !`;
}

export function formatQuotaLastUsedDate(
  isoDate?: string | null,
  lang: AppLang = 'fr'
): string {
  if (!isoDate || !isoDate.trim()) {
    if (lang === 'ar') return 'لم يُستعمل بعد';
    if (lang === 'en') return 'Never used';
    return 'Jamais utilisé';
  }
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  const locale = lang === 'ar' ? 'ar-MA' : lang === 'en' ? 'en-GB' : 'fr-FR';
  return new Intl.DateTimeFormat(locale, {
    timeZone: CASABLANCA_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}
