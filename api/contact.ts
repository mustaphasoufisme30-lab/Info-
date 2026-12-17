import {
  buildContactWhatsAppUrl,
  generateContactReferenceId,
  validateContactForm,
  type ContactRole,
} from '../src/utils/contactLogic';
import type { AppLang } from '../src/utils/i18n';

interface ServerlessRequest {
  method?: string;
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
  const lang: AppLang = body.lang === 'ar' || body.lang === 'en' ? body.lang : 'fr';
  const role: ContactRole =
    body.role === 'student' ||
    body.role === 'parent' ||
    body.role === 'teacher' ||
    body.role === 'visitor'
      ? body.role
      : 'visitor';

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
  const schoolName = typeof body.schoolName === 'string' ? body.schoolName : undefined;
  const whatsappUrl = buildContactWhatsAppUrl(validation.sanitized, schoolName);

  sendJson(res, 200, {
    ok: true,
    referenceId,
    receivedAt: now.toISOString(),
    whatsappUrl,
  });
}
