import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { handleAssistantChatRequest } from './src/utils/assistantServer';
import {
  buildContactWhatsAppUrl,
  generateContactReferenceId,
  validateContactForm,
  type ContactRole,
} from './src/utils/contactLogic';
import type { AppLang } from './src/utils/i18n';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function resolveServerOrigin(req: express.Request): string {
  const configured = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const proto = forwardedProto || req.protocol || 'http';
  const host = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/robots.txt', (req, res) => {
    const origin = resolveServerOrigin(req);
    res.type('text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Allow: /formation/',
        'Allow: /contact',
        'Disallow: /api/',
        'Disallow: /*?autostart=',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveServerOrigin(req);
    const urls = [
      { loc: `${origin}/`, changefreq: 'weekly', priority: '1.0' },
      { loc: `${origin}/formation/word`, changefreq: 'monthly', priority: '0.9' },
      { loc: `${origin}/formation/excel`, changefreq: 'monthly', priority: '0.9' },
      { loc: `${origin}/formation/web`, changefreq: 'monthly', priority: '0.9' },
      { loc: `${origin}/formation/python`, changefreq: 'monthly', priority: '0.9' },
      { loc: `${origin}/contact`, changefreq: 'monthly', priority: '0.8' },
    ];
    res.type('application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map(
          (u) =>
            `  <url>\n    <loc>${u.loc}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
        )
        .join('\n')}\n</urlset>\n`
    );
  });

  app.get('/api/assistant-chat', async (req, res) => {
    const result = await handleAssistantChatRequest(
      { action: 'quota', studentId: req.query.studentId },
      process.env,
      req.headers
    );
    if (result.setCookies?.length) {
      res.setHeader('Set-Cookie', result.setCookies);
    }
    res.status(result.status).json(result.body);
  });

  app.post('/api/assistant-chat', async (req, res) => {
    const result = await handleAssistantChatRequest(req.body, process.env, req.headers);
    if (result.setCookies?.length) {
      res.setHeader('Set-Cookie', result.setCookies);
    }
    res.status(result.status).json(result.body);
  });

  app.post('/api/contact', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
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
      res.status(400).json({
        error: Object.values(validation.errors)[0] || 'Formulaire invalide.',
        errors: validation.errors,
      });
      return;
    }

    const now = new Date();
    const referenceId = generateContactReferenceId(now);
    const schoolName = typeof body.schoolName === 'string' ? body.schoolName : undefined;
    const whatsappUrl = buildContactWhatsAppUrl(validation.sanitized, schoolName);

    res.status(200).json({
      ok: true,
      referenceId,
      receivedAt: now.toISOString(),
      whatsappUrl,
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ROBOTIX server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
