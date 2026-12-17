import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContactWhatsAppUrl,
  buildDirectTeacherWhatsAppUrl,
  getContactPath,
  isContactRoute,
  isValidEmailOrPhone,
  loadContactHistory,
  saveContactSubmission,
  validateContactForm,
  type ContactSubmissionRecord,
} from './contactLogic';

test('isContactRoute and getContactPath match /contact routes cleanly', () => {
  assert.equal(getContactPath(), '/contact');
  assert.equal(isContactRoute('/contact'), true);
  assert.equal(isContactRoute('/contact/'), true);
  assert.equal(isContactRoute('/Contact/'), true);
  assert.equal(isContactRoute('/'), false);
  assert.equal(isContactRoute('/formation/word'), false);
});

test('isValidEmailOrPhone accepts valid email or phone numbers and rejects invalid values', () => {
  assert.equal(isValidEmailOrPhone('parent@example.com'), true);
  assert.equal(isValidEmailOrPhone('0635230749'), true);
  assert.equal(isValidEmailOrPhone('+212 6 35 23 07 49'), true);
  assert.equal(isValidEmailOrPhone('abc'), false);
  assert.equal(isValidEmailOrPhone('12345'), false);
  assert.equal(isValidEmailOrPhone('bad@email'), false);
});

test('validateContactForm detects missing or invalid fields and normalizes valid input', () => {
  const invalid = validateContactForm(
    {
      name: 'A',
      contactInfo: '123',
      role: 'student',
      subject: 'Hi',
      message: 'court',
    },
    'fr'
  );
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.contactInfo);
  assert.ok(invalid.errors.subject);
  assert.ok(invalid.errors.message);

  const valid = validateContactForm(
    {
      name: '  Yassine   Alami  ',
      contactInfo: ' 0612345678 ',
      role: 'parent',
      classLevel: '2APIC',
      subject: ' Code élève ',
      message: 'Bonjour, je souhaite obtenir le code élève de mon fils.',
    },
    'fr'
  );
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
  assert.equal(valid.sanitized.name, 'Yassine Alami');
  assert.equal(valid.sanitized.subject, 'Code élève');
});

test('buildContactWhatsAppUrl and buildDirectTeacherWhatsAppUrl use teacher WhatsApp number', () => {
  const url = buildContactWhatsAppUrl(
    {
      name: 'Salma Bennani',
      contactInfo: 'salma@example.com',
      role: 'student',
      classLevel: '1APIC',
      subject: 'Question Python',
      message: 'Comment utiliser la boucle for dans le chapitre 5 ?',
    },
    'Collège Al Amal'
  );
  assert.ok(url.startsWith('https://wa.me/212635230749?text='));
  const decoded = decodeURIComponent(url.split('?text=')[1]);
  assert.match(decoded, /Salma Bennani/);
  assert.match(decoded, /1APIC/);
  assert.match(decoded, /Question Python/);

  const directAr = buildDirectTeacherWhatsAppUrl('ar');
  assert.ok(directAr.startsWith('https://wa.me/212635230749?text='));
});

test('saveContactSubmission persists recent inquiries in storage', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };

  const entry: ContactSubmissionRecord = {
    id: 'id-1',
    referenceId: 'MSG-261217-ABCD',
    name: 'Amine',
    role: 'student',
    subject: 'Code École',
    message: 'Je souhaite recevoir le code de ma classe.',
    createdAt: '2026-12-17T15:00:00.000Z',
    whatsappUrl: 'https://wa.me/212635230749?text=test',
  };

  const saved = saveContactSubmission(entry, mockStorage);
  assert.equal(saved.length, 1);
  const loaded = loadContactHistory(mockStorage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].referenceId, 'MSG-261217-ABCD');
});
