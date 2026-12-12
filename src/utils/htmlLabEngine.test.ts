import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HTML_CHALLENGES,
  HTML_PRACTICE_EXERCISES,
  INITIAL_HTML_CODE,
} from '../data/htmlFormationData.ts';
import {
  buildSafeSandboxedSrcdoc,
  evaluateHtmlSubmission,
  formatHtmlIndentation,
  tokenizeHtmlLine,
} from './htmlLabEngine.ts';

test('INITIAL_HTML_CODE contains exact required starter elements', () => {
  assert.match(INITIAL_HTML_CODE, /<title>Ma première page<\/title>/);
  assert.match(INITIAL_HTML_CODE, /<h1>Bienvenue sur mon site Web<\/h1>/);
  assert.match(INITIAL_HTML_CODE, /<p>Je viens de créer ma première page HTML !<\/p>/);
  assert.match(INITIAL_HTML_CODE, /<h2>Mes loisirs<\/h2>/);
  assert.match(INITIAL_HTML_CODE, /<li>Informatique<\/li>/);
  assert.match(INITIAL_HTML_CODE, /<li>Programmation<\/li>/);
  assert.match(INITIAL_HTML_CODE, /<li>Internet<\/li>/);
});

test('All 13 practice exercises and 5 challenges pass 20/20 on their own official solutionCode and fail on empty code', () => {
  for (const ex of HTML_PRACTICE_EXERCISES) {
    const emptyRes = evaluateHtmlSubmission('', ex.rules);
    assert.equal(emptyRes.passed, false, `${ex.id} should fail on empty input`);
    assert.equal(emptyRes.score, 0);

    const solRes = evaluateHtmlSubmission(ex.solutionCode, ex.rules);
    assert.equal(
      solRes.passed,
      true,
      `${ex.id} solutionCode failed checks: ${solRes.checks
        .filter((c) => !c.ok)
        .map((c) => c.label)
        .join(', ')}`
    );
    assert.equal(solRes.score, 20);
  }

  for (const ch of HTML_CHALLENGES) {
    const emptyRes = evaluateHtmlSubmission('', ch.rules);
    assert.equal(emptyRes.passed, false, `${ch.id} should fail on empty input`);

    const solRes = evaluateHtmlSubmission(ch.solutionCode, ch.rules);
    assert.equal(
      solRes.passed,
      true,
      `${ch.id} solutionCode failed checks: ${solRes.checks
        .filter((c) => !c.ok)
        .map((c) => c.label)
        .join(', ')}`
    );
    assert.equal(solRes.score, 20);
  }
});

test('evaluateHtmlSubmission rejects script tags and inline event handlers even if structural tags match', () => {
  const res = evaluateHtmlSubmission(
    '<h1>Mon titre</h1><h2>Sous-titre</h2><script>alert(1)</script>',
    HTML_PRACTICE_EXERCISES[0].rules
  );
  assert.equal(res.hasDangerousCode, true);
  assert.equal(res.passed, false);
  assert.ok(res.score < 20);
});

test('buildSafeSandboxedSrcdoc strips scripts, event handlers, javascript URLs, and injects CSP', () => {
  const malicious = `<!DOCTYPE html>
  <html>
  <head><meta http-equiv="refresh" content="0;url=https://evil.test"><base href="https://evil.test"></head>
  <body onload="steal()">
    <h1 onclick="alert(1)">Titre sûr</h1>
    <a href="javascript:alert(2)">Lien piège</a>
    <a href="https://developer.mozilla.org/fr/">Lien MDN</a>
    <script>window.top.location='https://evil.test'</script>
  </body>
  </html>`;

  const safe = buildSafeSandboxedSrcdoc(malicious);
  assert.doesNotMatch(safe, /<script/i);
  assert.doesNotMatch(safe, /onload\s*=/i);
  assert.doesNotMatch(safe, /onclick\s*=/i);
  assert.doesNotMatch(safe, /javascript:/i);
  assert.doesNotMatch(safe, /http-equiv\s*=\s*["']?refresh/i);
  assert.doesNotMatch(safe, /<base\b/i);
  assert.match(safe, /Content-Security-Policy/i);
  assert.match(safe, /Titre sûr/);
  assert.match(safe, /rel="noopener noreferrer"/);
});

test('formatHtmlIndentation formats nested HTML tags cleanly with 2-space indent', () => {
  const messy = '<ul><li>Un</li><li>Deux</li></ul>';
  const formatted = formatHtmlIndentation(messy);
  assert.equal(formatted, '<ul>\n  <li>Un</li>\n  <li>Deux</li>\n</ul>');
});

test('tokenizeHtmlLine splits tags, attributes, strings, comments, and doctype safely', () => {
  const tokens = tokenizeHtmlLine('<h1 id="main" style="color:blue;">Bonjour</h1>');
  assert.ok(tokens.some((t) => t.type === 'tag' && t.value.includes('<h1')));
  assert.ok(tokens.some((t) => t.type === 'attr' && t.value.includes('id')));
  assert.ok(tokens.some((t) => t.type === 'string' && t.value.includes('"main"')));
  assert.ok(tokens.some((t) => t.type === 'text' && t.value === 'Bonjour'));

  const docTokens = tokenizeHtmlLine('<!DOCTYPE html>');
  assert.equal(docTokens[0]?.type, 'doctype');
});
