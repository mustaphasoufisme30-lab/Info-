import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CheckCircle2,
  Clipboard,
  Copy,
  FileDown,
  FileText,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Printer,
  Scissors,
  Search,
  Shapes,
  SpellCheck,
  Table,
  Underline,
} from 'lucide-react';
import type { ExcelChapter, WordLesson } from '../utils/formationLogic';

const WORD_RIBBON_TABS: WordLesson['ribbonTab'][] = [
  'Fichier',
  'Accueil',
  'Insertion',
  'Mise en page',
  'Révision',
];

function WordDocumentCanvasPreview({ lesson }: { lesson: WordLesson }) {
  switch (lesson.number) {
    case 5:
      return (
        <div className="space-y-2.5 text-left" dir="ltr">
          <p className="text-base font-extrabold text-[#1E40AF]">
            Fiche Informatique : Les Périphériques
          </p>
          <p className="text-xs text-slate-700 leading-relaxed">
            Le <strong className="font-bold italic text-slate-900">clavier</strong> et la{' '}
            <mark className="bg-amber-200 px-1 rounded-xs font-semibold">souris</mark> sont
            des périphériques d&apos;entrée essentiels.
          </p>
        </div>
      );
    case 6:
      return (
        <div className="space-y-2 text-xs text-slate-700" dir="ltr">
          <p className="text-right font-medium text-slate-600">Fès, le 15 mai 2026</p>
          <p className="text-center font-extrabold text-slate-900 underline">
            DEMANDE DE PARTICIPATION
          </p>
          <p className="text-justify leading-relaxed">
            &nbsp;&nbsp;&nbsp;&nbsp;Madame la Directrice, nous avons le plaisir de présenter
            notre projet informatique annuel réalisé au collège.
          </p>
        </div>
      );
    case 7:
      return (
        <div className="space-y-3 text-xs text-slate-700" dir="ltr">
          <div className="leading-[1.7] bg-blue-50/40 px-2.5 py-1.5 rounded border border-blue-100">
            Paragraphe 1 aéré avec un <strong>interligne de 1,5</strong> pour une lecture fluide
            sans fatigue visuelle.
          </div>
          <div className="text-[10px] font-mono text-blue-700 text-center">
            ↕ Espacement Après : 8 pt
          </div>
          <div className="leading-[1.7] bg-blue-50/40 px-2.5 py-1.5 rounded border border-blue-100">
            Paragraphe 2 séparé proprement sans aucune ligne vide inutile.
          </div>
        </div>
      );
    case 8:
      return (
        <div className="space-y-1.5 text-xs text-slate-800" dir="ltr">
          <p className="font-bold">1. Matériel informatique</p>
          <p className="ps-5 text-slate-600">• Clavier &amp; Souris</p>
          <p className="ps-5 text-slate-600">• Unité centrale &amp; Écran</p>
          <p className="font-bold mt-1">2. Logiciels bureautiques</p>
          <p className="ps-5 text-slate-600">• Microsoft Word &amp; Excel</p>
        </div>
      );
    case 9:
      return (
        <div className="overflow-hidden rounded-lg border border-blue-200 text-[11px]" dir="ltr">
          <div className="grid grid-cols-4 bg-[#1D4ED8] text-white font-bold px-2 py-1">
            <span>Matière</span>
            <span>Jour</span>
            <span>Horaire</span>
            <span>Salle</span>
          </div>
          <div className="grid grid-cols-4 px-2 py-1 bg-white border-t border-blue-100">
            <span className="font-semibold">Informatique</span>
            <span>Lundi</span>
            <span>09h-10h</span>
            <span>S.Info</span>
          </div>
          <div className="grid grid-cols-4 px-2 py-1 bg-blue-50/50 border-t border-blue-100">
            <span className="font-semibold">Maths</span>
            <span>Mardi</span>
            <span>10h-11h</span>
            <span>S.12</span>
          </div>
        </div>
      );
    case 10:
      return (
        <div className="flex items-start gap-3 text-xs text-slate-700" dir="ltr">
          <p className="flex-1 leading-relaxed">
            L&apos;habillage <strong className="text-blue-700">Carré</strong> permet au texte de
            contourner proprement l&apos;illustration placée à droite sans casser le paragraphe.
          </p>
          <div className="w-20 h-16 rounded-lg bg-gradient-to-br from-blue-100 to-sky-200 border-2 border-blue-500 flex flex-col items-center justify-center shrink-0">
            <ImageIcon className="w-5 h-5 text-blue-700" aria-hidden="true" />
            <span className="text-[9px] font-bold text-blue-800 mt-0.5">Habillage Carré</span>
          </div>
        </div>
      );
    case 11:
      return (
        <div className="flex items-center justify-center gap-2 py-2 text-[11px] font-bold" dir="ltr">
          <span className="px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-300 text-blue-900">
            1. Clavier
          </span>
          <span className="text-blue-600">──▶</span>
          <span className="px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-300 text-indigo-900">
            2. Processeur
          </span>
          <span className="text-blue-600">──▶</span>
          <span className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900">
            3. Écran
          </span>
        </div>
      );
    case 13:
      return (
        <div className="border border-dashed border-blue-300 rounded-lg p-2.5 space-y-3 text-xs" dir="ltr">
          <div className="border-b border-dashed border-blue-200 pb-1 text-[10px] text-slate-500 flex justify-between">
            <span>En-tête : Collège Al Amal · 2026</span>
            <span className="text-blue-600 font-semibold">En-tête</span>
          </div>
          <p className="text-slate-700 py-1">Contenu principal du dossier...</p>
          <div className="border-t border-dashed border-blue-200 pt-1 text-[10px] text-slate-500 text-center">
            Pied de page : Page 1 sur 2
          </div>
        </div>
      );
    case 14:
      return (
        <div className="border-4 border-double border-blue-700 rounded-lg p-4 text-center bg-blue-50/30" dir="ltr">
          <p className="text-sm font-extrabold text-blue-900">RAPPORT D&apos;INFORMATIQUE</p>
          <p className="text-[11px] text-slate-600 mt-1">Bordure double · 1ʳᵉ page uniquement</p>
        </div>
      );
    case 15:
      return (
        <div className="space-y-1.5 font-mono text-xs text-slate-800" dir="ltr">
          <div className="flex items-center justify-between border-b border-dotted border-slate-300 pb-0.5">
            <span>Introduction</span>
            <span className="text-slate-400 flex-1 mx-2 overflow-hidden whitespace-nowrap">
              ....................................
            </span>
            <span className="font-bold">1</span>
          </div>
          <div className="flex items-center justify-between border-b border-dotted border-slate-300 pb-0.5">
            <span>Chapitre Word</span>
            <span className="text-slate-400 flex-1 mx-2 overflow-hidden whitespace-nowrap">
              ....................................
            </span>
            <span className="font-bold">4</span>
          </div>
        </div>
      );
    case 16:
      return (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2 text-xs" dir="ltr">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-700">Rechercher et remplacer (Ctrl+H)</span>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
              3 remplacements
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-white border border-slate-200 rounded px-2 py-1">
              Rechercher : <strong>2025</strong>
            </div>
            <div className="bg-white border border-blue-300 rounded px-2 py-1">
              Remplacer : <strong className="text-blue-700">2026</strong>
            </div>
          </div>
        </div>
      );
    case 17:
      return (
        <div className="space-y-2 text-xs" dir="ltr">
          <p className="text-slate-500 line-through">
            Les <span className="underline decoration-wavy decoration-rose-500">éleves</span>{' '}
            <span className="underline decoration-wavy decoration-blue-500">travail</span> bien.
          </p>
          <p className="text-emerald-800 font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>Les élèves travaillent bien. (Révision F7 : 0 faute)</span>
          </p>
        </div>
      );
    case 18:
      return (
        <div className="space-y-1.5 text-xs" dir="ltr">
          <p className="font-extrabold text-blue-900">Table des matières automatique</p>
          <p className="text-slate-700">1. Introduction (Style Titre 1) ................ 1</p>
          <p className="text-slate-600 ps-3">1.1 Présentation (Style Titre 2) ........... 2</p>
        </div>
      );
    case 19:
      return (
        <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs" dir="ltr">
          <div className="flex items-center gap-2">
            <FileDown className="w-5 h-5 text-rose-600 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold text-slate-900">Dossier_Final_Word.pdf</p>
              <p className="text-[10px] text-slate-500">Format PDF verrouillé · Prêt à imprimer</p>
            </div>
          </div>
          <span className="px-2 py-1 rounded bg-blue-600 text-white font-bold text-[10px]">
            Publier
          </span>
        </div>
      );
    default:
      return (
        <div className="space-y-1.5 text-xs text-slate-700" dir="ltr">
          <p className="font-bold text-slate-900">{lesson.visualResultTitle}</p>
          {lesson.visualResultLines.map((line, i) => (
            <p key={i} className="text-slate-600 leading-snug">
              {line}
            </p>
          ))}
        </div>
      );
  }
}

export function WordLessonMockup({ lesson }: { lesson: WordLesson }) {
  return (
    <div
      className="rounded-2xl border border-blue-200 bg-white overflow-hidden shadow-sm"
      aria-label={`Illustration interface Word — ${lesson.title}`}
    >
      {/* Barre de titre Word bleue authentique */}
      <div className="bg-[#185ABD] text-white px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded bg-white/15 font-extrabold flex items-center justify-center shrink-0">
            W
          </span>
          <span className="font-semibold truncate">
            Document_Lecon_{String(lesson.number).padStart(2, '0')}.docx - Word
          </span>
        </div>
        {lesson.shortcut && (
          <span className="hidden sm:inline-block text-[10px] font-mono bg-white/15 px-2 py-0.5 rounded truncate">
            {lesson.shortcut.split('·')[0].trim()}
          </span>
        )}
      </div>

      {/* Onglets du Ruban */}
      <div className="bg-[#F3F6FB] border-b border-slate-200 px-3 pt-1.5 flex items-center gap-1 overflow-x-auto text-[11px]">
        {WORD_RIBBON_TABS.map((tab) => {
          const active = lesson.ribbonTab === tab;
          return (
            <span
              key={tab}
              className={`px-2.5 py-1 rounded-t-md font-semibold whitespace-nowrap ${
                active
                  ? 'bg-white text-[#185ABD] border-t border-x border-slate-200 -mb-px'
                  : 'text-slate-600'
              }`}
            >
              {tab}
            </span>
          );
        })}
      </div>

      {/* Barre d'outils contextuelle du Ruban */}
      <div className="bg-white border-b border-slate-200 px-3 py-2 flex flex-wrap items-center gap-2 text-[11px]">
        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
          <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <Clipboard className="w-3.5 h-3.5" aria-hidden="true" />
        </div>
        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-bold">
          <Bold className="w-3.5 h-3.5" aria-hidden="true" />
          <Italic className="w-3.5 h-3.5" aria-hidden="true" />
          <Underline className="w-3.5 h-3.5" aria-hidden="true" />
        </div>
        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
          <AlignLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <AlignCenter className="w-3.5 h-3.5" aria-hidden="true" />
          <AlignRight className="w-3.5 h-3.5" aria-hidden="true" />
          <AlignJustify className="w-3.5 h-3.5" aria-hidden="true" />
        </div>
        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
          <List className="w-3.5 h-3.5" aria-hidden="true" />
          <ListOrdered className="w-3.5 h-3.5" aria-hidden="true" />
          <Table className="w-3.5 h-3.5" aria-hidden="true" />
          <Shapes className="w-3.5 h-3.5" aria-hidden="true" />
          <Search className="w-3.5 h-3.5" aria-hidden="true" />
          <SpellCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
        </div>
      </div>

      {/* Boutons mis en évidence pour CETTE leçon */}
      <div className="bg-blue-50/70 border-b border-blue-100 px-3 py-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="font-bold text-blue-900">Outils actifs :</span>
        {lesson.activeRibbonControls.map((ctrl) => (
          <span
            key={ctrl}
            className="px-2 py-0.5 rounded-md bg-white border border-blue-200 text-blue-800 font-semibold"
          >
            {ctrl}
          </span>
        ))}
      </div>

      {/* Règle + Zone feuille blanche A4 */}
      <div className="bg-[#EAEEF5] p-3.5 sm:p-4">
        <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
          <div
            className="bg-slate-100 border-b border-slate-200 px-3 py-1 flex items-center justify-between text-[9px] font-mono text-slate-500"
            dir="ltr"
          >
            <span>0</span>
            <span>2</span>
            <span>4</span>
            <span>6</span>
            <span>8</span>
            <span>10</span>
            <span>12</span>
            <span className="text-blue-700 font-bold">14 ⌋</span>
            <span>16 cm</span>
          </div>
          <div className="p-3.5 sm:p-4 min-h-[96px]">
            <WordDocumentCanvasPreview lesson={lesson} />
          </div>
        </div>
      </div>

      {/* Barre d'état Word */}
      <div className="bg-[#185ABD] text-white/95 px-3.5 py-1 text-[10px] flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5">
          <FileText className="w-3 h-3" aria-hidden="true" />
          <span>Page 1 sur 1 · Français (France)</span>
        </span>
        <span>Zoom 100 %</span>
      </div>
    </div>
  );
}

const EXCEL_COL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function ExcelChapterMockup({ chapter }: { chapter: ExcelChapter }) {
  const { exampleTable } = chapter;
  const colCount = exampleTable.headers.length;
  const cols = EXCEL_COL_LETTERS.slice(0, colCount);

  return (
    <div
      className="rounded-2xl border border-emerald-200 bg-white overflow-hidden shadow-sm"
      aria-label={`Illustration interface Excel — ${chapter.title}`}
    >
      {/* Barre de titre Excel verte authentique */}
      <div className="bg-[#107C41] text-white px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded bg-white/15 font-extrabold flex items-center justify-center shrink-0">
            X
          </span>
          <span className="font-semibold truncate">
            Formation_Chapitre_{chapter.number}.xlsx - Excel
          </span>
        </div>
        <span className="text-[10px] bg-white/15 px-2 py-0.5 rounded font-semibold truncate">
          {exampleTable.title}
        </span>
      </div>

      {/* Barre de formule Excel authentique */}
      <div
        className="bg-[#F8FAFC] border-b border-slate-200 px-3 py-1.5 flex items-center gap-2 text-xs"
        dir="ltr"
      >
        <span className="px-2 py-0.5 rounded bg-white border border-slate-300 font-mono font-bold text-slate-800 shrink-0">
          {exampleTable.activeCellRef}
        </span>
        <span className="font-serif italic font-bold text-emerald-700 shrink-0">fx</span>
        <code className="flex-1 px-2.5 py-1 rounded bg-white border border-emerald-300 font-mono text-xs text-emerald-950 font-semibold overflow-x-auto whitespace-nowrap">
          {exampleTable.formulaBarText}
        </code>
      </div>

      {/* Grille Excel réelle avec lettres de colonnes & numéros de lignes */}
      <div className="overflow-x-auto bg-white" dir="ltr">
        <table className="w-full border-collapse text-xs tabular-nums">
          <thead>
            <tr className="bg-slate-100 text-slate-600 font-mono text-[11px]">
              <th className="w-8 border border-slate-200 py-1 text-center bg-slate-200/70" />
              {cols.map((letter) => (
                <th
                  key={letter}
                  className="border border-slate-200 py-1 px-2 text-center font-bold"
                >
                  {letter}
                </th>
              ))}
            </tr>
            <tr className="bg-emerald-700 text-white">
              <td className="border border-emerald-600 bg-slate-100 text-slate-600 font-mono text-center py-1.5 font-bold">
                1
              </td>
              {exampleTable.headers.map((header, idx) => (
                <th
                  key={idx}
                  className="border border-emerald-600 px-2.5 py-2 text-left font-bold whitespace-nowrap"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {exampleTable.rows.map((row, rIdx) => (
              <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                <td className="border border-slate-200 bg-slate-100 text-slate-600 font-mono text-center py-1.5 font-bold">
                  {rIdx + 2}
                </td>
                {row.map((cell, cIdx) => {
                  const isHighlighted =
                    exampleTable.highlightCell?.row === rIdx &&
                    exampleTable.highlightCell?.col === cIdx;
                  return (
                    <td
                      key={cIdx}
                      className={`border px-2.5 py-2 whitespace-nowrap ${
                        isHighlighted
                          ? 'border-2 border-[#107C41] bg-emerald-50 font-extrabold text-emerald-950 relative'
                          : 'border-slate-200 text-slate-800'
                      }`}
                    >
                      <span>{cell === '' ? '—' : cell}</span>
                      {isHighlighted && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-1 -right-1 w-2 h-2 bg-[#107C41] border border-white"
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Résultat calculé en bas de grille */}
      <div className="bg-emerald-50 border-t border-emerald-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-emerald-900">
          Résultat attendu ({exampleTable.activeCellRef}) :{' '}
          <span className="font-extrabold text-emerald-700">{exampleTable.expectedCellOutput}</span>
        </span>
        <span className="text-[11px] font-medium text-emerald-700">Calcul automatique : Prêt</span>
      </div>
    </div>
  );
}
