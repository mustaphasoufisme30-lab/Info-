import { useRef, useState } from 'react';
import {
  Upload,
  FileText,
  Image as ImageIcon,
  FileCheck2,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Check,
  X,
} from 'lucide-react';
import type {
  ExerciseFileNature,
  ExerciseTeacherAppreciation,
  Lesson,
  School,
  Student,
  StudentExerciseSubmission,
} from '../types';
import {
  canStudentDeleteExerciseSubmission,
  filterExerciseSubmissionsForProf,
  filterExerciseSubmissionsForStudent,
  formatShortDate,
  resolveExerciseAppreciation,
  validateProfExerciseReviewInput,
} from '../utils/robotixLogic';
import {
  readExerciseSubmissionFileAsDataUrl,
  triggerExerciseSubmissionDownload,
} from '../utils/mediaAndPdf';
import { useLanguage } from '../context/LanguageContext';
import { formatLevelForLang } from '../utils/i18n';

interface StudentExerciseUploadCardProps {
  lesson: Lesson;
  student: Student | null;
  school: School | null;
  isProfMode: boolean;
  submissions: StudentExerciseSubmission[];
  onSubmitExerciseFile: (payload: {
    student: Student;
    codeEcole: string;
    lessonId: string;
    lessonTitre: string;
    natureFichier: ExerciseFileNature;
    fichier_nom: string;
    fichier_data: string;
    fichier_taille_ko: number;
    commentaireEleve?: string;
  }) => Promise<void>;
  onDeleteExerciseSubmission?: (submissionId: string) => Promise<void>;
  onValidateExerciseSubmission?: (
    submissionId: string,
    statutValidation: 'valide' | 'non_valide',
    options?: {
      appreciationProf?: 'bravo' | 'a_refaire';
      remarqueProf?: string;
    }
  ) => Promise<void>;
  onDeleteOwnExerciseSubmission?: (submission: StudentExerciseSubmission) => Promise<void>;
}

const ACCEPT_BY_NATURE: Record<ExerciseFileNature, string> = {
  word: '.doc,.docx,.odt,.rtf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text',
  image: 'image/*',
  pdf: 'application/pdf,.pdf',
};

function NatureBadge({ nature }: { nature: ExerciseFileNature }) {
  if (nature === 'word') {
    return (
      <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-extrabold inline-flex items-center gap-1">
        <FileText className="w-3 h-3" aria-hidden="true" />
        <span>Word</span>
      </span>
    );
  }
  if (nature === 'image') {
    return (
      <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold inline-flex items-center gap-1">
        <ImageIcon className="w-3 h-3" aria-hidden="true" />
        <span>Image</span>
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-extrabold inline-flex items-center gap-1">
      <FileCheck2 className="w-3 h-3" aria-hidden="true" />
      <span>PDF</span>
    </span>
  );
}

function ValidationBadge({
  submission,
}: {
  submission: Pick<StudentExerciseSubmission, 'statutValidation' | 'appreciationProf'>;
}) {
  const appreciation = resolveExerciseAppreciation(submission);
  if (appreciation === 'bravo') {
    return (
      <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold">
        Bravo ✅
      </span>
    );
  }
  if (appreciation === 'a_refaire') {
    return (
      <span className="px-2 py-0.5 rounded-md bg-orange-50 border border-orange-300 text-orange-800 text-[11px] font-extrabold">
        À refaire 🔁
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
      ⏳ En attente
    </span>
  );
}

export function StudentExerciseUploadCard({
  lesson,
  student,
  school,
  isProfMode,
  submissions,
  onSubmitExerciseFile,
  onDeleteExerciseSubmission,
  onValidateExerciseSubmission,
  onDeleteOwnExerciseSubmission,
}: StudentExerciseUploadCardProps) {
  const { lang, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [natureFichier, setNatureFichier] = useState<ExerciseFileNature>('word');
  const [selectedFile, setSelectedFile] = useState<{
    dataUrl: string;
    fileName: string;
    sizeKb: number;
    nature: ExerciseFileNature;
  } | null>(null);
  const [commentaireEleve, setCommentaireEleve] = useState('');
  const [readingFile, setReadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [validatingId, setValidatingId] = useState<string | null>(null);
  const [appreciationDrafts, setAppreciationDrafts] = useState<
    Record<string, ExerciseTeacherAppreciation>
  >({});
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [ownSubToDelete, setOwnSubToDelete] = useState<StudentExerciseSubmission | null>(null);

  const studentOwnSubmissions = filterExerciseSubmissionsForStudent(
    submissions,
    student?.id,
    lesson.id
  );
  const profReceivedSubmissions = filterExerciseSubmissionsForProf(
    submissions,
    school?.codeEcole,
    'Toutes',
    'Tous',
    lesson.id
  );

  const handleSelectNature = (nextNature: ExerciseFileNature) => {
    setNatureFichier(nextNature);
    setErrorMsg(null);
    setSuccessMsg(null);
    if (selectedFile && selectedFile.nature !== nextNature) {
      setSelectedFile(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!file) return;

    setReadingFile(true);
    try {
      const prepared = await readExerciseSubmissionFileAsDataUrl(file, natureFichier);
      setSelectedFile(prepared);
    } catch (err) {
      setSelectedFile(null);
      setErrorMsg(err instanceof Error ? err.message : 'Impossible de lire le fichier.');
    } finally {
      setReadingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!student) {
      setErrorMsg(t.exEmptyStudentWarning);
      return;
    }
    if (!selectedFile) {
      setErrorMsg('Sélectionne d’abord ton fichier (Word, Image ou PDF) avant de cliquer sur Envoyer.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitExerciseFile({
        student,
        codeEcole: student.codeEcole || school?.codeEcole || lesson.codeEcole || '',
        lessonId: lesson.id,
        lessonTitre: lesson.titre,
        natureFichier: selectedFile.nature,
        fichier_nom: selectedFile.fileName,
        fichier_data: selectedFile.dataUrl,
        fichier_taille_ko: selectedFile.sizeKb,
        commentaireEleve: commentaireEleve.trim(),
      });
      setSelectedFile(null);
      setCommentaireEleve('');
      setSuccessMsg(t.exSuccessMsg);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Impossible d'envoyer ton exercice pour le moment."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubmission = async (id: string) => {
    if (!onDeleteExerciseSubmission) return;
    setDeletingId(id);
    try {
      await onDeleteExerciseSubmission(id);
    } finally {
      setDeletingId(null);
    }
  };

  const handleValidateSubmission = async (
    sub: StudentExerciseSubmission,
    selectedAppreciation: ExerciseTeacherAppreciation,
    remarqueProf: string
  ) => {
    if (!onValidateExerciseSubmission) return;
    const checked = validateProfExerciseReviewInput({
      appreciation: selectedAppreciation,
      remarqueProf,
    });
    if (!checked.ok) {
      setValidationErrors((prev) => ({ ...prev, [sub.id]: checked.error }));
      return;
    }
    setValidationErrors((prev) => {
      const next = { ...prev };
      delete next[sub.id];
      return next;
    });
    setValidatingId(sub.id);
    try {
      await onValidateExerciseSubmission(sub.id, checked.statutValidation, {
        appreciationProf: checked.appreciationProf,
        remarqueProf: checked.remarqueProf,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de mettre à jour la validation.'
      );
    } finally {
      setValidatingId(null);
    }
  };

  const handleConfirmDeleteOwnSubmission = async () => {
    if (!ownSubToDelete || !onDeleteOwnExerciseSubmission) return;
    setDeletingId(ownSubToDelete.id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await onDeleteOwnExerciseSubmission(ownSubToDelete);
      setOwnSubToDelete(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de supprimer ce fichier.'
      );
      setOwnSubToDelete(null);
    } finally {
      setDeletingId(null);
    }
  };

  if (isProfMode) {
    return (
      <section
        aria-label={t.exProfReceivedTitle}
        className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              {t.exProfReceivedTitle} ({profReceivedSubmissions.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Fichiers Word, Image et PDF envoyés par les élèves pour cette leçon.
            </p>
          </div>
        </div>

        {profReceivedSubmissions.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center text-sm text-slate-500">
            Aucun fichier d&apos;exercice envoyé par les élèves pour cette leçon pour le moment.
          </div>
        ) : (
          <div className="space-y-3">
            {profReceivedSubmissions.map((sub) => {
              const savedAppreciation = resolveExerciseAppreciation(sub);
              const selectedAppreciation: ExerciseTeacherAppreciation =
                sub.id in appreciationDrafts ? appreciationDrafts[sub.id] : savedAppreciation ?? '';
              const draftRemark =
                sub.id in remarkDrafts ? remarkDrafts[sub.id] : sub.remarqueProf ?? '';
              const rowErr = validationErrors[sub.id] || '';
              return (
                <div
                  key={sub.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <NatureBadge nature={sub.natureFichier} />
                        <ValidationBadge submission={sub} />
                        <span className="font-bold text-slate-900 text-sm">
                          {sub.elevePrenom} {sub.eleveNom}
                        </span>
                        <span className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                          {formatLevelForLang(sub.classe, lang)} · {sub.groupe}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 font-mono break-all">
                        {sub.fichier_nom} · {sub.fichier_taille_ko} Ko · {formatShortDate(sub.dateEnvoi)}
                      </p>
                      {sub.commentaireEleve && (
                        <p className="text-xs text-slate-700 bg-white border border-slate-200 rounded-xl px-3 py-1.5 inline-block">
                          💬 {sub.commentaireEleve}
                        </p>
                      )}
                      {sub.remarqueProf?.trim() && (
                        <p className="text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl px-3 py-1.5 inline-block">
                          📝 Remarque prof : {sub.remarqueProf}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onValidateExerciseSubmission && (
                        <>
                          <button
                            type="button"
                            disabled={validatingId === sub.id}
                            aria-pressed={selectedAppreciation === 'bravo'}
                            onClick={() => {
                              setAppreciationDrafts((prev) => ({ ...prev, [sub.id]: 'bravo' }));
                              setValidationErrors((prev) => {
                                const next = { ...prev };
                                delete next[sub.id];
                                return next;
                              });
                            }}
                            className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 transition-all whitespace-nowrap border ${
                              selectedAppreciation === 'bravo'
                                ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-200'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                            }`}
                          >
                            <span>Bravo ✅</span>
                          </button>
                          <button
                            type="button"
                            disabled={validatingId === sub.id}
                            aria-pressed={selectedAppreciation === 'a_refaire'}
                            onClick={() => {
                              setAppreciationDrafts((prev) => ({ ...prev, [sub.id]: 'a_refaire' }));
                              setValidationErrors((prev) => {
                                const next = { ...prev };
                                delete next[sub.id];
                                return next;
                              });
                            }}
                            className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 transition-all whitespace-nowrap border ${
                              selectedAppreciation === 'a_refaire'
                                ? 'bg-orange-600 text-white border-orange-600 ring-2 ring-orange-200'
                                : 'bg-orange-50 hover:bg-orange-100 text-orange-800 border-orange-300'
                            }`}
                          >
                            <span>À refaire 🔁</span>
                          </button>
                          <button
                            type="button"
                            disabled={validatingId === sub.id}
                            onClick={() =>
                              void handleValidateSubmission(sub, selectedAppreciation, draftRemark)
                            }
                            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 transition-colors whitespace-nowrap border ${
                              selectedAppreciation === 'bravo'
                                ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
                                : selectedAppreciation === 'a_refaire'
                                  ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600'
                                  : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{validatingId === sub.id ? 'Enregistrement…' : 'Valider'}</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          triggerExerciseSubmissionDownload(sub.fichier_data, sub.fichier_nom)
                        }
                        className="px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.exDownloadFileBtn}</span>
                      </button>
                      {onDeleteExerciseSubmission && (
                        <button
                          type="button"
                          disabled={deletingId === sub.id}
                          onClick={() => handleDeleteSubmission(sub.id)}
                          className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-60 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.lessonsDeleteBtn}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {onValidateExerciseSubmission && (
                    <div className="pt-2 border-t border-slate-200/80 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <label
                          htmlFor={`lesson-ex-remark-${sub.id}`}
                          className="text-[11px] font-extrabold text-slate-700 shrink-0"
                        >
                          Remarque du professeur :
                        </label>
                        <input
                          id={`lesson-ex-remark-${sub.id}`}
                          type="text"
                          maxLength={600}
                          value={draftRemark}
                          onChange={(e) =>
                            setRemarkDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          placeholder="Ex : Très bon travail ! / À refaire : vérifie la mise en forme."
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white focus:border-blue-500 outline-none text-xs text-slate-900"
                        />
                      </div>
                      {rowErr && (
                        <p
                          role="alert"
                          className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5"
                        >
                          ⚠️ {rowErr}
                        </p>
                      )}
                    </div>
                  )}

                  {sub.natureFichier === 'image' && sub.fichier_data.startsWith('data:image/') && (
                    <img
                      src={sub.fichier_data}
                      alt={`${sub.elevePrenom} ${sub.eleveNom} - ${sub.fichier_nom}`}
                      className="max-h-56 rounded-xl border border-slate-200 bg-white object-contain"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      data-testid="student-exercise-upload-card"
      aria-label={t.exSubmitSectionTitle}
      className="bg-white rounded-3xl border border-blue-200 p-6 sm:p-7 space-y-5 shadow-xs"
    >
      <div>
        <h3 className="font-display text-xl font-extrabold text-slate-900">
          {t.exSubmitSectionTitle}
        </h3>
        <p className="text-sm text-slate-600 mt-1">{t.exSubmitSectionSub}</p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-sm font-semibold text-rose-700 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm font-bold text-emerald-800 flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Choix obligatoire de la nature de fichier : Word / Image / PDF */}
        <div className="space-y-2">
          <span className="block text-xs font-extrabold text-slate-700 uppercase tracking-wide">
            {t.exFileNatureLabel}
          </span>
          <div
            role="group"
            aria-label={t.exFileNatureLabel}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            <button
              type="button"
              aria-pressed={natureFichier === 'word'}
              onClick={() => handleSelectNature('word')}
              className={`px-4 py-3 rounded-2xl border-2 text-start transition-all flex items-center gap-3 ${
                natureFichier === 'word'
                  ? 'border-blue-600 bg-blue-50 text-blue-900 shadow-xs'
                  : 'border-slate-200 bg-slate-50/70 hover:border-blue-300 text-slate-700'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold leading-tight">{t.exNatureWord}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">.doc, .docx, .odt</p>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={natureFichier === 'image'}
              onClick={() => handleSelectNature('image')}
              className={`px-4 py-3 rounded-2xl border-2 text-start transition-all flex items-center gap-3 ${
                natureFichier === 'image'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-xs'
                  : 'border-slate-200 bg-slate-50/70 hover:border-emerald-300 text-slate-700'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <ImageIcon className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold leading-tight">{t.exNatureImage}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">JPG, PNG, WebP</p>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={natureFichier === 'pdf'}
              onClick={() => handleSelectNature('pdf')}
              className={`px-4 py-3 rounded-2xl border-2 text-start transition-all flex items-center gap-3 ${
                natureFichier === 'pdf'
                  ? 'border-rose-600 bg-rose-50 text-rose-900 shadow-xs'
                  : 'border-slate-200 bg-slate-50/70 hover:border-rose-300 text-slate-700'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <FileCheck2 className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold leading-tight">{t.exNaturePdf}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">.pdf (≤ 650 Ko)</p>
              </div>
            </button>
          </div>
        </div>

        {/* Sélecteur de fichier adapté à la nature sélectionnée */}
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <NatureBadge nature={natureFichier} />
            <div className="min-w-0">
              {selectedFile ? (
                <p className="text-sm font-bold text-slate-900 truncate">
                  {selectedFile.fileName}{' '}
                  <span className="text-xs font-mono text-slate-500">({selectedFile.sizeKb} Ko)</span>
                </p>
              ) : (
                <p className="text-xs sm:text-sm font-medium text-slate-500">
                  {t.exNoFileChosen}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {selectedFile && (
              <button
                type="button"
                aria-label="Retirer le fichier sélectionné"
                onClick={() => setSelectedFile(null)}
                className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <label className="px-4 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-300 hover:border-blue-400 text-slate-800 text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center gap-2 transition-colors whitespace-nowrap">
              <Upload className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>{readingFile ? 'Lecture…' : t.exChooseFileBtn}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT_BY_NATURE[natureFichier]}
                disabled={readingFile || submitting}
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1 min-w-0">
            <label
              htmlFor={`ex-note-${lesson.id}`}
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              {t.exOptionalNoteLabel}
            </label>
            <input
              id={`ex-note-${lesson.id}`}
              type="text"
              value={commentaireEleve}
              onChange={(e) => setCommentaireEleve(e.target.value)}
              placeholder={t.exOptionalNotePlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm text-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || readingFile}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shadow-sm shrink-0"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? t.exSendingBtn : t.exSubmitBtn}</span>
          </button>
        </div>
      </form>

      {/* Liste des fichiers déjà envoyés par cet élève pour cette leçon */}
      {student && studentOwnSubmissions.length > 0 && (
        <div className="pt-4 border-t border-slate-200 space-y-2.5">
          <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">
            {t.exSentListTitle} ({studentOwnSubmissions.length})
          </h4>
          <div className="space-y-2">
            {studentOwnSubmissions.map((sub) => {
              const delCheck = canStudentDeleteExerciseSubmission(sub, student.id);
              const isAlreadyValidated = sub.statutValidation === 'valide';
              return (
                <div
                  key={sub.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <NatureBadge nature={sub.natureFichier} />
                      <ValidationBadge submission={sub} />
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {sub.fichier_nom}
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        ({sub.fichier_taille_ko} Ko)
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {formatShortDate(sub.dateEnvoi)}
                      {sub.commentaireEleve ? ` · ${sub.commentaireEleve}` : ''}
                    </p>
                    {sub.remarqueProf?.trim() && (
                      <p className="text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl px-3 py-1.5 mt-1">
                        📝 Remarque du professeur : {sub.remarqueProf}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        triggerExerciseSubmissionDownload(sub.fichier_data, sub.fichier_nom)
                      }
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 text-blue-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.exDownloadFileBtn}</span>
                    </button>

                    {onDeleteOwnExerciseSubmission &&
                      (isAlreadyValidated ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                            Déjà corrigé par le prof
                          </span>
                          <button
                            type="button"
                            disabled
                            title="Déjà corrigé par le prof"
                            className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-400 text-xs font-bold inline-flex items-center gap-1 cursor-not-allowed whitespace-nowrap"
                          >
                            <span>🗑️ Supprimer</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!delCheck.allowed || deletingId === sub.id}
                          onClick={() => setOwnSubToDelete(sub)}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <span>🗑️ Supprimer</span>
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal confirmation suppression fichier par l'élève */}
      {ownSubToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-own-exercise-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3
              id="confirm-delete-own-exercise-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Tu veux vraiment supprimer ce fichier ?
            </h3>
            <p className="text-sm text-slate-600">
              Le fichier <strong>{ownSubToDelete.fichier_nom}</strong> sera supprimé de tes
              exercices envoyés.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingId === ownSubToDelete.id}
                onClick={() => setOwnSubToDelete(null)}
                className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold"
              >
                Non
              </button>
              <button
                type="button"
                disabled={deletingId === ownSubToDelete.id}
                onClick={handleConfirmDeleteOwnSubmission}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {deletingId === ownSubToDelete.id ? 'Suppression…' : 'Oui'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
