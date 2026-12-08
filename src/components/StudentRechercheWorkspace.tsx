import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  FileText,
  FileUp,
  PenLine,
  Printer,
  Trash2,
  Upload,
  AlertCircle,
} from 'lucide-react';
import type { Lesson, School, Student, StudentRechercheWork } from '../types';
import {
  canStudentDeleteRechercheWork,
  DEFAULT_RECHERCHE_PROF_NAME,
  filterRecherchesForStudentAndLesson,
  formatShortDate,
  validateRechercheDocxFile,
} from '../utils/robotixLogic';
import {
  downloadStudentRecherchePdf,
  extractDocxTextFromBase64,
} from '../utils/mediaAndPdf';

interface StudentRechercheWorkspaceProps {
  lesson: Lesson;
  student: Student | null;
  school: School | null;
  recherches: StudentRechercheWork[];
  onSaveTextWork: (payload: {
    student: Student;
    codeEcole: string;
    lessonId: string;
    lessonTitre: string;
    contenu: string;
  }) => Promise<string>;
  onUploadDocxWork: (payload: {
    student: Student;
    codeEcole: string;
    lessonId: string;
    lessonTitre: string;
    file: File;
  }) => Promise<StudentRechercheWork>;
  onDeleteWork: (work: StudentRechercheWork, currentStudentId: string) => Promise<void>;
}

type RechercheMode = 'menu' | 'texte' | 'fichier';

export function StudentRechercheWorkspace({
  lesson,
  student,
  school,
  recherches,
  onSaveTextWork,
  onUploadDocxWork,
  onDeleteWork,
}: StudentRechercheWorkspaceProps) {
  const [mode, setMode] = useState<RechercheMode>('menu');
  const [textContent, setTextContent] = useState('');
  const [submittingText, setSubmittingText] = useState(false);
  const [uploadingDocx, setUploadingDocx] = useState(false);
  const [printingId, setPrintingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Réinitialiser proprement à la vue des 2 boutons au changement de leçon
  useEffect(() => {
    setMode('menu');
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [lesson.id]);

  // Hauteur automatique de la zone de texte jusqu'à 380px, puis barres de défilement
  useEffect(() => {
    const el = textareaRef.current;
    if (!el || mode !== 'texte') return;
    el.style.height = 'auto';
    const nextHeight = Math.max(200, Math.min(el.scrollHeight, 380));
    el.style.height = `${nextHeight}px`;
  }, [textContent, mode]);

  const studentDocxWorks = filterRecherchesForStudentAndLesson(
    recherches,
    student?.id,
    lesson.id
  ).filter((item) => item.type === 'docx');

  const schoolName = school?.nomEcole?.trim() || 'Collège Informatique';
  const schoolCode = school?.codeEcole || student?.codeEcole || lesson.codeEcole || '';

  const handleDownloadTypedPdf = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const cleanText = textContent.trim();
    if (!cleanText) {
      setErrorMsg('Tape d’abord ta recherche avant de télécharger le PDF.');
      return;
    }
    if (!student) {
      setErrorMsg('Connecte-toi avec ton compte élève pour enregistrer ta recherche.');
      return;
    }

    setSubmittingText(true);
    try {
      await downloadStudentRecherchePdf({
        schoolName,
        studentNom: student.nom,
        studentPrenom: student.prenom,
        classe: student.classe,
        groupe: student.groupe,
        lessonTitle: lesson.titre,
        profName: DEFAULT_RECHERCHE_PROF_NAME,
        contenu: cleanText,
        date: new Date().toISOString(),
      });

      await onSaveTextWork({
        student,
        codeEcole: schoolCode,
        lessonId: lesson.id,
        lessonTitre: lesson.titre,
        contenu: cleanText,
      });

      setSuccessMsg('PDF téléchargé et recherche enregistrée !');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de générer le PDF ou d’enregistrer la recherche.'
      );
    } finally {
      setSubmittingText(false);
    }
  };

  const handleDocxSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const check = validateRechercheDocxFile(file.name, file.size);
    if (!check.ok) {
      setErrorMsg(check.error);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (!student) {
      setErrorMsg('Connecte-toi avec ton compte élève pour envoyer ton fichier.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploadingDocx(true);
    try {
      await onUploadDocxWork({
        student,
        codeEcole: schoolCode,
        lessonId: lesson.id,
        lessonTitre: lesson.titre,
        file,
      });
      setSuccessMsg(`Fichier « ${file.name} » envoyé avec succès !`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors de l’envoi du fichier DOCX.'
      );
    } finally {
      setUploadingDocx(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePrintDocxPdf = async (work: StudentRechercheWork) => {
    setErrorMsg(null);
    setPrintingId(work.id);
    try {
      let content = (work.contenu || '').trim();
      if (!content && work.fichier_data) {
        content = await extractDocxTextFromBase64(work.fichier_data);
      }

      const studentNom = student?.nom || work.nomEleve.split(' ')[0] || work.nomEleve;
      const studentPrenom =
        student?.prenom || work.nomEleve.split(' ').slice(1).join(' ') || '';

      await downloadStudentRecherchePdf({
        schoolName,
        studentNom,
        studentPrenom,
        classe: work.classe,
        groupe: work.groupe,
        lessonTitle: work.lessonTitre || lesson.titre,
        profName: work.prof || DEFAULT_RECHERCHE_PROF_NAME,
        contenu:
          content ||
          `Document DOCX : ${work.fichierNom || 'recherche.docx'} (aucun texte brut extrait).`,
        date: work.date,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de générer le PDF de ce fichier.'
      );
    } finally {
      setPrintingId(null);
    }
  };

  const handleDeleteDocx = async (work: StudentRechercheWork) => {
    if (!student) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setDeletingId(work.id);
    try {
      await onDeleteWork(work, student.id);
      setSuccessMsg('Fichier supprimé.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible de supprimer ce fichier.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      data-testid="student-recherche-workspace"
      className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6"
    >
      {/* VUE INITIALE : SEULEMENT LES 2 BEAUX BOUTONS CÔTE À CÔTE */}
      {mode === 'menu' && (
        <div className="max-w-2xl mx-auto py-4 space-y-6 text-center">
          <div className="space-y-1.5">
            <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
              Ma recherche · {lesson.titre}
            </h3>
            <p className="text-sm text-slate-600">
              Choisis comment tu veux préparer et envoyer ton travail.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setMode('texte');
              }}
              className="group rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50 hover:border-blue-300 p-6 flex flex-col items-center justify-center gap-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <span
                className="w-12 h-12 rounded-2xl bg-white border border-slate-200 group-hover:border-blue-200 flex items-center justify-center text-blue-600 shadow-2xs"
                aria-hidden="true"
              >
                <PenLine className="w-6 h-6" />
              </span>
              <span className="font-display text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-blue-700 whitespace-nowrap">
                ✍️ Taper la recherche
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setMode('fichier');
              }}
              className="group rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-indigo-50 hover:border-indigo-300 p-6 flex flex-col items-center justify-center gap-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <span
                className="w-12 h-12 rounded-2xl bg-white border border-slate-200 group-hover:border-indigo-200 flex items-center justify-center text-indigo-600 shadow-2xs"
                aria-hidden="true"
              >
                <FileUp className="w-6 h-6" />
              </span>
              <span className="font-display text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-indigo-700 whitespace-nowrap">
                📄 Envoyer un fichier
              </span>
            </button>
          </div>
        </div>
      )}

      {/* MODE 1 : TAPER LA RECHERCHE */}
      {mode === 'texte' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-testid="recherche-back-btn"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setMode('menu');
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>⬅ Retour</span>
            </button>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              ✍️ Taper la recherche
            </h3>
          </div>

          <div className="w-full max-w-full overflow-hidden">
            <label htmlFor={`recherche-textarea-${lesson.id}`} className="sr-only">
              Zone de saisie de la recherche
            </label>
            <textarea
              ref={textareaRef}
              id={`recherche-textarea-${lesson.id}`}
              data-testid="recherche-textarea"
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder="Tapez votre recherche ici..."
              rows={8}
              className="w-full max-w-full min-h-[200px] max-h-[380px] box-border resize-none overflow-x-scroll overflow-y-scroll rounded-2xl border border-slate-300 bg-slate-50/70 p-4 text-[12pt] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-bold text-rose-700 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm font-bold text-emerald-800 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              En-tête inclus sur chaque page : logo école · Prof {DEFAULT_RECHERCHE_PROF_NAME}
            </p>
            <button
              type="button"
              data-testid="recherche-download-pdf-btn"
              disabled={submittingText}
              onClick={handleDownloadTypedPdf}
              className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-extrabold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" aria-hidden="true" />
              <span>{submittingText ? 'Génération du PDF…' : 'Télécharger en PDF'}</span>
            </button>
          </div>
        </div>
      )}

      {/* MODE 2 : ENVOYER UN FICHIER (DOCX UNIQUEMENT) */}
      {mode === 'fichier' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-testid="recherche-back-btn"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setMode('menu');
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>⬅ Retour</span>
            </button>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              📄 Envoyer un fichier (.docx)
            </h3>
          </div>

          <div className="rounded-2xl border border-dashed border-indigo-300 bg-indigo-50/40 p-6 text-center space-y-3">
            <input
              ref={fileInputRef}
              id={`recherche-docx-input-${lesson.id}`}
              data-testid="recherche-docx-input"
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="sr-only"
              disabled={uploadingDocx}
              onChange={(e) => {
                const file = e.target.files?.[0];
                void handleDocxSelected(file);
              }}
            />
            <label
              htmlFor={`recherche-docx-input-${lesson.id}`}
              data-testid="recherche-docx-upload-btn"
              className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                uploadingDocx ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>
                {uploadingDocx ? 'Envoi en cours…' : 'Envoyer votre recherche (DOCX)'}
              </span>
            </label>
            <p className="text-xs text-slate-500">Format accepté uniquement : .docx (max 650 Ko)</p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-bold text-rose-700 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm font-bold text-emerald-800 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {studentDocxWorks.length > 0 && (
            <div className="space-y-3 pt-2">
              {studentDocxWorks.map((work) => {
                const isValidated = work.statut === 'valide';
                const deletePerm = canStudentDeleteRechercheWork(work, student?.id);
                const isPrinting = printingId === work.id;
                const isDeleting = deletingId === work.id;

                return (
                  <div
                    key={work.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
                        <p className="font-bold text-slate-900 text-sm break-all">
                          {work.fichierNom || 'recherche.docx'}
                        </p>
                      </div>
                      <p className="text-xs text-slate-500">
                        {(work.fichier_taille_ko ?? work.fichierTailleKo)
                          ? `${work.fichier_taille_ko ?? work.fichierTailleKo} Ko · `
                          : ''}
                        {formatShortDate(work.date)}
                      </p>
                      {isValidated && (
                        <p className="text-xs font-extrabold text-emerald-700">
                          ✅ Votre fichier validé par votre prof
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isPrinting}
                        onClick={() => void handlePrintDocxPdf(work)}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isPrinting ? 'Préparation…' : 'Imprimer PDF'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!deletePerm.allowed || isDeleting}
                        onClick={() => void handleDeleteDocx(work)}
                        title={deletePerm.allowed ? 'Supprimer ce fichier' : deletePerm.reason}
                        className={`px-4 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          deletePerm.allowed
                            ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                            : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-70'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isDeleting ? 'Suppression…' : 'Supprimer fichier'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
