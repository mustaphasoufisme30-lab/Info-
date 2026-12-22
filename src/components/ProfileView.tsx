import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  ImagePlus,
  Lock,
  LogOut,
  Pencil,
  Save,
  Terminal,
  X,
} from 'lucide-react';
import type {
  Atelier,
  AvatarKey,
  FormationTrack,
  GameResultRecord,
  Lesson,
  Result,
  ScratchProject,
  Student,
  StudentExerciseSubmission,
} from '../types';
import {
  AVATARS,
  BADGE_CATALOG,
  evaluateStudentBadges,
  filterValidatedExercisesForStudent,
  formatShortDate,
  getRobotixLevel,
  resolveExerciseAppreciation,
  validateAvatarOrPhotoSelection,
} from '../utils/robotixLogic';
import {
  computeOverallPythonSummary,
  computeTrackStats,
  type FormationProgressMap,
} from '../utils/formationLogic';
import {
  XP_ACTIVITY_LABELS,
  computeOfficialXpBreakdown,
} from '../utils/xpLogic';
import { EXCEL_CHAPTERS } from '../data/excelFormationData';
import { HTML_CHAPTERS } from '../data/htmlFormationData';
import { PYTHON_CHAPTERS } from '../data/pythonChaptersData';
import { PYTHON_CHALLENGES, PYTHON_PRACTICE_EXERCISES } from '../data/pythonPracticeData';
import { WORD_LESSONS } from '../data/wordFormationData';
import { compressImageToBase64, triggerExerciseSubmissionDownload } from '../utils/mediaAndPdf';
import { useLanguage } from '../context/LanguageContext';
import {
  formatLevelForLang,
  getTranslatedLessonTitle,
  translateRobotixLevelName,
} from '../utils/i18n';
import { StudentAvatar } from './StudentAvatar';
import { GameRewardsPanel } from './GameRewardsPanel';
import { formatEleveWelcome, loadEleveFromLocalStorage } from '../utils/studentAuthLogic';

interface ProfileViewProps {
  student: Student | null;
  results: Result[];
  lessons: Lesson[];
  ateliers?: Atelier[];
  scratchProjects?: ScratchProject[];
  exerciseSubmissions?: StudentExerciseSubmission[];
  gameResults?: GameResultRecord[];
  formationProgress?: FormationProgressMap;
  onOpenFormation?: (track: FormationTrack) => void;
  onOpenGames?: () => void;
  onUpdateAppearance?: (studentId: string, avatar: AvatarKey, photoUrl: string) => Promise<void>;
  onSwitchStudent: () => void;
}

const LEVELS_GUIDE = [
  { label: 'Apprenti', range: '0 - 50 pts', emoji: '🌱' },
  { label: 'Explorateur', range: '51 - 150 pts', emoji: '⚡' },
  { label: 'Super Explorateur', range: '151 - 300 pts', emoji: '🚀' },
  { label: 'Maître Informaticien', range: '300+ pts', emoji: '👑' },
];

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return true;
  } catch {
    return false;
  }
}

export function ProfileView({
  student,
  results,
  lessons,
  ateliers = [],
  scratchProjects = [],
  exerciseSubmissions = [],
  gameResults = [],
  formationProgress,
  onOpenFormation,
  onOpenGames,
  onUpdateAppearance,
  onSwitchStudent,
}: ProfileViewProps) {
  const { lang, t } = useLanguage();
  const [copiedCode, setCopiedCode] = useState(false);
  const [editingAppearance, setEditingAppearance] = useState(false);
  const [appearanceMode, setAppearanceMode] = useState<'avatar' | 'photo'>(
    student?.photo_URL ? 'photo' : 'avatar'
  );
  const [draftAvatar, setDraftAvatar] = useState<AvatarKey>(student?.avatar ?? 'fille');
  const [draftPhotoUrl, setDraftPhotoUrl] = useState(student?.photo_URL ?? '');
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [savingAppearance, setSavingAppearance] = useState(false);
  const [appearanceMsg, setAppearanceMsg] = useState<string | null>(null);
  const [appearanceError, setAppearanceError] = useState<string | null>(null);

  if (!student) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
        <div className="text-5xl mb-3">🎓</div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          {t.profileNotConnected}
        </h1>
        <button
          type="button"
          onClick={onSwitchStudent}
          className="mt-5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
        >
          {t.profileOpenIdentification}
        </button>
      </div>
    );
  }

  const xpBreakdown = computeOfficialXpBreakdown({
    studentId: student.id,
    results,
    xpActivities: student.xpActivities,
  });
  const evaluation = evaluateStudentBadges({
    studentId: student.id,
    results,
    ateliers,
    scratchProjects,
    xpActivities: student.xpActivities,
    existingEarnedDates: student.badgeEarnedDates,
  });
  const realPoints = evaluation.realPoints;
  const realAverage = evaluation.average;
  const levelInfo = getRobotixLevel(realPoints);
  const myResults = results.filter((r) => r.studentId === student.id);
  const myValidatedExercises = filterValidatedExercisesForStudent(exerciseSubmissions, student.id);

  const handleCopyStudentCode = async () => {
    if (!student.codeEleve) return;
    await copyTextSafely(student.codeEleve);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2500);
  };

  return (
    <div className="space-y-8">
      {/* Carte jaune : Code Secret pour les Parents */}
      <section className="bg-amber-50 rounded-3xl border-2 border-amber-300 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-amber-950 flex items-center gap-2">
              <span aria-hidden="true">🔑</span>
              <span>Ton Code Secret pour tes Parents</span>
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-amber-800">
              Ne le donne qu&apos;à tes parents ! Ils pourront suivre tes progrès dans l&apos;Espace Parent.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-white border-2 border-amber-300 font-mono text-lg sm:text-xl font-extrabold tracking-wider text-amber-950 select-all">
              {student.codeEleve || 'Génération…'}
            </div>
            <button
              type="button"
              disabled={!student.codeEleve}
              onClick={handleCopyStudentCode}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shadow-xs ${
                copiedCode
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-500 hover:bg-amber-600 text-slate-950 disabled:opacity-50'
              }`}
            >
              {copiedCode ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Copié !</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copier</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Carte Identité & Progression */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <StudentAvatar
              avatar={student.avatar}
              photoUrl={student.photo_URL}
              alt={`${student.prenom} ${student.nom}`}
              sizeClass="w-20 h-20 sm:w-24 sm:h-24"
              textClass="text-5xl sm:text-6xl"
              roundedClass="rounded-3xl"
            />
            <div>
              <p className="text-xs font-semibold text-blue-600 mb-1">
                {formatLevelForLang(student.classe, lang)} · {student.groupe}
              </p>
              <h1
                data-testid="student-welcome-heading"
                className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900"
              >
                {(() => {
                  const localEleve = loadEleveFromLocalStorage();
                  return formatEleveWelcome(
                    localEleve && localEleve.id === student.id ? localEleve : student
                  );
                })()}
              </h1>
              <p className="text-sm font-bold text-slate-700 mt-1">
                {levelInfo.emoji} {translateRobotixLevelName(levelInfo.nom, lang)}
              </p>
              {onUpdateAppearance && (
                <button
                  type="button"
                  onClick={() => {
                    setAppearanceMode(student.photo_URL ? 'photo' : 'avatar');
                    setDraftAvatar(student.avatar);
                    setDraftPhotoUrl(student.photo_URL ?? '');
                    setAppearanceError(null);
                    setAppearanceMsg(null);
                    setEditingAppearance((prev) => !prev);
                  }}
                  className="mt-2.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-xs font-bold text-slate-700 hover:text-blue-700 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Changer mon avatar ou ma photo</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="px-4 py-3 rounded-2xl bg-blue-50 border border-blue-100">
              <p className="text-[11px] font-semibold text-blue-700">Points XP</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-blue-600 tabular-nums">
                {realPoints}
              </p>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200">
              <p className="text-[11px] font-semibold text-amber-800">Badges</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-amber-600 tabular-nums">
                {evaluation.unlockedBadges.length}
              </p>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <p className="text-[11px] font-semibold text-emerald-800">Moyenne</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-700 tabular-nums">
                {myResults.length > 0 ? `${realAverage}/20` : '—'}
              </p>
            </div>
          </div>
        </div>

        {appearanceMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800">
            {appearanceMsg}
          </div>
        )}

        {editingAppearance && onUpdateAppearance && (
          <div className="rounded-2xl border border-blue-200 bg-slate-50/80 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-slate-900">
                🎭 Avatar ou Photo de profil
              </h2>
              <button
                type="button"
                aria-label="Fermer la modification d'avatar ou photo"
                onClick={() => setEditingAppearance(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {appearanceError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700"
              >
                ⚠️ {appearanceError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={appearanceMode === 'avatar'}
                onClick={() => {
                  setAppearanceMode('avatar');
                  setAppearanceError(null);
                }}
                className={`px-3.5 py-2.5 rounded-xl border-2 text-xs sm:text-sm font-bold text-start transition-all ${
                  appearanceMode === 'avatar'
                    ? 'border-blue-600 bg-blue-50 text-blue-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                Option 1 : Choisir un avatar (2 choix)
              </button>
              <button
                type="button"
                aria-pressed={appearanceMode === 'photo'}
                onClick={() => {
                  setAppearanceMode('photo');
                  setAppearanceError(null);
                }}
                className={`px-3.5 py-2.5 rounded-xl border-2 text-xs sm:text-sm font-bold text-start transition-all ${
                  appearanceMode === 'photo'
                    ? 'border-blue-600 bg-blue-50 text-blue-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                Option 2 : Photo (Galerie)
              </button>
            </div>

            {appearanceMode === 'avatar' ? (
              <div className="grid grid-cols-2 gap-3">
                {AVATARS.map((item) => {
                  const selected = draftAvatar === item.key;
                  const label = item.key === 'fille' ? t.idGirl : t.idBoy;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setDraftAvatar(item.key)}
                      aria-pressed={selected}
                      className={`flex items-center justify-center gap-3 py-3 px-4 rounded-2xl border-2 transition-all ${
                        selected
                          ? 'border-blue-600 bg-white shadow-xs'
                          : 'border-slate-200 bg-white/70 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-3xl" aria-hidden="true">
                        {item.emoji}
                      </span>
                      <span className="text-sm font-bold text-slate-800">{label}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                    <ImagePlus className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    <span>Choisir dans la galerie</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={compressingPhoto || savingAppearance}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setAppearanceError(null);
                        setCompressingPhoto(true);
                        try {
                          const compressed = await compressImageToBase64(file, 400, 0.72);
                          setAppearanceMode('photo');
                          setDraftPhotoUrl(compressed.dataUrl);
                        } catch (err) {
                          setAppearanceError(
                            err instanceof Error ? err.message : 'Impossible de compresser la photo.'
                          );
                        } finally {
                          setCompressingPhoto(false);
                        }
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                {compressingPhoto && (
                  <p className="text-xs font-semibold text-blue-700">
                    Compression de la photo en cours…
                  </p>
                )}

                {draftPhotoUrl && (
                  <div className="flex items-center gap-3">
                    <img
                      src={draftPhotoUrl}
                      alt="Aperçu photo profil"
                      className="w-16 h-16 rounded-2xl object-cover border-2 border-blue-200"
                    />
                    <span className="text-xs font-bold text-emerald-700">
                      ✅ Photo compressée prête
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={savingAppearance || compressingPhoto}
                onClick={() => setEditingAppearance(false)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={savingAppearance || compressingPhoto}
                onClick={async () => {
                  setAppearanceError(null);
                  const validated = validateAvatarOrPhotoSelection(
                    appearanceMode,
                    draftAvatar,
                    draftPhotoUrl
                  );
                  if (!validated.ok) {
                    setAppearanceError(validated.error);
                    return;
                  }
                  setSavingAppearance(true);
                  try {
                    await onUpdateAppearance(student.id, validated.avatar, validated.photo_URL);
                    setEditingAppearance(false);
                    setAppearanceMsg('✅ Ton profil a bien été mis à jour !');
                  } catch (err) {
                    setAppearanceError(
                      err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.'
                    );
                  } finally {
                    setSavingAppearance(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{savingAppearance ? 'Enregistrement…' : 'Enregistrer'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Barre de progression vers le niveau suivant */}
        <div className="mt-7 pt-6 border-t border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-bold text-slate-800">
              Progression vers le niveau suivant
            </span>
            <span className="font-mono text-xs font-bold text-blue-600 tabular-nums">
              {levelInfo.nextThreshold
                ? `${realPoints} / ${levelInfo.nextThreshold} pts (encore ${levelInfo.pointsToNext} pts !)`
                : 'Niveau Maître Informaticien atteint ! 👑'}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={levelInfo.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progression vers le niveau suivant"
            className="h-4 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200"
          >
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-300"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>

          {/* Repères des 4 paliers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
            {LEVELS_GUIDE.map((tier) => {
              const isCurrent = levelInfo.nom === tier.label;
              return (
                <div
                  key={tier.label}
                  className={`p-3 rounded-xl border text-xs ${
                    isCurrent
                      ? 'bg-blue-50 border-blue-300 text-blue-950 font-bold'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <div>
                    {tier.emoji} {tier.label}
                  </div>
                  <div className="font-mono text-[11px] opacity-80 mt-0.5">{tier.range}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Progression des Formations (Word, Excel, HTML, Python) */}
      {formationProgress && (
        <section
          data-testid="profile-formation-progress"
          className="bg-white rounded-3xl border border-blue-100 p-6 sm:p-8 space-y-5"
        >
          {(() => {
            const wordStats = computeTrackStats(
              WORD_LESSONS.map((l) => l.id),
              formationProgress.word
            );
            const excelStats = computeTrackStats(
              EXCEL_CHAPTERS.map((c) => c.id),
              formationProgress.excel
            );
            const webStats = computeTrackStats(
              HTML_CHAPTERS.map((c) => c.id),
              formationProgress.web
            );
            const pythonSummary = computeOverallPythonSummary(
              formationProgress.python,
              formationProgress.pythonLab,
              PYTHON_CHAPTERS.map((c) => c.id),
              PYTHON_PRACTICE_EXERCISES.map((e) => e.id),
              PYTHON_CHALLENGES.map((ch) => ch.id)
            );

            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                      <Terminal className="w-5 h-5 text-[#306998]" aria-hidden="true" />
                      <span>Ma progression dans les Formations</span>
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                      Suivi en temps réel de tes parcours Word, Excel, Création de sites Web et
                      Python.
                    </p>
                  </div>
                  {onOpenFormation && (
                    <button
                      type="button"
                      data-testid="profile-open-python-btn"
                      onClick={() => onOpenFormation('python')}
                      className="px-4 py-2 rounded-xl bg-[#306998] hover:bg-[#1E3A8A] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Terminal className="w-3.5 h-3.5 text-[#FFD43B]" aria-hidden="true" />
                      <span>Continuer Python</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="rounded-2xl border border-blue-100 bg-blue-50/40 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#185ABD]">
                        <FileText className="w-4 h-4" aria-hidden="true" />
                        Microsoft Word
                      </span>
                      <span className="text-xs font-extrabold tabular-nums text-slate-700">
                        {wordStats.percent}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {wordStats.completedCount} / {wordStats.total} leçons
                    </p>
                    <div className="h-2 rounded-full bg-white overflow-hidden border border-blue-100">
                      <div
                        className="h-full bg-[#185ABD] rounded-full"
                        style={{ width: `${wordStats.percent}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#107C41]">
                        <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                        Microsoft Excel
                      </span>
                      <span className="text-xs font-extrabold tabular-nums text-slate-700">
                        {excelStats.percent}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {excelStats.completedCount} / {excelStats.total} chapitres
                    </p>
                    <div className="h-2 rounded-full bg-white overflow-hidden border border-emerald-100">
                      <div
                        className="h-full bg-[#107C41] rounded-full"
                        style={{ width: `${excelStats.percent}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1E3A8A]">
                        <Globe className="w-4 h-4" aria-hidden="true" />
                        Sites Web (HTML)
                      </span>
                      <span className="text-xs font-extrabold tabular-nums text-slate-700">
                        {webStats.percent}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {webStats.completedCount} / {webStats.total} chapitres
                    </p>
                    <div className="h-2 rounded-full bg-white overflow-hidden border border-indigo-100">
                      <div
                        className="h-full bg-[#1E3A8A] rounded-full"
                        style={{ width: `${webStats.percent}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border-2 border-[#306998]/30 bg-gradient-to-br from-blue-50/70 to-amber-50/50 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#306998]">
                        <Terminal className="w-4 h-4" aria-hidden="true" />
                        Python
                      </span>
                      <span
                        data-testid="profile-python-percent"
                        className="text-xs font-extrabold tabular-nums text-[#1E3A8A]"
                      >
                        {pythonSummary.overallPercent}%
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-700 tabular-nums">
                      {pythonSummary.completedChapters}/{pythonSummary.totalChapters} chapitres ·{' '}
                      {pythonSummary.passedExercises}/{pythonSummary.totalExercises} exos ·{' '}
                      {pythonSummary.passedChallenges}/{pythonSummary.totalChallenges} défis
                    </p>
                    <div className="h-2 rounded-full bg-white overflow-hidden border border-blue-200">
                      <div
                        className="h-full bg-[#306998] rounded-full"
                        style={{ width: `${pythonSummary.overallPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
              </>
            );
          })()}
        </section>
      )}

      {/* Exercices validés par le professeur */}
      <section
        data-testid="profile-validated-exercises"
        className="bg-white rounded-3xl border border-emerald-200 p-6 sm:p-8 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" aria-hidden="true" />
              <span>Exercices validés</span>
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Retrouve ici tous tes exercices corrigés par le professeur avec son appréciation et sa remarque.
            </p>
          </div>
          <span className="font-mono text-sm font-bold text-slate-700 tabular-nums">
            {myValidatedExercises.length}
          </span>
        </div>

        {myValidatedExercises.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 text-sm text-slate-600">
            Aucun exercice validé par le professeur pour le moment. Dès que ton professeur corrigera un fichier envoyé, il apparaîtra automatiquement ici !
          </div>
        ) : (
          <div className="space-y-3.5">
            {myValidatedExercises.map((sub) => {
              const appreciation = resolveExerciseAppreciation(sub);
              const isBravo = appreciation === 'bravo';
              const remarkText = (sub.remarqueProf ?? '').trim();
              const reviewDate = sub.validatedAt || sub.dateEnvoi;
              return (
                <article
                  key={sub.id}
                  data-testid={`profile-validated-exercise-${sub.id}`}
                  className={`rounded-2xl border-2 p-4 sm:p-5 space-y-3 transition-colors ${
                    isBravo
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : 'border-orange-200 bg-orange-50/50'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase border ${
                            sub.natureFichier === 'word'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : sub.natureFichier === 'image'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {sub.natureFichier}
                        </span>
                        <h3 className="font-display text-base font-extrabold text-slate-900">
                          {sub.lessonTitre}
                        </h3>
                      </div>
                      <p className="text-xs font-mono text-slate-600 break-all">
                        {sub.fichier_nom} · {sub.fichier_taille_ko} Ko · {formatShortDate(reviewDate)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span
                        data-testid={`profile-validated-exercise-status-${sub.id}`}
                        className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border inline-flex items-center gap-1 whitespace-nowrap ${
                          isBravo
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-orange-100 text-orange-800 border-orange-300'
                        }`}
                      >
                        {isBravo ? 'Bravo ✅' : 'À refaire 🔁'}
                      </span>
                      {sub.fichier_data && (
                        <button
                          type="button"
                          onClick={() =>
                            triggerExerciseSubmissionDownload(sub.fichier_data, sub.fichier_nom)
                          }
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 text-blue-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Télécharger</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    className={`rounded-xl border px-3.5 py-2.5 ${
                      isBravo
                        ? 'bg-white border-emerald-200 text-slate-800'
                        : 'bg-white border-orange-200 text-slate-800'
                    }`}
                  >
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500 mb-0.5">
                      Remarque du professeur
                    </p>
                    <p
                      data-testid={`profile-validated-exercise-remark-${sub.id}`}
                      className="text-sm font-semibold text-slate-800 leading-relaxed whitespace-pre-wrap"
                    >
                      {remarkText || (isBravo ? 'Bon travail !' : 'Revois cet exercice et renvoie ton fichier corrigé.')}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Collection de Badges : obtenus + verrouillés */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              🏅 Ma Collection de Badges
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Tes badges obtenus brillent en couleur · Les badges verrouillés affichent la condition requise.
            </p>
          </div>
          <span className="font-mono text-sm font-bold text-slate-700 tabular-nums">
            {evaluation.unlockedBadges.length} / {BADGE_CATALOG.length}
          </span>
        </div>

        {/* Badges obtenus */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Badges obtenus ({evaluation.unlockedBadges.length})
          </h3>
          {evaluation.unlockedBadges.length === 0 ? (
            <p className="text-sm text-slate-500 rounded-2xl bg-slate-50 border border-slate-200 p-4">
              Aucun badge obtenu pour le moment. Termine un exercice ou une évaluation pour gagner ton premier badge !
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {evaluation.unlockedBadges.map((badge) => (
                <div
                  key={badge.id}
                  data-testid={`profile-badge-unlocked-${badge.id}`}
                  className={`rounded-2xl border p-4 flex flex-col items-center text-center shadow-xs ${badge.colorClass}`}
                >
                  <span className="text-4xl block mb-2" aria-hidden="true">
                    {badge.emoji}
                  </span>
                  <h4 className="font-display text-sm font-extrabold text-slate-900">
                    {badge.nom}
                  </h4>
                  <p className="text-[11px] leading-snug mt-1 opacity-85">{badge.description}</p>
                  <span className="mt-2 text-[11px] font-bold">
                    Gagné ✅{badge.earnedAt ? ` · ${formatShortDate(badge.earnedAt)}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Badges verrouillés */}
        <div className="space-y-3 pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Badges verrouillés ({evaluation.lockedBadges.length})
          </h3>
          {evaluation.lockedBadges.length === 0 ? (
            <p className="text-sm font-bold text-emerald-700">
              Bravo ! Tu as débloqué tous les badges disponibles ! 🎉
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {evaluation.lockedBadges.map((badge) => (
                <div
                  key={badge.id}
                  data-testid={`profile-badge-locked-${badge.id}`}
                  className="rounded-2xl border border-slate-200 bg-slate-100/80 text-slate-500 p-4 flex flex-col items-center text-center"
                >
                  <div className="relative mb-2">
                    <span className="text-4xl block grayscale opacity-75" aria-hidden="true">
                      {badge.emoji}
                    </span>
                    <span
                      title="Badge verrouillé"
                      className="absolute -bottom-1 -right-2 w-6 h-6 rounded-full bg-slate-700 text-white flex items-center justify-center"
                    >
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <h4 className="font-display text-sm font-extrabold text-slate-600">
                    {badge.nom}
                  </h4>
                  <p className="text-[11px] leading-snug mt-1 text-slate-500">
                    {badge.description}
                  </p>
                  <span className="mt-2 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-600">
                    🔒 {badge.lockedReason || badge.condition}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Historique des résultats */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            📊 Historique des notes
          </h2>
          <button
            type="button"
            onClick={onSwitchStudent}
            className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 inline-flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Se déconnecter</span>
          </button>
        </div>

        {myResults.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            Tu n&apos;as pas encore terminé d&apos;exercice. Va dans l&apos;onglet{' '}
            <strong>Leçons</strong> pour gagner tes premiers points ! 🚀
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-2.5 pr-4">Leçon / Évaluation</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Note /20</th>
                  <th className="py-2.5 pl-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myResults.slice(0, 20).map((res) => {
                  const foundLesson = lessons.find((l) => l.id === res.lessonId);
                  const lessonTitle =
                    res.titre?.trim() ||
                    (foundLesson ? getTranslatedLessonTitle(foundLesson, lang) : 'Leçon');
                  return (
                    <tr key={res.id}>
                      <td className="py-3 pr-4 font-semibold text-slate-900">{lessonTitle}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {res.type === 'evaluation' ? t.lessonsTabEvaluation : t.lessonsTabExercise}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-blue-600 tabular-nums">
                        {res.score} / 20
                      </td>
                      <td className="py-3 pl-4 text-slate-500 text-xs">
                        {formatShortDate(res.date)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Historique des XP pédagogiques validés (même compteur officiel unique) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              Activités XP validées ({xpBreakdown.activityCount})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chaque activité validée est comptabilisée une seule fois dans ton total officiel de{' '}
              <strong>{xpBreakdown.totalXp} XP</strong>.
            </p>
          </div>
        </div>

        {xpBreakdown.entries.length === 0 ? (
          <p className="text-sm text-slate-500 py-2">
            Aucune activité XP validée pour le moment. Termine un exercice ou fais valider ton
            travail par le professeur pour gagner tes premiers XP.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-2.5 pr-4">Activité</th>
                  <th className="py-2.5 px-4">Catégorie</th>
                  <th className="py-2.5 px-4">XP gagnés</th>
                  <th className="py-2.5 pl-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {xpBreakdown.entries.slice(0, 25).map((entry) => (
                  <tr key={entry.key}>
                    <td className="py-3 pr-4 font-semibold text-slate-900">{entry.title}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-600">
                      {XP_ACTIVITY_LABELS[entry.type]}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-700 tabular-nums">
                      +{entry.xp} XP
                    </td>
                    <td className="py-3 pl-4 text-xs text-slate-500">
                      {entry.awardedAt ? formatShortDate(entry.awardedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Suivi dédié aux Jeux et défis informatiques (SÉPARATION ABSOLUE : hors XP et hors notes) */}
      <GameRewardsPanel
        records={gameResults.filter(
          (r) =>
            r.studentId === student.id ||
            Boolean(student.firebaseUid && r.studentUid && r.studentUid === student.firebaseUid)
        )}
        title="Jeux et défis informatiques — Suivi ludique (hors XP)"
        compact
        onOpenGames={onOpenGames}
      />
    </div>
  );
}
