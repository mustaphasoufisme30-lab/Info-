import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME2_CHALLENGES,
  analyzeHtmlCleanliness,
  buildPreviewSrcDoc,
  computeGame2FinalScore,
  evaluateGame2Submission,
  getAutocompleteSuggestions,
  getChallengesForLevel,
  sanitizePreviewHtml,
} from './game2Logic';

describe('Game 2 (Défis HTML / CSS) logic', () => {
  it('provides 4 progressive challenges for each school level (1APIC, 2APIC, 3APIC)', () => {
    assert.equal(GAME2_CHALLENGES.length, 12);
    for (const lvl of ['1APIC', '2APIC', '3APIC'] as const) {
      const list = getChallengesForLevel(lvl);
      assert.equal(list.length, 4);
      assert.deepEqual(
        list.map((c) => c.kind),
        ['semantic', 'layout', 'box_model', 'responsive_card']
      );
    }
  });

  it('sanitizes dangerous scripts, inline handlers, and javascript URIs from preview HTML', () => {
    const dirty = `<div onclick="alert(1)"><script>steal()</script><a href="javascript:void(0)">ok</a></div>`;
    const clean = sanitizePreviewHtml(dirty);
    assert.equal(clean.includes('<script'), false);
    assert.equal(clean.includes('onclick'), false);
    assert.equal(clean.includes('javascript:'), false);
    const doc = buildPreviewSrcDoc('<h1>Bonjour</h1>', 'h1 { color: red; }', true);
    assert.equal(doc.includes('background-size: 16px 16px'), true);
  });

  it('evaluates broken starter code as incomplete and awards Clean Markup bonus on target solution', () => {
    const ch = getChallengesForLevel('1APIC')[0]; // semantic header/h1/main
    const starterEval = evaluateGame2Submission({
      challenge: ch,
      html: ch.starterHtml,
      css: ch.starterCss,
    });
    assert.equal(starterEval.passedAll, false);
    assert.equal(starterEval.cleanMarkupBonus, false);
    assert.ok(starterEval.mismatches.some((m) => !m.passed));

    for (const ch of GAME2_CHALLENGES) {
      const targetEval = evaluateGame2Submission({
        challenge: ch,
        html: ch.targetHtml,
        css: ch.targetCss,
      });
      assert.equal(targetEval.passedAll, true, `Target failed checks for ${ch.id}: ${JSON.stringify(targetEval.mismatches)}`);
      assert.equal(targetEval.cleanMarkupBonus, true, `Target missed Clean Markup bonus for ${ch.id}: chars=${targetEval.charCount}/${ch.charBudget}, issues=${JSON.stringify(targetEval.cleanIssues)}`);
    }
  });

  it('detects unbalanced tags and deprecated markup in cleanliness audit', () => {
    const issues = analyzeHtmlCleanliness('<DIV><font>Test</div>');
    assert.ok(issues.length >= 2);
  });

  it('filters autocomplete suggestions by mode and computes final Clean Markup stars', () => {
    const htmlSugs = getAutocompleteSuggestions('<hea', 'html');
    assert.ok(htmlSugs.some((s) => s.label === '<header>'));
    const cssSugs = getAutocompleteSuggestions('justify', 'css');
    assert.ok(cssSugs.some((s) => s.label.includes('space-between')));

    const summary = computeGame2FinalScore({
      challengeResults: [
        { matchPercent: 100, cleanMarkupBonus: true },
        { matchPercent: 100, cleanMarkupBonus: true },
        { matchPercent: 100, cleanMarkupBonus: false },
        { matchPercent: 100, cleanMarkupBonus: false },
      ],
      totalChallenges: 4,
    });
    assert.equal(summary.percent, 100);
    assert.equal(summary.stars, 3);
    assert.equal(summary.cleanBonusCount, 2);
  });
});
