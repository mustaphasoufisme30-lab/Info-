import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { jsPDF } from 'jspdf';
import { WORD_LESSONS } from '../data/wordFormationData';
import { EXCEL_CHAPTERS } from '../data/excelFormationData';
import { HTML_CHAPTERS } from '../data/htmlFormationData';
import { PYTHON_CHAPTERS } from '../data/pythonChaptersData';
import {
  buildFormationCoursePdfDoc,
  buildFormationPdfFilename,
  computeHeaderTitleLayout,
  containsArabicText,
  excelChapterToPdfSpec,
  OFFICIAL_PROF_NAME,
  pythonChapterToPdfSpec,
  sanitizePdfCodeLine,
  sanitizePdfWinAnsi,
  webChapterToPdfSpec,
  wordLessonToPdfSpec,
} from './formationPdf';
import type { PdfLogoAsset } from './mediaAndPdf';

function loadDiskSchoolLogo(): PdfLogoAsset {
  const logoPath = path.resolve(process.cwd(), 'public/logo-ecole.png');
  assert.equal(fs.existsSync(logoPath), true, 'public/logo-ecole.png must exist');
  const rawBase64 = fs.readFileSync(logoPath).toString('base64');
  return {
    dataUrl: `data:image/jpeg;base64,${rawBase64}`,
    naturalWidth: 496,
    naturalHeight: 111,
    format: 'JPEG',
  };
}

function getPageStreamText(doc: jsPDF, pageNum: number): string {
  const pages = (doc as unknown as { internal: { pages: Record<number, string[]> } }).internal.pages;
  const pageStream = pages[pageNum] || [];
  return pageStream.join('\n');
}

function extractPdfAsciiStrings(stream: string): string {
  // jsPDF emits text literals either inside (...) Tj or <hex> Tj depending on character encoding
  const parenMatches = [...stream.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g)].map((m) =>
    m[1].replace(/\\([()\\])/g, '$1')
  );
  return parenMatches.join(' ');
}

test('buildFormationPdfFilename generates dynamic, safe filenames from chapter titles', () => {
  assert.equal(
    buildFormationPdfFilename('Introduction au HTML', 'web', 1),
    'HTML_Chapitre_1_Introduction_au_HTML.pdf'
  );
  assert.equal(
    buildFormationPdfFilename('Présentation de Microsoft Word et découverte de l’interface', 'word', 1),
    'Word_Chapitre_1_Presentation_de_Microsoft_Word_et_decouverte_de_l_interface.pdf'
  );
  assert.equal(
    buildFormationPdfFilename('Fonctions SI & RECHERCHEV / RECHERCHEX', 'excel', 5),
    'Excel_Chapitre_5_Fonctions_SI_RECHERCHEV_RECHERCHEX.pdf'
  );
  assert.equal(
    buildFormationPdfFilename('Boucles for et while en Python', 'python', 5),
    'Python_Chapitre_5_Boucles_for_et_while_en_Python.pdf'
  );
});

test('sanitizePdfWinAnsi preserves French accents and sanitizePdfCodeLine preserves indentation', () => {
  const prose = sanitizePdfWinAnsi('Création d’un tableau : étapes → résultat ✓ (œ, à, ç, é, è)');
  assert.ok(prose.includes('Création'));
  assert.ok(prose.includes('->'));
  assert.ok(prose.includes('[OK]'));
  assert.ok(prose.includes('œ'));

  const pyLine = sanitizePdfCodeLine('    if note >= 10:  # vérifie → admis');
  assert.ok(pyLine.startsWith('    if note >= 10:'), 'Must keep exact 4-space indentation');
  assert.ok(pyLine.includes('-> admis'));
});

test('containsArabicText detects Arabic script accurately', () => {
  assert.equal(containsArabicText('المعلوميات الإعدادي'), true);
  assert.equal(containsArabicText('Chapitre 1 : Introduction au HTML'), false);
});

test('computeHeaderTitleLayout scales down long titles cleanly without overflowing', () => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const measure = (txt: string, sizePt: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(sizePt);
    return doc.getTextWidth(txt);
  };

  const shortLayout = computeHeaderTitleLayout('Chapitre 1 : Introduction au HTML', measure, 88);
  assert.equal(shortLayout.fontSizePt, 11.5);
  assert.equal(shortLayout.lines.length, 1);

  const longLayout = computeHeaderTitleLayout(
    "19. Enregistrement avancé, révision orthographique complète et exportation d'un dossier professionnel en PDF",
    measure,
    88
  );
  assert.ok(longLayout.fontSizePt <= 9.5);
  assert.ok(longLayout.lines.length <= 2);
  for (const line of longLayout.lines) {
    assert.ok(measure(line, longLayout.fontSizePt) <= 88.5, `Line exceeded max width: ${line}`);
  }
});

test('PDF specs preserve 100% of chapters across Word (20), Excel (9), HTML (13), and Python (14)', () => {
  assert.equal(WORD_LESSONS.length, 20);
  assert.equal(EXCEL_CHAPTERS.length, 9);
  assert.equal(HTML_CHAPTERS.length, 13);
  assert.equal(PYTHON_CHAPTERS.length, 14);

  const logo = loadDiskSchoolLogo();

  // Check every single chapter compiles into a valid multi-page A4 PDF with official header + footer on EVERY page
  const allSpecs = [
    ...WORD_LESSONS.map((l) => wordLessonToPdfSpec(l)),
    ...EXCEL_CHAPTERS.map((c) => excelChapterToPdfSpec(c)),
    ...HTML_CHAPTERS.map((c) => webChapterToPdfSpec(c)),
    ...PYTHON_CHAPTERS.map((c) => pythonChapterToPdfSpec(c)),
  ];

  assert.equal(allSpecs.length, 56);

  for (const spec of allSpecs) {
    const doc = buildFormationCoursePdfDoc(spec, logo);
    const totalPages = doc.getNumberOfPages();
    assert.ok(totalPages >= 2, `${spec.suggestedFilename} should span at least 2 structured A4 pages`);
    assert.ok(totalPages <= 8, `${spec.suggestedFilename} unexpectedly long (${totalPages} pages)`);

    // Check A4 Portrait dimensions (210 x 297 mm)
    assert.ok(Math.abs(doc.internal.pageSize.getWidth() - 210) < 0.5);
    assert.ok(Math.abs(doc.internal.pageSize.getHeight() - 297) < 0.5);

    // Every page must contain the official prof name, header logo/title, and Page X / Y footer, with NO blank page
    for (let p = 1; p <= totalPages; p++) {
      const stream = getPageStreamText(doc, p);
      const asciiText = extractPdfAsciiStrings(stream);
      const profOccurrences = asciiText.split(OFFICIAL_PROF_NAME).length - 1;
      assert.ok(
        profOccurrences >= 2,
        `Page ${p} of ${spec.suggestedFilename} must contain "${OFFICIAL_PROF_NAME}" in BOTH header and footer (found ${profOccurrences})`
      );
      assert.ok(
        asciiText.includes(`Page ${p} / ${totalPages}`),
        `Page ${p} of ${spec.suggestedFilename} must contain footer "Page ${p} / ${totalPages}"`
      );
      assert.ok(
        stream.length > 500,
        `Page ${p} of ${spec.suggestedFilename} must not be blank (stream length ${stream.length})`
      );
    }

    const rawPdf = doc.output();
    assert.ok(rawPdf.startsWith('%PDF-'));
    assert.ok(rawPdf.includes('/Subtype /Image'), `${spec.suggestedFilename} must embed school logo`);
  }
});

test('Generated PDFs preserve tables, indented HTML/Python code, and corrected exercises completely', () => {
  const logo = loadDiskSchoolLogo();

  // Test Word Lesson 9 (contains Table + Mockup + Exercise)
  const word9 = buildFormationCoursePdfDoc(wordLessonToPdfSpec(WORD_LESSONS[8]), logo);
  const word9Pages = Array.from({ length: word9.getNumberOfPages() }, (_, i) =>
    extractPdfAsciiStrings(getPageStreamText(word9, i + 1))
  ).join('\n');
  assert.ok(word9Pages.includes(WORD_LESSONS[8].title.slice(0, 20)));
  assert.ok(word9Pages.includes(WORD_LESSONS[8].exercise.title.slice(0, 20)));

  // Test Excel Chapter 3 (SI formula & student grades table)
  const excel3Spec = excelChapterToPdfSpec(EXCEL_CHAPTERS[2]);
  const excel3 = buildFormationCoursePdfDoc(excel3Spec, logo);
  const excel3Pages = Array.from({ length: excel3.getNumberOfPages() }, (_, i) =>
    extractPdfAsciiStrings(getPageStreamText(excel3, i + 1))
  ).join('\n');
  assert.ok(excel3Pages.includes('SI('));
  assert.ok(excel3Pages.includes(EXCEL_CHAPTERS[2].exampleTable.headers[0]));

  // Test Excel Chapter 5 (RECHERCHEV / RECHERCHEX lookup table)
  const excel5Spec = excelChapterToPdfSpec(EXCEL_CHAPTERS[4]);
  const excel5 = buildFormationCoursePdfDoc(excel5Spec, logo);
  const excel5Pages = Array.from({ length: excel5.getNumberOfPages() }, (_, i) =>
    extractPdfAsciiStrings(getPageStreamText(excel5, i + 1))
  ).join('\n');
  assert.ok(excel5Pages.includes('RECHERCHEV('));
  assert.ok(excel5Pages.includes(EXCEL_CHAPTERS[4].exampleTable.headers[0]));

  // Test HTML Chapter 13 (longer HTML5 semantic chapter with code & multiple exercises)
  const html13Spec = webChapterToPdfSpec(HTML_CHAPTERS[12]);
  const html13 = buildFormationCoursePdfDoc(html13Spec, logo);
  const html13Pages = Array.from({ length: html13.getNumberOfPages() }, (_, i) =>
    extractPdfAsciiStrings(getPageStreamText(html13, i + 1))
  ).join('\n');
  assert.ok(html13Pages.includes('<!DOCTYPE html>'));
  assert.ok(html13Pages.includes('Correction HTML'));

  // Test Python Chapter 7 (Loops with indentation)
  const py7Spec = pythonChapterToPdfSpec(PYTHON_CHAPTERS[6]);
  const py7 = buildFormationCoursePdfDoc(py7Spec, logo);
  const py7Pages = Array.from({ length: py7.getNumberOfPages() }, (_, i) =>
    extractPdfAsciiStrings(getPageStreamText(py7, i + 1))
  ).join('\n');
  assert.ok(py7Pages.includes('Correction Python'));
  assert.ok(py7Pages.includes('Explication ligne par ligne'));
});
