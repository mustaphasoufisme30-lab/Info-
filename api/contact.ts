import nodemailer from 'nodemailer';

type ContactLang = 'fr' | 'en' | 'ar';
type ContactRole = 'student' | 'parent' | 'teacher' | 'visitor';

interface ServerlessRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array | string>;
}

interface ServerlessResponse {
  statusCode?: number;
  status?: (code: number) => ServerlessResponse;
  json?: (body: unknown) => void;
  setHeader?: (name: string, value: string | string[]) => void;
  end?: (chunk?: string) => void;
}

interface ContactFormInput {
  name: string;
  contactInfo: string;
  role: ContactRole;
  classLevel?: string;
  subject: string;
  message: string;
}

interface ContactValidationErrors {
  name?: string;
  contactInfo?: string;
  subject?: string;
  message?: string;
}

const DEFAULT_RECIPIENT_EMAIL = 'mustaphasoufisme@gmail.com';

function isValidEmailOrPhone(value: string): boolean {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return false;
  if (trimmed.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
  }
  const digits = trimmed.replace(/[^\d]/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

function normalizeClassLevel(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed === '-- Non précisé --' || trimmed === '-- بدون تحديد --' || trimmed === '-- Not specified --') {
    return '';
  }
  return trimmed;
}

function validateContactForm(
  input: ContactFormInput,
  lang: ContactLang = 'fr'
): { valid: boolean; errors: ContactValidationErrors; sanitized: ContactFormInput } {
  const sanitized: ContactFormInput = {
    name: (input.name ?? '').replace(/\s+/g, ' ').trim(),
    contactInfo: (input.contactInfo ?? '').trim(),
    role:
      input.role === 'teacher' || input.role === 'parent' || input.role === 'visitor'
        ? input.role
        : 'student',
    classLevel: normalizeClassLevel(input.classLevel),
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

function generateContactReferenceId(now = new Date()): string {
  const y = now.getUTCFullYear().toString().slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `MSG-${y}${m}${d}-${rand}`;
}

function sanitizeHeaderLine(value: string, maxLen = 180): string {
  return (value ?? '')
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function escapeHtml(value: string): string {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRoleLabel(role: ContactRole): string {
  if (role === 'student') return 'Élève';
  if (role === 'teacher') return 'Prof / École';
  if (role === 'parent') return 'Parent';
  return 'Visiteur';
}

function getHeader(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string
): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      return Array.isArray(v) ? v[0] ?? '' : v ?? '';
    }
  }
  return '';
}

async function readJsonBody(req: ServerlessRequest): Promise<Record<string, unknown>> {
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

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  try {
    if (req.method === 'OPTIONS') {
      res.setHeader?.('Allow', 'POST, OPTIONS');
      if (typeof res.status === 'function') {
        res.status(204).end?.();
        return;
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

    const body = await readJsonBody(req);
    const lang: ContactLang = body.lang === 'ar' || body.lang === 'en' ? body.lang : 'fr';
    const role: ContactRole =
      body.role === 'teacher' || body.role === 'parent' || body.role === 'visitor'
        ? body.role
        : 'student';

    const validation = validateContactForm(
      {
        name: typeof body.name === 'string' ? body.name : '',
        contactInfo: typeof body.contactInfo === 'string' ? body.contactInfo : '',
        role,
        classLevel: typeof body.classLevel === 'string' ? body.classLevel : '',
        subject: typeof body.subject === 'string' ? body.subject : '',
        message: typeof body.message === 'string' ? body.message : '',
      },
      lang
    );

    if (!validation.valid) {
      sendJson(res, 400, {
        error: Object.values(validation.errors)[0] || 'Formulaire invalide.',
        errors: validation.errors,
      });
      return;
    }

    const now = new Date();
    const referenceId = generateContactReferenceId(now);
    const receivedAt = now.toISOString();
    const schoolName =
      typeof body.schoolName === 'string' && body.schoolName.trim()
        ? sanitizeHeaderLine(body.schoolName, 120)
        : 'Collège Allal El Fassi';
    const recipient = (process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_RECIPIENT_EMAIL).trim();
    const roleLabel = formatRoleLabel(validation.sanitized.role);
    const levelLabel = validation.sanitized.classLevel?.trim() || 'Non précisé';
    const subjectLine = sanitizeHeaderLine(
      `[Informatique Collège] ${validation.sanitized.subject} (${referenceId})`,
      200
    );
    const trimmedContact = sanitizeHeaderLine(validation.sanitized.contactInfo, 160);
    const replyTo =
      trimmedContact.includes('@') && isValidEmailOrPhone(trimmedContact)
        ? trimmedContact
        : undefined;

    const textBody = [
      'Nouveau message depuis la page Contact — Informatique Collège',
      `Référence : ${referenceId}`,
      `Date : ${receivedAt}`,
      `Établissement : ${schoolName}`,
      `Nom : ${validation.sanitized.name}`,
      `Profil : ${roleLabel}`,
      `Niveau scolaire : ${levelLabel}`,
      `Contact : ${validation.sanitized.contactInfo}`,
      `Sujet : ${validation.sanitized.subject}`,
      '',
      'Message :',
      validation.sanitized.message,
    ].join('\n');

    const htmlBody = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5;">
        <h2 style="color:#0b73e6;margin-bottom:8px;">Nouveau message — Informatique Collège</h2>
        <p style="font-size:13px;color:#475569;margin-top:0;">Référence : <strong>${escapeHtml(referenceId)}</strong> · ${escapeHtml(receivedAt)}</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
          <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Établissement</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:bold;">${escapeHtml(schoolName)}</td></tr>
          <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Nom complet</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:bold;">${escapeHtml(validation.sanitized.name)}</td></tr>
          <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Profil</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(roleLabel)}</td></tr>
          <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Niveau scolaire</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(levelLabel)}</td></tr>
          <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Contact</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(validation.sanitized.contactInfo)}</td></tr>
          <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Sujet</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:bold;">${escapeHtml(validation.sanitized.subject)}</td></tr>
        </table>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;white-space:pre-wrap;font-size:14px;">${escapeHtml(validation.sanitized.message)}</div>
      </div>
    `.trim();

    let deliveredVia = 'recorded';

    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    if (resendKey) {
      try {
        const fromAddr =
          (process.env.RESEND_FROM_EMAIL || '').trim() ||
          'Informatique Collège <onboarding@resend.dev>';
        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddr,
            to: [recipient],
            subject: subjectLine,
            text: textBody,
            html: htmlBody,
            ...(replyTo ? { reply_to: replyTo } : {}),
          }),
          signal: AbortSignal.timeout(5000),
        });
        if (resendRes.ok) {
          deliveredVia = 'resend';
        }
      } catch {
        // Continue to next transport
      }
    }

    const smtpPass = (process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || '').trim();
    const smtpUser = (process.env.GMAIL_USER || process.env.SMTP_USER || recipient).trim();
    if (deliveredVia === 'recorded' && smtpPass && smtpUser) {
      try {
        const smtpHost = (process.env.SMTP_HOST || '').trim();
        const smtpPort = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 465;
        const transporter = nodemailer.createTransport(
          smtpHost
            ? {
                host: smtpHost,
                port: Number.isFinite(smtpPort) ? smtpPort : 465,
                secure: smtpPort === 465,
                auth: { user: smtpUser, pass: smtpPass },
              }
            : {
                service: 'gmail',
                auth: { user: smtpUser, pass: smtpPass },
              }
        );
        await transporter.sendMail({
          from: `"Informatique Collège" <${smtpUser}>`,
          to: recipient,
          replyTo,
          subject: subjectLine,
          text: textBody,
          html: htmlBody,
        });
        deliveredVia = 'smtp';
      } catch {
        // Continue to relay fallback
      }
    }

    if (deliveredVia === 'recorded') {
      try {
        const reqOrigin = getHeader(req.headers, 'origin');
        const reqHost = getHeader(req.headers, 'x-forwarded-host') || getHeader(req.headers, 'host');
        const proto = getHeader(req.headers, 'x-forwarded-proto') || 'https';
        const safeOrigin =
          reqOrigin && /^https?:\/\//i.test(reqOrigin)
            ? reqOrigin
            : reqHost
              ? `${proto}://${reqHost}`
              : 'https://info-college.vercel.app';
        const relayRes = await fetch(
          `https://formsubmit.co/ajax/${encodeURIComponent(recipient)}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              Origin: safeOrigin,
              Referer: `${safeOrigin.replace(/\/+$/, '')}/contact`,
            },
            body: JSON.stringify({
              name: validation.sanitized.name,
              contact: validation.sanitized.contactInfo,
              ...(replyTo ? { email: replyTo } : {}),
              role: roleLabel,
              niveau: levelLabel,
              etablissement: schoolName,
              reference: referenceId,
              _subject: subjectLine,
              message: validation.sanitized.message,
              _template: 'table',
            }),
            signal: AbortSignal.timeout(3500),
          }
        );
        if (relayRes.ok) {
          deliveredVia = 'relay';
        }
      } catch {
        // Non-fatal fallback
      }
    }

    sendJson(res, 200, {
      ok: true,
      referenceId,
      receivedAt,
      deliveredVia,
    });
  } catch (err) {
    console.error('[api/contact] Unexpected error:', err instanceof Error ? err.message : err);
    sendJson(res, 500, {
      error: "Une erreur serveur s'est produite lors de l'envoi du message.",
    });
  }
}
