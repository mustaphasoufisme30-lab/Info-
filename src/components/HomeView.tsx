import { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  FileSpreadsheet,
  FileText,
  Gamepad2,
  Globe,
  GraduationCap,
  Heart,
  Monitor,
  School as SchoolIcon,
  Sparkles,
  Star,
  Terminal,
  TrendingUp,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import type { ActiveTab, Atelier, Lesson, Result, School, ScratchProject, Student } from '../types';
import {
  evaluateStudentBadges,
  filterLessonsForStudent,
  getAvatarEmoji,
  getRobotixLevel,
} from '../utils/robotixLogic';
import { useLanguage } from '../context/LanguageContext';
import {
  formatLevelForLang,
  formatTargetGroupForLang,
  getTranslatedLessonTitle,
  translateRobotixLevelName,
} from '../utils/i18n';
import { getFormationPath } from '../utils/formationLogic';
const JEUX_DEFIS_IMAGE_SRC = '/assets/aistudio/file_00000000d1ac82109a9a0b596717bcf9_eb305d30.png';

interface HomeViewProps {
  student: Student | null;
  school: School | null;
  lessons: Lesson[];
  results?: Result[];
  ateliers: Atelier[];
  scratchProjects?: ScratchProject[];
  isProfMode: boolean;
  onNavigate: (tab: ActiveTab) => void;
  onOpenLessonFromHome: (lesson: Lesson) => void;
  onOpenChatbot?: () => void;
}

function stripLeadingEmoji(text: string): string {
  return text.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F]+\s*/u, '');
}

export function HomeView({
  student,
  school,
  lessons,
  results = [],
  ateliers,
  scratchProjects = [],
  isProfMode,
  onNavigate,
  onOpenLessonFromHome,
  onOpenChatbot,
}: HomeViewProps) {
  const { lang, t } = useLanguage();
  const [heroErr, setHeroErr] = useState(false);
  const [robotBtnErr, setRobotBtnErr] = useState(false);

  const publishedAteliers = ateliers.filter((a) => a.statut === 'publie');
  const featuredAtelier =
    publishedAteliers.find((a) => a.projetSemaine) ?? publishedAteliers[0] ?? null;

  const studentLessons =
    student && !isProfMode
      ? filterLessonsForStudent(lessons, student, school?.codeEcole).filter(
          (l) => l.statut === 'publie'
        )
      : student
        ? filterLessonsForStudent(lessons, student, school?.codeEcole)
        : lessons.slice(0, 4);

  const studentSummary = student
    ? evaluateStudentBadges({
        studentId: student.id,
        results,
        ateliers,
        scratchProjects,
        xpActivities: student.xpActivities,
        existingEarnedDates: student.badgeEarnedDates,
      })
    : null;
  const studentPoints = studentSummary?.realPoints ?? 0;
  const studentBadgesCount = studentSummary?.unlockedIds.length ?? 0;
  const levelInfo = getRobotixLevel(studentPoints);
  const lessonsSectionTitle = stripLeadingEmoji(
    student
      ? t.homeStudentLessons(formatLevelForLang(student.classe, lang), student.groupe)
      : t.homeLatestLessons
  );
  const schoolDisplayName = school ? school.nomEcole : stripLeadingEmoji(t.homeDefaultSchool);

  return (
    <div className="space-y-8">
      {/* Bannière d'accueil moderne et personnalisée + photo salle informatique légèrement réduite */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700 p-6 sm:p-8 text-white shadow-lg shadow-blue-900/10 animate-card-enter">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -end-20 w-72 h-72 rounded-full bg-white/10 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -start-16 w-64 h-64 rounded-full bg-sky-300/15 blur-2xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-blue-100">
              <SchoolIcon className="w-4 h-4 text-sky-200 shrink-0" aria-hidden="true" />
              <span>{schoolDisplayName}</span>
              {student ? (
                <span>
                  · {formatLevelForLang(student.classe, lang)} · {student.groupe}
                </span>
              ) : (
                <span>· Prof Mustapha Mahfoud</span>
              )}
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-white leading-tight">
              {student
                ? t.homeWelcomeStudent(student.prenom, getAvatarEmoji(student.avatar))
                : stripLeadingEmoji(t.homeWelcomeGuest).replace(/\s*🤖\s*$/, '')}
            </h1>

            <p className="text-blue-100/95 text-sm sm:text-base leading-relaxed max-w-2xl">
              {t.homeSubtitle}
            </p>

            {student && (
              <div className="inline-flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white">
                <span className="inline-flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-sky-200" aria-hidden="true" />
                  <span>{translateRobotixLevelName(levelInfo.nom, lang)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Zap className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  <span>{studentPoints} pts</span>
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <BookOpen className="w-4 h-4 text-emerald-300" aria-hidden="true" />
                  <span>
                    {studentLessons.length} {studentLessons.length > 1 ? 'leçons' : 'leçon'}
                  </span>
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                data-testid="home-hero-lessons-btn"
                onClick={() => onNavigate('lecons')}
                className="px-5 py-2.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-bold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shadow-sm"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>{t.homeBtnLessons}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="home-hero-ateliers-btn"
                onClick={() => onNavigate('ateliers')}
                className="px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold text-sm transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <Wrench className="w-4 h-4" aria-hidden="true" />
                <span>{t.homeBtnAteliers}</span>
              </button>
              <button
                type="button"
                data-testid="home-hero-games-btn"
                onClick={() => onNavigate('jeux')}
                className="px-5 py-2.5 rounded-xl bg-amber-300/20 hover:bg-amber-300/30 border border-amber-200/40 text-white font-bold text-sm transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <Gamepad2 className="w-4 h-4" aria-hidden="true" />
                <span>Jeux et défis</span>
              </button>
              {onOpenChatbot && (
                <button
                  type="button"
                  data-testid="home-hero-chatbot-btn"
                  onClick={onOpenChatbot}
                  className="ps-1.5 pe-4 py-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] hover:from-[#8B5CF6] hover:to-[#6D28D9] border border-violet-300/60 text-white font-bold text-sm transition-all flex items-center gap-2.5 whitespace-nowrap shadow-md shadow-indigo-950/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span className="w-8 h-8 rounded-lg bg-white overflow-hidden flex items-center justify-center shrink-0 shadow-xs">
                    {!robotBtnErr ? (
                      <img
                        src="/assets/images/ai-robot.webp"
                        alt="Robot Assistant IA éducatif"
                        width={64}
                        height={64}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => setRobotBtnErr(true)}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <Bot className="w-5 h-5 text-violet-600" aria-hidden="true" />
                    )}
                  </span>
                  <span>{t.landingAiTitle}</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="w-full max-w-[340px] lg:max-w-none bg-blue-600 rounded-2xl border-2 border-white/25 overflow-hidden shadow-md h-[160px] sm:h-[180px] lg:h-[190px] flex items-center justify-center">
              {!heroErr ? (
                <img
                  src="/assets/aistudio/infra-informatique_ed9d3827.jpg"
                  alt="Élèves de collège travaillant dans une salle informatique"
                  width={1200}
                  height={800}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroErr(true)}
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                />
              ) : (
                <div className="w-full h-full bg-blue-600 p-6 flex flex-col items-center justify-center text-center text-white">
                  <Monitor className="w-11 h-11 text-white/90 mb-2" aria-hidden="true" />
                  <p className="robotix-logo-brand font-bold text-white">Informatique collège</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Bandeau Progression Élève (si élève actif) */}
      {student && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md animate-card-enter animate-delay-1">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <TrendingUp className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">{t.homeCurrentLevel}</p>
              <p className="font-display text-lg font-extrabold text-slate-900 truncate">
                {levelInfo.emoji} {translateRobotixLevelName(levelInfo.nom, lang)}
              </p>
              <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md animate-card-enter animate-delay-2">
            <div>
              <p className="text-xs font-medium text-slate-500">{t.homeRobotixPoints}</p>
              <p className="font-display text-3xl font-extrabold text-blue-600 tabular-nums mt-0.5">
                {studentPoints} <span className="text-base font-semibold text-slate-500">pts</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {levelInfo.nextThreshold
                  ? t.homePointsToNext(levelInfo.pointsToNext)
                  : t.homeMaxLevel}
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Zap className="w-6 h-6" aria-hidden="true" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('profil')}
            className="bg-white hover:bg-slate-50 rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4 text-start transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md animate-card-enter animate-delay-3"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">{t.homeMyBadges}</p>
              <p className="font-display text-3xl font-extrabold text-amber-600 tabular-nums mt-0.5">
                {studentBadgesCount}
              </p>
              <p className="text-xs text-blue-600 font-semibold mt-1 inline-flex items-center gap-1">
                <span>{t.homeSeeCollection}</span>
                <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
              <Award className="w-6 h-6" aria-hidden="true" />
            </div>
          </button>
        </section>
      )}

      {/* Section double : Leçons de ma classe + Projet de la semaine */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 transition-shadow duration-200 hover:shadow-sm animate-card-enter animate-delay-2">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 inline-flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </span>
              <span>{lessonsSectionTitle}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('lecons')}
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              {t.homeSeeAll}
            </button>
          </div>

          {studentLessons.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-500 flex items-center justify-center mx-auto mb-3">
                <BookOpen className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="font-semibold text-slate-800">{t.homeNoLessons}</p>
              <p className="text-sm text-slate-500 mt-1">{t.homeNoLessonsSub}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {studentLessons.slice(0, 4).map((lesson, idx) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onOpenLessonFromHome(lesson)}
                  style={{ animationDelay: `${180 + idx * 65}ms` }}
                  className="w-full text-start p-4 rounded-2xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xs flex items-center justify-between gap-4 animate-card-enter"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 inline-flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {getTranslatedLessonTitle(lesson, lang)}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatLevelForLang(lesson.classe, lang)} ·{' '}
                        {formatTargetGroupForLang(lesson.groupe, lang)} · {t.homeLessonMeta}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-blue-600 shrink-0 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between transition-shadow duration-200 hover:shadow-sm animate-card-enter animate-delay-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-500 inline-flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5 fill-amber-400" aria-hidden="true" />
                </span>
                <span>{t.homeProjectOfWeek}</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('ateliers')}
                className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                {t.homeGallery}
              </button>
            </div>

            {featuredAtelier ? (
              <div>
                <div className="rounded-2xl overflow-hidden bg-slate-100 aspect-[16/10] mb-4 border border-slate-200">
                  {featuredAtelier.photo_URL ? (
                    <img
                      src={featuredAtelier.photo_URL}
                      alt={featuredAtelier.titre}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col items-center justify-center p-4 text-center">
                      <FileText className="w-10 h-10 text-blue-600 mb-1.5" aria-hidden="true" />
                      <p className="text-xs font-bold text-slate-700 truncate max-w-full">
                        {featuredAtelier.fichier_nom || 'Fichier du projet'}
                      </p>
                    </div>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {featuredAtelier.titre}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {featuredAtelier.prenom} {featuredAtelier.nom} ·{' '}
                  {formatLevelForLang(featuredAtelier.classe, lang)} · {featuredAtelier.groupe}
                </p>
                <p className="text-sm text-slate-600 mt-2 line-clamp-2">
                  {featuredAtelier.description}
                </p>
                <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-rose-600">
                  <Heart className="w-4 h-4 fill-rose-500" aria-hidden="true" />
                  <span className="tabular-nums">
                    {featuredAtelier.likes} {t.homeLikes}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-3">
                  <Wrench className="w-6 h-6" aria-hidden="true" />
                </div>
                <p className="font-semibold text-slate-800">{t.homeFirstProject}</p>
                <p className="text-sm text-slate-500 mt-1 mb-4">{t.homeFirstProjectSub}</p>
                <button
                  type="button"
                  onClick={() => onNavigate('ateliers')}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                >
                  <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.homeGoAteliers}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section Formation Microsoft Word, Excel, Création de sites Web & Python */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 animate-card-enter animate-delay-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 inline-flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" aria-hidden="true" />
            </span>
            <span>{t.navFormation} · Word, Excel, Sites Web &amp; Python</span>
          </h2>
          <span className="text-xs font-medium text-slate-500">
            Cours illustrés, simulateurs HTML &amp; Python et quiz interactifs
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <a
            href={getFormationPath('word')}
            data-testid="home-formation-word-card"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                onNavigate('formation-word');
              }
            }}
            className="text-start rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/70 via-white to-white hover:border-blue-300 hover:shadow-sm p-5 transition-all flex items-center justify-between gap-4 group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-[#185ABD] text-white flex items-center justify-center shrink-0 shadow-xs">
                <FileText className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-base font-extrabold text-slate-900 group-hover:text-blue-700 truncate">
                  {t.navFormationWord}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                  20 leçons : interface, mise en forme, tableaux, images et PDF.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-blue-600 shrink-0 rtl:rotate-180" aria-hidden="true" />
          </a>

          <a
            href={getFormationPath('excel')}
            data-testid="home-formation-excel-card"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                onNavigate('formation-excel');
              }
            }}
            className="text-start rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/70 via-white to-white hover:border-emerald-300 hover:shadow-sm p-5 transition-all flex items-center justify-between gap-4 group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-[#107C41] text-white flex items-center justify-center shrink-0 shadow-xs">
                <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-base font-extrabold text-slate-900 group-hover:text-emerald-700 truncate">
                  {t.navFormationExcel}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                  9 chapitres : tableaux, formules, SI, RECHERCHEV/X, SOMME.SI.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-emerald-600 shrink-0 rtl:rotate-180" aria-hidden="true" />
          </a>

          <a
            href={getFormationPath('web')}
            data-testid="home-formation-web-card"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                onNavigate('formation-web');
              }
            }}
            className="text-start rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 via-white to-white hover:border-indigo-300 hover:shadow-sm p-5 transition-all flex items-center justify-between gap-4 group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Globe className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-base font-extrabold text-slate-900 group-hover:text-indigo-800 truncate">
                  {t.navFormationWeb}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                  13 chapitres HTML5, simulateur en direct, 13 exercices et 5 défis.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-indigo-700 shrink-0 rtl:rotate-180" aria-hidden="true" />
          </a>

          <a
            href={getFormationPath('python')}
            data-testid="home-formation-python-card"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                onNavigate('formation-python');
              }
            }}
            className="text-start rounded-2xl border border-amber-200/80 bg-gradient-to-br from-sky-50/70 via-white to-amber-50/40 hover:border-[#306998] hover:shadow-sm p-5 transition-all flex items-center justify-between gap-4 group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#306998] to-[#1E3A8A] text-[#FFD43B] flex items-center justify-center shrink-0 shadow-xs">
                <Terminal className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-base font-extrabold text-slate-900 group-hover:text-[#306998] truncate">
                  {t.navFormationPython} – Programmation de zéro
                </p>
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                  14 chapitres, console Python réelle (Pyodide), 18 exercices et 6 défis.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#306998] shrink-0 rtl:rotate-180" aria-hidden="true" />
          </a>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100">
          <button
            type="button"
            data-testid="home-games-card"
            onClick={() => onNavigate('jeux')}
            className="w-full text-start rounded-2xl border border-blue-200/90 bg-gradient-to-r from-blue-50/75 via-white to-amber-50/40 hover:border-blue-300 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.996] p-4 sm:p-5 transition-all duration-200 grid grid-cols-1 md:grid-cols-12 items-center gap-4 group"
          >
            <div className="md:col-span-7 flex items-start gap-3.5 min-w-0">
              <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0B73E6] to-[#0E3F8A] text-amber-300 flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform duration-200">
                <Trophy className="w-6 h-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-bold text-[#0B73E6]">
                  1APIC · 2APIC · 3APIC · 8 catégories
                </p>
                <p className="font-display text-base sm:text-lg font-extrabold text-[#112A5C] group-hover:text-blue-700 truncate">
                  Jeux et défis informatiques
                </p>
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                  Culture informatique, HTML/CSS, Scratch, Python, Excel, Robotique, Cybersécurité et Logique.
                </p>
                <div className="pt-1.5">
                  <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-blue-600 text-white text-xs font-bold whitespace-nowrap group-hover:bg-blue-700 transition-colors">
                    <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ouvrir les défis</span>
                    <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </div>
            <div className="md:col-span-5 flex items-center justify-center md:justify-end">
              <img
                src={JEUX_DEFIS_IMAGE_SRC}
                alt="Jeux et défis informatiques : 1APIC, 2APIC et 3APIC — les 8 catégories de défis"
                width={1536}
                height={1024}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full max-w-[300px] aspect-[3/2] rounded-xl object-cover border border-blue-200/80 shadow-xs group-hover:scale-[1.03] transition-transform duration-200"
              />
            </div>
          </button>
        </div>

        {onOpenChatbot && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <button
              type="button"
              data-testid="home-chatbot-card"
              onClick={onOpenChatbot}
              className="w-full text-start rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50/80 via-white to-purple-50/60 hover:border-violet-300 hover:shadow-sm p-4 sm:p-5 transition-all flex items-center justify-between gap-4 group"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#8628FA] to-[#5B0FD6] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Bot className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-base font-extrabold text-slate-900 group-hover:text-violet-700 truncate">
                    {t.landingAiTitle}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                    {t.landingAiDesc}
                  </p>
                </div>
              </div>
              <span className="px-4 py-2 rounded-full bg-violet-600 text-white text-xs font-bold shrink-0 whitespace-nowrap group-hover:bg-violet-700 transition-colors">
                {t.landingAiCta}
              </span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

