import { Lock, LogOut, ShieldCheck } from 'lucide-react';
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

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-2.5 sm:px-6 h-16 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('accueil')}
          className="text-sm sm:text-lg lg:text-xl font-extrabold tracking-tight text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 sm:gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg px-1"
          dir="ltr"
        >
          <span aria-hidden="true">🤖</span>
          <span className="robotix-logo-brand">Informatique collège</span>
        </button>

        {/* Zone 2: 4 primary navigation tabs */}
        <nav
          aria-label="Navigation principale"
          className="hidden lg:flex items-center gap-2 xl:gap-4"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg px-2 ${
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
              className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 max-w-[180px] truncate"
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
        className="lg:hidden border-t border-slate-100 bg-white px-1.5 py-1.5 grid grid-cols-4 gap-1"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap flex flex-col items-center justify-center gap-0.5 min-w-0 ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span aria-hidden="true" className="text-sm leading-none">{item.emoji}</span>
              <span className="truncate max-w-full">{item.mobileLabel ?? item.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
