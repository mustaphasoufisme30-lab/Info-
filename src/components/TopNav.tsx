import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckCheck,
  ChevronDown,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Gamepad2,
  Globe,
  GraduationCap,
  Home,
  Lock,
  LogOut,
  Monitor,
  ShieldCheck,
  Terminal,
  User,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { ActiveTab, FormationTrack, Student } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { formatLevelForLang } from '../utils/i18n';
import {
  ONLINE_SOFTWARE_LINKS,
  getAvatarEmoji,
  type AppNotificationItem,
} from '../utils/robotixLogic';
import { getFormationPath } from '../utils/formationLogic';
import { LanguageSwitcher } from './LanguageSwitcher';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectFormation?: (track: FormationTrack) => void;
  student?: Student | null;
  onLogoutStudent?: () => void;
  isProfMode: boolean;
  profEmail?: string | null;
  pendingCount: number;
  notifications?: AppNotificationItem[];
  onOpenLessonFromNotification?: (lessonId: string) => void;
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
  onSelectFormation,
  student,
  onLogoutStudent,
  isProfMode,
  profEmail = null,
  pendingCount,
  notifications = [],
  onOpenLessonFromNotification,
  onClickModeProf,
  onLogoutProf,
}: TopNavProps) {
  const { lang, t } = useLanguage();
  const [desktopHoverOpen, setDesktopHoverOpen] = useState(false);
  const [desktopPinnedOpen, setDesktopPinnedOpen] = useState(false);
  const [formationHoverOpen, setFormationHoverOpen] = useState(false);
  const [formationPinnedOpen, setFormationPinnedOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileFormationOpen, setMobileFormationOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const mobileBarRef = useRef<HTMLElement>(null);

  const notifStorageKey = `robotix_read_notifs_${student?.id ?? (isProfMode ? 'prof' : 'guest')}`;
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(notifStorageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(notifStorageKey);
      setReadNotifIds(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setReadNotifIds([]);
    }
  }, [notifStorageKey]);

  const unreadNotifications = notifications.filter((n) => !readNotifIds.includes(n.id));
  const unreadNotifCount = unreadNotifications.length;

  const persistReadNotifs = (nextIds: string[]) => {
    setReadNotifIds(nextIds);
    try {
      localStorage.setItem(notifStorageKey, JSON.stringify(nextIds));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleMarkAllNotifsRead = () => {
    const merged = Array.from(new Set([...readNotifIds, ...notifications.map((n) => n.id)]));
    persistReadNotifs(merged);
  };

  const handleOpenNotification = (item: AppNotificationItem) => {
    if (!readNotifIds.includes(item.id)) {
      persistReadNotifs([...readNotifIds, item.id]);
    }
    setNotifMenuOpen(false);
    setProfileMenuOpen(false);
    closeDesktopMenu();
    setMobileMenuOpen(false);
    if (item.lessonId && onOpenLessonFromNotification) {
      onOpenLessonFromNotification(item.lessonId);
      return;
    }
    onSelectTab(item.targetTab);
  };

  const desktopMenuOpen = desktopHoverOpen || desktopPinnedOpen;
  const formationMenuOpen = formationHoverOpen || formationPinnedOpen;
  const isFormationActive =
    activeTab === 'formation-word' ||
    activeTab === 'formation-excel' ||
    activeTab === 'formation-web' ||
    activeTab === 'formation-python';

  const closeDesktopMenu = () => {
    setDesktopHoverOpen(false);
    setDesktopPinnedOpen(false);
    setFormationHoverOpen(false);
    setFormationPinnedOpen(false);
  };

  useEffect(() => {
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      const inHeader = headerRef.current?.contains(target) ?? false;
      const inMobileBar = mobileBarRef.current?.contains(target) ?? false;
      if (!inHeader && !inMobileBar) {
        closeDesktopMenu();
        setMobileMenuOpen(false);
        setMobileFormationOpen(false);
        setProfileMenuOpen(false);
        setNotifMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDesktopMenu();
        setMobileMenuOpen(false);
        setMobileFormationOpen(false);
        setProfileMenuOpen(false);
        setNotifMenuOpen(false);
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

  const beforeFormationNavItems: {
    id: Exclude<
      ActiveTab,
      'prof' | 'formation-word' | 'formation-excel' | 'formation-web' | 'formation-python'
    >;
    label: string;
    mobileLabel?: string;
    Icon: LucideIcon;
  }[] = [
    { id: 'accueil', label: t.navAccueil, Icon: Home },
    { id: 'lecons', label: t.navLecons, Icon: BookOpen },
  ];

  const jeuxNavLabel = lang === 'ar' ? 'الألعاب' : lang === 'en' ? 'Games' : 'Jeux';
  const afterFormationNavItems: {
    id: Exclude<
      ActiveTab,
      'prof' | 'formation-word' | 'formation-excel' | 'formation-web' | 'formation-python'
    >;
    label: string;
    mobileLabel?: string;
    Icon: LucideIcon;
  }[] = [
    { id: 'ateliers', label: t.navAteliers, Icon: Wrench },
    { id: 'jeux', label: jeuxNavLabel, mobileLabel: jeuxNavLabel, Icon: Gamepad2 },
    { id: 'profil', label: t.navProfil, mobileLabel: t.navProfilMobile, Icon: User },
  ];

  const handleSelectNavTab = (tab: ActiveTab) => {
    closeDesktopMenu();
    setMobileMenuOpen(false);
    setMobileFormationOpen(false);
    setProfileMenuOpen(false);
    setNotifMenuOpen(false);
    onSelectTab(tab);
  };

  const handleChooseFormationTrack = (track: FormationTrack) => {
    closeDesktopMenu();
    setMobileMenuOpen(false);
    setMobileFormationOpen(false);
    setProfileMenuOpen(false);
    setNotifMenuOpen(false);
    if (onSelectFormation) {
      onSelectFormation(track);
      return;
    }
    onSelectTab(
      track === 'word'
        ? 'formation-word'
        : track === 'excel'
          ? 'formation-excel'
          : track === 'web'
            ? 'formation-web'
            : 'formation-python'
    );
  };

  return (
    <>
      <header
        ref={headerRef}
        className="md:sticky md:top-0 z-30 bg-gradient-to-b from-[#EFF6FF]/95 via-white/95 to-white/95 backdrop-blur-md border-b border-blue-100/80 shadow-[0_2px_14px_rgba(30,58,138,0.05)]"
      >
        {/* Top Brand + Language + Notifications + Student Profile + Mode Prof Row */}
        <div className="relative max-w-6xl mx-auto px-2.5 sm:px-6 py-2 sm:py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-2 sm:gap-4">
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

          {/* Right: Language Switcher + Notifications Bell + Student Profile Dropdown + Mode Prof */}
          <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 shrink-0">
            <LanguageSwitcher compact />

            {/* Notification Bell Icon + Dropdown */}
            <div className="sm:relative">
              <button
                type="button"
                data-testid="notifications-bell-btn"
                aria-label={t.notificationsLabel}
                aria-expanded={notifMenuOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setNotifMenuOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                className={`relative w-9 h-9 rounded-full border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  notifMenuOpen
                    ? 'border-blue-400 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadNotifCount > 0 && (
                  <span
                    data-testid="notifications-badge-count"
                    className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white tabular-nums"
                  >
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </span>
                )}
              </button>

              {notifMenuOpen && (
                <div
                  role="menu"
                  data-testid="notifications-menu"
                  aria-label={t.notificationsLabel}
                  className="absolute inset-x-2.5 sm:inset-x-auto sm:end-0 top-full mt-1.5 sm:mt-2 sm:w-80 rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-50 animate-card-enter"
                >
                  <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 uppercase tracking-wide">
                      {t.notificationsLabel}
                    </span>
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotifsRead}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.notificationsMarkAllRead}</span>
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-500">
                      {t.notificationsEmpty}
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.map((item) => {
                        const isUnread = !readNotifIds.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="menuitem"
                            onClick={() => handleOpenNotification(item)}
                            className={`w-full px-4 py-2.5 text-start hover:bg-slate-50 transition-colors flex items-start gap-2.5 ${
                              isUnread ? 'bg-blue-50/40' : ''
                            }`}
                          >
                            <span
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                item.tone === 'emerald'
                                  ? 'bg-emerald-500'
                                  : item.tone === 'rose'
                                    ? 'bg-rose-500'
                                    : item.tone === 'amber'
                                      ? 'bg-amber-500'
                                      : 'bg-blue-600'
                              }`}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {item.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Student Profile Pill + Dropdown Submenu (Avatar/Photo + Name -> Full Name, Mon Profil, Déconnexion) */}
            {student ? (
              <div className="relative">
                <button
                  type="button"
                  data-testid="student-profile-trigger"
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                  aria-label={`${student.prenom} ${student.nom}`}
                  onClick={() => {
                    setProfileMenuOpen((prev) => !prev);
                    setNotifMenuOpen(false);
                  }}
                  className={`h-9 ps-1 pe-2.5 rounded-full border flex items-center gap-1.5 sm:gap-2 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    profileMenuOpen || activeTab === 'profil'
                      ? 'border-blue-400 bg-blue-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  {student.photo_URL ? (
                    <img
                      src={student.photo_URL}
                      alt={`${student.prenom} ${student.nom}`}
                      className="w-7 h-7 rounded-full object-cover border border-blue-200 shrink-0"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm shrink-0"
                    >
                      {getAvatarEmoji(student.avatar)}
                    </span>
                  )}
                  <span className="text-xs font-extrabold text-slate-800 uppercase max-w-[74px] sm:max-w-[110px] truncate">
                    {student.prenom}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-150 ${
                      profileMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    data-testid="student-profile-menu"
                    aria-label={`${student.prenom} ${student.nom}`}
                    className="absolute end-0 top-full mt-2 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-50 animate-card-enter"
                  >
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-sm font-extrabold text-slate-900 uppercase truncate">
                        {student.prenom} {student.nom}
                      </p>
                      <p className="text-xs font-medium text-slate-500 mt-0.5 truncate">
                        {formatLevelForLang(student.classe, lang)} · {student.groupe}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      data-testid="student-menu-profil"
                      onClick={() => handleSelectNavTab('profil')}
                      className="w-full px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 text-start transition-colors"
                    >
                      <User className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                      <span>{t.navProfil}</span>
                    </button>

                    {onLogoutStudent && (
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="student-menu-logout"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onLogoutStudent();
                        }}
                        className="w-full px-4 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 text-start border-t border-slate-100 transition-colors"
                      >
                        <LogOut className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                        <span>{t.logout}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleSelectNavTab('profil')}
                aria-label={t.navProfil}
                title={t.navProfil}
                className={`w-9 h-9 rounded-full p-0.5 flex items-center justify-center shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  activeTab === 'profil'
                    ? 'ring-2 ring-blue-600 ring-offset-2 bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm'
                    : 'border-2 border-blue-500/80 bg-gradient-to-br from-blue-500 to-blue-700 text-white hover:scale-105 shadow-xs'
                }`}
              >
                <User className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onClickModeProf}
              aria-label={isProfMode ? t.espaceProf : t.modeProf}
              title={isProfMode ? t.espaceProf : t.modeProf}
              className={`px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isProfMode
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-xs'
                  : 'text-slate-600 hover:text-blue-700 bg-white hover:bg-blue-50 border border-slate-200'
              }`}
            >
              {isProfMode ? (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{isProfMode ? t.espaceProf : t.modeProf}</span>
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
                className="px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border border-rose-200 bg-rose-50/90 text-rose-700 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">{t.logout}</span>
              </button>
            )}
          </div>
        </div>

        {/* Desktop & Tablet Navigation Strip */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:block border-t border-blue-100/70 bg-white/90"
        >
          <div className="max-w-6xl mx-auto px-3 sm:px-6 grid grid-cols-[repeat(6,minmax(0,1fr))_auto] items-stretch">
            {beforeFormationNavItems.map((item) => {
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

            {/* Formation Dropdown Menu (Microsoft Word / Microsoft Excel) */}
            <div
              className="relative flex"
              onMouseEnter={() => setFormationHoverOpen(true)}
              onMouseLeave={() => setFormationHoverOpen(false)}
            >
              <button
                type="button"
                data-testid="topnav-formation-btn"
                onClick={() => {
                  setDesktopHoverOpen(false);
                  setDesktopPinnedOpen(false);
                  if (formationPinnedOpen) {
                    setFormationPinnedOpen(false);
                    setFormationHoverOpen(false);
                  } else {
                    setFormationPinnedOpen(true);
                  }
                }}
                aria-expanded={formationMenuOpen}
                aria-haspopup="menu"
                aria-current={isFormationActive ? 'page' : undefined}
                className={`relative w-full py-2.5 px-3 text-xs lg:text-sm font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                  isFormationActive
                    ? 'bg-gradient-to-b from-[#EEF5FF] to-[#DCEBFF] text-blue-700'
                    : formationMenuOpen
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:text-blue-700 hover:bg-blue-50/40'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-xl inline-flex items-center justify-center transition-colors ${
                    isFormationActive || formationMenuOpen
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
                </span>
                <span>{t.navFormation}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                    formationMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
                {isFormationActive && (
                  <span className="absolute bottom-0 inset-x-3 h-[3px] rounded-t-full bg-blue-600" />
                )}
              </button>

              {formationMenuOpen && (
                <div className="absolute start-0 top-full pt-1.5 z-50">
                  <div
                    role="menu"
                    data-testid="topnav-formation-menu"
                    aria-label={t.navFormation}
                    className="w-76 bg-white rounded-2xl border border-blue-100 shadow-xl p-2 space-y-1 animate-card-enter"
                  >
                    <a
                      role="menuitem"
                      href={getFormationPath('word')}
                      data-testid="topnav-formation-word"
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          handleChooseFormationTrack('word');
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl transition-colors text-start group ${
                        activeTab === 'formation-word'
                          ? 'bg-blue-50 border border-blue-200'
                          : 'hover:bg-blue-50/80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                          <FileText className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 leading-tight truncate group-hover:text-blue-700">
                            1. {t.navFormationWord}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 leading-tight truncate">
                            {t.navFormationWordSub}
                          </p>
                        </div>
                      </div>
                    </a>

                    <a
                      role="menuitem"
                      href={getFormationPath('excel')}
                      data-testid="topnav-formation-excel"
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          handleChooseFormationTrack('excel');
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl transition-colors text-start group ${
                        activeTab === 'formation-excel'
                          ? 'bg-emerald-50 border border-emerald-200'
                          : 'hover:bg-emerald-50/80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                          <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 leading-tight truncate group-hover:text-emerald-700">
                            2. {t.navFormationExcel}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 leading-tight truncate">
                            {t.navFormationExcelSub}
                          </p>
                        </div>
                      </div>
                    </a>

                    <a
                      role="menuitem"
                      href={getFormationPath('web')}
                      data-testid="topnav-formation-web"
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          handleChooseFormationTrack('web');
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl transition-colors text-start group ${
                        activeTab === 'formation-web'
                          ? 'bg-indigo-50 border border-indigo-200'
                          : 'hover:bg-indigo-50/80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0 shadow-xs">
                          <Globe className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 leading-tight truncate group-hover:text-indigo-800">
                            3. {t.navFormationWeb}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 leading-tight truncate">
                            {t.navFormationWebSub}
                          </p>
                        </div>
                      </div>
                    </a>

                    <a
                      role="menuitem"
                      href={getFormationPath('python')}
                      data-testid="topnav-formation-python"
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          handleChooseFormationTrack('python');
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl transition-colors text-start group ${
                        activeTab === 'formation-python'
                          ? 'bg-amber-50 border border-amber-200'
                          : 'hover:bg-amber-50/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#306998] to-[#1E3A8A] text-[#FFD43B] flex items-center justify-center shrink-0 shadow-xs">
                          <Terminal className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 leading-tight truncate group-hover:text-[#306998]">
                            4. {t.navFormationPython}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 leading-tight truncate">
                            {t.navFormationPythonSub}
                          </p>
                        </div>
                      </div>
                    </a>
                  </div>
                </div>
              )}
            </div>

            {afterFormationNavItems.map((item) => {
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
        {mobileFormationOpen && (
          <div
            id="mobile-formation-menu"
            data-testid="mobile-formation-menu"
            className="absolute bottom-full inset-x-2 mb-2 bg-white rounded-2xl border border-blue-100 shadow-2xl p-2.5 grid grid-cols-1 gap-2"
          >
            <button
              type="button"
              data-testid="mobile-formation-word"
              onClick={() => handleChooseFormationTrack('word')}
              className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border text-start transition-colors ${
                activeTab === 'formation-word'
                  ? 'bg-blue-50 border-blue-300'
                  : 'border-slate-100 bg-blue-50/40 hover:border-blue-300'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    1. {t.navFormationWord}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {t.navFormationWordSub}
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              data-testid="mobile-formation-excel"
              onClick={() => handleChooseFormationTrack('excel')}
              className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border text-start transition-colors ${
                activeTab === 'formation-excel'
                  ? 'bg-emerald-50 border-emerald-300'
                  : 'border-slate-100 bg-emerald-50/40 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    2. {t.navFormationExcel}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {t.navFormationExcelSub}
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              data-testid="mobile-formation-web"
              onClick={() => handleChooseFormationTrack('web')}
              className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border text-start transition-colors ${
                activeTab === 'formation-web'
                  ? 'bg-indigo-50 border-indigo-300'
                  : 'border-slate-100 bg-indigo-50/40 hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0">
                  <Globe className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    3. {t.navFormationWeb}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {t.navFormationWebSub}
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              data-testid="mobile-formation-python"
              onClick={() => handleChooseFormationTrack('python')}
              className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border text-start transition-colors ${
                activeTab === 'formation-python'
                  ? 'bg-amber-50 border-amber-300'
                  : 'border-slate-100 bg-amber-50/40 hover:border-amber-300'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#306998] to-[#1E3A8A] text-[#FFD43B] flex items-center justify-center shrink-0">
                  <Terminal className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    4. {t.navFormationPython}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {t.navFormationPythonSub}
                  </p>
                </div>
              </div>
            </button>
          </div>
        )}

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

        <div className="grid grid-cols-7 items-stretch gap-0.5">
          {beforeFormationNavItems.map((item) => {
            const isActive = activeTab === item.id;
            const NavIcon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNavTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 px-0.5 rounded-xl text-[10px] font-bold transition-all flex flex-col items-center justify-center gap-0.5 whitespace-nowrap ${
                  isActive
                    ? 'text-blue-700'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span
                  className={`w-7 h-6 rounded-xl inline-flex items-center justify-center transition-colors ${
                    isActive ? 'bg-blue-600 text-white shadow-xs' : 'bg-transparent'
                  }`}
                >
                  <NavIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </span>
                <span className="truncate max-w-full">{item.mobileLabel ?? item.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 inset-x-2 h-[3px] rounded-full bg-blue-600" />
                )}
              </button>
            );
          })}

          <button
            type="button"
            data-testid="mobile-formation-btn"
            onClick={() => {
              setMobileMenuOpen(false);
              setMobileFormationOpen((prev) => !prev);
            }}
            aria-expanded={mobileFormationOpen}
            aria-controls="mobile-formation-menu"
            aria-current={isFormationActive ? 'page' : undefined}
            className={`relative py-1.5 px-0.5 rounded-xl text-[10px] font-bold transition-all flex flex-col items-center justify-center gap-0.5 whitespace-nowrap ${
              isFormationActive || mobileFormationOpen
                ? 'text-blue-700'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span
              className={`w-7 h-6 rounded-xl inline-flex items-center justify-center transition-colors ${
                isFormationActive || mobileFormationOpen
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-transparent'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </span>
            <span className="truncate max-w-full">{t.navFormation}</span>
            {isFormationActive && (
              <span className="absolute bottom-0 inset-x-2 h-[3px] rounded-full bg-blue-600" />
            )}
          </button>

          {afterFormationNavItems.map((item) => {
            const isActive = activeTab === item.id;
            const NavIcon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNavTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 px-0.5 rounded-xl text-[10px] font-bold transition-all flex flex-col items-center justify-center gap-0.5 whitespace-nowrap ${
                  isActive
                    ? 'text-blue-700'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span
                  className={`w-7 h-6 rounded-xl inline-flex items-center justify-center transition-colors ${
                    isActive ? 'bg-blue-600 text-white shadow-xs' : 'bg-transparent'
                  }`}
                >
                  <NavIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </span>
                <span className="truncate max-w-full">{item.mobileLabel ?? item.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 inset-x-2 h-[3px] rounded-full bg-blue-600" />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setMobileFormationOpen(false);
              setMobileMenuOpen((prev) => !prev);
            }}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-online-software-menu"
            className={`relative py-1.5 px-0.5 rounded-xl text-[10px] font-bold transition-all flex flex-col items-center justify-center gap-0.5 whitespace-nowrap ${
              mobileMenuOpen
                ? 'text-blue-700 bg-blue-50'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span
              className={`w-7 h-6 rounded-xl inline-flex items-center justify-center ${
                mobileMenuOpen ? 'bg-blue-600 text-white' : ''
              }`}
            >
              <Monitor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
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
