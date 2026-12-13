import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSISTANT_STARTER_PROMPTS,
  buildAssistantSystemInstruction,
  normalizeAssistantLang,
  sanitizeAssistantHistory,
  sanitizeAssistantInput,
  validateAssistantMessage,
} from './assistantLogic';

test('validateAssistantMessage rejects blank text and trims valid questions', () => {
  const empty = validateAssistantMessage('   \n\t  ');
  assert.equal(empty.ok, false);

  const nonString = validateAssistantMessage(null);
  assert.equal(nonString.ok, false);

  const valid = validateAssistantMessage('  Comment faire une   somme dans Excel ?  ');
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.message, 'Comment faire une somme dans Excel ?');
  }

  const veryLong = sanitizeAssistantInput('a'.repeat(2000));
  assert.equal(veryLong.length, 1500);
});

test('sanitizeAssistantHistory maps assistant role to model and caps length', () => {
  const raw = Array.from({ length: 16 }, (_, idx) => ({
    role: idx % 2 === 0 ? 'user' : 'assistant',
    text: `Message ${idx}`,
  }));

  const payload = sanitizeAssistantHistory(raw);
  assert.equal(payload.length, 12);
  assert.equal(payload[0].role, 'user');
  assert.equal(payload[1].role, 'model');
  assert.equal(payload[11].text, 'Message 15');
  assert.deepEqual(sanitizeAssistantHistory('bad-input'), []);
});

test('system instructions and starter prompts localize cleanly for FR, EN, and AR', () => {
  assert.equal(normalizeAssistantLang('fr'), 'fr');
  assert.equal(normalizeAssistantLang('en'), 'en');
  assert.equal(normalizeAssistantLang('ar'), 'ar');
  assert.equal(normalizeAssistantLang('de'), 'fr');

  for (const lang of ['fr', 'en', 'ar'] as const) {
    const instruction = buildAssistantSystemInstruction(lang);
    assert.ok(instruction.includes('Informatique Collège'));
    assert.doesNotMatch(instruction, /primaire/i);

    const starters = ASSISTANT_STARTER_PROMPTS[lang];
    assert.equal(starters.length, 3);
    for (const s of starters) {
      assert.ok(s.trim().length > 5);
    }
  }
});
