import nodemailer from 'nodemailer';
import {
  generateContactReferenceId,
  isValidEmailOrPhone,
  validateContactForm,
  type ContactFormInput,
  type ContactRole,
  type ContactValidationErrors,
} from './contactLogic';
import type { AppLang } from './i18n';

export const DEFAULT_CONTACT_RECIPIENT_EMAIL = 'mustaphasoufisme@gmail.com';

export interface ContactServerResult {
  status: number;
  body:
    | { ok: true; referenceId: string; receivedAt: string; deliveredVia: string }
    | { error: string; errors?: ContactValidationErrors };
}

export interface ContactServerDeps {
  fetchFn?: typeof fetch;
  nowFn?: () => Date;
  sendSmtpMail?: (opts: {
    host?: string;
    port?: number;
    secure?: boolean;
    user: string;
    pass: string;
    from: string;
    to: string;
    replyTo?: string;
    subject: string;
    text: string;
    html: string;
  }) => Promise<void>;
}

export function sanitizeHeaderLine(value: string, maxLen = 180): string {
  return (value ?? '')
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function escapeHtml(value: string): string {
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

export function buildContactEmailPayload(
  sanitized: ContactFormInput,
  referenceId: string,
  receivedAt: string,
  schoolName?: string
): {
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
} {
  const cleanSchool = sanitizeHeaderLine(schoolName || 'Collège Allal El Fassi', 120);
  const roleLabel = formatRoleLabel(sanitized.role);
  const levelLabel = sanitized.classLevel?.trim() || 'Non précisé';
  const subject = sanitizeHeaderLine(
    `[Informatique Collège] ${sanitized.subject} (${referenceId})`,
    200
  );

  const trimmedContact = sanitizeHeaderLine(sanitized.contactInfo, 160);
  const replyTo =
    trimmedContact.includes('@') && isValidEmailOrPhone(trimmedContact)
      ? trimmedContact
      : undefined;

  const text = [
    `Nouveau message depuis la page Contact — Informatique Collège`,
    `Référence : ${referenceId}`,
    `Date : ${receivedAt}`,
    `Établissement : ${cleanSchool}`,
    `Nom : ${sanitized.name}`,
    `Profil : ${roleLabel}`,
    `Niveau scolaire : ${levelLabel}`,
    `Contact : ${sanitized.contactInfo}`,
    `Sujet : ${sanitized.subject}`,
    '',
    'Message :',
    sanitized.message,
  ].join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5;">
      <h2 style="color:#0b73e6;margin-bottom:8px;">Nouveau message — Informatique Collège</h2>
      <p style="font-size:13px;color:#475569;margin-top:0;">Référence : <strong>${escapeHtml(referenceId)}</strong> · ${escapeHtml(receivedAt)}</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
        <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Établissement</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:bold;">${escapeHtml(cleanSchool)}</td></tr>
        <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Nom complet</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:bold;">${escapeHtml(sanitized.name)}</td></tr>
        <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Profil</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(roleLabel)}</td></tr>
        <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Niveau scolaire</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(levelLabel)}</td></tr>
        <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Contact</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(sanitized.contactInfo)}</td></tr>
        <tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;">Sujet</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:bold;">${escapeHtml(sanitized.subject)}</td></tr>
      </table>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;white-space:pre-wrap;font-size:14px;">${escapeHtml(sanitized.message)}</div>
    </div>
  `.trim();

  return { subject, text, html, replyTo };
}

export async function handleContactPostRequest(
  rawBody: unknown,
  env: Record<string, string | undefined> = process.env,
  origin?: string,
  deps: ContactServerDeps = {}
): Promise<ContactServerResult> {
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.nowFn ? deps.nowFn() : new Date();

  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};
  const lang: AppLang = body.lang === 'ar' || body.lang === 'en' ? body.lang : 'fr';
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
    return {
      status: 400,
      body: {
        error: Object.values(validation.errors)[0] || 'Formulaire invalide.',
        errors: validation.errors,
      },
    };
  }

  const referenceId = generateContactReferenceId(now);
  const receivedAt = now.toISOString();
  const schoolName =
    typeof body.schoolName === 'string' && body.schoolName.trim()
      ? body.schoolName.trim()
      : 'Collège Allal El Fassi';
  const recipient = (env.CONTACT_RECIPIENT_EMAIL || DEFAULT_CONTACT_RECIPIENT_EMAIL).trim();
  const emailPayload = buildContactEmailPayload(
    validation.sanitized,
    referenceId,
    receivedAt,
    schoolName
  );

  let deliveredVia = 'recorded';

  // 1. Resend HTTP API (recommended for Vercel serverless)
  const resendKey = (env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    try {
      const fromAddr =
        (env.RESEND_FROM_EMAIL || '').trim() || 'Informatique Collège <onboarding@resend.dev>';
      const res = await fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [recipient],
          subject: emailPayload.subject,
          text: emailPayload.text,
          html: emailPayload.html,
          ...(emailPayload.replyTo ? { reply_to: emailPayload.replyTo } : {}),
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        deliveredVia = 'resend';
      } else {
        const errBody = await res.text().catch(() => '');
        console.error('[contact] Resend error:', res.status, errBody.slice(0, 200));
      }
    } catch (err) {
      console.error('[contact] Resend request failed:', err instanceof Error ? err.message : err);
    }
  }

  // 2. SMTP / Gmail App Password via Nodemailer
  const smtpPass = (env.GMAIL_APP_PASSWORD || env.SMTP_PASS || '').trim();
  const smtpUser = (env.GMAIL_USER || env.SMTP_USER || recipient).trim();
  if (deliveredVia === 'recorded' && smtpPass && smtpUser) {
    try {
      const smtpHost = (env.SMTP_HOST || '').trim();
      const smtpPort = env.SMTP_PORT ? Number(env.SMTP_PORT) : 465;
      const sendSmtp =
        deps.sendSmtpMail ??
        (async (opts) => {
          const transporter = nodemailer.createTransport(
            opts.host
              ? {
                  host: opts.host,
                  port: opts.port ?? 465,
                  secure: opts.secure ?? (opts.port ?? 465) === 465,
                  auth: { user: opts.user, pass: opts.pass },
                }
              : {
                  service: 'gmail',
                  auth: { user: opts.user, pass: opts.pass },
                }
          );
          await transporter.sendMail({
            from: opts.from,
            to: opts.to,
            replyTo: opts.replyTo,
            subject: opts.subject,
            text: opts.text,
            html: opts.html,
          });
        });

      await sendSmtp({
        host: smtpHost || undefined,
        port: Number.isFinite(smtpPort) ? smtpPort : 465,
        secure: smtpPort === 465,
        user: smtpUser,
        pass: smtpPass,
        from: `"Informatique Collège" <${smtpUser}>`,
        to: recipient,
        replyTo: emailPayload.replyTo,
        subject: emailPayload.subject,
        text: emailPayload.text,
        html: emailPayload.html,
      });
      deliveredVia = 'smtp';
    } catch (err) {
      console.error('[contact] SMTP error:', err instanceof Error ? err.message : err);
    }
  }

  // 3. Fallback FormSubmit HTTP relay (server-side only, never exposed to client)
  if (deliveredVia === 'recorded') {
    try {
      const safeOrigin =
        origin && /^https?:\/\//i.test(origin)
          ? origin
          : 'https://info-college.vercel.app';
      const relayRes = await fetchFn(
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
            ...(emailPayload.replyTo ? { email: emailPayload.replyTo } : {}),
            role: formatRoleLabel(validation.sanitized.role),
            niveau: validation.sanitized.classLevel || 'Non précisé',
            etablissement: schoolName,
            reference: referenceId,
            _subject: emailPayload.subject,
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
      // Non-fatal fallback: keep contact form working smoothly without blocking user submission
    }
  }

  return {
    status: 200,
    body: {
      ok: true,
      referenceId,
      receivedAt,
      deliveredVia,
    },
  };
}
