import type { NiveauClasse } from '../types';
import type { GameCategoryId } from './gamesSessionLogic';

export type GameDifficulty = 'facile' | 'moyen' | 'difficile';

export const GAME_DIFFICULTIES: Array<{
  id: GameDifficulty;
  label: string;
  description: string;
}> = [
  { id: 'facile', label: 'Facile', description: 'Bases et découverte guidée' },
  { id: 'moyen', label: 'Moyen', description: 'Application et logique' },
  { id: 'difficile', label: 'Difficile', description: 'Défis complets et débogage' },
];

export type GameActivityKind =
  | 'mcq'
  | 'match'
  | 'order'
  | 'fill_code'
  | 'css_preview'
  | 'bug_spot';

export interface GameTablePreview {
  columns: string[];
  rows: Array<{ rowNum: number; cells: string[] }>;
}

export interface GameEmailPreview {
  from: string;
  subject: string;
  body: string;
  badge?: string;
}

export interface BaseGameActivity {
  id: string;
  category: GameCategoryId;
  level: NiveauClasse;
  difficulty: GameDifficulty;
  kind: GameActivityKind;
  title: string;
  instruction: string;
  explanation: string;
  tablePreview?: GameTablePreview;
  emailPreview?: GameEmailPreview;
}

export interface McqGameActivity extends BaseGameActivity {
  kind: 'mcq';
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
}

export interface MatchPair {
  id: string;
  left: string;
  right: string;
}

export interface MatchGameActivity extends BaseGameActivity {
  kind: 'match';
  pairs: MatchPair[];
}

export interface OrderStepItem {
  id: string;
  label: string;
  /** Optional Scratch block tone */
  tone?: 'event' | 'motion' | 'control' | 'looks' | 'sensing' | 'variable' | 'neutral';
}

export interface OrderGameActivity extends BaseGameActivity {
  kind: 'order';
  /** Steps in the EXACT expected order */
  correctOrder: OrderStepItem[];
  /** Deterministic starting permutation IDs so the challenge always starts shuffled */
  initialOrderIds: string[];
}

export interface FillCodeGameActivity extends BaseGameActivity {
  kind: 'fill_code';
  codeBefore: string;
  codeAfter: string;
  placeholder: string;
  /** Accepted normalized answers (case/whitespace tolerant) */
  acceptedAnswers: string[];
  canonicalAnswer: string;
  quickTokens?: string[];
  inputLabel: string;
}

export interface CssOptionChoice {
  id: string;
  label: string;
  cssRuleText: string;
  previewStyle: {
    color?: string;
    backgroundColor?: string;
    textAlign?: 'left' | 'center' | 'right';
    fontWeight?: string;
    borderRadius?: string;
    border?: string;
    padding?: string;
    display?: string;
    justifyContent?: string;
    gap?: string;
    fontSize?: string;
  };
}

export interface CssPreviewGameActivity extends BaseGameActivity {
  kind: 'css_preview';
  targetDescription: string;
  previewKind: 'card' | 'button' | 'row';
  previewText: string;
  choices: CssOptionChoice[];
  correctChoiceId: string;
}

export interface BugSpotGameActivity extends BaseGameActivity {
  kind: 'bug_spot';
  prompt: string;
  lines: string[];
  correctLineIndex: number;
  lineLabelPrefix?: string;
}

export type GameActivity =
  | McqGameActivity
  | MatchGameActivity
  | OrderGameActivity
  | FillCodeGameActivity
  | CssPreviewGameActivity
  | BugSpotGameActivity;

export function normalizeCodeAnswer(raw: string): string {
  return (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

export type GameAnswerPayload =
  | { kind: 'mcq'; selectedIndex: number }
  | { kind: 'match'; mapping: Record<string, string> }
  | { kind: 'order'; orderedIds: string[] }
  | { kind: 'fill_code'; text: string }
  | { kind: 'css_preview'; choiceId: string }
  | { kind: 'bug_spot'; lineIndex: number };

export function evaluateGameActivity(
  activity: GameActivity,
  answer: GameAnswerPayload
): { correct: boolean; feedbackSummary: string } {
  if (activity.kind !== answer.kind) {
    return { correct: false, feedbackSummary: 'Réponse invalide.' };
  }

  switch (activity.kind) {
    case 'mcq': {
      const idx = (answer as { kind: 'mcq'; selectedIndex: number }).selectedIndex;
      const ok = idx === activity.correctIndex;
      return {
        correct: ok,
        feedbackSummary: ok
          ? 'Bonne réponse !'
          : `La bonne réponse était : « ${activity.options[activity.correctIndex]} ».`,
      };
    }

    case 'match': {
      const mapping = (answer as { kind: 'match'; mapping: Record<string, string> }).mapping;
      let matchedRight = 0;
      for (const pair of activity.pairs) {
        if (mapping[pair.id] === pair.id) {
          matchedRight += 1;
        }
      }
      const ok = matchedRight === activity.pairs.length;
      return {
        correct: ok,
        feedbackSummary: ok
          ? `Parfait ! Toutes les ${activity.pairs.length} associations sont correctes.`
          : `${matchedRight} / ${activity.pairs.length} associations correctes. Vérifie la correction ci-dessous.`,
      };
    }

    case 'order': {
      const orderedIds = (answer as { kind: 'order'; orderedIds: string[] }).orderedIds;
      const expected = activity.correctOrder.map((s) => s.id);
      const ok =
        orderedIds.length === expected.length &&
        orderedIds.every((id, i) => id === expected[i]);
      return {
        correct: ok,
        feedbackSummary: ok
          ? 'Bravo ! L’ordre des blocs est parfaitement exact.'
          : 'L’ordre n’est pas encore tout à fait exact. Observe la séquence attendue.',
      };
    }

    case 'fill_code': {
      const text = (answer as { kind: 'fill_code'; text: string }).text;
      const norm = normalizeCodeAnswer(text);
      const ok =
        norm.length > 0 &&
        activity.acceptedAnswers.some((candidate) => normalizeCodeAnswer(candidate) === norm);
      return {
        correct: ok,
        feedbackSummary: ok
          ? 'Excellent ! Ton code / ta formule est correct.'
          : `Réponse attendue : ${activity.canonicalAnswer}`,
      };
    }

    case 'css_preview': {
      const choiceId = (answer as { kind: 'css_preview'; choiceId: string }).choiceId;
      const ok = choiceId === activity.correctChoiceId;
      const expected = activity.choices.find((c) => c.id === activity.correctChoiceId);
      return {
        correct: ok,
        feedbackSummary: ok
          ? 'Super ! La mise en forme CSS correspond exactement à la consigne.'
          : `Règle CSS attendue : ${expected?.cssRuleText ?? ''}`,
      };
    }

    case 'bug_spot': {
      const lineIndex = (answer as { kind: 'bug_spot'; lineIndex: number }).lineIndex;
      const ok = lineIndex === activity.correctLineIndex;
      const prefix = activity.lineLabelPrefix ?? 'Ligne';
      return {
        correct: ok,
        feedbackSummary: ok
          ? `Bien vu ! Tu as repéré le bon élément (${prefix} ${activity.correctLineIndex + 1}).`
          : `L’erreur / indice se trouvait à : ${prefix} ${activity.correctLineIndex + 1}.`,
      };
    }
  }
}

export interface PasswordStrengthResult {
  score: number; // 0 to 4
  label: 'Très faible' | 'Faible' | 'Moyen' | 'Fort' | 'Très fort';
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasDigit: boolean;
    hasSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const pwd = password ?? '';
  const checks = {
    minLength: pwd.length >= 10,
    hasUpper: /[A-Z]/.test(pwd),
    hasLower: /[a-z]/.test(pwd),
    hasDigit: /\d/.test(pwd),
    hasSymbol: /[^A-Za-z0-9]/.test(pwd),
  };
  let passed = 0;
  if (checks.minLength) passed += 1;
  if (checks.hasUpper && checks.hasLower) passed += 1;
  if (checks.hasDigit) passed += 1;
  if (checks.hasSymbol) passed += 1;
  if (pwd.length === 0) passed = 0;

  const labels: PasswordStrengthResult['label'][] = [
    'Très faible',
    'Faible',
    'Moyen',
    'Fort',
    'Très fort',
  ];
  return {
    score: passed,
    label: labels[passed] ?? 'Très faible',
    checks,
  };
}

export function computeGameRoundSummary(
  results: Array<{ activityId: string; correct: boolean }>
): {
  total: number;
  correctCount: number;
  wrongCount: number;
  percent: number;
  encouragement: string;
} {
  const total = results.length;
  const correctCount = results.filter((r) => r.correct).length;
  const wrongCount = Math.max(0, total - correctCount);
  const percent = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  let encouragement = 'Continue à t’entraîner, chaque essai te fait progresser.';
  if (percent === 100 && total > 0) {
    encouragement = 'Score parfait ! Tu maîtrises très bien ce défi.';
  } else if (percent >= 67) {
    encouragement = 'Très bon résultat ! Encore un petit effort pour atteindre 100 %.';
  }
  return { total, correctCount, wrongCount, percent, encouragement };
}

/**
 * Builds a complete 3-activity round for any (category, level, difficulty) combination.
 * Ensures the target (level, difficulty) activity leads the round, followed by
 * 2 complementary activities from the same category/level (or nearest difficulty).
 */
export function buildGameRound(
  allActivities: GameActivity[],
  selection: {
    category: GameCategoryId;
    level: NiveauClasse;
    difficulty: GameDifficulty;
  }
): GameActivity[] {
  const inCat = allActivities.filter((a) => a.category === selection.category);
  const inLevel = inCat.filter((a) => a.level === selection.level);

  const target = inLevel.find((a) => a.difficulty === selection.difficulty);
  const sameLevelOthers = inLevel.filter((a) => a.id !== target?.id);

  // Order fallback: prioritize matching difficulty in other levels if fewer than 3
  const diffOrder: GameDifficulty[] =
    selection.difficulty === 'facile'
      ? ['facile', 'moyen', 'difficile']
      : selection.difficulty === 'moyen'
        ? ['moyen', 'facile', 'difficile']
        : ['difficile', 'moyen', 'facile'];

  const rankedOthers = sameLevelOthers.sort(
    (a, b) => diffOrder.indexOf(a.difficulty) - diffOrder.indexOf(b.difficulty)
  );

  const picked: GameActivity[] = [];
  if (target) picked.push(target);
  for (const item of rankedOthers) {
    if (picked.length >= 3) break;
    picked.push(item);
  }
  if (picked.length < 3) {
    for (const item of inCat) {
      if (picked.some((p) => p.id === item.id)) continue;
      picked.push(item);
      if (picked.length >= 3) break;
    }
  }
  return picked;
}

export function getActivityKindLabel(kind: GameActivityKind): string {
  switch (kind) {
    case 'mcq':
      return 'Choix multiple';
    case 'match':
      return 'Association';
    case 'order':
      return 'Remettre en ordre';
    case 'fill_code':
      return 'Compléter le code';
    case 'css_preview':
      return 'Aperçu CSS en direct';
    case 'bug_spot':
      return 'Trouver l’erreur';
  }
}
