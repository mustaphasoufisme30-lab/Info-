import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContactEmailPayload,
  DEFAULT_CONTACT_RECIPIENT_EMAIL,
  escapeHtml,
  handleContactPostRequest,
  sanitizeHeaderLine,
} from './contactServer';

test('sanitizeHeaderLine strips CRLF header injection and escapeHtml escapes HTML safely', () => {
  assert.equal(sanitizeHeaderLine('Code École\r\nBcc: evil@example.com'), 'Code École Bcc: evil@example.com');
  assert.equal(
    escapeHtml('<script>alert("xss")</script>'),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
  );
});

test('buildContactEmailPayload formats unspecified classLevel and escapes message body', () => {
  const payload = buildContactEmailPayload(
    {
      name: 'Salma Bennani',
      contactInfo: 'salma@example.com',
      role: 'student',
      classLevel: '',
      subject: 'Code École',
      message: 'Bonjour <Prof>, comment obtenir mon code ?',
    },
    'MSG-261218-TEST',
    '2026-12-18T08:00:00.000Z',
    'Collège Allal El Fassi'
  );

  assert.equal(payload.replyTo, 'salma@example.com');
  assert.match(payload.subject, /MSG-261218-TEST/);
  assert.match(payload.text, /Collège Allal El Fassi/);
  assert.match(payload.text, /Niveau scolaire : Non précisé/);
  assert.match(payload.html, /&lt;Prof&gt;/);
});

test('handleContactPostRequest accepts unspecified classLevel and sends via Resend to mustaphasoufisme@gmail.com', async () => {
  let capturedUrl = '';
  let capturedBody: Record<string, unknown> = {};

  const res = await handleContactPostRequest(
    {
      name: 'Yassine Alami',
      contactInfo: '0612345678',
      role: 'student',
      classLevel: '',
      subject: 'Demande de Code École',
      message: 'Bonjour, je souhaite recevoir le code de mon collège.',
      lang: 'fr',
      schoolName: 'Collège Allal El Fassi',
    },
    { RESEND_API_KEY: 're_test_dummy' },
    'https://info-college.vercel.app',
    {
      nowFn: () => new Date('2026-12-18T08:00:00.000Z'),
      fetchFn: (async (url: string | URL | Request, init?: RequestInit) => {
        capturedUrl = String(url);
        capturedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
      }) as typeof fetch,
    }
  );

  assert.equal(res.status, 200);
  assert.equal('ok' in res.body && res.body.ok, true);
  assert.equal('deliveredVia' in res.body && res.body.deliveredVia, 'resend');
  assert.equal(capturedUrl, 'https://api.resend.com/emails');
  assert.deepEqual(capturedBody.to, [DEFAULT_CONTACT_RECIPIENT_EMAIL]);
  assert.equal('mustaphasoufisme@gmail.com', DEFAULT_CONTACT_RECIPIENT_EMAIL);
  assert.equal(JSON.stringify(res.body).includes('mustaphasoufisme@gmail.com'), false);
});

test('handleContactPostRequest sends via SMTP when Gmail app password is configured and never leaks recipient email in response', async () => {
  let smtpTo = '';
  let smtpSubject = '';

  const res = await handleContactPostRequest(
    {
      name: 'Professeur Test',
      contactInfo: 'prof@example.com',
      role: 'teacher',
      classLevel: '-- Non précisé --',
      subject: 'Aide Word',
      message: 'Question sur le chapitre 3 de Microsoft Word.',
      lang: 'fr',
    },
    { GMAIL_APP_PASSWORD: 'app-password-test' },
    'https://info-college.vercel.app',
    {
      sendSmtpMail: async (opts) => {
        smtpTo = opts.to;
        smtpSubject = opts.subject;
      },
    }
  );

  assert.equal(res.status, 200);
  assert.equal('deliveredVia' in res.body && res.body.deliveredVia, 'smtp');
  assert.equal(smtpTo, 'mustaphasoufisme@gmail.com');
  assert.match(smtpSubject, /Aide Word/);
  assert.equal(JSON.stringify(res.body).includes('mustaphasoufisme@gmail.com'), false);
});

test('handleContactPostRequest returns 400 with field errors when required fields are invalid', async () => {
  const res = await handleContactPostRequest(
    {
      name: 'A',
      contactInfo: '12',
      role: 'student',
      classLevel: '',
      subject: 'Ok',
      message: 'court',
      lang: 'fr',
    },
    {}
  );

  assert.equal(res.status, 400);
  assert.ok('errors' in res.body && res.body.errors?.name);
  assert.ok('errors' in res.body && res.body.errors?.contactInfo);
  assert.ok('errors' in res.body && res.body.errors?.subject);
  assert.ok('errors' in res.body && res.body.errors?.message);
});
