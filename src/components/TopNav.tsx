import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import type { ActiveTab, Student } from '../types';
import { useLanguage } from '../context/LanguageContext';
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

  const desktopMenuOpen = desktopHoverOpen || desktopPinnedOpen;

  const closeDesktopMenu = () => {
    setDesktopHoverOpen(false);
    setDesktopPinnedOpen(false);
  };

  useEffect(() => {
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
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
    emoji: string;
  }[] = [
    { id: 'accueil', label: t.navAccueil, emoji: '🏠' },
    { id: 'lecons', label: t.navLecons, emoji: '📚' },
    { id: 'ateliers', label: t.navAteliers, emoji: '🔧' },
    { id: 'profil', label: t.navProfil, mobileLabel: t.navProfilMobile, emoji: '🏅' },
  ];

  const handleSelectNavTab = (tab: Exclude<ActiveTab, 'prof'>) => {
    closeDesktopMenu();
    setMobileMenuOpen(false);
    onSelectTab(tab);
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200"
    >
      <div className="max-w-6xl mx-auto px-2.5 sm:px-6 h-16 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => handleSelectNavTab('accueil')}
          className="text-sm sm:text-base lg:text-lg font-extrabold tracking-tight text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 sm:gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg px-1"
          dir="ltr"
        >
          <span aria-hidden="true">🤖</span>
          <span className="robotix-logo-brand">Informatique collège</span>
        </button>

        {/* Zone 2: 4 primary navigation tabs + Logiciels en ligne dropdown */}
        <nav
          aria-label="Navigation principale"
          className="hidden lg:flex items-center gap-1 xl:gap-3"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNavTab(item.id)}
                className={`relative py-2 text-[13px] xl:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg px-1.5 xl:px-2 ${
                  isActive
                    ? 'text-blue-600'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span aria-hidden="true">{item.emoji}</span>
                <span>{item.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 left-1 right-1 h-0.5 rounded-full bg-blue-600" />
                )}
              </button>
            );
          })}

          <div
            className="relative"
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
              className={`py-2 text-[13px] xl:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg px-1.5 xl:px-2 ${
                desktopMenuOpen
                  ? 'text-blue-600 bg-blue-50/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span aria-hidden="true">💻</span>
              <span>{t.navOnlineSoftware}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  desktopMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {desktopMenuOpen && (
              <div className="absolute start-0 top-full pt-1.5 z-50">
                <div
                  role="menu"
                  aria-label={t.navOnlineSoftware}
                  className="w-72 bg-white rounded-2xl border border-slate-200 shadow-xl p-2 space-y-1"
                >
                  <a
                    role="menuitem"
                    href="https://docs.new"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={closeDesktopMenu}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-blue-50/80 transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <FileText className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 group-hover:text-blue-700 leading-tight truncate">
                          {t.navWordOnline}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 leading-tight truncate">
                          {t.navWordSubtitle}
                        </p>
                      </div>
                    </div>
                    <ExternalLink
                      className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0 transition-colors"
                      aria-hidden="true"
                    />
                  </a>

                  <a
                    role="menuitem"
                    href="https://sheets.new"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={closeDesktopMenu}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-emerald-50/80 transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 leading-tight truncate">
                          {t.navExcelOnline}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 leading-tight truncate">
                          {t.navExcelSubtitle}
                        </p>
                      </div>
                    </div>
                    <ExternalLink
                      className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 shrink-0 transition-colors"
                      aria-hidden="true"
                    />
                  </a>
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Language Switcher + Student Logout + Mode Prof */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LanguageSwitcher compact />
          {student && onLogoutStudent && (
            <button
              type="button"
              onClick={onLogoutStudent}
              aria-label={t.logout}
              title={`${t.logout} (${student.prenom} ${student.nom})`}
              className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border border-rose-200 bg-rose-50/90 text-rose-700 hover:bg-rose-100 hover:border-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.logout}</span>
            </button>
          )}
          {isProfMode && profEmail && (
            <span
              title={profEmail}
              className="hidden 2xl:inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 max-w-[160px] truncate"
            >
              {profEmail}
            </span>
          )}
          <button
            type="button"
            onClick={onClickModeProf}
            aria-label={isProfMode ? t.espaceProf : t.modeProf}
            className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              isProfMode
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {isProfMode ? (
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isProfMode ? t.espaceProf : t.modeProf}
            </span>
            {isProfMode && pendingCount > 0 && (
              <span className="font-mono text-[11px] font-bold">({pendingCount})</span>
            )}
          </button>
          {isProfMode && onLogoutProf && (
            <button
              type="button"
              onClick={onLogoutProf}
              aria-label="Déconnexion Professeur"
              title={profEmail ? `Déconnexion (${profEmail})` : 'Déconnexion'}
              className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border border-rose-200 bg-rose-50/90 text-rose-700 hover:bg-rose-100 hover:border-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile & tablet navigation row */}
      <nav
        aria-label="Navigation mobile"
        className="lg:hidden border-t border-slate-100 bg-white px-1.5 py-1.5 flex items-stretch justify-between gap-0.5"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNavTab(item.id)}
              className={`relative py-1.5 px-1.5 rounded-lg text-[10.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex flex-col items-center justify-center gap-0.5 ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span aria-hidden="true" className="text-sm leading-none">{item.emoji}</span>
              <span>{item.mobileLabel ?? item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-online-software-menu"
          className={`relative py-1.5 px-1.5 rounded-lg text-[10.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex flex-col items-center justify-center gap-0.5 ${
            mobileMenuOpen
              ? 'bg-blue-50 text-blue-700'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span aria-hidden="true" className="text-sm leading-none">💻</span>
          <span className="inline-flex items-center gap-0.5">
            <span>{t.navOnlineSoftware}</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform duration-150 ${
                mobileMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </span>
        </button>
      </nav>

      {/* Mobile submenu for Logiciels en ligne */}
      {mobileMenuOpen && (
        <div
          id="mobile-online-software-menu"
          className="lg:hidden border-t border-slate-100 bg-slate-50 px-3 py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2"
        >
          <a
            href="https://docs.new"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {t.navWordOnline}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {t.navWordSubtitle}
                </p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          </a>

          <a
            href="https://sheets.new"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-300 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {t.navExcelOnline}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {t.navExcelSubtitle}
                </p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          </a>
        </div>
      )}
    </header>
  );
}
