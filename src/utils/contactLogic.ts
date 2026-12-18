import type { AppLang } from './i18n';
import { PROF_WHATSAPP_NUMBER } from './robotixLogic';

export type ContactRole = 'student' | 'parent' | 'teacher' | 'visitor';

export interface ContactFormInput {
  name: string;
  contactInfo: string;
  role: ContactRole;
  classLevel?: string;
  subject: string;
  message: string;
}

export interface ContactValidationErrors {
  name?: string;
  contactInfo?: string;
  subject?: string;
  message?: string;
}

export interface ContactSubmissionRecord {
  id: string;
  referenceId: string;
  name: string;
  role: ContactRole;
  subject: string;
  message: string;
  createdAt: string;
  whatsappUrl?: string;
}

export const CONTACT_ROUTE = '/contact';
export const CONTACT_HISTORY_STORAGE_KEY = 'informatique_college_contact_history';
export const FORMSPREE_CONTACT_ENDPOINT = 'https://formspree.io/f/mvkrbrrr';

export function buildFormspreePayload(
  sanitized: ContactFormInput,
  schoolName = 'Collège Allal El Fassi'
): Record<string, string> {
  const roleLabel =
    sanitized.role === 'teacher'
      ? 'Prof / École'
      : sanitized.role === 'parent'
        ? 'Parent'
        : sanitized.role === 'visitor'
          ? 'Visiteur'
          : 'Élève';

  const payload: Record<string, string> = {
    'Vous êtes': roleLabel,
    'Nom complet': sanitized.name,
    'E-mail ou téléphone': sanitized.contactInfo,
    'Niveau scolaire': sanitized.classLevel?.trim() || 'Non précisé',
    'Sujet de la demande': sanitized.subject,
    'Votre message': sanitized.message,
    Établissement: schoolName,
    _subject: `[Informatique Collège] ${sanitized.subject}`,
  };

  if (sanitized.contactInfo.includes('@')) {
    payload._replyto = sanitized.contactInfo;
  }

  return payload;
}

export function parseFormspreeError(data: unknown, status?: number): string {
  if (data && typeof data === 'object') {
    const obj = data as {
      error?: unknown;
      errors?: Array<{ field?: unknown; message?: unknown }>;
    };
    if (Array.isArray(obj.errors) && obj.errors.length > 0) {
      const msgs = obj.errors
        .map((item) => {
          const field =
            typeof item?.field === 'string' && item.field.trim() ? `${item.field.trim()} : ` : '';
          const msg = typeof item?.message === 'string' ? item.message.trim() : '';
          return msg ? `${field}${msg}` : '';
        })
        .filter(Boolean);
      if (msgs.length > 0) return msgs.join(' | ');
    }
    if (typeof obj.error === 'string' && obj.error.trim()) {
      return obj.error.trim();
    }
  }
  if (typeof status === 'number' && status > 0) {
    return `Échec de l'envoi (HTTP ${status}).`;
  }
  return "Impossible d'envoyer le message via Formspree. Vérifie ta connexion et réessaie.";
}

export function isContactRoute(pathname: string): boolean {
  const clean = (pathname || '/').trim().replace(/\/+$/, '').toLowerCase();
  return clean === '/contact';
}

export function getContactPath(): string {
  return CONTACT_ROUTE;
}

export function isValidEmailOrPhone(value: string): boolean {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return false;
  if (trimmed.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
  }
  const digits = trimmed.replace(/[^\d]/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export function normalizeContactClassLevel(value?: string): string {
  const trimmed = (value ?? '').trim();
  if (
    !trimmed ||
    trimmed === '-- Non précisé --' ||
    trimmed === '-- بدون تحديد --' ||
    trimmed === '-- Not specified --'
  ) {
    return '';
  }
  return trimmed;
}

export function validateContactForm(
  input: ContactFormInput,
  lang: AppLang = 'fr'
): { valid: boolean; errors: ContactValidationErrors; sanitized: ContactFormInput } {
  const sanitized: ContactFormInput = {
    name: (input.name ?? '').replace(/\s+/g, ' ').trim(),
    contactInfo: (input.contactInfo ?? '').trim(),
    role:
      input.role === 'student' ||
      input.role === 'parent' ||
      input.role === 'teacher' ||
      input.role === 'visitor'
        ? input.role
        : 'student',
    classLevel: normalizeContactClassLevel(input.classLevel),
    subject: (input.subject ?? '').replace(/\s+/g, ' ').trim(),
    message: (input.message ?? '').trim(),
  };

  const errors: ContactValidationErrors = {};

  if (sanitized.name.length < 2) {
    errors.name =
      lang === 'ar'
        ? 'يرجى كتابة الاسم الكامل (حرفان على الأقل).'
        : lang === 'en'
          ? 'Please enter your full name (at least 2 characters).'
          : 'Indique ton nom complet (au moins 2 caractères).';
  }

  if (!isValidEmailOrPhone(sanitized.contactInfo)) {
    errors.contactInfo =
      lang === 'ar'
        ? 'أدخل بريداً إلكترونياً صحيحاً أو رقم هاتف (8 أرقام على الأقل).'
        : lang === 'en'
          ? 'Please enter a valid email address or phone number (at least 8 digits).'
          : 'Indique une adresse e-mail ou un numéro de téléphone valide (8 chiffres minimum).';
  }

  if (sanitized.subject.length < 3) {
    errors.subject =
      lang === 'ar'
        ? 'يرجى تحديد موضوع الرسالة (3 أحرف على الأقل).'
        : lang === 'en'
          ? 'Please specify a subject (at least 3 characters).'
          : 'Précise le sujet de ta demande (au moins 3 caractères).';
  }

  if (sanitized.message.length < 10) {
    errors.message =
      lang === 'ar'
        ? 'يرجى كتابة رسالة واضحة (10 أحرف على الأقل).'
        : lang === 'en'
          ? 'Please write a message of at least 10 characters.'
          : 'Écris un message détaillé (au moins 10 caractères).';
  } else if (sanitized.message.length > 1500) {
    errors.message =
      lang === 'ar'
        ? 'الرسالة طويلة جداً (الحد الأقصى 1500 حرف).'
        : lang === 'en'
          ? 'Message is too long (maximum 1500 characters).'
          : 'Le message est trop long (1500 caractères maximum).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized,
  };
}

function formatRoleLabelFr(role: ContactRole): string {
  if (role === 'student') return 'Élève';
  if (role === 'parent') return 'Parent';
  if (role === 'teacher') return 'Professeur / Établissement';
  return 'Visiteur';
}

export function buildContactWhatsAppMessage(
  input: ContactFormInput,
  schoolName?: string
): string {
  const cleanSchool = (schoolName ?? '').trim();
  const header = cleanSchool
    ? `Bonjour Prof. Mahfoud (${cleanSchool}),`
    : 'Bonjour Prof. Mahfoud,';
  const roleLine = input.classLevel
    ? `${formatRoleLabelFr(input.role)} — ${input.classLevel}`
    : formatRoleLabelFr(input.role);

  return [
    header,
    `Message depuis la page Contact d'Informatique Collège :`,
    `• Nom : ${input.name}`,
    `• Profil : ${roleLine}`,
    `• Contact : ${input.contactInfo}`,
    `• Sujet : ${input.subject}`,
    `• Message : ${input.message}`,
  ].join('\n');
}

export function buildContactWhatsAppUrl(
  input: ContactFormInput,
  schoolName?: string
): string {
  const text = buildContactWhatsAppMessage(input, schoolName);
  return `https://wa.me/${PROF_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export function buildDirectTeacherWhatsAppUrl(
  lang: AppLang,
  schoolName?: string
): string {
  const cleanSchool = (schoolName ?? '').trim();
  const msg =
    lang === 'ar'
      ? `مرحباً أستاذ محفوظ${cleanSchool ? ` (${cleanSchool})` : ''}، لدي سؤال بخصوص منصة المعلوميات للإعدادي.`
      : lang === 'en'
        ? `Hello Prof. Mahfoud${cleanSchool ? ` (${cleanSchool})` : ''}, I have a question regarding Informatique Collège.`
        : `Bonjour Prof. Mahfoud${cleanSchool ? ` (${cleanSchool})` : ''}, j'ai une question concernant la plateforme Informatique Collège.`;
  return `https://wa.me/${PROF_WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
}

export function formatProfWhatsAppDisplay(): string {
  return '+212 6 35 23 07 49';
}

export function generateContactReferenceId(now = new Date()): string {
  const y = now.getUTCFullYear().toString().slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `MSG-${y}${m}${d}-${rand}`;
}

export function loadContactHistory(
  storage?: Pick<Storage, 'getItem'> | null
): ContactSubmissionRecord[] {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const raw = store?.getItem(CONTACT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ContactSubmissionRecord =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.referenceId === 'string' &&
          typeof item.name === 'string' &&
          typeof item.subject === 'string' &&
          typeof item.message === 'string'
      )
      .slice(0, 10);
  } catch {
    return [];
  }
}

export function saveContactSubmission(
  record: ContactSubmissionRecord,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null
): ContactSubmissionRecord[] {
  const current = loadContactHistory(storage);
  const updated = [record, ...current.filter((item) => item.id !== record.id)].slice(0, 10);
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(CONTACT_HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}
