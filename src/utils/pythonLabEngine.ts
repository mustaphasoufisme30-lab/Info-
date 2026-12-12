import type { PythonBehavioralTestCase } from '../utils/formationLogic';

export type PythonTokenType =
  | 'comment'
  | 'string'
  | 'keyword'
  | 'builtin'
  | 'number'
  | 'operator'
  | 'text';

export interface PythonToken {
  type: PythonTokenType;
  value: string;
}

export interface PythonCheckDetail {
  id: string;
  label: string;
  ok: boolean;
  hint: string;
}

export interface PythonEvaluationResult {
  passed: boolean;
  score: number;
  maxScore: number;
  passedCount: number;
  totalChecks: number;
  checks: PythonCheckDetail[];
  summaryFeedback: string;
  sampleOutput: string;
}

const PYTHON_KEYWORDS = new Set([
  'False',
  'None',
  'True',
  'and',
  'as',
  'assert',
  'async',
  'await',
  'break',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'try',
  'while',
  'with',
  'yield',
]);

const PYTHON_BUILTINS = new Set([
  'abs',
  'all',
  'any',
  'bool',
  'dict',
  'enumerate',
  'float',
  'input',
  'int',
  'len',
  'list',
  'max',
  'min',
  'open',
  'print',
  'range',
  'round',
  'set',
  'sorted',
  'str',
  'sum',
  'tuple',
  'type',
  'zip',
]);

/**
 * Pure Python line tokenizer returning React-safe token spans (never raw HTML).
 */
export function tokenizePythonLine(line: string): PythonToken[] {
  if (!line) return [];
  const tokens: PythonToken[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    // Commentaire #
    if (ch === '#') {
      tokens.push({ type: 'comment', value: line.slice(i) });
      break;
    }

    // Chaîne de caractères ('...' ou "..." ou f"...")
    if (
      (ch === 'f' || ch === 'F' || ch === 'r' || ch === 'R') &&
      (line[i + 1] === '"' || line[i + 1] === "'")
    ) {
      const quote = line[i + 1];
      let j = i + 2;
      while (j < line.length) {
        if (line[j] === '\\' && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      tokens.push({ type: 'string', value: line.slice(i, j) });
      i = j;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '\\' && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      tokens.push({ type: 'string', value: line.slice(i, j) });
      i = j;
      continue;
    }

    // Nombre entier ou décimal
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[0-9._]/.test(line[j])) {
        j += 1;
      }
      tokens.push({ type: 'number', value: line.slice(i, j) });
      i = j;
      continue;
    }

    // Identifiant / mot-clé / fonction intégrée
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) {
        j += 1;
      }
      const word = line.slice(i, j);
      if (PYTHON_KEYWORDS.has(word)) {
        tokens.push({ type: 'keyword', value: word });
      } else if (PYTHON_BUILTINS.has(word)) {
        tokens.push({ type: 'builtin', value: word });
      } else {
        tokens.push({ type: 'text', value: word });
      }
      i = j;
      continue;
    }

    // Opérateurs
    if (/[=+\-*/%<>!:,()[\]{}]/.test(ch)) {
      tokens.push({ type: 'operator', value: ch });
      i += 1;
      continue;
    }

    // Espaces et autres caractères
    let j = i + 1;
    while (
      j < line.length &&
      !/[#"'0-9A-Za-z_=+\-*/%<>!:,()[\]{}]/.test(line[j]) &&
      !((line[j] === 'f' || line[j] === 'r') && (line[j + 1] === '"' || line[j + 1] === "'"))
    ) {
      j += 1;
    }
    tokens.push({ type: 'text', value: line.slice(i, j) });
    i = j;
  }

  return tokens;
}

/**
 * Computes auto-indentation string after pressing Enter in the Python editor.
 */
export function computePythonEnterIndent(beforeCursor: string): string {
  const lastLine = beforeCursor.split('\n').pop() ?? '';
  const leadingMatch = lastLine.match(/^[\t ]*/);
  const baseIndent = (leadingMatch ? leadingMatch[0] : '').replace(/\t/g, '    ');
  const codeWithoutComment = lastLine.replace(/#.*$/, '').trimEnd();
  if (codeWithoutComment.endsWith(':')) {
    return `${baseIndent}    `;
  }
  return baseIndent;
}

/**
 * Normalizes indentation tabs -> 4 spaces and trims trailing whitespace per line.
 */
export function normalizePythonFormatting(code: string): string {
  return (code || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      const m = line.match(/^([\t ]*)(.*)$/);
      if (!m) return line;
      const indent = m[1].replace(/\t/g, '    ');
      return `${indent}${m[2].replace(/\s+$/, '')}`;
    })
    .join('\n')
    .trimEnd();
}

/**
 * Translates raw Python errors into beginner-friendly French explanations while preserving details.
 */
export function translatePythonErrorToFrench(rawError: string): string {
  const err = (rawError || '').trim();
  if (!err) return '';

  const lineMatch = err.match(/line\s+(\d+)/i);
  const lineHint = lineMatch ? ` (ligne ${lineMatch[1]})` : '';

  if (/IndentationError/i.test(err)) {
    return `Erreur d'indentation${lineHint} : vérifie les espaces au début de la ligne (utilise 4 espaces après « : »).`;
  }
  if (/SyntaxError/i.test(err)) {
    return `Erreur de syntaxe${lineHint} : vérifie les parenthèses, les guillemets ou les deux-points « : » manquants.`;
  }
  if (/NameError/i.test(err)) {
    const nameMatch = err.match(/name '([^']+)' is not defined/);
    const varName = nameMatch ? ` « ${nameMatch[1]} »` : '';
    return `Variable ou fonction inconnue${lineHint} : le nom${varName} n'a pas encore été défini (ou vérifie l'orthographe).`;
  }
  if (/TypeError/i.test(err)) {
    return `Erreur de type${lineHint} : tu essaies peut-être de combiner un texte (str) et un nombre sans conversion int() / str().`;
  }
  if (/ValueError/i.test(err)) {
    return `Erreur de valeur${lineHint} : la valeur fournie n'a pas le format attendu (par exemple un texte saisi à la place d'un nombre dans int()).`;
  }
  if (/ZeroDivisionError/i.test(err)) {
    return `Division par zéro interdite${lineHint} : le diviseur ne peut jamais être égal à 0.`;
  }
  if (/IndexError/i.test(err)) {
    return `Indice hors limites${lineHint} : l'indice demandé dépasse la taille de ta liste ou de ta chaîne.`;
  }
  if (/KeyError/i.test(err)) {
    return `Clé introuvable${lineHint} : cette clé n'existe pas dans le dictionnaire.`;
  }
  if (/FileNotFoundError/i.test(err)) {
    return `Fichier introuvable${lineHint} : crée d'abord le fichier en mode écriture ('w') avant de le lire ('r').`;
  }
  if (/ModuleNotFoundError|ImportError/i.test(err)) {
    return `Module introuvable ou non autorisé${lineHint} : utilise les modules standards Python comme math ou random.`;
  }
  if (/EOFError/i.test(err)) {
    return `Saisie input() manquante${lineHint} : le programme attendait une entrée supplémentaire.`;
  }
  return `Erreur Python${lineHint} : vérifie attentivement ton code ci-dessus.`;
}

/**
 * Combines individual behavioral test results into a /20 score and pedagogical summary.
 */
export function buildPythonEvaluationSummary(
  tests: PythonBehavioralTestCase[],
  rawResults: { id: string; ok: boolean; output: string; error: string }[],
  sampleOutput: string
): PythonEvaluationResult {
  const totalChecks = tests.length;
  const resultMap = new Map(rawResults.map((r) => [r.id, r]));

  const checks: PythonCheckDetail[] = tests.map((t) => {
    const found = resultMap.get(t.id);
    const ok = Boolean(found?.ok);
    let hint = '';
    if (!ok) {
      if (found?.error) {
        const friendly = translatePythonErrorToFrench(found.error);
        hint = found.error.includes('IndentationError') ||
          found.error.includes('SyntaxError') ||
          found.error.includes('NameError') ||
          found.error.includes('ZeroDivisionError') ||
          found.error.includes('TypeError')
          ? `${friendly} — ${t.hint}`
          : `${found.error} (${t.hint})`;
      } else {
        hint = t.hint;
      }
    }
    return {
      id: t.id,
      label: t.label,
      ok,
      hint,
    };
  });

  const passedCount = checks.filter((c) => c.ok).length;
  const passed = totalChecks > 0 && passedCount === totalChecks;
  const score = totalChecks > 0 ? Math.round((passedCount / totalChecks) * 20) : 0;

  let summaryFeedback = '';
  if (passed) {
    summaryFeedback =
      'Bravo ! Tous les tests comportementaux Python sont validés avec succès (20 / 20).';
  } else if (passedCount === 0) {
    summaryFeedback =
      "Ton programme ne valide pas encore les tests attendus. Lis les conseils ci-dessous et teste d'abord avec « Exécuter ».";
  } else {
    summaryFeedback = `${passedCount} critère(s) validé(s) sur ${totalChecks}. Corrige les points signalés puis clique à nouveau sur « Vérifier ma réponse ».`;
  }

  return {
    passed,
    score,
    maxScore: 20,
    passedCount,
    totalChecks,
    checks,
    summaryFeedback,
    sampleOutput,
  };
}
