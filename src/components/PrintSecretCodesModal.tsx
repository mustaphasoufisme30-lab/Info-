import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, Scissors, ShieldCheck, X } from 'lucide-react';
import type { Student } from '../types';
import { formatProfStudentNames } from '../utils/robotixLogic';

interface PrintSecretCodesModalProps {
  students: Student[];
  filteredStudents: Student[];
  schoolName?: string;
  onClose: () => void;
}

export function PrintSecretCodesModal({
  students,
  filteredStudents,
  schoolName,
  onClose,
}: PrintSecretCodesModalProps) {
  const [scope, setScope] = useState<'filtered' | 'all'>(
    filteredStudents.length > 0 && filteredStudents.length < students.length ? 'filtered' : 'all'
  );

  // Mark <body> while modal is open so @media print hides #root (dashboard, headers, nav)
  useEffect(() => {
    document.body.classList.add('printing-secret-codes');
    return () => {
      document.body.classList.remove('printing-secret-codes');
    };
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const visibleStudents = useMemo(() => {
    const list = scope === 'filtered' ? filteredStudents : students;
    return [...list].sort((a, b) => {
      const c = a.classe.localeCompare(b.classe);
      if (c !== 0) return c;
      const g = (a.groupe || '').localeCompare(b.groupe || '');
      if (g !== 0) return g;
      return `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`);
    });
  }, [scope, filteredStudents, students]);

  const missingCodesCount = useMemo(
    () => visibleStudents.filter((s) => !s.codeEleve || !s.codeEleve.trim()).length,
    [visibleStudents]
  );

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      document.body.classList.add('printing-secret-codes');
      window.setTimeout(() => window.print(), 50);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      id="print-secret-codes-portal"
      className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 print:static print:inset-auto print:bg-white print:p-0 print:block"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="print-codes-title"
        data-testid="print-secret-codes-modal"
        className="w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] print:max-w-none print:max-h-none print:rounded-none print:shadow-none print:border-0 print:block"
      >
        {/* Screen-only toolbar */}
        <div className="print:hidden bg-gradient-to-r from-[#0979F3] to-[#005DD6] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Printer className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="print-codes-title" className="font-display text-lg font-extrabold truncate">
                Imprimer les codes secrets
              </h2>
              <p className="text-xs text-blue-100 truncate">
                Format à découper · Un billet individuel par élève · Réservé au professeur
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {filteredStudents.length > 0 && filteredStudents.length < students.length && (
              <div className="inline-flex rounded-xl bg-white/15 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setScope('filtered')}
                  className={`px-3 py-1 rounded-lg transition-colors whitespace-nowrap ${
                    scope === 'filtered' ? 'bg-white text-blue-700' : 'text-white hover:bg-white/10'
                  }`}
                >
                  Filtre ({filteredStudents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-3 py-1 rounded-lg transition-colors whitespace-nowrap ${
                    scope === 'all' ? 'bg-white text-blue-700' : 'text-white hover:bg-white/10'
                  }`}
                >
                  Tous ({students.length})
                </button>
              </div>
            )}

            <button
              type="button"
              data-testid="print-codes-trigger-btn"
              onClick={handlePrint}
              disabled={visibleStudents.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-blue-700 hover:bg-blue-50 disabled:opacity-50 text-sm font-extrabold transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Imprimer</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la fenêtre d’impression"
              className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Security info bar (screen only) */}
        <div className="print:hidden px-5 py-2.5 bg-blue-50 border-b border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
            Codes lus directement depuis la collection students (CodeEleve / codeEleve) — ne distribue chaque papier découpé qu&apos;à l&apos;élève concerné.
          </span>
          {missingCodesCount > 0 && (
            <span className="font-bold text-amber-800">
              {missingCodesCount} élève(s) sans code : clique sur « Générer le code » dans la liste.
            </span>
          )}
        </div>

        {/* Cut-out printable slips grid */}
        <div className="p-5 overflow-y-auto bg-slate-50 print:bg-white print:p-0 print:overflow-visible">
          <div className="hidden print:block mb-3 pb-2 border-b border-slate-300 text-center">
            <p className="text-sm font-extrabold text-slate-900">
              {schoolName || 'Informatique Collège'} — Codes secrets élèves ({visibleStudents.length})
            </p>
            <p className="text-[11px] text-slate-600">
              Découper sur les pointillés et remettre un billet par élève.
            </p>
          </div>

          {visibleStudents.length === 0 ? (
            <p className="text-center text-sm text-slate-500 py-10">
              Aucun élève à afficher pour cette sélection.
            </p>
          ) : (
            <div
              id="print-secret-codes-grid"
              className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-3.5 print:gap-2.5"
            >
              {visibleStudents.map((st) => {
                const { frenchFullName } = formatProfStudentNames(st);
                return (
                  <article
                    key={st.id}
                    data-testid="print-secret-code-slip"
                    className="print-code-slip relative bg-white rounded-xl border-2 border-dashed border-slate-400 px-4 py-3.5 break-inside-avoid print:rounded-none print:border-slate-700"
                  >
                    <Scissors
                      className="w-3.5 h-3.5 text-slate-400 absolute -top-2 right-3 bg-white px-0.5 print:text-slate-600"
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                      <div className="min-w-0">
                        <p className="font-extrabold text-slate-900 truncate print:whitespace-normal print:overflow-visible">
                          {frenchFullName}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-600">
                          {st.classe} · {st.groupe}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                          Code secret
                        </p>
                        <p className="font-mono text-sm sm:text-base font-extrabold text-slate-900 tracking-wider bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg print:bg-transparent print:border-slate-400">
                          {st.codeEleve || 'À GÉNÉRER'}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
