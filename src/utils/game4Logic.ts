import type { NiveauClasse } from '../types';

export type Game4Phase = 'menu' | 'playing' | 'summary';
export type RoverDir = 'E' | 'S' | 'W' | 'N';

export interface ArenaPoint {
  x: number;
  y: number;
}

export interface PythonMissionDef {
  id: string;
  level: NiveauClasse;
  order: number;
  title: string;
  conceptLabel: string;
  objective: string;
  cols: number;
  rows: number;
  start: ArenaPoint;
  startDir: RoverDir;
  startBattery: number;
  cellBatteryBonus: number;
  goal: ArenaPoint;
  walls: ArenaPoint[];
  energyCells: ArenaPoint[];
  turrets: ArenaPoint[];
  starterCode: string;
  hint: string;
  solution: string;
  snippets: Array<{ label: string; code: string }>;
  requirePrint?: boolean;
  optimalLines: number;
}

export type PyValue = number | string | boolean | PyValue[];

export interface TraceSnapshot {
  stepIndex: number;
  lineNumber: number;
  sourceLine: string;
  actionSummary: string;
  rover: ArenaPoint;
  dir: RoverDir;
  battery: number;
  cellsCollected: ArenaPoint[];
  turretsDisarmed: ArenaPoint[];
  variables: Record<string, string>;
  prints: string[];
  status: 'running' | 'won' | 'hit_wall' | 'hit_turret' | 'battery_empty' | 'error' | 'finished';
  message: string;
}

export interface PythonRunResult {
  ok: boolean;
  error?: {
    lineNumber: number;
    message: string;
    raw?: string;
  };
  snapshots: TraceSnapshot[];
  finalStatus: TraceSnapshot['status'];
  finalMessage: string;
  prints: string[];
  batteryLeft: number;
  cellsCollected: number;
  turretsDisarmed: number;
  usedDryRunTrace?: boolean;
}

export const MAX_PY_STEPS = 120;
export const MAX_LOOP_ITERATIONS = 50;

export const PYTHON_MISSIONS: PythonMissionDef[] = [
  /* ===================== 1APIC : Variables, f-strings & comparaisons ===================== */
  {
    id: 'py-1a-cells',
    level: '1APIC',
    order: 1,
    title: 'Collecte d’énergie',
    conceptLabel: 'Variables & f-string',
    objective:
      'Utilise une variable pas, collecte les cellules d’énergie et affiche un message f-string avant d’atteindre la sortie.',
    cols: 5,
    rows: 4,
    start: { x: 0, y: 1 },
    startDir: 'E',
    startBattery: 6,
    cellBatteryBonus: 3,
    goal: { x: 4, y: 2 },
    walls: [
      { x: 2, y: 0 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ],
    energyCells: [
      { x: 2, y: 1 },
      { x: 4, y: 1 },
    ],
    turrets: [],
    starterCode: `# Mission 1APIC : variables & f-string
pas = 4
# avance vers l'est puis tourne à droite vers la sortie
avancer(2)
`,
    hint: 'Avance de 4 cases (avancer(pas)), affiche un message avec f"...", puis tourne à droite et avance de 1 case.',
    solution: `pas = 4
avancer(pas)
print(f"Cellules restantes : {cellules}")
tourner_droite()
avancer(1)`,
    snippets: [
      { label: 'avancer(1)', code: 'avancer(1)' },
      { label: 'tourner_droite()', code: 'tourner_droite()' },
      { label: 'tourner_gauche()', code: 'tourner_gauche()' },
      { label: 'print(f"...")', code: 'print(f"Batterie : {batterie}")' },
    ],
    requirePrint: true,
    optimalLines: 5,
  },
  {
    id: 'py-1a-turret',
    level: '1APIC',
    order: 2,
    title: 'Tourelle & comparaison',
    conceptLabel: 'Comparaison & désarmement',
    objective:
      'Collecte la batterie, vérifie la présence de la tourelle avec if scanner() == "tourelle": puis désarme-la avant de sortir.',
    cols: 5,
    rows: 4,
    start: { x: 0, y: 2 },
    startDir: 'E',
    startBattery: 6,
    cellBatteryBonus: 3,
    goal: { x: 4, y: 2 },
    walls: [
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 2, y: 3 },
    ],
    energyCells: [{ x: 1, y: 2 }],
    turrets: [{ x: 3, y: 2 }],
    starterCode: `# Vérifie et désarme la tourelle devant le rover
avancer(2)
if scanner() == "tourelle":
    pass
`,
    hint: 'Remplace pass par desarmer(), puis appelle avancer(2) pour passer la tourelle et atteindre la sortie.',
    solution: `avancer(2)
if scanner() == "tourelle":
    desarmer()
    print(f"Tourelle neutralisée ! Batterie={batterie}")
avancer(2)`,
    snippets: [
      { label: 'desarmer()', code: 'desarmer()' },
      { label: 'if scanner() == ...', code: 'if scanner() == "tourelle":\n    desarmer()' },
      { label: 'avancer(2)', code: 'avancer(2)' },
    ],
    optimalLines: 5,
  },

  /* ===================== 2APIC : Boucles for & if/elif/else ===================== */
  {
    id: 'py-2a-loop',
    level: '2APIC',
    order: 1,
    title: 'Couloir tactique (for)',
    conceptLabel: 'Boucle for & capteur',
    objective:
      'Utilise une boucle for i in range(5): et une condition if/else pour désarmer la tourelle et franchir le couloir.',
    cols: 6,
    rows: 4,
    start: { x: 0, y: 1 },
    startDir: 'E',
    startBattery: 7,
    cellBatteryBonus: 3,
    goal: { x: 5, y: 1 },
    walls: [
      { x: 1, y: 2 },
      { x: 4, y: 2 },
      { x: 3, y: 0 },
    ],
    energyCells: [
      { x: 1, y: 1 },
      { x: 4, y: 1 },
    ],
    turrets: [{ x: 3, y: 1 }],
    starterCode: `# Parcours automatique avec for et capteur
for i in range(5):
    cible = scanner()
    # si tourelle -> desarmer() puis avancer()
    avancer()
`,
    hint: 'Dans la boucle for, teste si cible == "tourelle" : appelle desarmer() avant avancer().',
    solution: `for i in range(5):
    cible = scanner()
    if cible == "tourelle":
        desarmer()
    avancer()`,
    snippets: [
      { label: 'for i in range(5):', code: 'for i in range(5):\n    avancer()' },
      { label: 'cible = scanner()', code: 'cible = scanner()' },
      { label: 'if cible == "tourelle":', code: 'if cible == "tourelle":\n    desarmer()' },
    ],
    optimalLines: 5,
  },
  {
    id: 'py-2a-branch',
    level: '2APIC',
    order: 2,
    title: 'Décision énergétique',
    conceptLabel: 'if / elif / else',
    objective:
      'Utilise if / elif / else pour réagir à chaque case : contourner un mur, désarmer une tourelle ou avancer.',
    cols: 5,
    rows: 4,
    start: { x: 0, y: 0 },
    startDir: 'E',
    startBattery: 7,
    cellBatteryBonus: 3,
    goal: { x: 3, y: 3 },
    walls: [
      { x: 4, y: 0 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ],
    energyCells: [{ x: 2, y: 0 }],
    turrets: [{ x: 3, y: 2 }],
    starterCode: `# Utilise if / elif / else dans une boucle
for etape in range(8):
    vue = scanner()
    if vue == "mur":
        tourner_droite()
    # complète avec elif vue == "tourelle":
    else:
        avancer()
`,
    hint: 'Ajoute elif vue == "tourelle": puis desarmer() et avancer() pour sécuriser et traverser le passage.',
    solution: `for etape in range(8):
    vue = scanner()
    if vue == "mur":
        tourner_droite()
    elif vue == "tourelle":
        desarmer()
        avancer()
    else:
        avancer()`,
    snippets: [
      { label: 'elif vue == "tourelle":', code: 'elif vue == "tourelle":\n    desarmer()' },
      { label: 'else:', code: 'else:\n    avancer()' },
      { label: 'tourner_droite()', code: 'tourner_droite()' },
    ],
    optimalLines: 9,
  },

  /* ===================== 3APIC : Listes & boucle while ===================== */
  {
    id: 'py-3a-list',
    level: '3APIC',
    order: 1,
    title: 'Plan de vol par liste',
    conceptLabel: 'Listes & boucle for',
    objective:
      'Définis une liste d’ordres Python et parcours-la avec for ordre in plan: pour ramasser les batteries, désarmer et sortir.',
    cols: 6,
    rows: 4,
    start: { x: 0, y: 2 },
    startDir: 'E',
    startBattery: 6,
    cellBatteryBonus: 3,
    goal: { x: 5, y: 1 },
    walls: [
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 4, y: 3 },
    ],
    energyCells: [
      { x: 2, y: 2 },
      { x: 4, y: 1 },
    ],
    turrets: [{ x: 3, y: 2 }],
    starterCode: `# Parcours une liste de commandes
plan = ["avancer", "avancer", "desarmer", "avancer", "gauche"]
for ordre in plan:
    if ordre == "avancer":
        avancer()
    elif ordre == "desarmer":
        desarmer()
    elif ordre == "gauche":
        tourner_gauche()
    elif ordre == "droite":
        tourner_droite()
`,
    hint: 'Complète la liste plan pour monter en y=1, tourner à droite puis avancer 2 fois jusqu’à la sortie (5, 1) !',
    solution: `plan = ["avancer", "avancer", "desarmer", "avancer", "gauche", "avancer", "droite", "avancer", "avancer"]
for ordre in plan:
    if ordre == "avancer":
        avancer()
    elif ordre == "desarmer":
        desarmer()
    elif ordre == "gauche":
        tourner_gauche()
    elif ordre == "droite":
        tourner_droite()
print(f"Plan terminé : {len(plan)} ordres")`,
    snippets: [
      { label: 'plan.append("avancer")', code: 'plan.append("avancer")' },
      { label: 'len(plan)', code: 'print(f"Longueur : {len(plan)}")' },
      { label: 'for ordre in plan:', code: 'for ordre in plan:\n    avancer()' },
    ],
    optimalLines: 11,
  },
  {
    id: 'py-3a-while',
    level: '3APIC',
    order: 2,
    title: 'Mission autonome (while)',
    conceptLabel: 'Boucle while & journal',
    objective:
      'Pilote le rover avec while batterie > 0 et scanner() != "sortie" pour désarmer les 2 tourelles et sortir.',
    cols: 6,
    rows: 4,
    start: { x: 0, y: 1 },
    startDir: 'E',
    startBattery: 6,
    cellBatteryBonus: 3,
    goal: { x: 5, y: 1 },
    walls: [
      { x: 0, y: 0 },
      { x: 1, y: 2 },
      { x: 3, y: 0 },
      { x: 4, y: 2 },
    ],
    energyCells: [
      { x: 1, y: 1 },
      { x: 3, y: 1 },
    ],
    turrets: [
      { x: 2, y: 1 },
      { x: 4, y: 1 },
    ],
    starterCode: `# Boucle while autonome jusqu'à la sortie
tours = 0
while batterie > 0 and tours < 10:
    tours += 1
    vue = scanner()
    # complète la logique tactique
    avancer()
`,
    hint: 'Si vue == "tourelle", désarme la tourelle avant d’avancer. Affiche un rapport f-string à chaque tour !',
    solution: `tours = 0
while batterie > 0 and tours < 10:
    tours += 1
    vue = scanner()
    if vue == "tourelle":
        desarmer()
        print(f"Tour {tours}: tourelle désarmée")
    avancer()`,
    snippets: [
      { label: 'while batterie > 0:', code: 'while batterie > 0:\n    avancer()' },
      { label: 'tours += 1', code: 'tours += 1' },
      { label: 'if vue == "tourelle":', code: 'if vue == "tourelle":\n    desarmer()' },
    ],
    optimalLines: 8,
  },
];

export function getPythonMissionsForLevel(level: NiveauClasse): PythonMissionDef[] {
  return PYTHON_MISSIONS.filter((m) => m.level === level).sort((a, b) => a.order - b.order);
}

const DIR_ORDER: RoverDir[] = ['N', 'E', 'S', 'W'];

export function rotateRoverDir(dir: RoverDir, turn: 'right' | 'left'): RoverDir {
  const idx = DIR_ORDER.indexOf(dir);
  return DIR_ORDER[(idx + (turn === 'right' ? 1 : 3)) % 4];
}

export function stepRoverCoord(pos: ArenaPoint, dir: RoverDir): ArenaPoint {
  if (dir === 'E') return { x: pos.x + 1, y: pos.y };
  if (dir === 'W') return { x: pos.x - 1, y: pos.y };
  if (dir === 'S') return { x: pos.x, y: pos.y + 1 };
  return { x: pos.x, y: pos.y - 1 };
}

function samePt(a: ArenaPoint, b: ArenaPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

function hasPt(list: ArenaPoint[], p: ArenaPoint): boolean {
  return list.some((i) => samePt(i, p));
}

export function formatPyValue(val: PyValue): string {
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) {
    return `[${val.map((item) => (typeof item === 'string' ? `"${item}"` : formatPyValue(item))).join(', ')}]`;
  }
  return String(val);
}

/* ==================== Safe Recursive Expression Parser ==================== */

class PyRuntimeError extends Error {
  lineNumber: number;
  constructor(lineNumber: number, message: string) {
    super(message);
    this.lineNumber = lineNumber;
  }
}

interface ParsedLine {
  lineNumber: number;
  indent: number;
  raw: string;
  trimmed: string;
}

type AstNode =
  | { kind: 'assign'; line: number; name: string; op: '=' | '+=' | '-=' | '*='; expr: string }
  | { kind: 'expr'; line: number; expr: string }
  | { kind: 'pass'; line: number }
  | { kind: 'break'; line: number }
  | {
      kind: 'if';
      line: number;
      branches: Array<{ cond: string | null; line: number; body: AstNode[] }>;
    }
  | { kind: 'for'; line: number; varName: string; iterExpr: string; body: AstNode[] }
  | { kind: 'while'; line: number; cond: string; body: AstNode[] };

function stripInlineComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const prev = i > 0 ? line[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble) {
      return line.slice(0, i);
    }
  }
  return line;
}

function checkBalancedQuotesAndParens(line: string, lineNumber: number): void {
  let inSingle = false;
  let inDouble = false;
  let parens = 0;
  let brackets = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const prev = i > 0 ? line[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(') parens += 1;
      else if (ch === ')') parens -= 1;
      else if (ch === '[') brackets += 1;
      else if (ch === ']') brackets -= 1;
      if (parens < 0) {
        throw new PyRuntimeError(
          lineNumber,
          `Erreur de syntaxe (ligne ${lineNumber}) : parenthèse fermante « ) » en trop.`
        );
      }
      if (brackets < 0) {
        throw new PyRuntimeError(
          lineNumber,
          `Erreur de syntaxe (ligne ${lineNumber}) : crochet fermant « ] » en trop.`
        );
      }
    }
  }
  if (inSingle || inDouble) {
    throw new PyRuntimeError(
      lineNumber,
      `Erreur de syntaxe (ligne ${lineNumber}) : guillemet non fermé dans une chaîne de caractères.`
    );
  }
  if (parens !== 0) {
    throw new PyRuntimeError(
      lineNumber,
      `Erreur de syntaxe (ligne ${lineNumber}) : parenthèse « ( » non fermée.`
    );
  }
  if (brackets !== 0) {
    throw new PyRuntimeError(
      lineNumber,
      `Erreur de syntaxe (ligne ${lineNumber}) : crochet « [ » non fermé.`
    );
  }
}

function hasSingleEqualsInCondition(cond: string): boolean {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < cond.length; i++) {
    const ch = cond[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble && ch === '=') {
      const prev = i > 0 ? cond[i - 1] : '';
      const next = i + 1 < cond.length ? cond[i + 1] : '';
      if (prev !== '=' && prev !== '!' && prev !== '<' && prev !== '>' && next !== '=') {
        return true;
      }
    }
  }
  return false;
}

function parseBlock(
  lines: ParsedLine[],
  startIdx: number,
  expectedIndent: number
): { nodes: AstNode[]; nextIdx: number } {
  const nodes: AstNode[] = [];
  let i = startIdx;

  while (i < lines.length) {
    const ln = lines[i];
    if (ln.indent < expectedIndent) {
      break;
    }
    if (ln.indent > expectedIndent) {
      throw new PyRuntimeError(
        ln.lineNumber,
        `Erreur d'indentation (ligne ${ln.lineNumber}) : aligne cette ligne avec le reste du bloc.`
      );
    }

    const t = ln.trimmed;
    checkBalancedQuotesAndParens(t, ln.lineNumber);

    // Check missing colon on compound statements
    if (
      /^(if|elif|else|for|while)\b/.test(t) &&
      !t.endsWith(':')
    ) {
      throw new PyRuntimeError(
        ln.lineNumber,
        `Erreur de syntaxe (ligne ${ln.lineNumber}) : il manque deux-points « : » à la fin de l'instruction.`
      );
    }

    if (t === 'pass') {
      nodes.push({ kind: 'pass', line: ln.lineNumber });
      i += 1;
      continue;
    }
    if (t === 'break') {
      nodes.push({ kind: 'break', line: ln.lineNumber });
      i += 1;
      continue;
    }

    if (/^if\s+/.test(t) && t.endsWith(':')) {
      const branches: Array<{ cond: string | null; line: number; body: AstNode[] }> = [];
      const cond = t.slice(3, -1).trim();
      if (!cond) {
        throw new PyRuntimeError(ln.lineNumber, `Condition manquante après « if » (ligne ${ln.lineNumber}).`);
      }
      if (hasSingleEqualsInCondition(cond)) {
        throw new PyRuntimeError(
          ln.lineNumber,
          `Erreur de syntaxe (ligne ${ln.lineNumber}) : utilise « == » pour comparer deux valeurs dans un if (pas « = »).`
        );
      }
      if (i + 1 >= lines.length || lines[i + 1].indent <= expectedIndent) {
        throw new PyRuntimeError(
          ln.lineNumber,
          `Erreur d'indentation (ligne ${ln.lineNumber}) : un bloc décalé est attendu après « if ...: ».`
        );
      }
      const sub = parseBlock(lines, i + 1, lines[i + 1].indent);
      branches.push({ cond, line: ln.lineNumber, body: sub.nodes });
      i = sub.nextIdx;

      while (i < lines.length && lines[i].indent === expectedIndent) {
        const nextT = lines[i].trimmed;
        if (/^elif\s+/.test(nextT) && nextT.endsWith(':')) {
          checkBalancedQuotesAndParens(nextT, lines[i].lineNumber);
          const eCond = nextT.slice(5, -1).trim();
          if (hasSingleEqualsInCondition(eCond)) {
            throw new PyRuntimeError(
              lines[i].lineNumber,
              `Erreur de syntaxe (ligne ${lines[i].lineNumber}) : utilise « == » pour comparer deux valeurs dans elif.`
            );
          }
          if (i + 1 >= lines.length || lines[i + 1].indent <= expectedIndent) {
            throw new PyRuntimeError(
              lines[i].lineNumber,
              `Erreur d'indentation (ligne ${lines[i].lineNumber}) : un bloc décalé est attendu après « elif ...: ».`
            );
          }
          const eSub = parseBlock(lines, i + 1, lines[i + 1].indent);
          branches.push({ cond: eCond, line: lines[i].lineNumber, body: eSub.nodes });
          i = eSub.nextIdx;
        } else if (nextT === 'else:') {
          if (i + 1 >= lines.length || lines[i + 1].indent <= expectedIndent) {
            throw new PyRuntimeError(
              lines[i].lineNumber,
              `Erreur d'indentation (ligne ${lines[i].lineNumber}) : un bloc décalé est attendu après « else: ».`
            );
          }
          const elSub = parseBlock(lines, i + 1, lines[i + 1].indent);
          branches.push({ cond: null, line: lines[i].lineNumber, body: elSub.nodes });
          i = elSub.nextIdx;
          break;
        } else {
          break;
        }
      }

      nodes.push({ kind: 'if', line: ln.lineNumber, branches });
      continue;
    }

    if (/^(elif|else)\b/.test(t)) {
      throw new PyRuntimeError(
        ln.lineNumber,
        `Erreur de syntaxe (ligne ${ln.lineNumber}) : « ${t.split(/\s|:/)[0]} » doit suivre un bloc « if ».`
      );
    }

    const forMatch = t.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+):$/);
    if (forMatch) {
      if (i + 1 >= lines.length || lines[i + 1].indent <= expectedIndent) {
        throw new PyRuntimeError(
          ln.lineNumber,
          `Erreur d'indentation (ligne ${ln.lineNumber}) : un bloc décalé est attendu après « for ...: ».`
        );
      }
      const fSub = parseBlock(lines, i + 1, lines[i + 1].indent);
      nodes.push({
        kind: 'for',
        line: ln.lineNumber,
        varName: forMatch[1],
        iterExpr: forMatch[2].trim(),
        body: fSub.nodes,
      });
      i = fSub.nextIdx;
      continue;
    }

    if (/^while\s+/.test(t) && t.endsWith(':')) {
      const wCond = t.slice(6, -1).trim();
      if (hasSingleEqualsInCondition(wCond)) {
        throw new PyRuntimeError(
          ln.lineNumber,
          `Erreur de syntaxe (ligne ${ln.lineNumber}) : utilise « == » pour comparer deux valeurs dans while.`
        );
      }
      if (i + 1 >= lines.length || lines[i + 1].indent <= expectedIndent) {
        throw new PyRuntimeError(
          ln.lineNumber,
          `Erreur d'indentation (ligne ${ln.lineNumber}) : un bloc décalé est attendu après « while ...: ».`
        );
      }
      const wSub = parseBlock(lines, i + 1, lines[i + 1].indent);
      nodes.push({
        kind: 'while',
        line: ln.lineNumber,
        cond: wCond,
        body: wSub.nodes,
      });
      i = wSub.nextIdx;
      continue;
    }

    // Augmented or simple assignment (not ==, !=, <=, >=)
    const assignMatch = t.match(/^([A-Za-z_]\w*)\s*(\+=|-=|\*=|=)(?!=)\s*(.+)$/);
    if (assignMatch) {
      nodes.push({
        kind: 'assign',
        line: ln.lineNumber,
        name: assignMatch[1],
        op: assignMatch[2] as '=' | '+=' | '-=' | '*=',
        expr: assignMatch[3].trim(),
      });
      i += 1;
      continue;
    }

    nodes.push({ kind: 'expr', line: ln.lineNumber, expr: t });
    i += 1;
  }

  return { nodes, nextIdx: i };
}

function splitTopLevel(expr: string, sep: string): string[] {
  const parts: string[] = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let depth = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(' || ch === '[') depth += 1;
      else if (ch === ')' || ch === ']') depth -= 1;

      if (depth === 0 && expr.slice(i, i + sep.length) === sep) {
        parts.push(current.trim());
        current = '';
        i += sep.length - 1;
        continue;
      }
    }
    current += ch;
  }
  parts.push(current.trim());
  return parts;
}

function splitKeywordOp(expr: string, keyword: 'or' | 'and' | 'in'): string[] {
  const parts: string[] = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let depth = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(' || ch === '[') depth += 1;
      else if (ch === ')' || ch === ']') depth -= 1;

      if (depth === 0 && expr.slice(i, i + keyword.length) === keyword) {
        const before = i > 0 ? expr[i - 1] : ' ';
        const after = i + keyword.length < expr.length ? expr[i + keyword.length] : ' ';
        if (!/[A-Za-z0-9_]/.test(before) && !/[A-Za-z0-9_]/.test(after)) {
          parts.push(current.trim());
          current = '';
          i += keyword.length - 1;
          continue;
        }
      }
    }
    current += ch;
  }
  parts.push(current.trim());
  return parts;
}

function splitAddSub(expr: string): Array<{ op: '+' | '-'; term: string }> {
  const out: Array<{ op: '+' | '-'; term: string }> = [];
  let current = '';
  let op: '+' | '-' = '+';
  let inSingle = false;
  let inDouble = false;
  let depth = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(' || ch === '[') depth += 1;
      else if (ch === ')' || ch === ']') depth -= 1;

      if (depth === 0 && (ch === '+' || ch === '-') && current.trim() !== '') {
        out.push({ op, term: current.trim() });
        op = ch;
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim() !== '') out.push({ op, term: current.trim() });
  return out;
}

function splitMulDiv(expr: string): Array<{ op: '*' | '//' | '/' | '%'; term: string }> {
  const out: Array<{ op: '*' | '//' | '/' | '%'; term: string }> = [];
  let current = '';
  let op: '*' | '//' | '/' | '%' = '*';
  let inSingle = false;
  let inDouble = false;
  let depth = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(' || ch === '[') depth += 1;
      else if (ch === ')' || ch === ']') depth -= 1;

      if (depth === 0 && current.trim() !== '') {
        if (expr.slice(i, i + 2) === '//') {
          out.push({ op, term: current.trim() });
          op = '//';
          current = '';
          i += 1;
          continue;
        }
        if (ch === '*' || ch === '/' || ch === '%') {
          out.push({ op, term: current.trim() });
          op = ch;
          current = '';
          continue;
        }
      }
    }
    current += ch;
  }
  if (current.trim() !== '') out.push({ op, term: current.trim() });
  return out;
}

function truthy(val: PyValue): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') return val.length > 0;
  return val.length > 0;
}

/**
 * Safely parses and runs a student's Python script in a deterministic sandbox,
 * returning step-by-step trace snapshots for Dry Run & live arena animation.
 */
export function runPythonMission(mission: PythonMissionDef, code: string): PythonRunResult {
  const snapshots: TraceSnapshot[] = [];
  const prints: string[] = [];
  const env: Record<string, PyValue> = {};

  let rover: ArenaPoint = { ...mission.start };
  let dir: RoverDir = mission.startDir;
  let battery = mission.startBattery;
  const cellsCollected: ArenaPoint[] = [];
  const turretsDisarmed: ArenaPoint[] = [];
  let totalSteps = 0;

  const getBuiltinsView = (): Record<string, PyValue> => ({
    batterie: battery,
    cellules: Math.max(0, mission.energyCells.length - cellsCollected.length),
    direction: dir,
    position: `(${rover.x}, ${rover.y})`,
  });

  const snapshotVars = (): Record<string, string> => {
    const out: Record<string, string> = {};
    const built = getBuiltinsView();
    for (const [k, v] of Object.entries(built)) {
      out[k] = formatPyValue(v);
    }
    for (const [k, v] of Object.entries(env)) {
      out[k] = formatPyValue(v);
    }
    return out;
  };

  const pushSnap = (
    lineNumber: number,
    sourceLine: string,
    actionSummary: string,
    status: TraceSnapshot['status'],
    message: string
  ) => {
    snapshots.push({
      stepIndex: snapshots.length,
      lineNumber,
      sourceLine,
      actionSummary,
      rover: { ...rover },
      dir,
      battery,
      cellsCollected: cellsCollected.map((c) => ({ ...c })),
      turretsDisarmed: turretsDisarmed.map((t) => ({ ...t })),
      variables: snapshotVars(),
      prints: [...prints],
      status,
      message,
    });
  };

  // Preprocess lines
  const parsedLines: ParsedLine[] = [];
  const rawLines = code.replace(/\r\n/g, '\n').split('\n');
  rawLines.forEach((rawLine, idx) => {
    const noComment = stripInlineComment(rawLine).replace(/\t/g, '    ');
    const trimmed = noComment.trim();
    if (!trimmed) return;
    const indent = noComment.length - noComment.trimStart().length;
    parsedLines.push({ lineNumber: idx + 1, indent, raw: rawLine, trimmed });
  });

  if (parsedLines.length === 0) {
    return {
      ok: false,
      error: {
        lineNumber: 1,
        message: 'Le script est vide. Écris au moins une commande Python comme avancer().',
      },
      snapshots: [],
      finalStatus: 'error',
      finalMessage: 'Script vide.',
      prints: [],
      batteryLeft: battery,
      cellsCollected: 0,
      turretsDisarmed: 0,
    };
  }

  let ast: AstNode[] = [];
  try {
    if (parsedLines[0].indent !== 0) {
      throw new PyRuntimeError(
        parsedLines[0].lineNumber,
        `Erreur d'indentation (ligne ${parsedLines[0].lineNumber}) : la première instruction doit commencer tout à gauche.`
      );
    }
    ast = parseBlock(parsedLines, 0, 0).nodes;
  } catch (err) {
    const pyErr =
      err instanceof PyRuntimeError
        ? err
        : new PyRuntimeError(1, 'Erreur de syntaxe Python.');
    return {
      ok: false,
      error: { lineNumber: pyErr.lineNumber, message: pyErr.message },
      snapshots: [],
      finalStatus: 'error',
      finalMessage: pyErr.message,
      prints: [],
      batteryLeft: battery,
      cellsCollected: 0,
      turretsDisarmed: 0,
    };
  }

  let haltedStatus: TraceSnapshot['status'] | null = null;
  let breakSignal = false;

  const tickGuard = (line: number) => {
    totalSteps += 1;
    if (totalSteps > MAX_PY_STEPS) {
      throw new PyRuntimeError(
        line,
        `Sécurité boucle infinie (limite de ${MAX_PY_STEPS} étapes atteinte) : vérifie ta boucle while ou range().`
      );
    }
  };

  const scanFront = (): string => {
    const front = stepRoverCoord(rover, dir);
    if (front.x < 0 || front.y < 0 || front.x >= mission.cols || front.y >= mission.rows) return 'mur';
    if (hasPt(mission.walls, front)) return 'mur';
    if (hasPt(mission.turrets, front) && !hasPt(turretsDisarmed, front)) return 'tourelle';
    if (samePt(front, mission.goal)) return 'sortie';
    if (hasPt(mission.energyCells, front) && !hasPt(cellsCollected, front)) return 'batterie';
    return 'vide';
  };

  const consumeBattery = (amount: number, line: number, src: string): boolean => {
    battery = Math.max(0, battery - amount);
    if (battery <= 0 && !samePt(rover, mission.goal)) {
      haltedStatus = 'battery_empty';
      pushSnap(
        line,
        src,
        'Batterie épuisée',
        'battery_empty',
        'Batterie à 0 ! Collecte une cellule d’énergie ou optimise ton script.'
      );
      return false;
    }
    return true;
  };

  const doMove = (count: number, line: number, src: string): boolean => {
    const steps = Math.max(0, Math.floor(count));
    for (let k = 0; k < steps; k++) {
      tickGuard(line);
      const next = stepRoverCoord(rover, dir);
      if (next.x < 0 || next.y < 0 || next.x >= mission.cols || next.y >= mission.rows || hasPt(mission.walls, next)) {
        haltedStatus = 'hit_wall';
        pushSnap(line, src, 'Collision mur', 'hit_wall', 'Aïe ! Mur détecté devant le rover.');
        return false;
      }
      if (hasPt(mission.turrets, next) && !hasPt(turretsDisarmed, next)) {
        haltedStatus = 'hit_turret';
        pushSnap(
          line,
          src,
          'Tir tourelle',
          'hit_turret',
          'Tourelle active ! Utilise desarmer() avant de traverser cette case.'
        );
        return false;
      }

      rover = next;
      let extraMsg = '';
      if (hasPt(mission.energyCells, rover) && !hasPt(cellsCollected, rover)) {
        cellsCollected.push({ ...rover });
        battery += mission.cellBatteryBonus;
        extraMsg = ` (+${mission.cellBatteryBonus} batterie)`;
      }
      if (!consumeBattery(1, line, src)) return false;

      if (samePt(rover, mission.goal)) {
        haltedStatus = 'won';
        pushSnap(
          line,
          src,
          'Sortie atteinte',
          'won',
          `Mission réussie ! Sortie atteinte avec ${battery} batterie restante.`
        );
        return false;
      }
      pushSnap(
        line,
        src,
        `avancer() → (${rover.x}, ${rover.y})`,
        'running',
        `Déplacement en (${rover.x}, ${rover.y})${extraMsg}.`
      );
    }
    return true;
  };

  const doDisarm = (line: number, src: string): boolean => {
    const front = stepRoverCoord(rover, dir);
    if (hasPt(mission.turrets, front) && !hasPt(turretsDisarmed, front)) {
      turretsDisarmed.push({ ...front });
      if (!consumeBattery(1, line, src)) return false;
      pushSnap(
        line,
        src,
        'desarmer() réussi',
        'running',
        `Tourelle neutralisée en (${front.x}, ${front.y}) !`
      );
      return true;
    }
    if (!consumeBattery(1, line, src)) return false;
    pushSnap(
      line,
      src,
      'desarmer() à vide',
      'running',
      'Aucune tourelle active juste devant le rover (1 batterie consommée).'
    );
    return true;
  };

  const evalExpr = (raw: string, line: number): PyValue => {
    const s = raw.trim();
    if (!s) {
      throw new PyRuntimeError(line, `Expression vide inattendue (ligne ${line}).`);
    }

    // Remove outer redundant parentheses
    if (s.startsWith('(') && s.endsWith(')')) {
      let depth = 0;
      let wrapsAll = true;
      let inS = false;
      let inD = false;
      for (let i = 0; i < s.length - 1; i++) {
        const ch = s[i];
        if (ch === "'" && !inD) inS = !inS;
        else if (ch === '"' && !inS) inD = !inD;
        else if (!inS && !inD) {
          if (ch === '(') depth += 1;
          else if (ch === ')') depth -= 1;
          if (depth === 0) {
            wrapsAll = false;
            break;
          }
        }
      }
      if (wrapsAll) return evalExpr(s.slice(1, -1), line);
    }

    // Logical OR
    const orParts = splitKeywordOp(s, 'or');
    if (orParts.length > 1) {
      for (const p of orParts) {
        const v = evalExpr(p, line);
        if (truthy(v)) return true;
      }
      return false;
    }

    // Logical AND
    const andParts = splitKeywordOp(s, 'and');
    if (andParts.length > 1) {
      for (const p of andParts) {
        const v = evalExpr(p, line);
        if (!truthy(v)) return false;
      }
      return true;
    }

    // Logical NOT
    if (/^not\s+/.test(s)) {
      return !truthy(evalExpr(s.slice(4), line));
    }

    // Comparisons
    for (const op of ['==', '!=', '<=', '>=', '<', '>'] as const) {
      const parts = splitTopLevel(s, op);
      if (parts.length === 2 && parts[0] !== '' && parts[1] !== '') {
        const left = evalExpr(parts[0], line);
        const right = evalExpr(parts[1], line);
        if (op === '==') return formatPyValue(left) === formatPyValue(right) && typeof left === typeof right;
        if (op === '!=') return !(formatPyValue(left) === formatPyValue(right) && typeof left === typeof right);
        const ln = Number(left);
        const rn = Number(right);
        if (op === '<=') return ln <= rn;
        if (op === '>=') return ln >= rn;
        if (op === '<') return ln < rn;
        if (op === '>') return ln > rn;
      }
    }

    // Membership 'in'
    const inParts = splitKeywordOp(s, 'in');
    if (inParts.length === 2 && inParts[0] && inParts[1]) {
      const needle = evalExpr(inParts[0], line);
      const hay = evalExpr(inParts[1], line);
      if (Array.isArray(hay)) return hay.some((item) => formatPyValue(item) === formatPyValue(needle));
      if (typeof hay === 'string') return hay.includes(String(needle));
      return false;
    }

    // Addition / Subtraction
    const addTerms = splitAddSub(s);
    if (addTerms.length > 1) {
      let acc = evalExpr(addTerms[0].term, line);
      for (let i = 1; i < addTerms.length; i++) {
        const right = evalExpr(addTerms[i].term, line);
        if (addTerms[i].op === '+') {
          if (typeof acc === 'string' || typeof right === 'string') {
            acc = `${formatPyValue(acc)}${formatPyValue(right)}`;
          } else {
            acc = Number(acc) + Number(right);
          }
        } else {
          acc = Number(acc) - Number(right);
        }
      }
      return acc;
    }

    // Mul / Div / Mod
    const mulTerms = splitMulDiv(s);
    if (mulTerms.length > 1) {
      let acc = Number(evalExpr(mulTerms[0].term, line));
      for (let i = 1; i < mulTerms.length; i++) {
        const rhs = Number(evalExpr(mulTerms[i].term, line));
        const op = mulTerms[i].op;
        if (op === '*') acc *= rhs;
        else if (op === '/') {
          if (rhs === 0) {
            throw new PyRuntimeError(line, `Erreur de calcul (ligne ${line}) : division par zéro impossible.`);
          }
          acc /= rhs;
        } else if (op === '//') {
          if (rhs === 0) {
            throw new PyRuntimeError(line, `Erreur de calcul (ligne ${line}) : division entière par zéro impossible.`);
          }
          acc = Math.floor(acc / rhs);
        } else if (op === '%') {
          if (rhs === 0) {
            throw new PyRuntimeError(line, `Erreur de calcul (ligne ${line}) : modulo par zéro impossible.`);
          }
          acc %= rhs;
        }
      }
      return acc;
    }

    // Unary minus
    if (s.startsWith('-')) {
      return -Number(evalExpr(s.slice(1), line));
    }

    // f-string literal: f"..." or f'...'
    if ((s.startsWith('f"') && s.endsWith('"')) || (s.startsWith("f'") && s.endsWith("'"))) {
      const inner = s.slice(2, -1);
      return inner.replace(/\{([^{}]+)\}/g, (_, subExpr: string) => {
        const val = evalExpr(subExpr.trim(), line);
        return formatPyValue(val);
      });
    }

    // Regular string literal
    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
      return s.slice(1, -1);
    }

    // List literal
    if (s.startsWith('[') && s.endsWith(']')) {
      const body = s.slice(1, -1).trim();
      if (!body) return [];
      return splitTopLevel(body, ',').map((item) => evalExpr(item, line));
    }

    // Number literal
    if (/^\d+(\.\d+)?$/.test(s)) {
      return Number(s);
    }

    // Booleans
    if (s === 'True') return true;
    if (s === 'False') return false;

    // List method call: list.append(val)
    const methodMatch = s.match(/^([A-Za-z_]\w*)\.append\((.*)\)$/);
    if (methodMatch) {
      const target = env[methodMatch[1]];
      if (!Array.isArray(target)) {
        throw new PyRuntimeError(
          line,
          `Erreur de type (ligne ${line}) : « ${methodMatch[1]} » n'est pas une liste.`
        );
      }
      const val = evalExpr(methodMatch[2], line);
      target.push(val);
      return val;
    }

    // List/string indexing: foo[idx]
    const idxMatch = s.match(/^([A-Za-z_]\w*)\[(.+)\]$/);
    if (idxMatch) {
      const name = idxMatch[1];
      const base = name in env ? env[name] : getBuiltinsView()[name];
      if (base === undefined) {
        throw new PyRuntimeError(line, `Variable inconnue (ligne ${line}) : « ${name} » n'est pas définie.`);
      }
      const idx = Math.floor(Number(evalExpr(idxMatch[2], line)));
      if (Array.isArray(base)) {
        const realIdx = idx < 0 ? base.length + idx : idx;
        if (realIdx < 0 || realIdx >= base.length) {
          throw new PyRuntimeError(line, `Erreur d'index (ligne ${line}) : indice ${idx} hors de la liste « ${name} ».`);
        }
        return base[realIdx];
      }
      if (typeof base === 'string') {
        const realIdx = idx < 0 ? base.length + idx : idx;
        if (realIdx < 0 || realIdx >= base.length) {
          throw new PyRuntimeError(line, `Erreur d'index (ligne ${line}) : indice ${idx} hors de la chaîne.`);
        }
        return base[realIdx];
      }
      throw new PyRuntimeError(line, `Erreur de type (ligne ${line}) : « ${name} » ne supporte pas l'indexation.`);
    }

    // Function call
    const callMatch = s.match(/^([A-Za-z_]\w*)\((.*)\)$/);
    if (callMatch) {
      const fn = callMatch[1];
      const argStr = callMatch[2].trim();
      const args = argStr ? splitTopLevel(argStr, ',').map((a) => evalExpr(a, line)) : [];

      if (fn === 'avancer') {
        const steps = args.length > 0 ? Number(args[0]) : 1;
        if (!Number.isFinite(steps)) {
          throw new PyRuntimeError(line, `Argument invalide pour avancer() (ligne ${line}).`);
        }
        doMove(steps, line, raw);
        return steps;
      }
      if (fn === 'tourner_droite') {
        tickGuard(line);
        dir = rotateRoverDir(dir, 'right');
        pushSnap(line, raw, `tourner_droite() → ${dir}`, 'running', `Cap orienté vers ${dir}.`);
        return dir;
      }
      if (fn === 'tourner_gauche') {
        tickGuard(line);
        dir = rotateRoverDir(dir, 'left');
        pushSnap(line, raw, `tourner_gauche() → ${dir}`, 'running', `Cap orienté vers ${dir}.`);
        return dir;
      }
      if (fn === 'desarmer') {
        tickGuard(line);
        doDisarm(line, raw);
        return true;
      }
      if (fn === 'scanner') {
        return scanFront();
      }
      if (fn === 'print') {
        const lineText = args.map(formatPyValue).join(' ');
        prints.push(lineText);
        pushSnap(line, raw, `print("${lineText}")`, 'running', `Console : ${lineText}`);
        return lineText;
      }
      if (fn === 'len') {
        const target = args[0];
        if (Array.isArray(target) || typeof target === 'string') return target.length;
        throw new PyRuntimeError(line, `Erreur de type (ligne ${line}) : len() attend une liste ou une chaîne.`);
      }
      if (fn === 'range') {
        const start = args.length >= 2 ? Number(args[0]) : 0;
        const stop = args.length >= 2 ? Number(args[1]) : Number(args[0] ?? 0);
        const step = args.length >= 3 ? Number(args[2]) : 1;
        if (step === 0) {
          throw new PyRuntimeError(line, `Erreur (ligne ${line}) : le pas de range() ne peut pas être 0.`);
        }
        const arr: PyValue[] = [];
        for (let k = start; step > 0 ? k < stop : k > stop; k += step) {
          arr.push(k);
          if (arr.length > MAX_LOOP_ITERATIONS) break;
        }
        return arr;
      }
      if (fn === 'abs') return Math.abs(Number(args[0] ?? 0));
      if (fn === 'min') return Math.min(...args.map(Number));
      if (fn === 'max') return Math.max(...args.map(Number));
      if (fn === 'int') return Math.trunc(Number(args[0] ?? 0));
      if (fn === 'str') return formatPyValue(args[0] ?? '');

      throw new PyRuntimeError(
        line,
        `Commande inconnue (ligne ${line}) : « ${fn}() » n'est pas reconnue dans l'arène Python.`
      );
    }

    // Variable lookup
    if (/^[A-Za-z_]\w*$/.test(s)) {
      if (s in env) return env[s];
      const built = getBuiltinsView();
      if (s in built) return built[s];
      throw new PyRuntimeError(
        line,
        `Variable inconnue (ligne ${line}) : « ${s} » n'est pas définie.`
      );
    }

    throw new PyRuntimeError(line, `Syntaxe non reconnue (ligne ${line}) : « ${s} ».`);
  };

  const execNodes = (nodes: AstNode[]) => {
    for (const node of nodes) {
      if (haltedStatus || breakSignal) return;
      tickGuard(node.line);

      if (node.kind === 'pass') continue;
      if (node.kind === 'break') {
        breakSignal = true;
        return;
      }
      if (node.kind === 'assign') {
        const val = evalExpr(node.expr, node.line);
        if (haltedStatus) return;
        if (node.op === '=') {
          env[node.name] = val;
        } else {
          const prev = env[node.name];
          if (prev === undefined) {
            throw new PyRuntimeError(
              node.line,
              `Variable inconnue (ligne ${node.line}) : « ${node.name} » doit être initialisée avant « ${node.op} ».`
            );
          }
          if (node.op === '+=') env[node.name] = Number(prev) + Number(val);
          else if (node.op === '-=') env[node.name] = Number(prev) - Number(val);
          else if (node.op === '*=') env[node.name] = Number(prev) * Number(val);
        }
        pushSnap(
          node.line,
          `${node.name} ${node.op} ${node.expr}`,
          `${node.name} = ${formatPyValue(env[node.name])}`,
          'running',
          `Variable ${node.name} mise à jour → ${formatPyValue(env[node.name])}`
        );
      } else if (node.kind === 'expr') {
        evalExpr(node.expr, node.line);
      } else if (node.kind === 'if') {
        for (const br of node.branches) {
          if (br.cond === null || truthy(evalExpr(br.cond, br.line))) {
            execNodes(br.body);
            break;
          }
        }
      } else if (node.kind === 'for') {
        const iterable = evalExpr(node.iterExpr, node.line);
        if (!Array.isArray(iterable)) {
          throw new PyRuntimeError(
            node.line,
            `Erreur de boucle (ligne ${node.line}) : for attend une liste ou range(...).`
          );
        }
        for (let idx = 0; idx < iterable.length; idx++) {
          if (haltedStatus) return;
          if (idx >= MAX_LOOP_ITERATIONS) {
            throw new PyRuntimeError(
              node.line,
              `Sécurité boucle infinie (ligne ${node.line}) : limite de ${MAX_LOOP_ITERATIONS} tours dépassée.`
            );
          }
          env[node.varName] = iterable[idx];
          execNodes(node.body);
          if (breakSignal) {
            breakSignal = false;
            break;
          }
        }
      } else if (node.kind === 'while') {
        let iter = 0;
        while (truthy(evalExpr(node.cond, node.line))) {
          if (haltedStatus) return;
          iter += 1;
          if (iter > MAX_LOOP_ITERATIONS) {
            throw new PyRuntimeError(
              node.line,
              `Sécurité boucle infinie (ligne ${node.line}) : boucle while arrêtée après ${MAX_LOOP_ITERATIONS} tours.`
            );
          }
          execNodes(node.body);
          if (breakSignal) {
            breakSignal = false;
            break;
          }
        }
      }
    }
  };

  pushSnap(0, '# Départ', 'Initialisation', 'running', 'Rover prêt. Exécute le script ou lance le mode Dry Run.');

  try {
    execNodes(ast);
  } catch (err) {
    const pyErr =
      err instanceof PyRuntimeError
        ? err
        : new PyRuntimeError(1, 'Erreur d’exécution dans le script Python.');
    pushSnap(pyErr.lineNumber, 'Erreur', 'Arrêt sécurisé', 'error', pyErr.message);
    return {
      ok: false,
      error: { lineNumber: pyErr.lineNumber, message: pyErr.message },
      snapshots,
      finalStatus: 'error',
      finalMessage: pyErr.message,
      prints,
      batteryLeft: battery,
      cellsCollected: cellsCollected.length,
      turretsDisarmed: turretsDisarmed.length,
    };
  }

  const finalStatus: TraceSnapshot['status'] = haltedStatus ?? 'finished';
  if (finalStatus === 'finished') {
    pushSnap(
      parsedLines[parsedLines.length - 1].lineNumber,
      '# Fin du script',
      'Terminé sans sortie',
      'finished',
      'Script terminé avant d’atteindre le sas de sortie. Ajuste tes instructions !'
    );
  }

  const last = snapshots[snapshots.length - 1];
  return {
    ok: true,
    snapshots,
    finalStatus: last.status,
    finalMessage: last.message,
    prints,
    batteryLeft: battery,
    cellsCollected: cellsCollected.length,
    turretsDisarmed: turretsDisarmed.length,
  };
}

export function computeGame4FinalScore(input: {
  results: Array<{ won: boolean; batteryLeft: number; usedPrint: boolean }>;
  totalMissions: number;
}): {
  score: number;
  percent: number;
  stars: 1 | 2 | 3;
  wonCount: number;
} {
  if (input.totalMissions <= 0) {
    return { score: 0, percent: 0, stars: 1, wonCount: 0 };
  }
  const wonCount = input.results.filter((r) => r.won).length;
  const base = Math.round((wonCount / input.totalMissions) * 80);
  const batteryBonus = input.results.filter((r) => r.won && r.batteryLeft >= 2).length * 7;
  const printBonus = input.results.filter((r) => r.won && r.usedPrint).length * 3;
  const percent = Math.max(0, Math.min(100, base + batteryBonus + printBonus));
  const stars: 1 | 2 | 3 = percent >= 88 ? 3 : percent >= 60 ? 2 : 1;
  return { score: percent, percent, stars, wonCount };
}
