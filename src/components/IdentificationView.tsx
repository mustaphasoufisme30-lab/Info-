import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Gamepad2,
  Globe,
  GraduationCap,
  Home,
  LayoutGrid,
  Mail,
  Menu,
  Play,
  Presentation,
  School as SchoolIcon,
  Terminal,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  AvatarKey,
  FormationTrack,
  GroupeClasse,
  NiveauClasse,
  School,
  Student,
  StudentRequest,
} from '../types';
import { ONLINE_SOFTWARE_LINKS } from '../utils/robotixLogic';
import { getContactPath } from '../utils/contactLogic';
import { getFormationPath } from '../utils/formationLogic';
import { getGamesPath } from '../utils/gamesSessionLogic';
const JEUX_DEFIS_IMAGE_SRC = '/assets/aistudio/file_00000000d1ac82109a9a0b596717bcf9_eb305d30.png';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { StudentIdentificationModal } from './StudentIdentificationModal';

interface IdentificationViewProps {
  schools: School[];
  students: Student[];
  pendingRequest: StudentRequest | null;
  wasRefused: boolean;
  firestoreWarning: string | null;
  firestoreError?: string | null;
  onSubmitRequest: (payload: {
    codeEcole: string;
    nom: string;
    prenom: string;
    classe: NiveauClasse;
    groupe: GroupeClasse;
    avatar: AvatarKey;
    photo_URL?: string;
  }) => Promise<void>;
  onReconnectValidatedStudent: (studentId: string) => void;
  onResetPending: () => void;
  onOpenProfModal: () => void;
  onOpenParentModal: () => void;
  onOpenFormation: (track: FormationTrack) => void;
  onOpenContact: () => void;
  onOpenGames: () => void;
}

function AcademicCapBrandMark() {
  return (
    <svg
      viewBox="0 0 64 56"
      className="w-7 h-6 sm:w-12 sm:h-10 shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="capTopGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2D96FF" />
          <stop offset="100%" stopColor="#0966D2" />
        </linearGradient>
        <linearGradient id="capBaseGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0D76EB" />
          <stop offset="100%" stopColor="#074CA3" />
        </linearGradient>
      </defs>
      <polygon
        points="32,6 60,18 32,30 4,18"
        fill="url(#capTopGrad)"
      />
      <path
        d="M15 24.5 L32 31.8 L49 24.5 L49 38 C49 43 41.5 47 32 47 C22.5 47 15 43 15 38 Z"
        fill="url(#capBaseGrad)"
      />
      <ellipse cx="32" cy="18" rx="3.2" ry="1.8" fill="#074CA3" opacity="0.45" />
      <path
        d="M32 18 L54 24.5 L54 36.5"
        stroke="#0A5BC4"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="54" cy="37.5" r="2.6" fill="#0B6BE0" />
      <path
        d="M52 40 L56 40 L57 48 L51 48 Z"
        fill="#0B6BE0"
      />
    </svg>
  );
}

export function IdentificationView({
  schools,
  students,
  pendingRequest,
  wasRefused,
  firestoreWarning,
  firestoreError = null,
  onSubmitRequest,
  onReconnectValidatedStudent,
  onResetPending,
  onOpenProfModal,
  onOpenParentModal,
  onOpenFormation,
  onOpenContact,
  onOpenGames,
}: IdentificationViewProps) {
  const { t } = useLanguage();

  const [formationHoverOpen, setFormationHoverOpen] = useState(false);
  const [formationPinnedOpen, setFormationPinnedOpen] = useState(false);
  const [softwareHoverOpen, setSoftwareHoverOpen] = useState(false);
  const [softwarePinnedOpen, setSoftwarePinnedOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileFormationOpen, setMobileFormationOpen] = useState(true);
  const [mobileSoftwareOpen, setMobileSoftwareOpen] = useState(true);

  const [showStudentModal, setShowStudentModal] = useState(() =>
    Boolean(pendingRequest || wasRefused)
  );

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [studentImgFailed, setStudentImgFailed] = useState(false);
  const [parentImgFailed, setParentImgFailed] = useState(false);
  const [teacherImgFailed, setTeacherImgFailed] = useState(false);
  const [gamesImgFailed, setGamesImgFailed] = useState(false);

  const formationMenuRef = useRef<HTMLDivElement>(null);
  const softwareMenuRef = useRef<HTMLDivElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);

  const formationDropdownOpen = formationHoverOpen || formationPinnedOpen;
  const softwareDropdownOpen = softwareHoverOpen || softwarePinnedOpen;

  const primarySchool = schools[0] ?? null;

  useEffect(() => {
    if (pendingRequest || wasRefused) {
      setShowStudentModal(true);
    }
  }, [pendingRequest, wasRefused]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (formationMenuRef.current && !formationMenuRef.current.contains(target)) {
        setFormationHoverOpen(false);
        setFormationPinnedOpen(false);
      }
      if (softwareMenuRef.current && !softwareMenuRef.current.contains(target)) {
        setSoftwareHoverOpen(false);
        setSoftwarePinnedOpen(false);
      }
      if (mobileDrawerRef.current && !mobileDrawerRef.current.contains(target)) {
        setMobileMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFormationHoverOpen(false);
        setFormationPinnedOpen(false);
        setSoftwareHoverOpen(false);
        setSoftwarePinnedOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const closeAllNavMenus = () => {
    setFormationHoverOpen(false);
    setFormationPinnedOpen(false);
    setSoftwareHoverOpen(false);
    setSoftwarePinnedOpen(false);
    setMobileMenuOpen(false);
  };

  const handleSelectFormationTrack = (track: FormationTrack) => {
    closeAllNavMenus();
    onOpenFormation(track);
  };

  const scrollToTopHome = () => {
    closeAllNavMenus();
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const formationTracks: {
    id: FormationTrack;
    num: string;
    title: string;
    subtitle: string;
    iconBg: string;
    hoverBg: string;
    hoverText: string;
    testId: string;
    Icon: typeof FileText;
  }[] = [
    {
      id: 'word',
      num: '1.',
      title: t.navFormationWord,
      subtitle: t.navFormationWordSub,
      iconBg: 'bg-[#185ABD] text-white',
      hoverBg: 'hover:bg-blue-50/80',
      hoverText: 'group-hover:text-blue-700',
      testId: 'landing-formation-word',
      Icon: FileText,
    },
    {
      id: 'excel',
      num: '2.',
      title: t.navFormationExcel,
      subtitle: t.navFormationExcelSub,
      iconBg: 'bg-[#107C41] text-white',
      hoverBg: 'hover:bg-emerald-50/80',
      hoverText: 'group-hover:text-emerald-700',
      testId: 'landing-formation-excel',
      Icon: FileSpreadsheet,
    },
    {
      id: 'web',
      num: '3.',
      title: t.navFormationWeb,
      subtitle: t.navFormationWebSub,
      iconBg: 'bg-[#1E3A8A] text-white',
      hoverBg: 'hover:bg-indigo-50/80',
      hoverText: 'group-hover:text-indigo-800',
      testId: 'landing-formation-web',
      Icon: Globe,
    },
    {
      id: 'python',
      num: '4.',
      title: t.navFormationPython,
      subtitle: t.navFormationPythonSub,
      iconBg: 'bg-gradient-to-br from-[#306998] to-[#1E3A8A] text-[#FFD43B]',
      hoverBg: 'hover:bg-amber-50/70',
      hoverText: 'group-hover:text-[#306998]',
      testId: 'landing-formation-python',
      Icon: Terminal,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#EFF5FF] via-[#F5F9FF] to-[#EEF5FF] text-slate-900">
      {/* Top Navbar blanc arrondi fidèle à la maquette */}
      <div className="w-full max-w-[1160px] mx-auto px-2.5 sm:px-6 pt-2.5 sm:pt-4 relative z-40">
        <header
          ref={mobileDrawerRef}
          className="bg-white rounded-[20px] sm:rounded-[22px] border border-blue-100/80 shadow-[0_8px_28px_rgba(15,44,103,0.07)] px-2.5 sm:px-6 min-h-[60px] sm:min-h-[72px] flex items-center justify-between gap-1.5 sm:gap-4"
        >
          {/* Left: Academic Cap Logo + Informatique Collège */}
          <button
            type="button"
            onClick={scrollToTopHome}
            className="flex items-center gap-1.5 sm:gap-2.5 text-start rounded-xl py-1 pe-0.5 sm:pe-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 min-w-0 shrink-0 group"
          >
            <AcademicCapBrandMark />
            <div className="leading-[1.06]">
              <span className="block font-display text-[13px] sm:text-[18px] font-extrabold text-[#113577] tracking-tight group-hover:text-[#0B73E6] transition-colors whitespace-nowrap">
                {t.landingBrandTop}
              </span>
              <span className="block font-display text-[12.5px] sm:text-[17px] font-extrabold text-[#0B73E6] tracking-tight whitespace-nowrap">
                {t.landingBrandHighlight}
              </span>
            </div>
          </button>

          {/* Center: 3 Navigation Items (Accueil | Formation | Logiciel en ligne) */}
          <nav
            aria-label="Navigation principale"
            className="hidden lg:flex items-center justify-center gap-1"
          >
            {/* 1. Accueil */}
            <button
              type="button"
              onClick={scrollToTopHome}
              aria-current="page"
              data-testid="landing-nav-home"
              className="relative px-3 xl:px-4 py-2.5 text-sm font-bold text-[#0B73E6] hover:bg-blue-50/70 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Home className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
              <span>{t.navAccueil}</span>
              <span
                aria-hidden="true"
                className="absolute bottom-0.5 inset-x-3 h-[3px] rounded-full bg-[#0B73E6]"
              />
            </button>

            <span aria-hidden="true" className="h-6 w-px bg-slate-200 mx-1" />

            {/* 2. Formation + Sous-menu */}
            <div
              ref={formationMenuRef}
              className="relative"
              onMouseEnter={() => setFormationHoverOpen(true)}
              onMouseLeave={() => setFormationHoverOpen(false)}
            >
              <button
                type="button"
                data-testid="landing-formation-btn"
                aria-expanded={formationDropdownOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setSoftwareHoverOpen(false);
                  setSoftwarePinnedOpen(false);
                  if (formationPinnedOpen) {
                    setFormationPinnedOpen(false);
                    setFormationHoverOpen(false);
                  } else {
                    setFormationPinnedOpen(true);
                  }
                }}
                className={`px-3 xl:px-4 py-2.5 text-sm font-bold rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  formationDropdownOpen
                    ? 'bg-blue-50 text-[#0B73E6]'
                    : 'text-[#112A5C] hover:text-[#0B73E6] hover:bg-blue-50/60'
                }`}
              >
                <BookOpen className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                <span>{t.navFormation}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                    formationDropdownOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {formationDropdownOpen && (
                <div className="absolute start-0 top-full pt-2 z-50">
                  <div
                    role="menu"
                    data-testid="landing-formation-menu"
                    aria-label={t.navFormation}
                    className="w-80 bg-white rounded-2xl border border-blue-100 shadow-2xl p-2 space-y-1 animate-card-enter"
                  >
                    {formationTracks.map((track) => {
                      const TrackIcon = track.Icon;
                      return (
                        <a
                          key={track.id}
                          role="menuitem"
                          href={getFormationPath(track.id)}
                          data-testid={track.testId}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                              e.preventDefault();
                              handleSelectFormationTrack(track.id);
                            }
                          }}
                          className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-colors text-start group ${track.hoverBg}`}
                        >
                          <span
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${track.iconBg}`}
                          >
                            <TrackIcon className="w-5 h-5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span
                              className={`block text-sm font-bold text-slate-900 truncate ${track.hoverText}`}
                            >
                              {track.num} {track.title}
                            </span>
                            <span className="block text-xs text-slate-500 truncate">
                              {track.subtitle}
                            </span>
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <span aria-hidden="true" className="h-6 w-px bg-slate-200 mx-1" />

            {/* 3. Logiciel en ligne + Sous-menu */}
            <div
              ref={softwareMenuRef}
              className="relative"
              onMouseEnter={() => setSoftwareHoverOpen(true)}
              onMouseLeave={() => setSoftwareHoverOpen(false)}
            >
              <button
                type="button"
                data-testid="landing-software-btn"
                aria-expanded={softwareDropdownOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setFormationHoverOpen(false);
                  setFormationPinnedOpen(false);
                  if (softwarePinnedOpen) {
                    setSoftwarePinnedOpen(false);
                    setSoftwareHoverOpen(false);
                  } else {
                    setSoftwarePinnedOpen(true);
                  }
                }}
                className={`px-3 xl:px-4 py-2.5 text-sm font-bold rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  softwareDropdownOpen
                    ? 'bg-blue-50 text-[#0B73E6]'
                    : 'text-[#112A5C] hover:text-[#0B73E6] hover:bg-blue-50/60'
                }`}
              >
                <LayoutGrid className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                <span>{t.landingNavSoftware}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                    softwareDropdownOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {softwareDropdownOpen && (
                <div className="absolute end-0 top-full pt-2 z-50">
                  <div
                    role="menu"
                    data-testid="landing-software-menu"
                    aria-label={t.landingNavSoftware}
                    className="w-72 bg-white rounded-2xl border border-blue-100 shadow-2xl p-2 space-y-1 animate-card-enter"
                  >
                    {ONLINE_SOFTWARE_LINKS.map((software) => {
                      const isWord = software.id === 'word';
                      return (
                        <a
                          key={software.id}
                          role="menuitem"
                          data-testid={`landing-software-${software.id}`}
                          href={software.url}
                          target={software.target}
                          rel="noopener noreferrer"
                          onClick={closeAllNavMenus}
                          className={`flex items-center justify-between gap-3 p-2.5 rounded-xl transition-colors group ${
                            isWord ? 'hover:bg-blue-50/80' : 'hover:bg-emerald-50/80'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow-xs ${
                                isWord ? 'bg-[#185ABD]' : 'bg-[#107C41]'
                              }`}
                            >
                              {isWord ? (
                                <FileText className="w-5 h-5" aria-hidden="true" />
                              ) : (
                                <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <span
                                className={`block text-sm font-bold text-slate-900 truncate ${
                                  isWord
                                    ? 'group-hover:text-blue-700'
                                    : 'group-hover:text-emerald-700'
                                }`}
                              >
                                {isWord ? t.navWordOnline : t.navExcelOnline}
                              </span>
                              <span className="block text-xs text-slate-500 truncate">
                                {isWord ? t.navWordSubtitle : t.navExcelSubtitle}
                              </span>
                            </div>
                          </div>
                          <ExternalLink
                            className="w-4 h-4 text-slate-400 shrink-0 group-hover:text-blue-600"
                            aria-hidden="true"
                          />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <span aria-hidden="true" className="h-6 w-px bg-slate-200 mx-1" />

            {/* 4. Jeux et défis */}
            <a
              href={getGamesPath()}
              data-testid="landing-nav-games"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  closeAllNavMenus();
                  onOpenGames();
                }
              }}
              className="px-3 xl:px-4 py-2.5 text-sm font-bold text-[#112A5C] hover:text-[#0B73E6] hover:bg-blue-50/60 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Gamepad2 className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
              <span>Jeux</span>
            </a>

            <span aria-hidden="true" className="h-6 w-px bg-slate-200 mx-1" />

            {/* 5. Contact */}
            <a
              href={getContactPath()}
              data-testid="landing-nav-contact"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  closeAllNavMenus();
                  onOpenContact();
                }
              }}
              className="px-3 xl:px-4 py-2.5 text-sm font-bold text-[#112A5C] hover:text-[#0B73E6] hover:bg-blue-50/60 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Mail className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
              <span>{t.navContact}</span>
            </a>
          </nav>

          {/* Right: Language Switcher (FR | EN | AR) + Mobile Menu Button */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <LanguageSwitcher variant="mockup" />

            <button
              type="button"
              data-testid="landing-mobile-menu-btn"
              aria-label={t.landingNavMenuLabel}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 text-[#112A5C] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Mobile / Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            data-testid="landing-mobile-drawer"
            className="lg:hidden mt-2 bg-white rounded-[22px] border border-blue-100 shadow-2xl p-3 space-y-2 animate-card-enter"
          >
            <button
              type="button"
              onClick={scrollToTopHome}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-blue-50 text-[#0B73E6] font-bold text-sm flex items-center gap-2.5 text-start"
            >
              <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.navAccueil}</span>
            </button>

            <div className="rounded-xl border border-slate-100 overflow-hidden">
              <button
                type="button"
                aria-expanded={mobileFormationOpen}
                onClick={() => setMobileFormationOpen((prev) => !prev)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50/70 font-bold text-sm text-[#112A5C] flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-[#0B73E6]" aria-hidden="true" />
                  <span>{t.navFormation}</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 transition-transform ${
                    mobileFormationOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {mobileFormationOpen && (
                <div className="p-2 space-y-1 bg-white">
                  {formationTracks.map((track) => {
                    const TrackIcon = track.Icon;
                    return (
                      <a
                        key={track.id}
                        href={getFormationPath(track.id)}
                        onClick={(e) => {
                          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                            e.preventDefault();
                            handleSelectFormationTrack(track.id);
                          }
                        }}
                        className="w-full min-h-[44px] flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-blue-50/70 text-start"
                      >
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${track.iconBg}`}
                        >
                          <TrackIcon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-bold text-slate-800 truncate">
                          {track.num} {track.title}
                        </span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-100 overflow-hidden">
              <button
                type="button"
                aria-expanded={mobileSoftwareOpen}
                onClick={() => setMobileSoftwareOpen((prev) => !prev)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50/70 font-bold text-sm text-[#112A5C] flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2.5">
                  <LayoutGrid className="w-4 h-4 text-[#0B73E6]" aria-hidden="true" />
                  <span>{t.landingNavSoftware}</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 transition-transform ${
                    mobileSoftwareOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {mobileSoftwareOpen && (
                <div className="p-2 space-y-1 bg-white">
                  {ONLINE_SOFTWARE_LINKS.map((software) => {
                    const isWord = software.id === 'word';
                    return (
                      <a
                        key={software.id}
                        href={software.url}
                        target={software.target}
                        rel="noopener noreferrer"
                        onClick={closeAllNavMenus}
                        className="w-full min-h-[44px] flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-blue-50/70"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 ${
                              isWord ? 'bg-[#185ABD]' : 'bg-[#107C41]'
                            }`}
                          >
                            {isWord ? (
                              <FileText className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                            )}
                          </span>
                          <span className="text-xs font-bold text-slate-800 truncate">
                            {isWord ? t.navWordOnline : t.navExcelOnline}
                          </span>
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            <a
              href={getGamesPath()}
              data-testid="landing-mobile-games"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  closeAllNavMenus();
                  onOpenGames();
                }
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-100 hover:bg-blue-50/70 text-[#112A5C] hover:text-[#0B73E6] font-bold text-sm flex items-center gap-2.5 text-start transition-colors"
            >
              <Gamepad2 className="w-4 h-4 text-[#0B73E6] shrink-0" aria-hidden="true" />
              <span>Jeux et défis informatiques</span>
            </a>

            <a
              href={getContactPath()}
              data-testid="landing-mobile-contact"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  closeAllNavMenus();
                  onOpenContact();
                }
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-100 hover:bg-blue-50/70 text-[#112A5C] hover:text-[#0B73E6] font-bold text-sm flex items-center gap-2.5 text-start transition-colors"
            >
              <Mail className="w-4 h-4 text-[#0B73E6] shrink-0" aria-hidden="true" />
              <span>{t.navContact}</span>
            </a>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1160px] mx-auto px-3 sm:px-6 pt-3 sm:pt-4 pb-6 space-y-4 sm:space-y-5">
        {firestoreWarning && (
          <div
            role="alert"
            className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900"
          >
            <strong>⚠️ Firestore :</strong> {firestoreWarning}
          </div>
        )}

        {firestoreError && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-semibold text-rose-800"
          >
            <strong>⚠️ Erreur Firestore :</strong> {firestoreError}
          </div>
        )}

        {/* 1. Hero Banner bleu lumineux avec photo de la salle informatique */}
        <section
          aria-label={t.landingHeroPrefix}
          className="relative overflow-hidden rounded-[26px] sm:rounded-[30px] bg-gradient-to-r from-[#0173EC] via-[#138DF9] to-[#2BB0FF] shadow-[0_18px_42px_rgba(11,115,230,0.25)] animate-card-enter"
        >
          {/* Decorative light halos */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -start-16 w-72 h-72 rounded-full bg-white/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 end-1/4 w-80 h-64 rounded-full bg-sky-200/20 blur-3xl"
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch lg:min-h-[304px]">
            {/* Hero Left Text + Yellow CTA */}
            <div className="relative z-20 lg:col-span-6 px-6 sm:px-10 py-7 sm:py-9 lg:py-10 flex flex-col justify-center">
              <h1 className="font-display text-[29px] sm:text-[42px] lg:text-[44px] font-extrabold text-white leading-[1.09] tracking-tight drop-shadow-[0_2px_10px_rgba(8,52,132,0.28)]">
                <span className="block">{t.landingHeroPrefix}</span>
                <span className="block mt-1">
                  {t.landingHeroTitleFirst}{' '}
                  <span className="text-[#FFE033]">{t.landingHeroTitleHighlight}</span>
                </span>
              </h1>

              <p className="mt-3 sm:mt-4 text-sm sm:text-[17px] font-semibold text-white/95 leading-relaxed max-w-md drop-shadow-[0_1px_6px_rgba(8,52,132,0.2)]">
                {t.landingHeroSubtitle}
              </p>

              <div className="mt-6">
                <a
                  href={getFormationPath('word')}
                  data-testid="landing-hero-cta"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onOpenFormation('word');
                    }
                  }}
                  className="min-h-[48px] ps-2 pe-5 sm:pe-6 py-1.5 rounded-full bg-gradient-to-b from-[#FFE54C] to-[#FFC814] hover:from-[#FFE966] hover:to-[#FFBF00] text-[#112A5C] font-extrabold text-sm sm:text-[16px] inline-flex items-center gap-3 shadow-[0_10px_24px_rgba(9,45,112,0.26)] transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span className="w-9 h-9 rounded-full bg-white text-[#0B73E6] flex items-center justify-center shadow-xs shrink-0">
                    <Play className="w-4 h-4 fill-current ms-0.5 rtl:rotate-180" aria-hidden="true" />
                  </span>
                  <span>{t.landingHeroCta}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Decorative glowing lightbulb & stars at blend boundary (desktop) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 180 140"
              className="pointer-events-none hidden lg:block absolute top-3 start-[43%] z-20 w-40 h-32 drop-shadow-[0_4px_14px_rgba(255,224,51,0.35)]"
            >
              {/* Yellow & sky stars */}
              <path d="M36 22 L40 31 L50 35 L40 39 L36 48 L32 39 L22 35 L32 31 Z" fill="#FFE033" />
              <path d="M24 62 L27 69 L34 72 L27 75 L24 82 L21 75 L14 72 L21 69 Z" fill="#7DD3FC" opacity="0.9" />
              <circle cx="58" cy="18" r="2.8" fill="#FFFFFF" opacity="0.85" />
              {/* Lightbulb rays */}
              <g stroke="#FFE033" strokeWidth="3.2" strokeLinecap="round" opacity="0.95">
                <line x1="112" y1="8" x2="112" y2="17" />
                <line x1="80" y1="20" x2="87" y2="27" />
                <line x1="144" y1="20" x2="137" y2="27" />
                <line x1="69" y1="50" x2="78" y2="50" />
                <line x1="155" y1="50" x2="146" y2="50" />
              </g>
              {/* Lightbulb glass */}
              <defs>
                <radialGradient id="heroBulbGrad" cx="45%" cy="38%" r="60%">
                  <stop offset="0%" stopColor="#FFFDE0" />
                  <stop offset="55%" stopColor="#FFE548" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </radialGradient>
              </defs>
              <path
                d="M112 24 C95 24 83 36 83 51 C83 61 89 69 96 76 C99 79 100 84 100 88 L124 88 C124 84 125 79 128 76 C135 69 141 61 141 51 C141 36 129 24 112 24 Z"
                fill="url(#heroBulbGrad)"
              />
              {/* Filament */}
              <path
                d="M104 62 C104 55 107 52 109 57 C111 62 113 62 115 57 C117 52 120 55 120 62"
                fill="none"
                stroke="#FFFBEB"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {/* Screw base */}
              <rect x="100" y="88" width="24" height="5" rx="2.5" fill="#1D4ED8" />
              <rect x="101" y="94.5" width="22" height="5" rx="2.5" fill="#1E40AF" />
              <path d="M105 101 L119 101 L115 107 L109 107 Z" fill="#1E3A8A" />
            </svg>

            {/* Hero Right Computer Lab Photo (infra-informatique) */}
            <div className="lg:col-span-6 lg:static relative min-h-[210px] sm:min-h-[250px] lg:min-h-0 flex items-end justify-center overflow-hidden">
              {!heroImgFailed ? (
                <div className="w-full h-full lg:absolute lg:inset-y-0 lg:end-0 lg:w-[57%] overflow-hidden">
                  <img
                    src="/assets/aistudio/infra-informatique_ed9d3827.jpg"
                    alt="Élèves travaillant dans la salle informatique du collège"
                    width={1200}
                    height={800}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-[220px] sm:h-[260px] lg:h-full object-cover object-center"
                  />
                  {/* Smooth mobile top gradient blend */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none lg:hidden absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#138DF9] via-[#138DF9]/65 to-transparent"
                  />
                  {/* Smooth desktop horizontal gradient blend matching mockup */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none hidden lg:block absolute inset-y-0 start-0 w-44 bg-gradient-to-r from-[#138DF9] via-[#138DF9]/70 to-transparent rtl:bg-gradient-to-l"
                  />
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-white/95">
                  <GraduationCap className="w-16 h-16 mb-2" aria-hidden="true" />
                  <p className="font-display text-lg font-extrabold">
                    {t.landingHeroTitleFirst} {t.landingHeroTitleHighlight}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. Grille des 3 Espaces Principaux (Élève, Parent, Professeur) */}
        <section
          aria-label="Espaces de la plateforme"
          className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5"
        >
          {/* CARTE 1 (Ligne 1 Gauche — Bleue) : Espace Élève */}
          <article
            data-testid="landing-card-student"
            className="relative overflow-hidden bg-white rounded-[24px] border border-blue-100/80 shadow-[0_10px_30px_rgba(15,44,103,0.07)] hover:shadow-[0_16px_36px_rgba(11,115,230,0.13)] hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6 min-h-[248px] flex flex-col justify-between animate-card-enter animate-delay-1"
          >
            {/* Soft blue right decorative shape + book watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 -end-6 w-[56%] h-[82%] rounded-bl-[110px] rounded-tl-[80px] bg-gradient-to-br from-[#EFF6FF] via-[#DCEEFF] to-[#CFE5FF]"
            />
            <BookOpen
              aria-hidden="true"
              className="pointer-events-none absolute top-6 end-[28%] w-16 h-16 text-[#8FC5FF]/45 -rotate-12"
            />

            {/* Right character illustration */}
            <div className="pointer-events-none absolute bottom-[62px] end-1 sm:end-2 w-[43%] sm:w-[44%] h-[174px] sm:h-[190px] flex items-end justify-end overflow-hidden [mask-image:radial-gradient(ellipse_82%_88%_at_56%_56%,black_52%,transparent_94%)]">
              {!studentImgFailed ? (
                <img
                  src="/assets/images/student-boy.webp"
                  alt="Élève souriant avec cahiers et sac à dos"
                  width={400}
                  height={400}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setStudentImgFailed(true)}
                  className="w-full h-full object-cover object-top mix-blend-multiply"
                />
              ) : (
                <div className="w-28 h-28 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                  <GraduationCap className="w-12 h-12" aria-hidden="true" />
                </div>
              )}
            </div>

            {/* Top left content */}
            <div className="relative z-10 w-[61%] sm:w-[58%]">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-[#138DF9] to-[#005DD6] text-white flex items-center justify-center shadow-[0_8px_18px_rgba(11,115,230,0.3)] mb-3.5">
                <GraduationCap className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true" />
              </div>
              <h2 className="font-display text-xl sm:text-[23px] font-extrabold text-[#112A5C] leading-tight">
                {t.landingStudentTitle}
              </h2>
              <p className="mt-2 text-xs sm:text-[13.5px] text-slate-600 leading-relaxed font-medium">
                {t.landingStudentDesc}
              </p>
            </div>

            {/* Bottom full-width CTA pill */}
            <button
              type="button"
              data-testid="landing-btn-student"
              onClick={() => setShowStudentModal(true)}
              className="relative z-10 mt-5 w-full min-h-[44px] py-2.5 px-5 rounded-full bg-gradient-to-r from-[#0A84FA] to-[#005DD6] hover:from-[#0674E3] hover:to-[#004EB8] text-white font-bold text-sm sm:text-[15px] flex items-center justify-center gap-2 shadow-[0_8px_18px_rgba(0,93,214,0.28)] transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <span>{t.landingStudentCta}</span>
              <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </button>
          </article>

          {/* CARTE 2 (Ligne 1 Droite — Verte) : Espace Parent */}
          <article
            data-testid="landing-card-parent"
            className="relative overflow-hidden bg-white rounded-[24px] border border-emerald-100/80 shadow-[0_10px_30px_rgba(15,44,103,0.07)] hover:shadow-[0_16px_36px_rgba(5,150,105,0.13)] hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6 min-h-[248px] flex flex-col justify-between animate-card-enter animate-delay-2"
          >
            {/* Soft green right decorative shape + home watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 -end-6 w-[56%] h-[82%] rounded-bl-[110px] rounded-tl-[80px] bg-gradient-to-br from-[#ECFDF5] via-[#D8FAEA] to-[#C3F3DD]"
            />
            <Home
              aria-hidden="true"
              className="pointer-events-none absolute top-6 end-[28%] w-16 h-16 text-[#6EE7B7]/45"
            />

            {/* Right character illustration */}
            <div className="pointer-events-none absolute bottom-[62px] end-1 sm:end-2 w-[43%] sm:w-[44%] h-[174px] sm:h-[190px] flex items-end justify-end overflow-hidden [mask-image:radial-gradient(ellipse_82%_88%_at_56%_56%,black_52%,transparent_94%)]">
              {!parentImgFailed ? (
                <img
                  src="/assets/images/parent-family.webp"
                  alt="Famille et enfant utilisant une tablette éducative"
                  width={400}
                  height={400}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setParentImgFailed(true)}
                  className="w-full h-full object-cover object-top mix-blend-multiply"
                />
              ) : (
                <div className="w-28 h-28 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                  <Users className="w-12 h-12" aria-hidden="true" />
                </div>
              )}
            </div>

            {/* Top left content */}
            <div className="relative z-10 w-[61%] sm:w-[58%]">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-[#17C47E] to-[#04905B] text-white flex items-center justify-center shadow-[0_8px_18px_rgba(4,144,91,0.3)] mb-3.5">
                <Users className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true" />
              </div>
              <h2 className="font-display text-xl sm:text-[23px] font-extrabold text-[#112A5C] leading-tight">
                {t.landingParentTitle}
              </h2>
              <p className="mt-2 text-xs sm:text-[13.5px] text-slate-600 leading-relaxed font-medium">
                {t.landingParentDesc}
              </p>
            </div>

            {/* Bottom full-width CTA pill */}
            <button
              type="button"
              data-testid="landing-btn-parent"
              onClick={onOpenParentModal}
              className="relative z-10 mt-5 w-full min-h-[44px] py-2.5 px-5 rounded-full bg-gradient-to-r from-[#12B374] to-[#048653] hover:from-[#0FA369] hover:to-[#037548] text-white font-bold text-sm sm:text-[15px] flex items-center justify-center gap-2 shadow-[0_8px_18px_rgba(4,134,83,0.28)] transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <span>{t.landingParentCta}</span>
              <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </button>
          </article>

          {/* CARTE 3 (Ligne 2 Gauche — Bleu Marine) : Espace Professeur */}
          <article
            data-testid="landing-card-prof"
            className="relative overflow-hidden bg-white rounded-[24px] border border-blue-100/80 shadow-[0_10px_30px_rgba(15,44,103,0.07)] hover:shadow-[0_16px_36px_rgba(13,52,118,0.15)] hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6 min-h-[248px] flex flex-col justify-between animate-card-enter animate-delay-3"
          >
            {/* Soft navy-sky right decorative shape */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 -end-6 w-[56%] h-[82%] rounded-bl-[110px] rounded-tl-[80px] bg-gradient-to-br from-[#EEF4FF] via-[#DCE7FA] to-[#CBDDFB]"
            />

            {/* Right character illustration */}
            <div className="pointer-events-none absolute bottom-[62px] end-1 sm:end-2 w-[43%] sm:w-[44%] h-[174px] sm:h-[190px] flex items-end justify-end overflow-hidden [mask-image:radial-gradient(ellipse_82%_88%_at_56%_56%,black_52%,transparent_94%)]">
              {!teacherImgFailed ? (
                <img
                  src="/assets/images/teacher.webp"
                  alt="Professeur d'informatique devant son tableau"
                  width={400}
                  height={400}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setTeacherImgFailed(true)}
                  className="w-full h-full object-cover object-top mix-blend-multiply"
                />
              ) : (
                <div className="w-28 h-28 rounded-full bg-blue-100 flex items-center justify-center text-[#0D3476]">
                  <Presentation className="w-12 h-12" aria-hidden="true" />
                </div>
              )}
            </div>

            {/* Top left content */}
            <div className="relative z-10 w-[61%] sm:w-[58%]">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-[#134696] to-[#08265C] text-white flex items-center justify-center shadow-[0_8px_18px_rgba(8,38,92,0.3)] mb-3.5">
                <Presentation className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true" />
              </div>
              <h2 className="font-display text-xl sm:text-[23px] font-extrabold text-[#112A5C] leading-tight">
                {t.landingProfTitle}
              </h2>
              <p className="mt-2 text-xs sm:text-[13.5px] text-slate-600 leading-relaxed font-medium">
                {t.landingProfDesc}
              </p>
            </div>

            {/* Bottom full-width CTA pill */}
            <button
              type="button"
              data-testid="landing-btn-prof"
              onClick={onOpenProfModal}
              className="relative z-10 mt-5 w-full min-h-[44px] py-2.5 px-5 rounded-full bg-gradient-to-r from-[#0E3A85] to-[#062154] hover:from-[#0B3070] hover:to-[#04183E] text-white font-bold text-sm sm:text-[15px] flex items-center justify-center gap-2 shadow-[0_8px_18px_rgba(6,33,84,0.3)] transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <span>{t.landingProfCta}</span>
              <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </button>
          </article>
        </section>

        {/* 3. Nouvelle carte : Jeux et défis informatiques (ajoutée sans remplacer les 3 cartes existantes) */}
        <section aria-label="Jeux et défis informatiques" className="pt-1">
          <a
            href={getGamesPath()}
            data-testid="landing-card-games"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                closeAllNavMenus();
                onOpenGames();
              }
            }}
            className="group relative overflow-hidden bg-white rounded-[24px] border border-blue-100/90 shadow-[0_10px_30px_rgba(15,44,103,0.07)] hover:shadow-[0_18px_42px_rgba(11,115,230,0.15)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.996] transition-all duration-200 grid grid-cols-1 md:grid-cols-12 items-stretch focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {/* Soft blue/amber atmospheric corner accent matching the site palette */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 -end-10 w-[44%] h-[115%] rounded-bl-[140px] bg-gradient-to-br from-[#EFF6FF] via-[#DCEEFF] to-[#FEF3C7]/45"
            />

            {/* Left Zone: Icon, Title, Description, 8 categories inline metadata, CTA */}
            <div className="relative z-10 md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-[#0B73E6] to-[#0E3F8A] text-amber-300 flex items-center justify-center shadow-[0_8px_20px_rgba(11,115,230,0.28)] shrink-0 group-hover:scale-105 transition-transform duration-200">
                    <Trophy className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0B73E6]">
                      1APIC · 2APIC · 3APIC
                    </p>
                    <h2 className="font-display text-2xl sm:text-[26px] font-extrabold text-[#112A5C] leading-tight text-balance">
                      Jeux et défis informatiques
                    </h2>
                  </div>
                </div>

                <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-2xl">
                  Relevez des défis ludiques et interactifs adaptés à votre niveau scolaire pour renforcer vos compétences numériques tout en vous amusant.
                </p>

                <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
                  1. Culture informatique <span aria-hidden="true">·</span> 2. Défis HTML/CSS{' '}
                  <span aria-hidden="true">·</span> 3. Défis Scratch{' '}
                  <span aria-hidden="true">·</span> 4. Défis Python{' '}
                  <span aria-hidden="true">·</span> 5. Défis Excel{' '}
                  <span aria-hidden="true">·</span> 6. Robotique{' '}
                  <span aria-hidden="true">·</span> 7. Cybersécurité{' '}
                  <span aria-hidden="true">·</span> 8. Logique et algorithmes
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <span className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-gradient-to-r from-[#0A84FA] to-[#005DD6] group-hover:from-[#0674E3] group-hover:to-[#004EB8] text-white font-bold text-sm sm:text-[15px] shadow-[0_8px_18px_rgba(0,93,214,0.28)] transition-all whitespace-nowrap">
                  <Gamepad2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Explorer les défis</span>
                  <ArrowRight
                    className="w-4 h-4 shrink-0 rtl:rotate-180 group-hover:translate-x-0.5 transition-transform duration-200"
                    aria-hidden="true"
                  />
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  8 catégories · 72 activités interactives
                </span>
              </div>
            </div>

            {/* Right Zone: Attached full-color 3:2 poster of Jeux et défis informatiques */}
            <div className="relative z-10 md:col-span-6 flex items-center justify-center p-4 sm:p-6 md:ps-2 md:pe-6">
              {!gamesImgFailed ? (
                <img
                  src={JEUX_DEFIS_IMAGE_SRC}
                  alt="Jeux et défis informatiques : 1APIC, 2APIC et 3APIC — les 8 catégories de défis"
                  width={1536}
                  height={1024}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setGamesImgFailed(true)}
                  className="w-full aspect-[3/2] rounded-2xl object-cover border border-blue-200/80 shadow-[0_10px_28px_rgba(15,44,103,0.12)] group-hover:scale-[1.02] transition-transform duration-200"
                />
              ) : (
                <div className="w-full min-h-[180px] rounded-2xl bg-gradient-to-br from-blue-50 to-amber-50 flex flex-col items-center justify-center gap-2 text-[#0B73E6] p-6">
                  <Gamepad2 className="w-12 h-12" aria-hidden="true" />
                  <span className="text-sm font-bold text-[#112A5C]">
                    Jeux et défis informatiques
                  </span>
                </div>
              )}
            </div>
          </a>
        </section>
      </main>

      {/* Footer blanc avec séparateurs verticaux + vagues bleues en bas */}
      <footer className="mt-auto w-full relative bg-white/95 border-t border-blue-100/80 shadow-[0_-4px_20px_rgba(15,44,103,0.04)] overflow-hidden">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-4 pb-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:text-sm font-bold text-[#112A5C]">
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <BookOpen className="w-4 h-4 text-[#0B73E6] shrink-0" aria-hidden="true" />
            <span>
              {t.landingBrandTop} {t.landingBrandHighlight}
            </span>
          </span>

          <span aria-hidden="true" className="hidden sm:inline-block h-4 w-px bg-slate-300" />

          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <SchoolIcon className="w-4 h-4 text-[#113577] shrink-0" aria-hidden="true" />
            <span>{primarySchool?.nomEcole || t.landingFooterSchoolFallback}</span>
          </span>

          <span aria-hidden="true" className="hidden sm:inline-block h-4 w-px bg-slate-300" />

          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <User className="w-4 h-4 text-[#113577] shrink-0" aria-hidden="true" />
            <span>{t.landingFooterProf}</span>
          </span>

          <span aria-hidden="true" className="hidden sm:inline-block h-4 w-px bg-slate-300" />

          <span className="whitespace-nowrap tabular-nums">{t.landingFooterYear}</span>
        </div>

        <nav
          aria-label="Formations informatiques en ligne"
          className="max-w-[1160px] mx-auto px-4 sm:px-6 pb-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] sm:text-xs font-semibold text-slate-600"
        >
          {formationTracks.map((track) => (
            <a
              key={track.id}
              href={getFormationPath(track.id)}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  handleSelectFormationTrack(track.id);
                }
              }}
              className="hover:text-[#0B73E6] hover:underline transition-colors whitespace-nowrap"
            >
              {track.title}
            </a>
          ))}
          <a
            href={getContactPath()}
            data-testid="landing-footer-contact"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                closeAllNavMenus();
                onOpenContact();
              }
            }}
            className="hover:text-[#0B73E6] hover:underline transition-colors whitespace-nowrap"
          >
            {t.navContact}
          </a>
        </nav>

        {/* Bottom decorative blue waves */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 72"
          preserveAspectRatio="none"
          className="block w-full h-7 sm:h-10"
        >
          <path
            d="M0,36 C240,8 480,62 720,34 C960,6 1200,56 1440,26 L1440,72 L0,72 Z"
            fill="#60B3FF"
            opacity="0.55"
          />
          <path
            d="M0,46 C300,18 620,66 960,36 C1160,18 1320,46 1440,38 L1440,72 L0,72 Z"
            fill="#0A76EB"
          />
          <path
            d="M0,58 C380,40 780,74 1140,48 C1280,38 1380,50 1440,54 L1440,72 L0,72 Z"
            fill="#0455BF"
          />
        </svg>
      </footer>

      {/* Modal Identification Élève (Inscrire + Connexion + Pending en temps réel) */}
      {showStudentModal && (
        <StudentIdentificationModal
          schools={schools}
          students={students}
          pendingRequest={pendingRequest}
          wasRefused={wasRefused}
          onSubmitRequest={onSubmitRequest}
          onReconnectValidatedStudent={onReconnectValidatedStudent}
          onResetPending={onResetPending}
          onOpenProfModal={() => {
            setShowStudentModal(false);
            onOpenProfModal();
          }}
          onClose={() => setShowStudentModal(false)}
        />
      )}
    </div>
  );
}
