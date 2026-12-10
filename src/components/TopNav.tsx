import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Home,
  Lock,
  LogOut,
  Monitor,
  ShieldCheck,
  User,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { ActiveTab, Student } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { ONLINE_SOFTWARE_LINKS } from '../utils/robotixLogic';
import { LanguageSwitcher } from './LanguageSwitcher';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  student?: Student | null;
  onLogoutStudent?: () => void;
  isProfMode: boolean;
  profEmail?: string | null;
  pendingCount: number;
  onClickModeProf: () => void;
  onLogoutProf?: () => void;
}

function EducationalMascotLogo() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-9 h-9 sm:w-12 sm:h-12 shrink-0 drop-shadow-sm"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mascotSky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DBEAFE" />
          <stop offset="100%" stopColor="#93C5FD" />
        </linearGradient>
        <linearGradient id="mascotBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="34" r="27" fill="url(#mascotSky)" opacity="0.65" />
      {/* Graduation cap */}
      <polygon points="32,5 52,13 32,20 12,13" fill="#1E3A8A" />
      <rect x="21" y="15" width="22" height="5" rx="2.5" fill="#1D4ED8" />
      <line x1="48" y1="14" x2="48" y2="24" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="48" cy="25" r="2.2" fill="#FBBF24" />
      {/* Friendly head */}
      <rect x="16" y="19" width="32" height="23" rx="10" fill="url(#mascotBody)" stroke="#BFDBFE" strokeWidth="1.5" />
      {/* Blue ear headphones */}
      <rect x="12" y="25" width="5" height="11" rx="2.5" fill="#2563EB" />
      <rect x="47" y="25" width="5" height="11" rx="2.5" fill="#2563EB" />
      {/* Visor & smiling eyes */}
      <rect x="20" y="23" width="24" height="14" rx="6" fill="#0F172A" />
      <circle cx="27" cy="30" r="2.7" fill="#38BDF8" />
      <circle cx="37" cy="30" r="2.7" fill="#38BDF8" />
      <path d="M28 34 Q32 37 36 34" stroke="#60A5FA" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      {/* Open blue book held below */}
      <path d="M16 44 Q24 41 32 45 L32 58 Q24 54 16 57 Z" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.5" />
      <path d="M48 44 Q40 41 32 45 L32 58 Q40 54 48 57 Z" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="1.5" />
      <line x1="20" y1="49" x2="28" y2="49" stroke="#DBEAFE" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="36" y1="49" x2="44" y2="49" stroke="#DBEAFE" strokeWidth="1.6" strokeLinecap="round" />
      {/* Little gold spark */}
      <circle cx="55" cy="20" r="2.2" fill="#FACC15" />
    </svg>
  );
}

export function TopNav({
  activeTab,
  onSelectTab,
  student,
  onLogoutStudent,
  isProfMode,
  profEmail = null,
  pendingCount,
  onClickModeProf,
  onLogoutProf,
}: TopNavProps) {
  const { t } = useLanguage();
  const [desktopHoverOpen, setDesktopHoverOpen] = useState(false);
  const [desktopPinnedOpen, setDesktopPinnedOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const mobileBarRef = useRef<HTMLElement>(null);

  const desktopMenuOpen = desktopHoverOpen || desktopPinnedOpen;

  const closeDesktopMenu = () => {
    setDesktopHoverOpen(false);
    setDesktopPinnedOpen(false);
  };

  useEffect(() => {
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      const inHeader = headerRef.current?.contains(target) ?? false;
      const inMobileBar = mobileBarRef.current?.contains(target) ?? false;
      if (!inHeader && !inMobileBar) {
        closeDesktopMenu();
        setMobileMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDesktopMenu();
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const navItems: {
    id: Exclude<ActiveTab, 'prof'>;
    label: string;
    mobileLabel?: string;
    Icon: LucideIcon;
  }[] = [
    { id: 'accueil', label: t.navAccueil, Icon: Home },
    { id: 'lecons', label: t.navLecons, Icon: BookOpen },
    { id: 'ateliers', label: t.navAteliers, Icon: Wrench },
    { id: 'profil', label: t.navProfil, mobileLabel: t.navProfilMobile, Icon: User },
  ];

  const handleSelectNavTab = (tab: Exclude<ActiveTab, 'prof'>) => {
    closeDesktopMenu();
    setMobileMenuOpen(false);
    onSelectTab(tab);
  };

  return (
    <>
      <header
        ref={headerRef}
        className="sticky top-0 z-30 bg-gradient-to-b from-[#EFF6FF]/95 via-white/95 to-white/95 backdrop-blur-md border-b border-blue-100/80 shadow-[0_2px_14px_rgba(30,58,138,0.05)]"
      >
        {/* Top Brand + Language + Profile + Actions Row */}
        <div className="max-w-6xl mx-auto px-2.5 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 sm:gap-4">
          {/* Left: Mascot + Brand Title + Slogan */}
          <button
            type="button"
            onClick={() => handleSelectNavTab('accueil')}
            className="min-w-0 flex items-center gap-2 sm:gap-3 text-start rounded-2xl p-0.5 sm:p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 group"
          >
            <EducationalMascotLogo />
            <div className="min-w-0">
              <span
                dir="ltr"
                className="robotix-logo-brand block text-[13.5px] sm:text-xl font-extrabold tracking-tight text-[#0F2C67] group-hover:text-blue-700 transition-colors truncate"
              >
                Informatique Collège
              </span>
              <span className="block text-[9.5px] sm:text-xs font-semibold italic text-blue-600 truncate">
                {t.brandSlogan}
              </span>
            </div>
          </button>

          {/* Right: Language Switcher + Prof/Logout + Profile Icon */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <LanguageSwitcher compact />

            {isProfMode && profEmail && (
              <span
                title={profEmail}
                className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 max-w-[150px] truncate"
              >
                {profEmail}
              </span>
            )}

            <button
              type="button"
              onClick={onClickModeProf}
              aria-label={isProfMode ? t.espaceProf : t.modeProf}
              title={isProfMode ? t.espaceProf : t.modeProf}
              className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isProfMode
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-xs'
                  : 'text-slate-600 hover:text-blue-700 bg-white/90 hover:bg-blue-50 border border-blue-100'
              }`}
            >
              {isProfMode ? (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden lg:inline">
                {isProfMode ? t.espaceProf : t.modeProf}
              </span>
              {isProfMode && pendingCount > 0 && (
                <span className="font-mono text-[11px] font-bold">({pendingCount})</span>
              )}
            </button>

            {student && onLogoutStudent && (
              <button
                type="button"
                onClick={onLogoutStudent}
                aria-label={t.logout}
                title={`${t.logout} (${student.prenom} ${student.nom})`}
                className="px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border border-rose-200 bg-rose-50/90 text-rose-700 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">{t.logout}</span>
              </button>
            )}

            {isProfMode && onLogoutProf && (
              <button
                type="button"
                onClick={onLogoutProf}
                aria-label="Déconnexion Professeur"
                title={profEmail ? `Déconnexion (${profEmail})` : 'Déconnexion'}
                className="px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border border-rose-200 bg-rose-50/90 text-rose-700 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">{t.logout}</span>
              </button>
            )}

            {/* Profile circular icon button */}
            <button
              type="button"
              onClick={() => handleSelectNavTab('profil')}
              aria-label={t.navProfil}
              title={
                student
                  ? `${student.prenom} ${student.nom} — ${t.navProfil}`
                  : t.navProfil
              }
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full p-0.5 flex items-center justify-center shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                activeTab === 'profil'
                  ? 'ring-2 ring-blue-600 ring-offset-2 bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm'
                  : 'border-2 border-blue-500/80 bg-gradient-to-br from-blue-500 to-blue-700 text-white hover:scale-105 shadow-xs'
              }`}
            >
              {student?.photo_URL ? (
                <img
                  src={student.photo_URL}
                  alt={`${student.prenom} ${student.nom}`}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <User className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Desktop & Tablet Navigation Strip */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:block border-t border-blue-100/70 bg-white/90"
        >
          <div className="max-w-6xl mx-auto px-3 sm:px-6 grid grid-cols-[repeat(4,minmax(0,1fr))_auto] items-stretch">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const NavIcon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNavTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-2.5 px-3 text-xs lg:text-sm font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                    isActive
                      ? 'bg-gradient-to-b from-[#EEF5FF] to-[#DCEBFF] text-blue-700'
                      : 'text-slate-600 hover:text-blue-700 hover:bg-blue-50/40'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-xl inline-flex items-center justify-center transition-colors ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <NavIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </span>
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 inset-x-3 h-[3px] rounded-t-full bg-blue-600" />
                  )}
                </button>
              );
            })}

            {/* Preserved Logiciels en ligne menu */}
            <div
              className="relative flex"
              onMouseEnter={() => setDesktopHoverOpen(true)}
              onMouseLeave={() => setDesktopHoverOpen(false)}
            >
              <button
                type="button"
                onClick={() => {
                  if (desktopPinnedOpen) {
                    closeDesktopMenu();
                  } else {
                    setDesktopPinnedOpen(true);
                  }
                }}
                aria-expanded={desktopMenuOpen}
                aria-haspopup="menu"
                className={`w-full py-2.5 px-3 text-xs lg:text-sm font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                  desktopMenuOpen
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:text-blue-700 hover:bg-blue-50/40'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-xl inline-flex items-center justify-center ${
                    desktopMenuOpen
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />
                </span>
                <span className="truncate">{t.navOnlineSoftware}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                    desktopMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {desktopMenuOpen && (
                <div className="absolute end-0 top-full pt-1.5 z-50">
                  <div
                    role="menu"
                    aria-label={t.navOnlineSoftware}
                    className="w-72 bg-white rounded-2xl border border-blue-100 shadow-xl p-2 space-y-1"
                  >
                    {ONLINE_SOFTWARE_LINKS.map((software) => {
                      const isWord = software.id === 'word';
                      return (
                        <a
                          key={software.id}
                          role="menuitem"
                          href={software.url}
                          target={software.target}
                          rel="noopener noreferrer"
                          onClick={closeDesktopMenu}
                          className={`flex items-center justify-between gap-3 p-2.5 rounded-xl transition-colors group ${
                            isWord ? 'hover:bg-blue-50/80' : 'hover:bg-emerald-50/80'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow-xs ${
                                isWord ? 'bg-blue-600' : 'bg-emerald-600'
                              }`}
                            >
                              {isWord ? (
                                <FileText className="w-5 h-5" aria-hidden="true" />
                              ) : (
                                <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-bold text-slate-900 leading-tight truncate ${
                                  isWord
                                    ? 'group-hover:text-blue-700'
                                    : 'group-hover:text-emerald-700'
                                }`}
                              >
                                {isWord ? t.navWordOnline : t.navExcelOnline}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5 leading-tight truncate">
                                {isWord ? t.navWordSubtitle : t.navExcelSubtitle}
                              </p>
                            </div>
                          </div>
                          <ExternalLink
                            className={`w-4 h-4 text-slate-400 shrink-0 transition-colors ${
                              isWord
                                ? 'group-hover:text-blue-600'
                                : 'group-hover:text-emerald-600'
                            }`}
                            aria-hidden="true"
                          />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </nav>
      </header>

      {/* Mobile Fixed Bottom Ergonomic Navigation Bar */}
      <nav
        ref={mobileBarRef}
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-blue-100 shadow-[0_-6px_24px_rgba(15,44,103,0.1)] px-1.5 pt-1 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
      >
        {mobileMenuOpen && (
          <div
            id="mobile-online-software-menu"
            className="absolute bottom-full inset-x-2 mb-2 bg-white rounded-2xl border border-blue-100 shadow-2xl p-2.5 grid grid-cols-1 gap-2"
          >
            {ONLINE_SOFTWARE_LINKS.map((software) => {
              const isWord = software.id === 'word';
              return (
                <a
                  key={software.id}
                  href={software.url}
                  target={software.target}
                  rel="noopener noreferrer"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-100 transition-colors ${
                    isWord ? 'bg-blue-50/40 hover:border-blue-300' : 'bg-emerald-50/40 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 ${
                        isWord ? 'bg-blue-600' : 'bg-emerald-600'
                      }`}
                    >
                      {isWord ? (
                        <FileText className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {isWord ? t.navWordOnline : t.navExcelOnline}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {isWord ? t.navWordSubtitle : t.navExcelSubtitle}
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                </a>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-5 items-stretch gap-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const NavIcon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNavTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 px-1 rounded-xl text-[10.5px] font-bold transition-all flex flex-col items-center justify-center gap-0.5 whitespace-nowrap ${
                  isActive
                    ? 'text-blue-700'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span
                  className={`w-8 h-7 rounded-xl inline-flex items-center justify-center transition-colors ${
                    isActive ? 'bg-blue-600 text-white shadow-xs' : 'bg-transparent'
                  }`}
                >
                  <NavIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                </span>
                <span className="truncate max-w-full">{item.mobileLabel ?? item.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 inset-x-2.5 h-[3px] rounded-full bg-blue-600" />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-online-software-menu"
            className={`relative py-1.5 px-1 rounded-xl text-[10.5px] font-bold transition-all flex flex-col items-center justify-center gap-0.5 whitespace-nowrap ${
              mobileMenuOpen
                ? 'text-blue-700 bg-blue-50'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span
              className={`w-8 h-7 rounded-xl inline-flex items-center justify-center ${
                mobileMenuOpen ? 'bg-blue-600 text-white' : ''
              }`}
            >
              <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />
            </span>
            <span className="truncate max-w-full inline-flex items-center gap-0.5">
              <span className="truncate">{t.navOnlineSoftwareMobile}</span>
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
