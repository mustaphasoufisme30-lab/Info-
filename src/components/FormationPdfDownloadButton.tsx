import { useState } from 'react';
import { Check, FileDown, Loader2 } from 'lucide-react';
import type { FormationTrack } from '../types';
import {
  downloadFormationCoursePdf,
  type FormationPdfDocumentSpec,
} from '../utils/formationPdf';

interface FormationPdfDownloadButtonProps {
  track: FormationTrack;
  buildSpec: () => FormationPdfDocumentSpec;
}

const BUTTON_STYLES: Record<FormationTrack, string> = {
  word: 'bg-[#185ABD] hover:bg-[#134696] text-white border-[#185ABD] shadow-xs',
  excel: 'bg-[#107C41] hover:bg-[#0B5E31] text-white border-[#107C41] shadow-xs',
  web: 'bg-[#1E3A8A] hover:bg-[#152B69] text-white border-[#1E3A8A] shadow-xs',
  python: 'bg-[#306998] hover:bg-[#234E73] text-white border-[#306998] shadow-xs',
};

export function FormationPdfDownloadButton({
  track,
  buildSpec,
}: FormationPdfDownloadButtonProps) {
  const [status, setStatus] = useState<'idle' | 'generating' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDownload = async () => {
    if (status === 'generating') return;
    setStatus('generating');
    setErrorMsg(null);
    try {
      const spec = buildSpec();
      await downloadFormationCoursePdf(spec);
      setStatus('done');
      window.setTimeout(() => {
        setStatus((prev) => (prev === 'done' ? 'idle' : prev));
      }, 2400);
    } catch {
      setStatus('error');
      setErrorMsg('Impossible de générer le PDF. Réessayez.');
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        data-testid="formation-download-pdf-btn"
        aria-busy={status === 'generating'}
        disabled={status === 'generating'}
        onClick={() => void handleDownload()}
        className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-all inline-flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-70 ${
          status === 'done'
            ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-xs'
            : BUTTON_STYLES[track]
        }`}
      >
        {status === 'generating' ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        ) : status === 'done' ? (
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span>
          {status === 'generating'
            ? 'Génération du PDF...'
            : status === 'done'
              ? 'PDF téléchargé ✓'
              : '📥 Télécharger le cours en PDF'}
        </span>
      </button>
      {status === 'error' && errorMsg && (
        <span role="alert" className="text-[11px] font-semibold text-rose-700">
          {errorMsg}
        </span>
      )}
    </div>
  );
}
