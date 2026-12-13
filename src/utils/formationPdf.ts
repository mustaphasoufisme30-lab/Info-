import { jsPDF } from 'jspdf';
import type { FormationTrack } from '../types';
import type {
  ExcelChapter,
  FormationQuizQuestion,
  PythonChapter,
  WebChapter,
  WordLesson,
} from './formationLogic';
import {
  computePdfLogoDimensionsMm,
  loadSchoolLogoForPdf,
  type PdfLogoAsset,
} from './mediaAndPdf';

export const OFFICIAL_PROF_NAME = 'Prof. MAHFOUD Mustapha';
export const OFFICIAL_PLATFORM_NAME = 'Informatique Collège';

export interface FormationThemeColors {
  primaryRgb: readonly [number, number, number];
  darkRgb: readonly [number, number, number];
  softBgRgb: readonly [number, number, number];
  softBorderRgb: readonly [number, number, number];
  accentLabel: string;
}

export const TRACK_THEMES: Record<FormationTrack, FormationThemeColors> = {
  word: {
    primaryRgb: [24, 90, 189],
    darkRgb: [15, 44, 103],
    softBgRgb: [239, 246, 255],
    softBorderRgb: [191, 219, 254],
    accentLabel: 'Formation Microsoft Word',
  },
  excel: {
    primaryRgb: [16, 124, 65],
    darkRgb: [6, 78, 59],
    softBgRgb: [236, 253, 245],
    softBorderRgb: [167, 243, 208],
    accentLabel: 'Formation Microsoft Excel',
  },
  web: {
    primaryRgb: [30, 58, 138],
    darkRgb: [15, 44, 103],
    softBgRgb: [239, 246, 255],
    softBorderRgb: [191, 219, 254],
    accentLabel: 'Formation Création de sites Web (HTML)',
  },
  python: {
    primaryRgb: [48, 105, 152],
    darkRgb: [30, 58, 138],
    softBgRgb: [240, 247, 255],
    softBorderRgb: [191, 219, 254],
    accentLabel: 'Formation Python',
  },
};

export interface PdfTableSpec {
  title?: string;
  headers: string[];
  rows: string[][];
  colLetterHeaders?: boolean;
  highlightCell?: { row: number; col: number };
  formulaBar?: { cellRef: string; formula: string; expectedOutput?: string };
}

export interface PdfCodeBlockSpec {
  label: string;
  code: string;
  darkTheme?: boolean;
  outputLabel?: string;
  outputText?: string;
}

export interface PdfStepItem {
  label: string;
  detail: string;
}

export interface PdfKeyValueItem {
  key: string;
  value: string;
}

export interface PdfExerciseBlock {
  title: string;
  scenario?: string;
  instructions: string[];
  starterCode?: string;
  codeLangLabel?: string;
  solutionSteps?: string[];
  solutionCode?: string;
  expectedResult?: string;
  explanation?: string;
}

export type FormationPdfBlock =
  | { kind: 'sectionHeading'; number?: string; title: string }
  | { kind: 'paragraphs'; items: string[] }
  | { kind: 'bullets'; title?: string; items: string[] }
  | {
      kind: 'callout';
      tone: 'info' | 'tip' | 'warning' | 'result';
      title: string;
      text: string;
    }
  | { kind: 'steps'; items: PdfStepItem[] }
  | {
      kind: 'wordInterfaceMockup';
      ribbonTab: string;
      activeControls: string[];
      shortcut?: string;
      previewTitle: string;
      previewLines: string[];
      tablePreview?: { headers: string[]; rows: string[][] };
    }
  | { kind: 'keyValueGrid'; title: string; items: PdfKeyValueItem[] }
  | { kind: 'table'; table: PdfTableSpec }
  | { kind: 'code'; block: PdfCodeBlockSpec }
  | { kind: 'exercise'; exercise: PdfExerciseBlock }
  | { kind: 'quiz'; questions: FormationQuizQuestion[] };

export interface FormationPdfDocumentSpec {
  track: FormationTrack;
  trackLabel: string;
  headerChapterTitle: string;
  documentHeading: string;
  metaLine: string;
  summary?: string;
  badges?: string[];
  suggestedFilename: string;
  blocks: FormationPdfBlock[];
}

export function containsArabicText(input: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(input || '');
}

/**
 * Normalise un texte pédagogique pour jsPDF (encodage WinAnsi / Latin-1 étendu)
 * en conservant tous les accents français (é, è, ê, à, ç, œ, ù, î, ô, «, »)
 * tout en convertissant proprement les symboles Unicode non WinAnsi.
 */
export function sanitizePdfWinAnsi(input: string): string {
  return (input || '')
    .replace(/\r\n/g, '\n')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, (m) => {
      if (m === '✓' || m === '✔' || m === '✅') return '[OK]';
      if (m === '▶' || m === '►') return '>';
      return '';
    })
    .replace(/→|➔|➜|⟶/g, '->')
    .replace(/←/g, '<-')
    .replace(/↕/g, '<->')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/×/g, 'x')
    .replace(/÷/g, '/')
    .replace(/[•▪◦▸]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x20-\xFFœŒ€–—™]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([.,;:!?])/g, '$1')
    .replace(/^[ \t]+/gm, '')
    .trim();
}

/**
 * Préserve strictement l'indentation et la mise en forme des blocs de code (HTML, CSS, JS, Python)
 * tout en garantissant la compatibilité WinAnsi dans jsPDF.
 */
export function sanitizePdfCodeLine(line: string): string {
  return (line || '')
    .replace(/\t/g, '  ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, (m) => {
      if (m === '✓' || m === '✔') return 'OK';
      return '';
    })
    .replace(/→|➔|➜/g, '->')
    .replace(/←/g, '<-')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\xFFœŒ€–—]/g, '');
}

/**
 * Construit un nom de fichier PDF dynamique, lisible et sûr à partir du titre du chapitre.
 */
export function buildFormationPdfFilename(
  chapterTitle: string,
  track: FormationTrack,
  chapterNumber?: number
): string {
  const prefixByTrack: Record<FormationTrack, string> = {
    word: 'Word',
    excel: 'Excel',
    web: 'HTML',
    python: 'Python',
  };
  const prefix = prefixByTrack[track] ?? 'Cours';
  const normalizedTitle = (chapterTitle || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 72);

  const numPart =
    typeof chapterNumber === 'number' && Number.isFinite(chapterNumber)
      ? `Chapitre_${chapterNumber}_`
      : '';
  const body = normalizedTitle || 'Cours';
  const avoidDuplicateNum =
    numPart && new RegExp(`^(Chapitre_${chapterNumber}|${chapterNumber})_`, 'i').test(body)
      ? body
      : `${numPart}${body}`;

  return `${prefix}_${avoidDuplicateNum}.pdf`;
}

/**
 * Adapte automatiquement la taille de police (11.5pt -> 8.5pt) et le découpage sur 1 à 2 lignes
 * afin qu'un titre long reste centré sans jamais toucher le logo ou le nom du professeur.
 */
export function computeHeaderTitleLayout(
  rawTitle: string,
  measureWidthMm: (text: string, fontSizePt: number) => number,
  maxWidthMm = 90
): { fontSizePt: number; lines: string[] } {
  const title = sanitizePdfWinAnsi(rawTitle) || OFFICIAL_PLATFORM_NAME;
  const candidateSizes = [11.5, 10.5, 9.5, 8.8];

  const wrapWords = (text: string, sizePt: number): string[] => {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length === 0) return [OFFICIAL_PLATFORM_NAME];
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureWidthMm(candidate, sizePt) <= maxWidthMm) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = word;
        } else {
          // Mot unique très long : découpage propre
          let chunk = '';
          for (const ch of word) {
            if (chunk && measureWidthMm(chunk + ch, sizePt) > maxWidthMm) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  for (const sizePt of candidateSizes) {
    const wrapped = wrapWords(title, sizePt);
    if (wrapped.length <= 2) {
      return { fontSizePt: sizePt, lines: wrapped };
    }
  }

  const fallback = wrapWords(title, 8.5);
  if (fallback.length <= 2) {
    return { fontSizePt: 8.5, lines: fallback };
  }
  const second = fallback[1] || '';
  const trimmedSecond =
    second.length > 3 ? `${second.slice(0, Math.max(1, second.length - 3))}...` : `${second}...`;
  return { fontSizePt: 8.5, lines: [fallback[0], trimmedSecond] };
}

function getWordLessonTablePreview(
  lesson: WordLesson
): { headers: string[]; rows: string[][] } | undefined {
  if (lesson.number === 9) {
    return {
      headers: ['Matière', 'Jour', 'Horaire', 'Salle'],
      rows: [
        ['Informatique', 'Lundi', '09h - 10h', 'S. Info'],
        ['Mathématiques', 'Mardi', '10h - 11h', 'S. 12'],
      ],
    };
  }
  return undefined;
}

export function wordLessonToPdfSpec(lesson: WordLesson): FormationPdfDocumentSpec {
  const fullTitle = `${lesson.number}. ${lesson.title}`;
  const blocks: FormationPdfBlock[] = [
    {
      kind: 'bullets',
      title: 'Objectifs de la leçon',
      items: lesson.objectives,
    },
    {
      kind: 'sectionHeading',
      number: '1',
      title: 'Explication claire du cours',
    },
    {
      kind: 'paragraphs',
      items: lesson.explanation,
    },
    {
      kind: 'sectionHeading',
      number: '2',
      title: 'Illustration guidée de Microsoft Word',
    },
    {
      kind: 'wordInterfaceMockup',
      ribbonTab: lesson.ribbonTab,
      activeControls: lesson.activeRibbonControls,
      shortcut: lesson.shortcut,
      previewTitle: lesson.visualResultTitle,
      previewLines: lesson.visualResultLines,
      tablePreview: getWordLessonTablePreview(lesson),
    },
    {
      kind: 'sectionHeading',
      number: '3',
      title: 'Exemples pratiques étape par étape',
    },
    {
      kind: 'steps',
      items: lesson.steps.map((s, idx) => ({
        label: `Étape ${idx + 1} - ${s.title}`,
        detail: s.detail,
      })),
    },
    {
      kind: 'callout',
      tone: 'tip',
      title: 'Astuce pratique',
      text: lesson.tip,
    },
    {
      kind: 'callout',
      tone: 'warning',
      title: 'Erreur à éviter',
      text: lesson.mistakeToAvoid,
    },
    {
      kind: 'sectionHeading',
      number: '4',
      title: "Exercice d'application et corrigé",
    },
    {
      kind: 'exercise',
      exercise: {
        title: lesson.exercise.title,
        instructions: lesson.exercise.instructions,
        solutionSteps: lesson.exercise.solutionSteps,
        expectedResult: `${lesson.visualResultTitle} : ${lesson.exercise.expectedResult}`,
      },
    },
    {
      kind: 'code',
      block: {
        label: `Aperçu résultat attendu — ${lesson.visualResultTitle}`,
        code: lesson.visualResultLines.join('\n'),
        darkTheme: false,
      },
    },
    {
      kind: 'sectionHeading',
      number: '5',
      title: 'Quiz de validation (avec corrigé)',
    },
    {
      kind: 'quiz',
      questions: lesson.quiz,
    },
  ];

  return {
    track: 'word',
    trackLabel: 'Formation Microsoft Word',
    headerChapterTitle: fullTitle,
    documentHeading: fullTitle,
    metaLine: `${lesson.chapterTitle}  |  Leçon ${lesson.number} / 20  |  Durée : ${lesson.durationMin} min${
      lesson.shortcut ? `  |  Raccourci : ${lesson.shortcut}` : ''
    }`,
    summary: lesson.summary,
    suggestedFilename: buildFormationPdfFilename(lesson.title, 'word', lesson.number),
    blocks,
  };
}

export function excelChapterToPdfSpec(chapter: ExcelChapter): FormationPdfDocumentSpec {
  const fullTitle = `Chapitre ${chapter.number} : ${chapter.title}`;
  const blocks: FormationPdfBlock[] = [
    {
      kind: 'sectionHeading',
      number: '1',
      title: "Introduction et objectifs d'apprentissage",
    },
    {
      kind: 'paragraphs',
      items: [chapter.intro],
    },
    {
      kind: 'bullets',
      title: 'Objectifs du chapitre',
      items: chapter.objectives,
    },
    {
      kind: 'sectionHeading',
      number: '2',
      title: 'Explication détaillée de la fonctionnalité',
    },
    {
      kind: 'paragraphs',
      items: chapter.explanation,
    },
    {
      kind: 'callout',
      tone: 'info',
      title: "Versions d'Excel",
      text: chapter.versionNote,
    },
    {
      kind: 'sectionHeading',
      number: '3',
      title: chapter.syntaxTitle,
    },
    {
      kind: 'code',
      block: {
        label: 'Syntaxe exacte des formules Excel (en français)',
        code: chapter.syntaxFormula,
        darkTheme: true,
      },
    },
    {
      kind: 'keyValueGrid',
      title: 'Arguments et paramètres clés',
      items: chapter.syntaxArgs.map((arg) => ({
        key: arg.name,
        value: arg.description,
      })),
    },
    {
      kind: 'sectionHeading',
      number: '4',
      title: "Illustration Excel et tableau d'exemple concret",
    },
    {
      kind: 'table',
      table: {
        title: chapter.exampleTable.title,
        headers: chapter.exampleTable.headers,
        rows: chapter.exampleTable.rows.map((r) =>
          r.map((cell) => (cell === '' ? '-' : String(cell)))
        ),
        colLetterHeaders: true,
        highlightCell: chapter.exampleTable.highlightCell,
        formulaBar: {
          cellRef: chapter.exampleTable.activeCellRef,
          formula: chapter.exampleTable.formulaBarText,
          expectedOutput: chapter.exampleTable.expectedCellOutput,
        },
      },
    },
    {
      kind: 'sectionHeading',
      number: '5',
      title: 'Démonstration étape par étape',
    },
    {
      kind: 'steps',
      items: chapter.steps.map((s, idx) => ({
        label: `Étape ${idx + 1} - ${s.title}`,
        detail: s.detail,
      })),
    },
    {
      kind: 'callout',
      tone: 'result',
      title: 'Résultat attendu',
      text: chapter.expectedResult,
    },
    {
      kind: 'callout',
      tone: 'tip',
      title: 'Astuce Excel',
      text: chapter.tip,
    },
    {
      kind: 'callout',
      tone: 'warning',
      title: 'Erreur à éviter',
      text: chapter.mistakeToAvoid,
    },
    {
      kind: 'sectionHeading',
      number: '6',
      title: 'Exercices pratiques corrigés',
    },
    ...chapter.correctedExercises.map(
      (ex): FormationPdfBlock => ({
        kind: 'exercise',
        exercise: {
          title: ex.title,
          scenario: ex.scenario,
          instructions: [ex.question],
          codeLangLabel: 'Formule Excel attendue',
          solutionCode: ex.expectedFormula,
          expectedResult: ex.expectedOutput,
          explanation: ex.explanation,
        },
      })
    ),
    {
      kind: 'sectionHeading',
      number: '7',
      title: 'Quiz de validation (avec corrigé)',
    },
    {
      kind: 'quiz',
      questions: chapter.quiz,
    },
  ];

  return {
    track: 'excel',
    trackLabel: 'Formation Microsoft Excel',
    headerChapterTitle: fullTitle,
    documentHeading: fullTitle,
    metaLine: `Formation Microsoft Excel  |  Chapitre ${chapter.number} / 9  |  Durée : ${chapter.durationMin} min`,
    badges: chapter.topics,
    suggestedFilename: buildFormationPdfFilename(chapter.title, 'excel', chapter.number),
    blocks,
  };
}

export function webChapterToPdfSpec(chapter: WebChapter): FormationPdfDocumentSpec {
  const fullTitle = `Chapitre ${chapter.number} : ${chapter.title}`;
  const blocks: FormationPdfBlock[] = [
    {
      kind: 'sectionHeading',
      number: '1',
      title: 'Explication claire du cours',
    },
    {
      kind: 'paragraphs',
      items: chapter.explanation,
    },
    {
      kind: 'sectionHeading',
      number: '2',
      title: chapter.illustrationTitle,
    },
    {
      kind: 'table',
      table: {
        headers: ['Balise / Élément HTML', 'Rôle pédagogique'],
        rows: chapter.illustrationElements.map((item) => [item.tag, item.role]),
      },
    },
    {
      kind: 'sectionHeading',
      number: '3',
      title: 'Exemple pratique de code HTML',
    },
    {
      kind: 'code',
      block: {
        label: 'Code source HTML complet',
        code: chapter.codeExample,
        darkTheme: true,
        outputLabel: `Aperçu : ${chapter.previewSummary}`,
        outputText: chapter.expectedResult,
      },
    },
    {
      kind: 'callout',
      tone: 'tip',
      title: 'Astuce pratique',
      text: chapter.tip,
    },
    {
      kind: 'callout',
      tone: 'warning',
      title: 'Erreur à éviter',
      text: chapter.mistakeToAvoid,
    },
    {
      kind: 'sectionHeading',
      number: '4',
      title: 'Exercices pratiques corrigés',
    },
    ...chapter.correctedExercises.map(
      (ex): FormationPdfBlock => ({
        kind: 'exercise',
        exercise: {
          title: ex.title,
          instructions: [ex.instructions],
          starterCode: ex.starterCode,
          codeLangLabel: 'Correction HTML',
          solutionCode: ex.solutionCode,
          expectedResult: ex.expectedResult,
        },
      })
    ),
    {
      kind: 'sectionHeading',
      number: '5',
      title: 'Quiz de validation (avec corrigé)',
    },
    {
      kind: 'quiz',
      questions: chapter.quiz,
    },
  ];

  return {
    track: 'web',
    trackLabel: 'Formation HTML – Sites Web',
    headerChapterTitle: fullTitle,
    documentHeading: fullTitle,
    metaLine: `Création de sites Web (HTML)  |  Niveau : Débutant  |  Chapitre ${chapter.number} / 13  |  Durée : ${chapter.durationMin} min`,
    summary: chapter.summary,
    badges: chapter.topics,
    suggestedFilename: buildFormationPdfFilename(chapter.title, 'web', chapter.number),
    blocks,
  };
}

export function pythonChapterToPdfSpec(chapter: PythonChapter): FormationPdfDocumentSpec {
  const fullTitle = `Chapitre ${chapter.number} : ${chapter.title}`;
  const blocks: FormationPdfBlock[] = [
    {
      kind: 'bullets',
      title: "Objectifs d'apprentissage",
      items: chapter.objectives,
    },
    {
      kind: 'sectionHeading',
      number: '1',
      title: 'Explication claire du cours',
    },
    {
      kind: 'paragraphs',
      items: chapter.explanation,
    },
    {
      kind: 'sectionHeading',
      number: '2',
      title: chapter.illustrationTitle,
    },
    {
      kind: 'table',
      table: {
        headers: ['Instruction / Syntaxe Python', 'Rôle et signification'],
        rows: chapter.illustrationItems.map((item) => [item.symbol, item.role]),
      },
    },
    {
      kind: 'sectionHeading',
      number: '3',
      title: 'Exemple de code Python et explication ligne par ligne',
    },
    {
      kind: 'code',
      block: {
        label: 'Programme Python complet',
        code: chapter.codeExample,
        darkTheme: true,
        outputLabel: "Résultat attendu à l'écran (Console)",
        outputText: chapter.expectedOutput,
      },
    },
    {
      kind: 'table',
      table: {
        title: 'Explication ligne par ligne',
        headers: ['Ligne de code Python', 'Signification'],
        rows: chapter.lineByLine.map((row) => [row.codeLine, row.meaning]),
      },
    },
    {
      kind: 'callout',
      tone: 'tip',
      title: 'Astuce de programmeur',
      text: chapter.tip,
    },
    {
      kind: 'callout',
      tone: 'warning',
      title: 'Erreur fréquente à éviter',
      text: chapter.mistakeToAvoid,
    },
    {
      kind: 'sectionHeading',
      number: '4',
      title: "Exercices d'application corrigés",
    },
    ...chapter.correctedExercises.map(
      (ex): FormationPdfBlock => ({
        kind: 'exercise',
        exercise: {
          title: ex.title,
          instructions: [ex.instructions],
          starterCode: ex.starterCode,
          codeLangLabel: 'Correction Python',
          solutionCode: ex.solutionCode,
          expectedResult: ex.expectedOutput,
          explanation: ex.explanation,
        },
      })
    ),
    {
      kind: 'sectionHeading',
      number: '5',
      title: 'Quiz de compréhension (avec corrigé)',
    },
    {
      kind: 'quiz',
      questions: chapter.quiz,
    },
  ];

  return {
    track: 'python',
    trackLabel: 'Formation Python',
    headerChapterTitle: fullTitle,
    documentHeading: fullTitle,
    metaLine: `Programmation Python  |  Niveau : Débutant  |  Chapitre ${chapter.number} / 14  |  Durée : ${chapter.durationMin} min`,
    summary: chapter.summary,
    badges: chapter.topics,
    suggestedFilename: buildFormationPdfFilename(chapter.title, 'python', chapter.number),
    blocks,
  };
}

function wrapLinesSafely(doc: jsPDF, text: string, maxWidthMm: number): string[] {
  const safe = sanitizePdfWinAnsi(text);
  if (!safe) return [];
  const raw = doc.splitTextToSize(safe, maxWidthMm) as string[];
  const result: string[] = [];
  for (const line of raw) {
    if (doc.getTextWidth(line) <= maxWidthMm + 0.3) {
      result.push(line);
      continue;
    }
    let chunk = '';
    for (const ch of line) {
      if (chunk && doc.getTextWidth(chunk + ch) > maxWidthMm) {
        result.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    if (chunk) result.push(chunk);
  }
  return result;
}

function wrapCodeLinesPreservingIndent(
  doc: jsPDF,
  code: string,
  maxWidthMm: number
): string[] {
  const rawLines = (code || '').replace(/\r\n/g, '\n').split('\n');
  const wrapped: string[] = [];
  for (const rawLine of rawLines) {
    const clean = sanitizePdfCodeLine(rawLine);
    if (!clean) {
      wrapped.push(' ');
      continue;
    }
    if (doc.getTextWidth(clean) <= maxWidthMm) {
      wrapped.push(clean);
      continue;
    }
    // Conserver l'indentation de départ lors du retour à la ligne d'une longue ligne de code
    const leadingSpacesMatch = clean.match(/^(\s*)/);
    const baseIndent = leadingSpacesMatch ? leadingSpacesMatch[1] : '';
    const contIndent = `${baseIndent}  `;
    let remaining = clean;
    let first = true;
    while (remaining.length > 0) {
      const prefix = first ? '' : contIndent;
      if (doc.getTextWidth(prefix + remaining) <= maxWidthMm) {
        wrapped.push(prefix + remaining);
        break;
      }
      let cut = remaining.length;
      while (cut > 1 && doc.getTextWidth(prefix + remaining.slice(0, cut)) > maxWidthMm) {
        cut--;
      }
      // Préférer couper sur un espace si possible pour la lisibilité
      const spaceIdx = remaining.lastIndexOf(' ', cut);
      if (spaceIdx > baseIndent.length + 4) {
        cut = spaceIdx;
      }
      wrapped.push(prefix + remaining.slice(0, cut));
      remaining = remaining.slice(cut).replace(/^\s+/, '');
      first = false;
    }
  }
  return wrapped;
}

/**
 * Dessine l'en-tête académique officiel sur la page active :
 * - À gauche : logo officiel de l'école (/logo-ecole.png), proportions conservées
 * - Au centre : titre exact du chapitre sélectionné (taille adaptative)
 * - À droite : Prof. MAHFOUD Mustapha
 * - En dessous : ligne horizontale élégante
 */
export function drawOfficialChapterHeader(
  doc: jsPDF,
  options: {
    margin: number;
    logo: PdfLogoAsset | null;
    chapterTitle: string;
    trackLabel: string;
    theme: FormationThemeColors;
  }
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const { margin, logo, chapterTitle, trackLabel, theme } = options;
  const headerTopY = 8.5;

  // Bandeau d'accent très fin en haut de feuille
  doc.setFillColor(...theme.primaryRgb);
  doc.rect(0, 0, pageWidth, 2.2, 'F');

  // 1. GAUCHE : Logo officiel de l'école (proportions préservées)
  let logoBottomY = headerTopY + 10;
  if (logo && logo.dataUrl) {
    const dims = computePdfLogoDimensionsMm(logo.naturalWidth, logo.naturalHeight, 126);
    if (dims.widthMm > 0 && dims.heightMm > 0) {
      const maxLogoW = 35;
      const maxLogoH = 11.5;
      const scale = Math.min(1, maxLogoW / dims.widthMm, maxLogoH / dims.heightMm);
      const drawW = dims.widthMm * scale;
      const drawH = dims.heightMm * scale;
      const logoY = headerTopY + (12 - drawH) / 2;
      try {
        doc.addImage(logo.dataUrl, logo.format ?? 'PNG', margin, logoY, drawW, drawH);
        logoBottomY = Math.max(logoBottomY, logoY + drawH);
      } catch {
        // Fallback silencieux si l'image ne peut être ajoutée
      }
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...theme.darkRgb);
    doc.text(OFFICIAL_PLATFORM_NAME, margin, headerTopY + 6.5, { align: 'left' });
  }

  // 2. CENTRE : Titre exact du chapitre sélectionné (taille auto-adaptative, centré)
  const centerLayout = computeHeaderTitleLayout(
    chapterTitle,
    (txt, sizePt) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(sizePt);
      return doc.getTextWidth(txt);
    },
    88
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(centerLayout.fontSizePt);
  doc.setTextColor(15, 23, 42);
  const lineH = centerLayout.fontSizePt * 0.352778 * 1.28;
  const centerStartY =
    centerLayout.lines.length === 1 ? headerTopY + 6.8 : headerTopY + 4.2;
  centerLayout.lines.forEach((line, idx) => {
    doc.text(line, pageWidth / 2, centerStartY + idx * lineH, { align: 'center' });
  });
  const centerBottomY = centerStartY + (centerLayout.lines.length - 1) * lineH + 2.5;

  // 3. DROITE : Prof. MAHFOUD Mustapha + étiquette filière
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...theme.darkRgb);
  doc.text(OFFICIAL_PROF_NAME, pageWidth - margin, headerTopY + 5.2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(sanitizePdfWinAnsi(trackLabel), pageWidth - margin, headerTopY + 9.8, {
    align: 'right',
  });

  const dividerY = Math.max(logoBottomY, centerBottomY, headerTopY + 12.5) + 2.5;

  // Ligne horizontale élégante sous l'en-tête
  doc.setDrawColor(...theme.primaryRgb);
  doc.setLineWidth(0.55);
  doc.line(margin, dividerY, pageWidth - margin, dividerY);

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(margin, dividerY + 0.9, pageWidth - margin, dividerY + 0.9);

  return dividerY + 6.5;
}

/**
 * Dessine le pied de page académique sur TOUTES les pages :
 * - Ligne de séparation discrète
 * - Gauche : Prof. MAHFOUD Mustapha
 * - Centre : Informatique Collège
 * - Droite : Page X / Y
 */
function drawOfficialFootersOnAllPages(
  doc: jsPDF,
  margin: number,
  theme: FormationThemeColors
): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const lineY = pageHeight - 14.5;
  const textY = pageHeight - 9.2;

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.line(margin, lineY, pageWidth - margin, lineY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...theme.darkRgb);
    doc.text(OFFICIAL_PROF_NAME, margin, textY, { align: 'left' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(OFFICIAL_PLATFORM_NAME, pageWidth / 2, textY, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Page ${p} / ${totalPages}`, pageWidth - margin, textY, { align: 'right' });
  }
}

export interface ArabicRenderedBlock {
  dataUrl: string;
  heightMm: number;
}

async function renderArabicTextBlockToImage(
  text: string,
  widthMm: number,
  options?: { fontSizePx?: number; bold?: boolean; color?: string }
): Promise<ArabicRenderedBlock | null> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  try {
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 1500)),
      ]);
    }
  } catch {
    // Continuer avec la police système disponible
  }

  const pxPerMm = 96 / 25.4;
  const scale = 2.2;
  const widthCssPx = widthMm * pxPerMm;
  const fontSizePx = options?.fontSizePx ?? 14.5;
  const lineHeightPx = Math.round(fontSizePx * 1.55);
  const fontFamily = '"Cairo", "Tahoma", "Arial", sans-serif';
  const fontWeight = options?.bold ? '700' : '500';

  const measure = document.createElement('canvas');
  measure.width = Math.ceil(widthCssPx * scale);
  measure.height = 60;
  const mCtx = measure.getContext('2d');
  if (!mCtx) return null;

  mCtx.font = `${fontWeight} ${fontSizePx}px ${fontFamily}`;
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (mCtx.measureText(cand).width <= widthCssPx - 6) {
      cur = cand;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length === 0) return null;

  const totalCssH = lines.length * lineHeightPx + 4;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(widthCssPx * scale);
  canvas.height = Math.ceil(totalCssH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(scale, scale);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, widthCssPx, totalCssH);
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.font = `${fontWeight} ${fontSizePx}px ${fontFamily}`;
  ctx.fillStyle = options?.color ?? '#1E293B';

  let yPx = 2;
  for (const l of lines) {
    ctx.fillText(l, widthCssPx - 3, yPx);
    yPx += lineHeightPx;
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    heightMm: totalCssH / pxPerMm,
  };
}

/**
 * Construit le document PDF A4 portrait complet, structuré et sélectionnable
 * pour n'importe quel chapitre de formation (Word, Excel, HTML, Python).
 */
export function buildFormationCoursePdfDoc(
  spec: FormationPdfDocumentSpec,
  logo: PdfLogoAsset | null = null,
  arabicImages: Map<string, ArabicRenderedBlock> = new Map()
): jsPDF {
  const doc = new jsPDF({
    unit: 'mm',
    format: 'a4',
    orientation: 'portrait',
    compress: true,
  });

  const theme = TRACK_THEMES[spec.track] ?? TRACK_THEMES.web;
  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 16;
  const contentWidth = pageWidth - margin * 2; // 178mm
  const bottomLimitY = pageHeight - 18.5;

  const drawHeader = () =>
    drawOfficialChapterHeader(doc, {
      margin,
      logo,
      chapterTitle: spec.headerChapterTitle,
      trackLabel: spec.trackLabel,
      theme,
    });

  let cursorY = drawHeader();

  const addNewPage = () => {
    doc.addPage();
    cursorY = drawHeader();
  };

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomLimitY) {
      addNewPage();
    }
  };

  // --- CARTE D'INTRODUCTION DU DOCUMENT (Titre du cours, méta, résumé, notions) ---
  const drawDocumentBanner = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    const titleLines = wrapLinesSafely(doc, spec.documentHeading, contentWidth - 10);
    const titleH = titleLines.length * 6.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    const metaLines = wrapLinesSafely(doc, spec.metaLine, contentWidth - 10);
    const metaH = metaLines.length * 4.4;

    let summaryLines: string[] = [];
    let summaryH = 0;
    if (spec.summary) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.8);
      summaryLines = wrapLinesSafely(doc, spec.summary, contentWidth - 10);
      summaryH = summaryLines.length * 4.8 + 2;
    }

    let topicsLines: string[] = [];
    let topicsH = 0;
    if (spec.badges && spec.badges.length > 0) {
      const topicsText = `Notions clés : ${spec.badges.join('  |  ')}`;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.3);
      topicsLines = wrapLinesSafely(doc, topicsText, contentWidth - 10);
      topicsH = topicsLines.length * 4.2 + 2;
    }

    const bannerH = 6 + titleH + 1.5 + metaH + summaryH + topicsH + 5;
    ensureSpace(bannerH);

    doc.setFillColor(...theme.softBgRgb);
    doc.setDrawColor(...theme.softBorderRgb);
    doc.setLineWidth(0.4);
    doc.roundedRect(margin, cursorY, contentWidth, bannerH, 3, 3, 'FD');

    // Barre latérale colorée
    doc.setFillColor(...theme.primaryRgb);
    doc.rect(margin, cursorY, 2.2, bannerH, 'F');

    let y = cursorY + 6.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...theme.darkRgb);
    for (const line of titleLines) {
      doc.text(line, margin + 5.5, y);
      y += 6.5;
    }

    y += 0.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...theme.primaryRgb);
    for (const line of metaLines) {
      doc.text(line, margin + 5.5, y);
      y += 4.4;
    }

    if (summaryLines.length > 0) {
      y += 1.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.8);
      doc.setTextColor(30, 41, 59);
      for (const line of summaryLines) {
        doc.text(line, margin + 5.5, y);
        y += 4.8;
      }
    }

    if (topicsLines.length > 0) {
      y += 1.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.3);
      doc.setTextColor(71, 85, 105);
      for (const line of topicsLines) {
        doc.text(line, margin + 5.5, y);
        y += 4.2;
      }
    }

    cursorY += bannerH + 5;
  };

  drawDocumentBanner();

  const drawTextMaybeArabic = (
    text: string,
    x: number,
    maxW: number,
    fontPt: number,
    lineHeightMm: number,
    colorRgb: readonly [number, number, number],
    fontStyle: 'normal' | 'bold' = 'normal'
  ) => {
    const arabicImg = arabicImages.get(text);
    if (arabicImg && arabicImg.dataUrl && arabicImg.heightMm > 0) {
      ensureSpace(arabicImg.heightMm + 2);
      doc.addImage(arabicImg.dataUrl, 'PNG', x, cursorY - 2, maxW, arabicImg.heightMm);
      cursorY += arabicImg.heightMm + 1.5;
      return;
    }
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontPt);
    doc.setTextColor(...colorRgb);
    const lines = wrapLinesSafely(doc, text, maxW);
    for (const line of lines) {
      ensureSpace(lineHeightMm);
      doc.setFont('helvetica', fontStyle);
      doc.setFontSize(fontPt);
      doc.setTextColor(...colorRgb);
      doc.text(line, x, cursorY, { align: 'left' });
      cursorY += lineHeightMm;
    }
  };

  const drawCodeBox = (block: PdfCodeBlockSpec) => {
    const padX = 4;
    const padTop = 4;
    const padBottom = 3.5;
    const headerBarH = 6.5;
    const codeFontPt = 8.4;
    const codeLineH = 4.15;

    doc.setFont('courier', 'normal');
    doc.setFontSize(codeFontPt);
    const codeLines = wrapCodeLinesPreservingIndent(doc, block.code, contentWidth - padX * 2);
    const linesCount = Math.max(1, codeLines.length);
    const dark = block.darkTheme !== false;

    const renderCodeChunk = (chunkLines: string[], showHeader: boolean) => {
      const topBar = showHeader ? headerBarH : 0;
      const chunkH = topBar + padTop + chunkLines.length * codeLineH + padBottom;
      ensureSpace(chunkH);

      if (showHeader) {
        doc.setFillColor(dark ? 30 : 226, dark ? 41 : 232, dark ? 59 : 240);
        doc.roundedRect(margin, cursorY, contentWidth, headerBarH + 2, 2, 2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.setTextColor(dark ? 125 : 30, dark ? 211 : 58, dark ? 252 : 138);
        doc.text(sanitizePdfWinAnsi(block.label), margin + padX, cursorY + 4.4);
        cursorY += headerBarH;
      }

      const bodyH = padTop + chunkLines.length * codeLineH + padBottom;
      doc.setFillColor(dark ? 15 : 248, dark ? 23 : 250, dark ? 42 : 252);
      doc.setDrawColor(dark ? 51 : 203, dark ? 65 : 213, dark ? 85 : 225);
      doc.setLineWidth(0.3);
      doc.rect(margin, cursorY, contentWidth, bodyH, 'FD');

      doc.setFont('courier', 'normal');
      doc.setFontSize(codeFontPt);
      doc.setTextColor(dark ? 226 : 30, dark ? 232 : 41, dark ? 240 : 59);
      let cy = cursorY + padTop + 1.5;
      for (const cLine of chunkLines) {
        doc.text(cLine, margin + padX, cy, { align: 'left' });
        cy += codeLineH;
      }
      cursorY += bodyH;
    };

    const fullH = headerBarH + padTop + linesCount * codeLineH + padBottom;
    if (cursorY + fullH <= bottomLimitY || fullH <= bottomLimitY - 34) {
      // S'il tient entier sur une page, ne jamais le couper !
      ensureSpace(fullH);
      renderCodeChunk(codeLines, true);
    } else {
      // Très long bloc dépassant 1 page complète : découper proprement par lignes sans jamais couper une ligne
      let offset = 0;
      let first = true;
      while (offset < codeLines.length) {
        const headerNeed = first ? headerBarH : 0;
        const avail = bottomLimitY - cursorY - headerNeed - padTop - padBottom;
        const fitCount = Math.floor(avail / codeLineH);
        if (fitCount < 3) {
          addNewPage();
          continue;
        }
        const chunk = codeLines.slice(offset, offset + fitCount);
        renderCodeChunk(chunk, first);
        offset += chunk.length;
        first = false;
        if (offset < codeLines.length) {
          addNewPage();
        }
      }
    }

    if (block.outputLabel || block.outputText) {
      const outHeader = block.outputLabel ? sanitizePdfWinAnsi(block.outputLabel) : 'Résultat attendu';
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      const headerLines = wrapLinesSafely(doc, outHeader, contentWidth - 8);
      doc.setFont('courier', 'normal');
      doc.setFontSize(8.4);
      const outCodeLines = block.outputText
        ? wrapCodeLinesPreservingIndent(doc, block.outputText, contentWidth - 8)
        : [];
      const outH = 4 + headerLines.length * 4 + outCodeLines.length * 4 + 3;
      ensureSpace(outH);

      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.rect(margin, cursorY, contentWidth, outH, 'FD');

      let oy = cursorY + 4.2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(15, 23, 42);
      for (const hl of headerLines) {
        doc.text(hl, margin + 4, oy);
        oy += 4;
      }
      if (outCodeLines.length > 0) {
        doc.setFont('courier', 'normal');
        doc.setFontSize(8.3);
        doc.setTextColor(6, 95, 70);
        for (const ol of outCodeLines) {
          doc.text(ol, margin + 4, oy);
          oy += 4;
        }
      }
      cursorY += outH;
    }

    cursorY += 4;
  };

  const drawTable = (table: PdfTableSpec) => {
    if (table.title) {
      ensureSpace(18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.8);
      doc.setTextColor(...theme.darkRgb);
      doc.text(sanitizePdfWinAnsi(table.title), margin, cursorY);
      cursorY += 4.5;
    }

    if (table.formulaBar) {
      const fbText = `${sanitizePdfWinAnsi(table.formulaBar.cellRef)}   |   fx  ${sanitizePdfCodeLine(
        table.formulaBar.formula
      )}`;
      doc.setFont('courier', 'bold');
      doc.setFontSize(8.4);
      const fbLines = wrapCodeLinesPreservingIndent(doc, fbText, contentWidth - 8);
      const expLines = table.formulaBar.expectedOutput
        ? wrapLinesSafely(doc, `Résultat : ${table.formulaBar.expectedOutput}`, contentWidth - 8)
        : [];
      const fbH = 4 + fbLines.length * 4 + expLines.length * 4 + 2.5;
      ensureSpace(fbH + 14);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(167, 243, 208);
      doc.setLineWidth(0.35);
      doc.roundedRect(margin, cursorY, contentWidth, fbH, 1.5, 1.5, 'FD');
      let fy = cursorY + 4.3;
      doc.setFont('courier', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(6, 78, 59);
      for (const l of fbLines) {
        doc.text(l, margin + 4, fy);
        fy += 4;
      }
      if (expLines.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.3);
        doc.setTextColor(16, 124, 65);
        for (const l of expLines) {
          doc.text(l, margin + 4, fy);
          fy += 4;
        }
      }
      cursorY += fbH + 2;
    }

    const colCount = Math.max(1, table.headers.length);
    const hasRowNums = Boolean(table.colLetterHeaders);
    const rowNumColW = hasRowNums ? 9 : 0;
    const availW = contentWidth - rowNumColW;

    // Largeur de colonnes équilibrée (pour 2 colonnes clé/rôle : 34% / 66% ; sinon parts égales)
    const colWidths: number[] =
      colCount === 2 && !hasRowNums
        ? [availW * 0.34, availW * 0.66]
        : Array.from({ length: colCount }, () => availW / colCount);

    const cellPadX = 2.5;
    const cellPadY = 2.2;
    const lineH = 4.1;
    const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

    const drawTableHeader = () => {
      if (hasRowNums) {
        const letterH = 5.5;
        ensureSpace(letterH + 10);
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.25);
        doc.rect(margin, cursorY, rowNumColW, letterH, 'FD');
        let cx = margin + rowNumColW;
        for (let c = 0; c < colCount; c++) {
          doc.setFillColor(241, 245, 249);
          doc.rect(cx, cursorY, colWidths[c], letterH, 'FD');
          doc.setFont('courier', 'bold');
          doc.setFontSize(8.2);
          doc.setTextColor(71, 85, 105);
          doc.text(LETTERS[c] ?? String(c + 1), cx + colWidths[c] / 2, cursorY + 3.8, {
            align: 'center',
          });
          cx += colWidths[c];
        }
        cursorY += letterH;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      const wrappedHeaders = table.headers.map((h, c) =>
        wrapLinesSafely(doc, h, colWidths[c] - cellPadX * 2)
      );
      const maxLines = Math.max(1, ...wrappedHeaders.map((w) => w.length));
      const hRowH = cellPadY * 2 + maxLines * lineH;
      ensureSpace(hRowH + 8);

      let cx = margin;
      if (hasRowNums) {
        doc.setFillColor(226, 232, 240);
        doc.setDrawColor(203, 213, 225);
        doc.rect(cx, cursorY, rowNumColW, hRowH, 'FD');
        doc.setFont('courier', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text('1', cx + rowNumColW / 2, cursorY + cellPadY + 2.6, { align: 'center' });
        cx += rowNumColW;
      }

      for (let c = 0; c < colCount; c++) {
        doc.setFillColor(...theme.primaryRgb);
        doc.setDrawColor(...theme.primaryRgb);
        doc.rect(cx, cursorY, colWidths[c], hRowH, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(255, 255, 255);
        wrappedHeaders[c].forEach((hl, li) => {
          doc.text(hl, cx + cellPadX, cursorY + cellPadY + 2.6 + li * lineH);
        });
        cx += colWidths[c];
      }
      cursorY += hRowH;
    };

    drawTableHeader();

    table.rows.forEach((row, rIdx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      const wrappedCols = colWidths.map((cw, cIdx) => {
        const val = row[cIdx] ?? '';
        return wrapLinesSafely(doc, val, cw - cellPadX * 2);
      });
      const maxLines = Math.max(1, ...wrappedCols.map((w) => w.length));
      const rowH = cellPadY * 2 + maxLines * lineH;

      if (cursorY + rowH > bottomLimitY) {
        addNewPage();
        drawTableHeader();
      }

      let cx = margin;
      if (hasRowNums) {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.25);
        doc.rect(cx, cursorY, rowNumColW, rowH, 'FD');
        doc.setFont('courier', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(String(rIdx + 2), cx + rowNumColW / 2, cursorY + cellPadY + 2.6, {
          align: 'center',
        });
        cx += rowNumColW;
      }

      for (let c = 0; c < colCount; c++) {
        const isHighlighted =
          table.highlightCell?.row === rIdx && table.highlightCell?.col === c;
        if (isHighlighted) {
          doc.setFillColor(236, 253, 245);
          doc.setDrawColor(16, 124, 65);
          doc.setLineWidth(0.55);
        } else {
          doc.setFillColor(
            rIdx % 2 === 0 ? 255 : 248,
            rIdx % 2 === 0 ? 255 : 250,
            rIdx % 2 === 0 ? 255 : 252
          );
          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.25);
        }
        doc.rect(cx, cursorY, colWidths[c], rowH, 'FD');
        doc.setFont(c === 0 && !hasRowNums ? 'courier' : 'helvetica', isHighlighted ? 'bold' : 'normal');
        doc.setFontSize(8.4);
        doc.setTextColor(isHighlighted ? 6 : 30, isHighlighted ? 78 : 41, isHighlighted ? 59 : 59);
        wrappedCols[c].forEach((cl, li) => {
          doc.text(cl, cx + cellPadX, cursorY + cellPadY + 2.6 + li * lineH);
        });
        cx += colWidths[c];
      }
      cursorY += rowH;
    });

    doc.setLineWidth(0.25);
    cursorY += 4.5;
  };

  // --- RENDU DE TOUS LES BLOCS PÉDAGOGIQUES ---
  for (const block of spec.blocks) {
    switch (block.kind) {
      case 'sectionHeading': {
        const label = block.number
          ? `${block.number}. ${sanitizePdfWinAnsi(block.title)}`
          : sanitizePdfWinAnsi(block.title);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        const lines = wrapLinesSafely(doc, label, contentWidth);
        const h = lines.length * 5.6 + 3.5;
        // Toujours garder un titre avec au moins 22mm de contenu suivant (anti-veuve/orpheline)
        ensureSpace(h + 22);
        cursorY += 1.5;
        doc.setFillColor(...theme.primaryRgb);
        doc.rect(margin, cursorY - 3.6, 1.8, 4.8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(...theme.darkRgb);
        lines.forEach((line) => {
          doc.text(line, margin + 4, cursorY);
          cursorY += 5.5;
        });
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.25);
        doc.line(margin, cursorY - 1, pageWidth - margin, cursorY - 1);
        cursorY += 3.5;
        break;
      }

      case 'paragraphs': {
        for (const para of block.items) {
          if (!para.trim()) continue;
          drawTextMaybeArabic(para, margin, contentWidth, 10.2, 4.9, [31, 41, 55], 'normal');
          cursorY += 2.2;
        }
        cursorY += 1.5;
        break;
      }

      case 'bullets': {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.8);
        const titleH = block.title ? 6 : 0;
        const firstLineH = block.items[0]
          ? wrapLinesSafely(doc, `- ${block.items[0]}`, contentWidth - 8).length * 4.7
          : 5;
        ensureSpace(titleH + firstLineH + 6);

        if (block.title) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10.5);
          doc.setTextColor(...theme.darkRgb);
          doc.text(sanitizePdfWinAnsi(block.title), margin, cursorY);
          cursorY += 5.5;
        }

        for (const item of block.items) {
          const itemLines = wrapLinesSafely(doc, item, contentWidth - 8);
          const itemH = Math.max(1, itemLines.length) * 4.7 + 1;
          ensureSpace(itemH);
          doc.setFillColor(...theme.primaryRgb);
          doc.circle(margin + 2.2, cursorY - 1.1, 0.9, 'F');
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9.8);
          doc.setTextColor(31, 41, 55);
          itemLines.forEach((il) => {
            doc.text(il, margin + 5.5, cursorY);
            cursorY += 4.7;
          });
          cursorY += 0.8;
        }
        cursorY += 2.5;
        break;
      }

      case 'callout': {
        const palette: {
          bg: readonly [number, number, number];
          border: readonly [number, number, number];
          fg: readonly [number, number, number];
        } =
          block.tone === 'warning'
            ? { bg: [255, 251, 235], border: [252, 211, 77], fg: [146, 64, 14] }
            : block.tone === 'tip' || block.tone === 'result'
              ? { bg: [236, 253, 245], border: [110, 231, 183], fg: [6, 95, 70] }
              : { bg: [239, 246, 255], border: [147, 197, 253], fg: [30, 58, 138] };

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        const bodyLines = wrapLinesSafely(doc, block.text, contentWidth - 10);
        const boxH = 5.5 + 4.8 + bodyLines.length * 4.5 + 3.5;
        ensureSpace(boxH);

        doc.setFillColor(palette.bg[0], palette.bg[1], palette.bg[2]);
        doc.setDrawColor(palette.border[0], palette.border[1], palette.border[2]);
        doc.setLineWidth(0.35);
        doc.roundedRect(margin, cursorY, contentWidth, boxH, 2.5, 2.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(palette.fg[0], palette.fg[1], palette.fg[2]);
        doc.text(sanitizePdfWinAnsi(block.title), margin + 5, cursorY + 5.3);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.4);
        doc.setTextColor(30, 41, 59);
        let by = cursorY + 10.2;
        for (const bl of bodyLines) {
          doc.text(bl, margin + 5, by);
          by += 4.5;
        }
        cursorY += boxH + 4;
        break;
      }

      case 'steps': {
        block.items.forEach((step) => {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.4);
          const headLines = wrapLinesSafely(doc, step.label, contentWidth - 10);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9.3);
          const detailLines = wrapLinesSafely(doc, step.detail, contentWidth - 10);
          const cardH = 4 + headLines.length * 4.4 + detailLines.length * 4.4 + 3.5;
          ensureSpace(cardH);

          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(226, 232, 240);
          doc.setLineWidth(0.3);
          doc.roundedRect(margin, cursorY, contentWidth, cardH, 2, 2, 'FD');

          let sy = cursorY + 5;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.4);
          doc.setTextColor(...theme.primaryRgb);
          headLines.forEach((hl) => {
            doc.text(hl, margin + 4.5, sy);
            sy += 4.4;
          });
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9.3);
          doc.setTextColor(51, 65, 85);
          detailLines.forEach((dl) => {
            doc.text(dl, margin + 4.5, sy);
            sy += 4.4;
          });
          cursorY += cardH + 2.5;
        });
        cursorY += 2;
        break;
      }

      case 'wordInterfaceMockup': {
        const controlsLine = `Onglet actif : ${block.ribbonTab}  |  Outils : ${block.activeControls.join(', ')}`;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.7);
        const ctrlLines = wrapLinesSafely(doc, controlsLine, contentWidth - 10);
        const previewWrapped = block.previewLines.flatMap((pl) =>
          wrapLinesSafely(doc, pl, contentWidth - 16)
        );
        const boxH =
          8 + ctrlLines.length * 4.2 + 5.5 + previewWrapped.length * 4.3 + 6;
        ensureSpace(boxH);

        // En-tête Word bleu
        doc.setFillColor(24, 90, 189);
        doc.roundedRect(margin, cursorY, contentWidth, 7, 2, 2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(255, 255, 255);
        doc.text(
          sanitizePdfWinAnsi(`Microsoft Word - Ruban ${block.ribbonTab}`),
          margin + 4,
          cursorY + 4.6
        );
        if (block.shortcut) {
          doc.setFont('courier', 'normal');
          doc.setFontSize(7.8);
          doc.text(sanitizePdfWinAnsi(block.shortcut), pageWidth - margin - 4, cursorY + 4.6, {
            align: 'right',
          });
        }

        const bodyTop = cursorY + 7;
        const bodyH = boxH - 7;
        doc.setFillColor(244, 247, 252);
        doc.setDrawColor(191, 219, 254);
        doc.setLineWidth(0.35);
        doc.rect(margin, bodyTop, contentWidth, bodyH, 'FD');

        let wy = bodyTop + 4.5;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 58, 138);
        for (const cl of ctrlLines) {
          doc.text(cl, margin + 4.5, wy);
          wy += 4.2;
        }

        wy += 1;
        const sheetH = 5.5 + previewWrapped.length * 4.3 + 2.5;
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(margin + 4, wy - 3, contentWidth - 8, sheetH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.7);
        doc.setTextColor(15, 23, 42);
        doc.text(sanitizePdfWinAnsi(block.previewTitle), margin + 7, wy + 1.5);
        wy += 5.5;

        doc.setFont('courier', 'normal');
        doc.setFontSize(8.4);
        doc.setTextColor(51, 65, 85);
        for (const pl of previewWrapped) {
          doc.text(pl, margin + 7, wy);
          wy += 4.3;
        }

        cursorY += boxH + 4;
        if (block.tablePreview) {
          drawTable({
            title: 'Exemple de tableau Word structuré',
            headers: block.tablePreview.headers,
            rows: block.tablePreview.rows,
          });
        }
        break;
      }

      case 'keyValueGrid': {
        drawTable({
          title: block.title,
          headers: ['Élément / Argument', 'Description'],
          rows: block.items.map((it) => [it.key, it.value]),
        });
        break;
      }

      case 'table': {
        drawTable(block.table);
        break;
      }

      case 'code': {
        drawCodeBox(block.block);
        break;
      }

      case 'exercise': {
        const ex = block.exercise;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.2);
        const titleLines = wrapLinesSafely(doc, ex.title, contentWidth - 8);
        const scenarioLines = ex.scenario
          ? wrapLinesSafely(doc, ex.scenario, contentWidth - 8)
          : [];
        const instrLines = ex.instructions.flatMap((inst) =>
          wrapLinesSafely(doc, `- ${inst}`, contentWidth - 10)
        );
        const headerNeed =
          6 +
          titleLines.length * 4.8 +
          scenarioLines.length * 4.4 +
          instrLines.length * 4.5 +
          4;
        ensureSpace(headerNeed);

        doc.setFillColor(...theme.softBgRgb);
        doc.setDrawColor(...theme.softBorderRgb);
        doc.setLineWidth(0.35);
        doc.roundedRect(margin, cursorY, contentWidth, headerNeed, 2.2, 2.2, 'FD');

        let ey = cursorY + 5.2;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.2);
        doc.setTextColor(...theme.darkRgb);
        for (const tl of titleLines) {
          doc.text(tl, margin + 4, ey);
          ey += 4.8;
        }
        if (scenarioLines.length > 0) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(71, 85, 105);
          for (const sl of scenarioLines) {
            doc.text(sl, margin + 4, ey);
            ey += 4.4;
          }
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.4);
        doc.setTextColor(30, 41, 59);
        for (const il of instrLines) {
          doc.text(il, margin + 5, ey);
          ey += 4.5;
        }
        cursorY += headerNeed + 2.5;

        if (ex.starterCode) {
          drawCodeBox({
            label: 'Code de départ (à compléter)',
            code: ex.starterCode,
            darkTheme: false,
          });
        }

        if (ex.solutionCode) {
          drawCodeBox({
            label: ex.codeLangLabel || 'Correction',
            code: ex.solutionCode,
            darkTheme: true,
            outputLabel: ex.expectedResult ? `Résultat : ${ex.expectedResult}` : undefined,
            outputText: ex.explanation,
          });
        } else if (ex.solutionSteps && ex.solutionSteps.length > 0) {
          const solLines = ex.solutionSteps.flatMap((s) =>
            wrapLinesSafely(doc, s, contentWidth - 10)
          );
          const expLines = ex.expectedResult
            ? wrapLinesSafely(doc, `Résultat attendu : ${ex.expectedResult}`, contentWidth - 10)
            : [];
          const solH = 6 + solLines.length * 4.5 + expLines.length * 4.4 + 3;
          ensureSpace(solH);
          doc.setFillColor(236, 253, 245);
          doc.setDrawColor(167, 243, 208);
          doc.roundedRect(margin, cursorY, contentWidth, solH, 2, 2, 'FD');

          let sy = cursorY + 4.8;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(6, 95, 70);
          doc.text('Correction pas à pas :', margin + 4, sy);
          sy += 4.6;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(30, 41, 59);
          for (const sl of solLines) {
            doc.text(sl, margin + 4.5, sy);
            sy += 4.5;
          }
          if (expLines.length > 0) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.7);
            doc.setTextColor(6, 95, 70);
            for (const el of expLines) {
              doc.text(el, margin + 4.5, sy);
              sy += 4.4;
            }
          }
          cursorY += solH + 3.5;
        }
        break;
      }

      case 'quiz': {
        const LETTERS = ['A', 'B', 'C', 'D', 'E'];
        block.questions.forEach((q, qIdx) => {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.6);
          const qLines = wrapLinesSafely(
            doc,
            `Question ${qIdx + 1} : ${q.question}`,
            contentWidth - 8
          );
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          const optWrapped = q.options.map((opt, oIdx) => {
            const mark = oIdx === q.correctIndex ? '[Bonne réponse] ' : '';
            return wrapLinesSafely(
              doc,
              `${LETTERS[oIdx] ?? oIdx + 1}) ${mark}${opt}`,
              contentWidth - 12
            );
          });
          const expLines = wrapLinesSafely(
            doc,
            `Explication : ${q.explanation}`,
            contentWidth - 10
          );

          const totalOptLines = optWrapped.reduce((acc, arr) => acc + arr.length, 0);
          const cardH =
            5 +
            qLines.length * 4.5 +
            1.5 +
            totalOptLines * 4.2 +
            1.5 +
            expLines.length * 4.2 +
            3;

          ensureSpace(cardH);

          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.3);
          doc.roundedRect(margin, cursorY, contentWidth, cardH, 2.2, 2.2, 'FD');

          let qy = cursorY + 4.8;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.6);
          doc.setTextColor(15, 23, 42);
          for (const ql of qLines) {
            doc.text(ql, margin + 4, qy);
            qy += 4.5;
          }

          qy += 1.2;
          optWrapped.forEach((lines, oIdx) => {
            const isRight = oIdx === q.correctIndex;
            doc.setFont('helvetica', isRight ? 'bold' : 'normal');
            doc.setFontSize(8.9);
            doc.setTextColor(isRight ? 6 : 51, isRight ? 95 : 65, isRight ? 70 : 85);
            for (const ol of lines) {
              doc.text(ol, margin + 6, qy);
              qy += 4.2;
            }
          });

          qy += 1.2;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.6);
          doc.setTextColor(...theme.darkRgb);
          for (const el of expLines) {
            doc.text(el, margin + 4.5, qy);
            qy += 4.2;
          }

          cursorY += cardH + 3;
        });
        break;
      }
    }
  }

  // Pied de page officiel répété sur CHAQUE page ("Prof. MAHFOUD Mustapha" + "Page X / Y")
  drawOfficialFootersOnAllPages(doc, margin, theme);

  return doc;
}

/**
 * Déclenche un téléchargement fiable du fichier PDF généré sur Desktop, Android, iPhone et Tablette.
 */
export function triggerPdfBlobDownload(doc: jsPDF, filename: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  try {
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeFilename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch {
    doc.save(safeFilename);
  }
}

/**
 * Génère et télécharge automatiquement le PDF complet du chapitre/leçon de formation sélectionné.
 */
export async function downloadFormationCoursePdf(
  spec: FormationPdfDocumentSpec,
  options?: { skipSave?: boolean }
): Promise<{ doc: jsPDF; filename: string }> {
  const logo = await loadSchoolLogoForPdf();

  // Prise en charge complète de l'arabe (RTL) si du texte arabe est présent dans un chapitre
  const arabicImages = new Map<string, ArabicRenderedBlock>();
  const margin = 16;
  const contentWidth = 210 - margin * 2;
  for (const block of spec.blocks) {
    if (block.kind === 'paragraphs') {
      for (const item of block.items) {
        if (containsArabicText(item) && !arabicImages.has(item)) {
          const rendered = await renderArabicTextBlockToImage(item, contentWidth);
          if (rendered) arabicImages.set(item, rendered);
        }
      }
    }
  }

  const doc = buildFormationCoursePdfDoc(spec, logo, arabicImages);
  const filename = spec.suggestedFilename;

  if (!options?.skipSave) {
    triggerPdfBlobDownload(doc, filename);
  }

  return { doc, filename };
}
