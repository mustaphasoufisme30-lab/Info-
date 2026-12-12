import assert from 'node:assert/strict';
import test from 'node:test';
import type { PythonBehavioralTestCase } from './formationLogic.ts';
import {
  buildPythonEvaluationSummary,
  computePythonEnterIndent,
  normalizePythonFormatting,
  tokenizePythonLine,
  translatePythonErrorToFrench,
} from './pythonLabEngine.ts';

test('tokenizePythonLine identifies comments, keywords, builtins, strings, numbers and operators', () => {
  const tokens = tokenizePythonLine(`for i in range(1, 5): # boucle`);
  assert.ok(tokens.some((t) => t.type === 'keyword' && t.value === 'for'));
  assert.ok(tokens.some((t) => t.type === 'keyword' && t.value === 'in'));
  assert.ok(tokens.some((t) => t.type === 'builtin' && t.value === 'range'));
  assert.ok(tokens.some((t) => t.type === 'number' && t.value === '1'));
  assert.ok(tokens.some((t) => t.type === 'comment' && t.value === '# boucle'));

  const strTokens = tokenizePythonLine(`msg = f"Note : {note}"`);
  assert.ok(strTokens.some((t) => t.type === 'string' && t.value === 'f"Note : {note}"'));
});

test('computePythonEnterIndent preserves indentation and adds 4 spaces after colon', () => {
  assert.equal(computePythonEnterIndent('if note >= 10:'), '    ');
  assert.equal(computePythonEnterIndent('if ok:\n    for x in lst: # comment'), '        ');
  assert.equal(computePythonEnterIndent('    print(x)'), '    ');
  assert.equal(computePythonEnterIndent('x = 5'), '');
});

test('normalizePythonFormatting converts tabs to 4 spaces and trims line ends', () => {
  const raw = 'def f():\r\n\treturn 42   \r\n';
  assert.equal(normalizePythonFormatting(raw), 'def f():\n    return 42');
});

test('translatePythonErrorToFrench produces clear French diagnostics for common Python errors', () => {
  assert.match(
    translatePythonErrorToFrench('SyntaxError: invalid syntax (line 3)'),
    /Erreur de syntaxe \(ligne 3\)/
  );
  assert.match(
    translatePythonErrorToFrench('IndentationError: expected an indented block (line 2)'),
    /Erreur d'indentation \(ligne 2\)/
  );
  assert.match(
    translatePythonErrorToFrench("NameError: name 'notee' is not defined (line 4)"),
    /Variable ou fonction inconnue.*notee/
  );
  assert.match(
    translatePythonErrorToFrench('ZeroDivisionError: division by zero'),
    /Division par zéro interdite/
  );
  assert.match(
    translatePythonErrorToFrench('TypeError: can only concatenate str (not "int") to str'),
    /Erreur de type/
  );
  assert.match(
    translatePythonErrorToFrench("ImportError: Module 'js' désactivé"),
    /Module introuvable ou non autorisé/
  );
});

test('buildPythonEvaluationSummary calculates /20 score and pedagogical feedback', () => {
  const tests: PythonBehavioralTestCase[] = [
    { id: 'c1', label: 'Critère 1', hint: 'Indice 1', assertionScript: 'assert True' },
    { id: 'c2', label: 'Critère 2', hint: 'Indice 2', assertionScript: 'assert True' },
  ];

  const partial = buildPythonEvaluationSummary(
    tests,
    [
      { id: 'c1', ok: true, output: 'ok', error: '' },
      { id: 'c2', ok: false, output: '', error: 'AssertionError: attendu 10' },
    ],
    'ok'
  );
  assert.equal(partial.passed, false);
  assert.equal(partial.score, 10);
  assert.equal(partial.passedCount, 1);
  assert.match(partial.summaryFeedback, /1 critère/);

  const full = buildPythonEvaluationSummary(
    tests,
    [
      { id: 'c1', ok: true, output: 'ok', error: '' },
      { id: 'c2', ok: true, output: 'ok', error: '' },
    ],
    'ok'
  );
  assert.equal(full.passed, true);
  assert.equal(full.score, 20);
  assert.match(full.summaryFeedback, /20 \/ 20/);
});
