import type { NiveauClasse } from '../types';

export type Game3Phase = 'menu' | 'playing' | 'summary';

export type Direction = 'E' | 'S' | 'W' | 'N';

export type ScratchBlockType =
  | 'move'
  | 'turn_right'
  | 'turn_left'
  | 'repeat_2'
  | 'repeat_3'
  | 'repeat_4'
  | 'if_obstacle_turn_right'
  | 'if_obstacle_turn_left'
  | 'broadcast_open'
  | 'var_score_add'
  | 'spawn_clone'
  | 'custom_bypass';

export interface ScratchBlockDef {
  type: ScratchBlockType;
  label: string;
  shortLabel: string;
  category: 'motion' | 'control' | 'events' | 'variables' | 'custom';
  colorHex: string;
  description: string;
}

export interface ProgramBlockInstance {
  uid: string;
  type: ScratchBlockType;
  breakpoint?: boolean;
}

export interface GridPoint {
  x: number;
  y: number;
}

export interface MovingHazardDef {
  id: string;
  path: GridPoint[];
}

export interface ScratchPuzzleLevel {
  id: string;
  level: NiveauClasse;
  order: number;
  title: string;
  conceptLabel: string;
  objective: string;
  cols: number;
  rows: number;
  start: GridPoint;
  startDir: Direction;
  goal: GridPoint;
  walls: GridPoint[];
  coins: GridPoint[];
  gate?: GridPoint;
  hazards: MovingHazardDef[];
  cloneTarget?: GridPoint;
  palette: ScratchBlockType[];
  maxBlocks: number;
  optimalBlocks: number;
  hint: string;
  /** Verified solution sequence for hint / unit tests */
  solution: ScratchBlockType[];
}

export interface ExecutionVariables {
  pas: number;
  score: number;
  boucles: number;
  clones: number;
  signal: number;
  piecesRestantes: number;
}

export interface ExecutionSnapshot {
  stepIndex: number;
  activeBlockUid: string | null;
  activeBlockLabel: string;
  isBreakpoint: boolean;
  mascot: GridPoint;
  dir: Direction;
  clones: GridPoint[];
  coinsCollected: GridPoint[];
  gateOpen: boolean;
  hazards: GridPoint[];
  variables: ExecutionVariables;
  status: 'running' | 'won' | 'hit_wall' | 'hit_hazard' | 'hit_gate' | 'loop_guard' | 'finished';
  message: string;
}

export const MAX_EXECUTION_STEPS = 80;

export const SCRATCH_BLOCK_DEFS: Record<ScratchBlockType, ScratchBlockDef> = {
  move: {
    type: 'move',
    label: 'Avancer de 1 case',
    shortLabel: 'avancer (1)',
    category: 'motion',
    colorHex: '#2563EB',
    description: 'Déplace la mascotte d’une case dans sa direction actuelle.',
  },
  turn_right: {
    type: 'turn_right',
    label: 'Tourner à droite 90°',
    shortLabel: 'tourner ↻ 90°',
    category: 'motion',
    colorHex: '#3B82F6',
    description: 'Pivote de 90° dans le sens horaire.',
  },
  turn_left: {
    type: 'turn_left',
    label: 'Tourner à gauche 90°',
    shortLabel: 'tourner ↺ 90°',
    category: 'motion',
    colorHex: '#0EA5E9',
    description: 'Pivote de 90° dans le sens anti-horaire.',
  },
  repeat_2: {
    type: 'repeat_2',
    label: 'Répéter 2× : avancer',
    shortLabel: 'répéter 2× [avancer]',
    category: 'control',
    colorHex: '#D97706',
    description: 'Répète le déplacement avant 2 fois.',
  },
  repeat_3: {
    type: 'repeat_3',
    label: 'Répéter 3× : avancer',
    shortLabel: 'répéter 3× [avancer]',
    category: 'control',
    colorHex: '#F59E0B',
    description: 'Répète le déplacement avant 3 fois.',
  },
  repeat_4: {
    type: 'repeat_4',
    label: 'Répéter 4× : avancer',
    shortLabel: 'répéter 4× [avancer]',
    category: 'control',
    colorHex: '#B45309',
    description: 'Répète le déplacement avant 4 fois.',
  },
  if_obstacle_turn_right: {
    type: 'if_obstacle_turn_right',
    label: 'Si obstacle → droite, sinon avancer',
    shortLabel: 'si <mur> → ↻ sinon avancer',
    category: 'control',
    colorHex: '#CA8A04',
    description: 'Capteur : tourne à droite s’il y a un mur devant, sinon avance.',
  },
  if_obstacle_turn_left: {
    type: 'if_obstacle_turn_left',
    label: 'Si obstacle → gauche, sinon avancer',
    shortLabel: 'si <mur> → ↺ sinon avancer',
    category: 'control',
    colorHex: '#A16207',
    description: 'Capteur : tourne à gauche s’il y a un mur devant, sinon avance.',
  },
  broadcast_open: {
    type: 'broadcast_open',
    label: 'Envoyer message « Ouvrir »',
    shortLabel: 'envoyer [Ouvrir]',
    category: 'events',
    colorHex: '#EAB308',
    description: 'Diffuse un signal qui ouvre la porte verrouillée.',
  },
  var_score_add: {
    type: 'var_score_add',
    label: 'Ajouter +1 à variable score',
    shortLabel: 'score += 1',
    category: 'variables',
    colorHex: '#EA580C',
    description: 'Incrémente la variable score suivie en direct dans le HUD.',
  },
  spawn_clone: {
    type: 'spawn_clone',
    label: 'Créer clone éclaireur',
    shortLabel: 'créer clone',
    category: 'control',
    colorHex: '#9333EA',
    description: 'Envoie un clone récupérer la pièce bonus sur la case cible.',
  },
  custom_bypass: {
    type: 'custom_bypass',
    label: 'Mes blocs : contourner()',
    shortLabel: 'bloc: contourner()',
    category: 'custom',
    colorHex: '#DB2777',
    description: 'Bloc personnalisé : pivote droite, avance 1, pivote gauche.',
  },
};

export const SCRATCH_PUZZLE_LEVELS: ScratchPuzzleLevel[] = [
  /* ===================== 1APIC : Séquences ===================== */
  {
    id: 'scr-1a-seq1',
    level: '1APIC',
    order: 1,
    title: 'Premier chemin',
    conceptLabel: 'Séquence simple',
    objective: 'Guide la mascotte jusqu’au drapeau en ramassant la pièce dorée.',
    cols: 5,
    rows: 4,
    start: { x: 0, y: 1 },
    startDir: 'E',
    goal: { x: 3, y: 2 },
    walls: [
      { x: 1, y: 2 },
      { x: 2, y: 0 },
    ],
    coins: [{ x: 2, y: 1 }],
    hazards: [],
    palette: ['move', 'turn_right', 'turn_left', 'var_score_add'],
    maxBlocks: 10,
    optimalBlocks: 5,
    hint: 'Avance 3 fois vers l’est, tourne à droite puis avance de 1 case.',
    solution: ['move', 'move', 'move', 'turn_right', 'move'],
  },
  {
    id: 'scr-1a-seq2',
    level: '1APIC',
    order: 2,
    title: 'Virage du labyrinthe',
    conceptLabel: 'Séquence & pièces',
    objective: 'Ramasse les 2 pièces en contournant le mur central puis rejoins la sortie.',
    cols: 5,
    rows: 4,
    start: { x: 0, y: 0 },
    startDir: 'E',
    goal: { x: 4, y: 2 },
    walls: [
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 0, y: 2 },
    ],
    coins: [
      { x: 2, y: 0 },
      { x: 4, y: 1 },
    ],
    hazards: [],
    palette: ['move', 'turn_right', 'turn_left', 'repeat_2', 'var_score_add'],
    maxBlocks: 12,
    optimalBlocks: 6,
    hint: 'Utilise avancer/répéter 2× jusqu’en x=4, puis tourne à droite et descends 2 cases.',
    solution: ['repeat_2', 'repeat_2', 'turn_right', 'repeat_2'],
  },

  /* ===================== 2APIC : Boucles & Capteurs ===================== */
  {
    id: 'scr-2a-loop',
    level: '2APIC',
    order: 1,
    title: 'Couloir à répétition',
    conceptLabel: 'Boucles & obstacle mobile',
    objective: 'Utilise les boucles pour franchir le couloir au bon rythme face au drone mobile.',
    cols: 6,
    rows: 4,
    start: { x: 0, y: 2 },
    startDir: 'E',
    goal: { x: 5, y: 2 },
    walls: [
      { x: 1, y: 0 },
      { x: 4, y: 0 },
    ],
    coins: [
      { x: 2, y: 2 },
      { x: 4, y: 2 },
    ],
    hazards: [
      {
        id: 'hz1',
        path: [
          { x: 3, y: 1 },
          { x: 3, y: 0 },
          { x: 3, y: 1 },
          { x: 3, y: 3 },
        ],
      },
    ],
    palette: ['move', 'repeat_2', 'repeat_3', 'turn_right', 'turn_left', 'var_score_add'],
    maxBlocks: 8,
    optimalBlocks: 3,
    hint: 'Enchaîne répéter 3× puis répéter 2× (ou avance prudemment avec le ralenti !).',
    solution: ['repeat_3', 'repeat_2'],
  },
  {
    id: 'scr-2a-sensor',
    level: '2APIC',
    order: 2,
    title: 'Capteur & message d’ouverture',
    conceptLabel: 'Si / Sinon & Événement',
    objective: 'Active le signal [Ouvrir] pour déverrouiller la porte puis franchis le virage grâce au capteur.',
    cols: 5,
    rows: 4,
    start: { x: 0, y: 1 },
    startDir: 'E',
    goal: { x: 3, y: 3 },
    walls: [
      { x: 4, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ],
    coins: [{ x: 2, y: 1 }],
    gate: { x: 3, y: 2 },
    hazards: [],
    palette: [
      'move',
      'repeat_3',
      'if_obstacle_turn_right',
      'broadcast_open',
      'turn_right',
      'turn_left',
      'var_score_add',
    ],
    maxBlocks: 10,
    optimalBlocks: 5,
    hint: 'Avance 3 fois (répéter 3×), teste si obstacle → droite, envoie [Ouvrir], puis répéter 2× !',
    solution: ['repeat_3', 'if_obstacle_turn_right', 'broadcast_open', 'move', 'move'],
  },

  /* ===================== 3APIC : Clones & Mes Blocs ===================== */
  {
    id: 'scr-3a-clone',
    level: '3APIC',
    order: 1,
    title: 'Clone éclaireur',
    conceptLabel: 'Clones & Variables',
    objective: 'Crée un clone pour ramasser la pièce hors d’atteinte tout en guidant la mascotte vers la sortie.',
    cols: 6,
    rows: 4,
    start: { x: 0, y: 2 },
    startDir: 'E',
    goal: { x: 4, y: 2 },
    walls: [
      { x: 2, y: 1 },
      { x: 3, y: 1 },
    ],
    coins: [
      { x: 2, y: 2 },
      { x: 3, y: 0 }, // Collected by clone!
    ],
    cloneTarget: { x: 3, y: 0 },
    hazards: [],
    palette: ['move', 'repeat_2', 'repeat_4', 'spawn_clone', 'var_score_add', 'turn_right'],
    maxBlocks: 8,
    optimalBlocks: 4,
    hint: 'Incrémente score, crée un clone (qui ramasse la pièce en haut), puis avance de 4 cases !',
    solution: ['var_score_add', 'spawn_clone', 'repeat_4'],
  },
  {
    id: 'scr-3a-custom',
    level: '3APIC',
    order: 2,
    title: 'Défi final : Mes Blocs & porte',
    conceptLabel: 'Bloc personnalisé & imbrication',
    objective: 'Combine ton bloc personnalisé contourner(), le signal [Ouvrir] et une boucle pour finir la mission.',
    cols: 6,
    rows: 4,
    start: { x: 0, y: 1 },
    startDir: 'E',
    goal: { x: 4, y: 2 },
    walls: [
      { x: 2, y: 1 },
      { x: 1, y: 3 },
    ],
    coins: [
      { x: 1, y: 1 },
      { x: 3, y: 2 },
    ],
    gate: { x: 3, y: 2 },
    hazards: [
      {
        id: 'hz2',
        path: [
          { x: 4, y: 0 },
          { x: 5, y: 0 },
          { x: 5, y: 1 },
          { x: 4, y: 0 },
        ],
      },
    ],
    palette: [
      'move',
      'repeat_2',
      'repeat_3',
      'custom_bypass',
      'broadcast_open',
      'if_obstacle_turn_right',
      'turn_left',
      'var_score_add',
    ],
    maxBlocks: 10,
    optimalBlocks: 4,
    hint: 'Avance, utilise bloc: contourner() pour descendre autour du mur, ouvre la porte [Ouvrir] puis répète 3× !',
    solution: ['move', 'custom_bypass', 'broadcast_open', 'repeat_3'],
  },
];

export function getScratchPuzzlesForLevel(level: NiveauClasse): ScratchPuzzleLevel[] {
  return SCRATCH_PUZZLE_LEVELS.filter((p) => p.level === level).sort((a, b) => a.order - b.order);
}

const DIR_ORDER: Direction[] = ['N', 'E', 'S', 'W'];

export function rotateDir(dir: Direction, turn: 'right' | 'left'): Direction {
  const idx = DIR_ORDER.indexOf(dir);
  return DIR_ORDER[(idx + (turn === 'right' ? 1 : 3)) % 4];
}

export function stepCoord(pos: GridPoint, dir: Direction): GridPoint {
  if (dir === 'E') return { x: pos.x + 1, y: pos.y };
  if (dir === 'W') return { x: pos.x - 1, y: pos.y };
  if (dir === 'S') return { x: pos.x, y: pos.y + 1 };
  return { x: pos.x, y: pos.y - 1 };
}

function samePos(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

function hasPos(list: GridPoint[], p: GridPoint): boolean {
  return list.some((item) => samePos(item, p));
}

function getHazardsAtStep(puzzle: ScratchPuzzleLevel, tick: number): GridPoint[] {
  return puzzle.hazards.map((h) => h.path[tick % h.path.length]);
}

function isBlocked(
  puzzle: ScratchPuzzleLevel,
  p: GridPoint,
  gateOpen: boolean
): 'wall' | 'gate' | null {
  if (p.x < 0 || p.y < 0 || p.x >= puzzle.cols || p.y >= puzzle.rows) return 'wall';
  if (hasPos(puzzle.walls, p)) return 'wall';
  if (puzzle.gate && !gateOpen && samePos(puzzle.gate, p)) return 'gate';
  return null;
}

/**
 * Compiles & executes the student's snapped Scratch block timeline deterministically,
 * producing step-by-step animation frames with infinite-loop protection.
 */
export function runScratchProgram(
  puzzle: ScratchPuzzleLevel,
  program: ProgramBlockInstance[]
): ExecutionSnapshot[] {
  const snapshots: ExecutionSnapshot[] = [];

  let mascot: GridPoint = { ...puzzle.start };
  let dir: Direction = puzzle.startDir;
  let gateOpen = !puzzle.gate;
  const clones: GridPoint[] = [];
  const collected: GridPoint[] = [];
  const vars: ExecutionVariables = {
    pas: 0,
    score: 0,
    boucles: 0,
    clones: 0,
    signal: 0,
    piecesRestantes: puzzle.coins.length,
  };

  let tick = 0;

  const pushSnap = (
    activeBlockUid: string | null,
    activeBlockLabel: string,
    isBreakpoint: boolean,
    status: ExecutionSnapshot['status'],
    message: string
  ) => {
    vars.piecesRestantes = Math.max(0, puzzle.coins.length - collected.length);
    snapshots.push({
      stepIndex: snapshots.length,
      activeBlockUid,
      activeBlockLabel,
      isBreakpoint,
      mascot: { ...mascot },
      dir,
      clones: clones.map((c) => ({ ...c })),
      coinsCollected: collected.map((c) => ({ ...c })),
      gateOpen,
      hazards: getHazardsAtStep(puzzle, tick),
      variables: { ...vars },
      status,
      message,
    });
  };

  pushSnap(null, 'Départ', false, 'running', 'Programme prêt · Drapeau vert cliqué !');

  const tryMoveOne = (blockUid: string, label: string, bp: boolean): boolean => {
    tick += 1;
    if (tick > MAX_EXECUTION_STEPS) {
      pushSnap(
        blockUid,
        label,
        bp,
        'loop_guard',
        'Sécurité boucle infinie déclenchée (limite de 80 étapes).'
      );
      return false;
    }

    const next = stepCoord(mascot, dir);
    const blocked = isBlocked(puzzle, next, gateOpen);
    if (blocked === 'wall') {
      pushSnap(blockUid, label, bp, 'hit_wall', 'Aïe ! Obstacle/mur devant la mascotte.');
      return false;
    }
    if (blocked === 'gate') {
      pushSnap(
        blockUid,
        label,
        bp,
        'hit_gate',
        'Porte fermée ! Envoie d’abord le message [Ouvrir].'
      );
      return false;
    }

    mascot = next;
    vars.pas += 1;

    if (hasPos(puzzle.coins, mascot) && !hasPos(collected, mascot)) {
      collected.push({ ...mascot });
      vars.score += 1;
    }

    const currentHazards = getHazardsAtStep(puzzle, tick);
    if (hasPos(currentHazards, mascot)) {
      pushSnap(
        blockUid,
        label,
        bp,
        'hit_hazard',
        'Touché par le drone mobile ! Essaie un autre rythme ou ralenti.'
      );
      return false;
    }

    if (samePos(mascot, puzzle.goal)) {
      pushSnap(
        blockUid,
        label,
        bp,
        'won',
        `Bravo ! Drapeau atteint en ${vars.pas} pas (${collected.length}/${puzzle.coins.length} pièces).`
      );
      return false;
    }

    pushSnap(blockUid, label, bp, 'running', `${label} → (${mascot.x}, ${mascot.y})`);
    return true;
  };

  for (const blk of program) {
    const def = SCRATCH_BLOCK_DEFS[blk.type];
    const bp = Boolean(blk.breakpoint);
    let cont = true;

    if (blk.type === 'move') {
      cont = tryMoveOne(blk.uid, def.shortLabel, bp);
    } else if (blk.type === 'turn_right') {
      dir = rotateDir(dir, 'right');
      pushSnap(blk.uid, def.shortLabel, bp, 'running', `Direction : ${dir}`);
    } else if (blk.type === 'turn_left') {
      dir = rotateDir(dir, 'left');
      pushSnap(blk.uid, def.shortLabel, bp, 'running', `Direction : ${dir}`);
    } else if (blk.type === 'repeat_2' || blk.type === 'repeat_3' || blk.type === 'repeat_4') {
      const count = blk.type === 'repeat_2' ? 2 : blk.type === 'repeat_3' ? 3 : 4;
      vars.boucles += 1;
      for (let i = 0; i < count; i++) {
        cont = tryMoveOne(blk.uid, `${def.shortLabel} (${i + 1}/${count})`, bp && i === 0);
        if (!cont) break;
      }
    } else if (blk.type === 'if_obstacle_turn_right' || blk.type === 'if_obstacle_turn_left') {
      const front = stepCoord(mascot, dir);
      const blocked = isBlocked(puzzle, front, gateOpen);
      if (blocked) {
        dir = rotateDir(dir, blk.type === 'if_obstacle_turn_right' ? 'right' : 'left');
        pushSnap(blk.uid, def.shortLabel, bp, 'running', `Capteur : mur détecté → pivot (${dir})`);
      } else {
        cont = tryMoveOne(blk.uid, def.shortLabel, bp);
      }
    } else if (blk.type === 'broadcast_open') {
      gateOpen = true;
      vars.signal += 1;
      pushSnap(blk.uid, def.shortLabel, bp, 'running', 'Signal [Ouvrir] envoyé : porte ouverte !');
    } else if (blk.type === 'var_score_add') {
      vars.score += 1;
      pushSnap(blk.uid, def.shortLabel, bp, 'running', `Variable score = ${vars.score}`);
    } else if (blk.type === 'spawn_clone') {
      vars.clones += 1;
      if (puzzle.cloneTarget) {
        clones.push({ ...puzzle.cloneTarget });
        if (hasPos(puzzle.coins, puzzle.cloneTarget) && !hasPos(collected, puzzle.cloneTarget)) {
          collected.push({ ...puzzle.cloneTarget });
          vars.score += 1;
        }
        pushSnap(
          blk.uid,
          def.shortLabel,
          bp,
          'running',
          'Clone éclaireur déployé : pièce bonus récupérée !'
        );
      } else {
        clones.push({ ...mascot });
        pushSnap(blk.uid, def.shortLabel, bp, 'running', 'Clone créé sur la position actuelle.');
      }
    } else if (blk.type === 'custom_bypass') {
      // Custom block macro: pivot right -> move 1 -> pivot left
      dir = rotateDir(dir, 'right');
      pushSnap(blk.uid, 'contourner() · ↻', bp, 'running', 'Mes blocs : pivot vers la droite.');
      cont = tryMoveOne(blk.uid, 'contourner() · avancer', false);
      if (cont) {
        dir = rotateDir(dir, 'left');
        pushSnap(blk.uid, 'contourner() · ↺', false, 'running', 'Mes blocs : retour cap initial.');
      }
    }

    if (!cont) {
      return snapshots;
    }
  }

  const last = snapshots[snapshots.length - 1];
  if (last.status === 'running') {
    pushSnap(
      null,
      'Fin du script',
      false,
      'finished',
      'Script terminé avant d’atteindre le drapeau. Ajoute ou ajuste des blocs !'
    );
  }
  return snapshots;
}

export function computeGame3FinalScore(input: {
  puzzleResults: Array<{ won: boolean; coinsAll: boolean; optimal: boolean }>;
  totalPuzzles: number;
}): {
  score: number;
  percent: number;
  stars: 1 | 2 | 3;
  wonCount: number;
} {
  if (input.totalPuzzles <= 0) {
    return { score: 0, percent: 0, stars: 1, wonCount: 0 };
  }
  const wonCount = input.puzzleResults.filter((r) => r.won).length;
  const coinsBonus = input.puzzleResults.filter((r) => r.won && r.coinsAll).length * 8;
  const optBonus = input.puzzleResults.filter((r) => r.won && r.optimal).length * 4;
  const base = Math.round((wonCount / input.totalPuzzles) * 76);
  const percent = Math.max(0, Math.min(100, base + coinsBonus + optBonus));
  const stars: 1 | 2 | 3 = percent >= 88 ? 3 : percent >= 60 ? 2 : 1;
  return { score: percent, percent, stars, wonCount };
}
