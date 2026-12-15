import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSISTANT_STARTER_PROMPTS,
  buildAssistantInteractionInput,
  buildAssistantSystemInstruction,
  normalizeAssistantLang,
  sanitizeAssistantHistory,
  sanitizeAssistantInput,
  validateAssistantMessage,
} from './assistantLogic';
import {
  handleAssistantChatRequest,
  mapAssistantUpstreamError,
  parseAssistantRequestBody,
  resolveServerGeminiApiKey,
} from './assistantServer';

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

test('sanitizeAssistantHistory alternates user/model turns, skips failed turns, and caps length', () => {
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

  const withFailed = sanitizeAssistantHistory([
    { role: 'user', text: 'Html?' },
    { role: 'assistant', text: 'Le HTML sert à structurer une page.' },
    { role: 'user', text: 'Échec réseau', failed: true },
    { role: 'user', text: 'Question orpheline sans réponse' },
  ]);
  assert.deepEqual(withFailed, [
    { role: 'user', text: 'Html?' },
    { role: 'model', text: 'Le HTML sert à structurer une page.' },
  ]);
});

test('buildAssistantInteractionInput maps prior turns to Interactions API steps', () => {
  const steps = buildAssistantInteractionInput(
    [
      { role: 'user', text: 'Bonjour' },
      { role: 'model', text: 'Bonjour !' },
    ],
    'Html?'
  );
  assert.deepEqual(steps, [
    { type: 'user_input', content: [{ type: 'text', text: 'Bonjour' }] },
    { type: 'model_output', content: [{ type: 'text', text: 'Bonjour !' }] },
    { type: 'user_input', content: [{ type: 'text', text: 'Html?' }] },
  ]);
});

test('assistantServer resolves Vercel and Express env keys, parses string bodies, and maps errors cleanly', async () => {
  assert.equal(
    resolveServerGeminiApiKey({ VITE_GEMINI_API_KEY: '  vercel-key  ' }),
    'vercel-key'
  );
  assert.equal(
    resolveServerGeminiApiKey({ GEMINI_API_KEY: 'primary', VITE_GEMINI_API_KEY: 'fallback' }),
    'primary'
  );

  assert.deepEqual(parseAssistantRequestBody('{"message":"Html?","lang":"fr"}'), {
    message: 'Html?',
    lang: 'fr',
  });
  assert.deepEqual(parseAssistantRequestBody('invalid-json'), {});

  const quotaErr = mapAssistantUpstreamError('429 RESOURCE_EXHAUSTED');
  assert.equal(quotaErr.status, 429);

  const authErr = mapAssistantUpstreamError('403 PERMISSION_DENIED');
  assert.equal(authErr.status, 502);

  const missingKeyRes = await handleAssistantChatRequest({ message: 'Html?' }, {});
  assert.equal(missingKeyRes.status, 503);
  assert.ok('error' in missingKeyRes.body);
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
