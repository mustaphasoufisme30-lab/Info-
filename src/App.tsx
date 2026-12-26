import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { X } from 'lucide-react';
import {
  auth,
  clearParentSession,
  clearStudentSession,
  getPendingRequestId,
  getSavedParentId,
  getSavedStudentId,
  saveParentId,
  savePendingRequestId,
  saveStudentId,
} from './firebase';
import {
  clearEleveFromLocalStorage,
  loadEleveFromLocalStorage,
} from './utils/studentAuthLogic';
import { useRobotixData } from './hooks/useRobotixData';
import type { ActiveTab, FormationTrack, Lesson } from './types';
import {
  buildAppNotifications,
  formatFirebaseAuthError,
  splitExerciseSubmissionsByValidation,
} from './utils/robotixLogic';
import {
  extractClaimedProf,
  hasClaimedProfAccount,
  isAuthorizedProfUser,
  resolvePrimarySchool,
} from './utils/profAuthLogic';
import { getContactPath, isContactRoute } from './utils/contactLogic';
import {
  getGame1Path,
  getGame2Path,
  getGame3Path,
  getGame4Path,
  getGamesPath,
  isGame1Route,
  isGame2Route,
  isGame3Route,
  isGame4Route,
  isGamesRoute,
  resolveConnectedStudent,
} from './utils/gamesSessionLogic';
import { isRealFirebaseAuthUid } from './utils/xpLogic';
import {
  getFormationPath,
  loadFormationProgress,
  mergeFormationProgress,
  parseFormationRoute,
  saveFormationProgress,
  type FormationProgressMap,
  type FormationTrackProgress,
  type PythonLabProgress,
  type WebLabProgress,
} from './utils/formationLogic';
import {
  applyDocumentSeo,
  buildJsonLdSchemas,
  buildPageSeoConfig,
  resolveSeoRouteKey,
} from './utils/seoLogic';
import { IdentificationView } from './components/IdentificationView';
import { TopNav } from './components/TopNav';
import { useLanguage } from './context/LanguageContext';

const HomeView = lazy(() =>
  import('./components/HomeView').then((m) => ({ default: m.HomeView }))
);
const LessonsView = lazy(() =>
  import('./components/LessonsView').then((m) => ({ default: m.LessonsView }))
);
const AteliersView = lazy(() =>
  import('./components/AteliersView').then((m) => ({ default: m.AteliersView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const ProfDashboardView = lazy(() =>
  import('./components/ProfDashboardView').then((m) => ({ default: m.ProfDashboardView }))
);
const ProfAuthModal = lazy(() =>
  import('./components/ProfAuthModal').then((m) => ({ default: m.ProfAuthModal }))
);
const ParentAuthModal = lazy(() =>
  import('./components/ParentAuthModal').then((m) => ({ default: m.ParentAuthModal }))
);
const ParentDashboardView = lazy(() =>
  import('./components/ParentDashboardView').then((m) => ({ default: m.ParentDashboardView }))
);
const FormationView = lazy(() =>
  import('./components/FormationView').then((m) => ({ default: m.FormationView }))
);
const ContactView = lazy(() =>
  import('./components/ContactView').then((m) => ({ default: m.ContactView }))
);
const GamesView = lazy(() =>
  import('./components/GamesView').then((m) => ({ default: m.GamesView }))
);
const Game1View = lazy(() =>
  import('./components/Game1View').then((m) => ({ default: m.Game1View }))
);
const Game2View = lazy(() =>
  import('./components/Game2View').then((m) => ({ default: m.Game2View }))
);
const Game3View = lazy(() =>
  import('./components/Game3View').then((m) => ({ default: m.Game3View }))
);
const Game4View = lazy(() =>
  import('./components/Game4View').then((m) => ({ default: m.Game4View }))
);
const StudentIdentificationModal = lazy(() =>
  import('./components/StudentIdentificationModal').then((m) => ({
    default: m.StudentIdentificationModal,
  }))
);
const EducationalChatbotModal = lazy(() =>
  import('./components/EducationalChatbotModal').then((m) => ({
    default: m.EducationalChatbotModal,
  }))
);

function ViewLoadingFallback({ label }: { label: string }) {
  return (
    <div className="min-h-[320px] flex flex-col items-center justify-center p-8 text-center">
      <div className="w-10 h-10 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin mb-3" />
      <p className="text-sm font-semibold text-slate-500">{label}</p>
    </div>
  );
}

export default function App() {
  const { lang, t } = useLanguage();
  const data = useRobotixData();

  const [studentId, setStudentId] = useState<string | null>(
    () => loadEleveFromLocalStorage()?.id ?? getSavedStudentId()
  );
  const [parentId, setParentId] = useState<string | null>(() => getSavedParentId());
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(() =>
    getPendingRequestId()
  );
  const [wasRefused, setWasRefused] = useState(false);

  const [firebaseAuthUser, setFirebaseAuthUser] = useState<User | null>(
    () => auth?.currentUser ?? null
  );
  const [profUser, setProfUser] = useState<User | null>(() => auth?.currentUser ?? null);
  const [showProfAuthModal, setShowProfAuthModal] = useState(false);
  const [profAuthError, setProfAuthError] = useState<string | null>(null);
  const [showParentModal, setShowParentModal] = useState(false);
  const [showGamesLoginModal, setShowGamesLoginModal] = useState(false);
  const [showChatbotModal, setShowChatbotModal] = useState(false);
  const [gamesAnswers, setGamesAnswers] = useState<Record<string, number>>({});
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window === 'undefined') return 'accueil';
    if (isContactRoute(window.location.pathname)) return 'contact';
    if (isGame1Route(window.location.pathname)) return 'game1';
    if (isGame2Route(window.location.pathname)) return 'game2';
    if (isGame3Route(window.location.pathname)) return 'game3';
    if (isGame4Route(window.location.pathname)) return 'game4';
    if (isGamesRoute(window.location.pathname)) return 'jeux';
    const track = parseFormationRoute(window.location.pathname);
    if (track === 'word') return 'formation-word';
    if (track === 'excel') return 'formation-excel';
    if (track === 'web') return 'formation-web';
    if (track === 'python') return 'formation-python';
    return 'accueil';
  });
  const [homeLessonId, setHomeLessonId] = useState<string | null>(null);
  const generatedCodeGuardRef = useRef<Set<string>>(new Set());
  const pendingProfNavRef = useRef(false);
  const formationSyncTimerRef = useRef<number | null>(null);

  const resolvedStudentConnection = resolveConnectedStudent({
    authUid: firebaseAuthUser?.uid ?? null,
    cookieStudentId: studentId,
    students: data.students,
  });
  const activeStudent = resolvedStudentConnection.student;
  const matchedUidStudent =
    Boolean(firebaseAuthUser?.uid) &&
    data.students.some(
      (s) =>
        isRealFirebaseAuthUid(s.firebaseUid, s.id) &&
        s.firebaseUid === firebaseAuthUser?.uid
    );
  const primarySchool = resolvePrimarySchool(data.schools);
  const claimedProf = extractClaimedProf(primarySchool);
  const isAuthorizedProf =
    data.schoolsLoaded && isAuthorizedProfUser(profUser, claimedProf);
  const isProfMode = Boolean(
    isAuthorizedProf && (!matchedUidStudent || pendingProfNavRef.current || activeTab === 'prof')
  );
  const isAutostartPreview =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';
  const formationOwnerKey = activeStudent?.id ?? (isProfMode ? 'prof' : 'guest');
  const [formationProgressMap, setFormationProgressMap] = useState<FormationProgressMap>(() =>
    loadFormationProgress('guest')
  );

  useEffect(() => {
    const local = loadFormationProgress(formationOwnerKey);
    if (activeStudent?.formationProgress) {
      const merged = mergeFormationProgress(local, activeStudent.formationProgress);
      saveFormationProgress(formationOwnerKey, merged);
      setFormationProgressMap(merged);
    } else {
      setFormationProgressMap(local);
    }
  }, [formationOwnerKey, activeStudent?.id]);

  useEffect(() => {
    return () => {
      if (formationSyncTimerRef.current !== null) {
        window.clearTimeout(formationSyncTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      if (isContactRoute(window.location.pathname)) {
        setActiveTab('contact');
        return;
      }
      if (isGame1Route(window.location.pathname)) {
        setActiveTab('game1');
        return;
      }
      if (isGame2Route(window.location.pathname)) {
        setActiveTab('game2');
        return;
      }
      if (isGame3Route(window.location.pathname)) {
        setActiveTab('game3');
        return;
      }
      if (isGame4Route(window.location.pathname)) {
        setActiveTab('game4');
        return;
      }
      if (isGamesRoute(window.location.pathname)) {
        setActiveTab('jeux');
        return;
      }
      const track = parseFormationRoute(window.location.pathname);
      if (track === 'word') {
        setActiveTab('formation-word');
      } else if (track === 'excel') {
        setActiveTab('formation-excel');
      } else if (track === 'web') {
        setActiveTab('formation-web');
      } else if (track === 'python') {
        setActiveTab('formation-python');
      } else {
        setActiveTab((prev) =>
          prev === 'contact' ||
          prev === 'jeux' ||
          prev === 'game1' ||
          prev === 'game2' ||
          prev === 'game3' ||
          prev === 'game4' ||
          prev === 'formation-word' ||
          prev === 'formation-excel' ||
          prev === 'formation-web' ||
          prev === 'formation-python'
            ? 'accueil'
            : prev
        );
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const activeParent = data.parents.find((p) => p.id === parentId) ?? null;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const seoRouteKey = resolveSeoRouteKey({
      activeTab,
      hasActiveStudent: Boolean(activeStudent),
      hasActiveParent: Boolean(activeParent),
      isProfMode,
      isAutostartPreview,
    });
    const origin = window.location.origin;
    const seoConfig = buildPageSeoConfig(seoRouteKey, lang, origin);
    const schemas = buildJsonLdSchemas(seoRouteKey, lang, origin);
    const gscToken = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION as string | undefined;
    applyDocumentSeo(seoConfig, schemas, gscToken);
  }, [activeTab, activeStudent?.id, activeParent?.id, isProfMode, isAutostartPreview, lang]);

  const pendingRequest =
    data.requests.find((r) => r.id === pendingRequestId) ?? null;
  const existingStudentCodes = data.students
    .map((s) => s.codeEleve ?? '')
    .filter(Boolean);

  // Synchronisation temps réel : dès que le Prof accepte la demande dans Firestore,
  // l'élève apparaît dans `students` avec le même ID et entre immédiatement !
  useEffect(() => {
    if (!pendingRequestId || data.loading) return;

    const acceptedStudent = data.students.find((s) => s.id === pendingRequestId);
    if (acceptedStudent) {
      saveStudentId(acceptedStudent.id);
      setStudentId(acceptedStudent.id);
      setPendingRequestId(null);
      setWasRefused(false);
      setActiveTab('accueil');
      return;
    }

    const stillPending = data.requests.some((r) => r.id === pendingRequestId);
    if (!stillPending) {
      clearStudentSession();
      setPendingRequestId(null);
      setWasRefused(true);
    }
  }, [pendingRequestId, data.students, data.requests, data.loading]);

  // Si un studentId mémorisé n'existe plus dans Firestore (une fois chargé), retour à l'identification
  useEffect(() => {
    if (studentId && !data.loading && !data.students.some((s) => s.id === studentId)) {
      clearStudentSession();
      setStudentId(null);
    }
  }, [studentId, data.students, data.loading]);

  // Si l'élève connecté existe déjà sans codeEleve, lui générer automatiquement un code dans Firestore
  useEffect(() => {
    if (!activeStudent || activeStudent.codeEleve) return;
    if (generatedCodeGuardRef.current.has(activeStudent.id)) return;
    generatedCodeGuardRef.current.add(activeStudent.id);
    const codes = data.students.map((s) => s.codeEleve ?? '').filter(Boolean);
    data.ensureStudentCode(activeStudent, codes).catch(() => {
      generatedCodeGuardRef.current.delete(activeStudent.id);
    });
  }, [activeStudent, data.students, data.ensureStudentCode]);

  // Écoute de l'authentification Professeur (Firebase Auth Email/Mot de passe) via onAuthStateChanged
  useEffect(() => {
    if (!auth) return;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseAuthUser(user);
      setProfUser(user);
      if (!user) {
        pendingProfNavRef.current = false;
        setActiveTab((prev) => (prev === 'prof' ? 'accueil' : prev));
      }
    });

    return () => unsubscribe();
  }, []);

  // Déconnecte automatiquement toute session Firebase non autorisée si un compte prof unique est enregistré
  useEffect(() => {
    if (!auth || !data.schoolsLoaded || !profUser) return;
    if (matchedUidStudent) return;
    if (hasClaimedProfAccount(claimedProf) && !isAuthorizedProfUser(profUser, claimedProf)) {
      pendingProfNavRef.current = false;
      setActiveTab((prev) => (prev === 'prof' ? 'accueil' : prev));
      void signOut(auth).catch(() => {});
    }
  }, [data.schoolsLoaded, profUser, claimedProf.profUid, claimedProf.profEmail, matchedUidStudent]);

  // Ferme l'accès direct à l'onglet prof dès que la session n'est plus autorisée
  useEffect(() => {
    if (activeTab === 'prof' && data.schoolsLoaded && !isProfMode) {
      setActiveTab('accueil');
      setShowProfAuthModal(true);
    }
  }, [activeTab, data.schoolsLoaded, isProfMode]);

  const handleOpenModeProf = () => {
    if (isProfMode) {
      setActiveTab('prof');
    } else {
      pendingProfNavRef.current = true;
      setProfAuthError(null);
      setShowProfAuthModal(true);
    }
  };

  const handleLogoutProf = async () => {
    setActiveTab('accueil');
    if (!auth) return;
    try {
      await signOut(auth);
    } catch (err) {
      setProfAuthError(formatFirebaseAuthError(err));
    }
  };

  const handleOpenLessonFromHome = (lesson: Lesson) => {
    setHomeLessonId(lesson.id);
    setActiveTab('lecons');
  };

  // Déconnexion explicite élève uniquement (ne jamais appeler lors d'un simple retour à l'accueil)
  const handleStudentLogout = () => {
    fetch('/api/assistant-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ action: 'logout' }),
    }).catch(() => {});
    if (auth && matchedUidStudent) {
      void signOut(auth).catch(() => {});
    }
    clearEleveFromLocalStorage();
    clearStudentSession();
    setStudentId(null);
    setPendingRequestId(null);
    setWasRefused(false);
    setHomeLessonId(null);
    setActiveTab('accueil');
    if (
      typeof window !== 'undefined' &&
      (isGamesRoute(window.location.pathname) ||
        isGame1Route(window.location.pathname) ||
        isGame2Route(window.location.pathname) ||
        isGame3Route(window.location.pathname) ||
        isGame4Route(window.location.pathname))
    ) {
      window.history.pushState(null, '', '/');
    }
  };

  const handleParentLogout = () => {
    clearParentSession();
    setParentId(null);
    setShowParentModal(false);
  };

  const handleOpenFormation = (track: FormationTrack) => {
    const targetTab: ActiveTab =
      track === 'word'
        ? 'formation-word'
        : track === 'excel'
          ? 'formation-excel'
          : track === 'web'
            ? 'formation-web'
            : 'formation-python';
    setHomeLessonId(null);
    setActiveTab(targetTab);
    if (typeof window !== 'undefined') {
      const targetPath = getFormationPath(track);
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenContact = () => {
    setHomeLessonId(null);
    setActiveTab('contact');
    if (typeof window !== 'undefined') {
      const targetPath = getContactPath();
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenGames = () => {
    setHomeLessonId(null);
    setActiveTab('jeux');
    if (typeof window !== 'undefined') {
      const targetPath = getGamesPath();
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenGame1 = () => {
    setHomeLessonId(null);
    setActiveTab('game1');
    if (typeof window !== 'undefined') {
      const targetPath = getGame1Path();
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenGame2 = () => {
    setHomeLessonId(null);
    setActiveTab('game2');
    if (typeof window !== 'undefined') {
      const targetPath = getGame2Path();
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenGame3 = () => {
    setHomeLessonId(null);
    setActiveTab('game3');
    if (typeof window !== 'undefined') {
      const targetPath = getGame3Path();
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenGame4 = () => {
    setHomeLessonId(null);
    setActiveTab('game4');
    if (typeof window !== 'undefined') {
      const targetPath = getGame4Path();
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Navigation interne uniquement : ne appelle jamais signOut(), ne réinitialise jamais les XP ni la progression
  const handleSelectMainTab = (tab: ActiveTab) => {
    if (tab === 'contact') {
      handleOpenContact();
      return;
    }
    if (tab === 'jeux') {
      handleOpenGames();
      return;
    }
    if (tab === 'game1') {
      handleOpenGame1();
      return;
    }
    if (tab === 'game2') {
      handleOpenGame2();
      return;
    }
    if (tab === 'game3') {
      handleOpenGame3();
      return;
    }
    if (tab === 'game4') {
      handleOpenGame4();
      return;
    }
    if (tab === 'formation-word') {
      handleOpenFormation('word');
      return;
    }
    if (tab === 'formation-excel') {
      handleOpenFormation('excel');
      return;
    }
    if (tab === 'formation-web') {
      handleOpenFormation('web');
      return;
    }
    if (tab === 'formation-python') {
      handleOpenFormation('python');
      return;
    }
    setHomeLessonId(null);
    setActiveTab(tab);
    if (
      typeof window !== 'undefined' &&
      (parseFormationRoute(window.location.pathname) !== null ||
        isContactRoute(window.location.pathname) ||
        isGamesRoute(window.location.pathname) ||
        isGame1Route(window.location.pathname) ||
        isGame2Route(window.location.pathname) ||
        isGame3Route(window.location.pathname) ||
        isGame4Route(window.location.pathname))
    ) {
      window.history.pushState(null, '', '/');
    }
  };

  const scheduleStudentFormationSync = (updated: FormationProgressMap) => {
    if (!activeStudent?.id) return;
    const studentDocId = activeStudent.id;
    if (formationSyncTimerRef.current !== null) {
      window.clearTimeout(formationSyncTimerRef.current);
    }
    formationSyncTimerRef.current = window.setTimeout(() => {
      void data.saveStudentFormationProgress(studentDocId, updated);
    }, 650);
  };

  const handleUpdateFormationProgress = (
    track: FormationTrack,
    next: FormationTrackProgress
  ) => {
    setFormationProgressMap((prev) => {
      const updated: FormationProgressMap = {
        ...prev,
        [track]: next,
      };
      saveFormationProgress(formationOwnerKey, updated);
      scheduleStudentFormationSync(updated);
      return updated;
    });
  };

  const handleUpdateWebLabProgress = (nextLab: WebLabProgress) => {
    setFormationProgressMap((prev) => {
      const updated: FormationProgressMap = {
        ...prev,
        webLab: nextLab,
      };
      saveFormationProgress(formationOwnerKey, updated);
      scheduleStudentFormationSync(updated);
      return updated;
    });
  };

  const handleUpdatePythonLabProgress = (nextLab: PythonLabProgress) => {
    setFormationProgressMap((prev) => {
      const updated: FormationProgressMap = {
        ...prev,
        pythonLab: nextLab,
      };
      saveFormationProgress(formationOwnerKey, updated);
      scheduleStudentFormationSync(updated);
      return updated;
    });
  };

  const isAuthenticated = Boolean(activeStudent) || isProfMode || isAutostartPreview;
  const isContactTab = activeTab === 'contact';
  const isGamesTab =
    activeTab === 'jeux' ||
    activeTab === 'game1' ||
    activeTab === 'game2' ||
    activeTab === 'game3' ||
    activeTab === 'game4';
  const isFormationTab =
    activeTab === 'formation-word' ||
    activeTab === 'formation-excel' ||
    activeTab === 'formation-web' ||
    activeTab === 'formation-python';
  const pendingExercisesCount = splitExerciseSubmissionsByValidation(
    data.exerciseSubmissions
  ).pending.length;
  const totalPendingNotifications =
    data.requests.length +
    data.ateliers.filter((a) => a.statut === 'en_attente').length +
    pendingExercisesCount;
  const topNavNotifications = buildAppNotifications({
    student: activeStudent,
    isProfMode,
    schoolCode: primarySchool?.codeEcole,
    lessons: data.lessons,
    exercises: data.exercises,
    results: data.results,
    exerciseSubmissions: data.exerciseSubmissions,
    recherches: data.recherches,
    requests: data.requests,
    ateliers: data.ateliers,
  });

  // Écran de chargement initial bref pendant la connexion Firestore (hors routes publiques Formation / Contact)
  if (data.loading && !isProfMode && !isAutostartPreview && !isFormationTab && !isContactTab) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] flex flex-col items-center justify-center p-6 text-center">
        <div className="text-5xl mb-4">🤖</div>
        <h1 className="robotix-logo-brand text-2xl font-extrabold text-blue-600">Informatique collège</h1>
        <p className="text-sm text-slate-500 mt-2">{t.loadingSchool}</p>
      </div>
    );
  }

  // 0. ESPACE PARENT (Strictement limité à son unique enfant lié)
  if (activeParent && !isProfMode && !isFormationTab && !isContactTab && !isGamesTab) {
    return (
      <Suspense fallback={<ViewLoadingFallback label={t.loadingSchool} />}>
        <ParentDashboardView
          parent={activeParent}
          school={primarySchool}
          students={data.students}
          lessons={data.lessons}
          results={data.results}
          ateliers={data.ateliers}
          scratchProjects={data.scratchProjects}
          onLogout={handleParentLogout}
        />
      </Suspense>
    );
  }

  // 1. IDENTIFICATION OBLIGATOIRE AU DÉBUT (hors rubriques publiques Formation, Contact & Jeux)
  if (!isAuthenticated && !isFormationTab && !isContactTab && !isGamesTab) {
    return (
      <>
        <IdentificationView
          schools={data.schools}
          students={data.students}
          pendingRequest={pendingRequest}
          wasRefused={wasRefused}
          firestoreWarning={data.firestoreWarning}
          firestoreError={data.firestoreError}
          onSubmitRequest={async (payload) => {
            setWasRefused(false);
            const reqId = await data.createStudentRequest(payload);
            savePendingRequestId(reqId);
            setPendingRequestId(reqId);
          }}
          onReconnectValidatedStudent={(existingId) => {
            clearParentSession();
            setParentId(null);
            saveStudentId(existingId);
            setStudentId(existingId);
            setPendingRequestId(null);
            setWasRefused(false);
            setActiveTab('profil');
            const matched = data.students.find((s) => s.id === existingId);
            if (matched && !matched.codeEleve && !generatedCodeGuardRef.current.has(matched.id)) {
              generatedCodeGuardRef.current.add(matched.id);
              data.ensureStudentCode(matched, existingStudentCodes).catch(() => {
                generatedCodeGuardRef.current.delete(matched.id);
              });
            }
          }}
          onResetPending={() => {
            clearStudentSession();
            setPendingRequestId(null);
            setWasRefused(false);
          }}
          onOpenProfModal={handleOpenModeProf}
          onOpenParentModal={() => setShowParentModal(true)}
          onOpenFormation={handleOpenFormation}
          onOpenContact={handleOpenContact}
          onOpenGames={handleOpenGames}
        />
        <Suspense fallback={null}>
          {showProfAuthModal && (
            <ProfAuthModal
              claimedProf={claimedProf}
              schoolsLoaded={data.schoolsLoaded}
              externalError={profAuthError}
              onClaimProfAccount={data.claimProfAccount}
              onAuthenticated={() => {
                pendingProfNavRef.current = false;
                setProfAuthError(null);
                setShowProfAuthModal(false);
                setShowParentModal(false);
                setShowGamesLoginModal(false);
                setActiveTab('prof');
              }}
              onClose={() => {
                pendingProfNavRef.current = false;
                setProfAuthError(null);
                setShowProfAuthModal(false);
              }}
            />
          )}
          {showParentModal && (
            <ParentAuthModal
              schools={data.schools}
              students={data.students}
              parents={data.parents}
              onLinkParent={data.linkParentToStudent}
              onParentAuthenticated={(newParentId) => {
                saveParentId(newParentId);
                setParentId(newParentId);
                setStudentId(null);
                setPendingRequestId(null);
                setShowParentModal(false);
              }}
              onClose={() => setShowParentModal(false)}
            />
          )}
          {showChatbotModal && (
            <EducationalChatbotModal
              student={activeStudent}
              schoolDailyLimit={primarySchool?.assistantDailyLimit}
              isProfMode={isProfMode}
              getProfIdToken={() =>
                auth?.currentUser ? auth.currentUser.getIdToken() : Promise.resolve(null)
              }
              onClose={() => setShowChatbotModal(false)}
            />
          )}
        </Suspense>
      </>
    );
  }

  // 2. APPLICATION PRINCIPALE + RUBRIQUE FORMATION
  return (
    <div
      className={`min-h-screen flex flex-col transition-colors ${
        activeTab === 'lecons' || isFormationTab || isContactTab
          ? 'bg-gradient-to-b from-[#EEF5FF] via-[#F4F8FF] to-[#F7FAFF]'
          : 'bg-[#F7F9FC]'
      }`}
    >
      <TopNav
        activeTab={activeTab}
        onSelectTab={handleSelectMainTab}
        onSelectFormation={handleOpenFormation}
        student={activeStudent}
        onLogoutStudent={handleStudentLogout}
        isProfMode={isProfMode}
        profEmail={profUser?.email ?? null}
        pendingCount={totalPendingNotifications}
        notifications={topNavNotifications}
        onOpenLessonFromNotification={(lessonId) => {
          setHomeLessonId(lessonId);
          handleSelectMainTab('lecons');
        }}
        onClickModeProf={handleOpenModeProf}
        onLogoutProf={handleLogoutProf}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-8">
        {data.firestoreWarning && (
          <div
            role="alert"
            className="mb-6 rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900"
          >
            <strong>⚠️ Firestore :</strong> {data.firestoreWarning}
          </div>
        )}
        {data.firestoreError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-center justify-between gap-3 text-sm font-bold text-rose-800"
          >
            <span>⚠️ {data.firestoreError}</span>
            <button
              type="button"
              onClick={data.clearFirestoreError}
              aria-label="Fermer l'alerte Firestore"
              className="p-1 rounded-lg hover:bg-rose-100 text-rose-700 shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <Suspense fallback={<ViewLoadingFallback label={t.loadingSchool} />}>
          {activeTab === 'accueil' && (
            <HomeView
              student={activeStudent}
              school={primarySchool}
              lessons={data.lessons}
              results={data.results}
              ateliers={data.ateliers}
              scratchProjects={data.scratchProjects}
              isProfMode={isProfMode}
              onNavigate={handleSelectMainTab}
              onOpenLessonFromHome={handleOpenLessonFromHome}
              onOpenChatbot={() => setShowChatbotModal(true)}
            />
          )}

          {(activeTab === 'formation-word' ||
            activeTab === 'formation-excel' ||
            activeTab === 'formation-web' ||
            activeTab === 'formation-python') && (
            <FormationView
              track={
                activeTab === 'formation-word'
                  ? 'word'
                  : activeTab === 'formation-excel'
                    ? 'excel'
                    : activeTab === 'formation-web'
                      ? 'web'
                      : 'python'
              }
              progressMap={formationProgressMap}
              onUpdateTrackProgress={handleUpdateFormationProgress}
              onUpdateWebLabProgress={handleUpdateWebLabProgress}
              onUpdatePythonLabProgress={handleUpdatePythonLabProgress}
              onSwitchTrack={handleOpenFormation}
              onBackHome={() => handleSelectMainTab('accueil')}
            />
          )}

          {activeTab === 'contact' && (
            <ContactView
              student={activeStudent}
              school={primarySchool}
              onOpenFormation={handleOpenFormation}
              onBackHome={() => handleSelectMainTab('accueil')}
            />
          )}

          {activeTab === 'jeux' && (
            <GamesView
              student={activeStudent}
              school={primarySchool}
              connectionSource={resolvedStudentConnection.source}
              firebaseUserUid={firebaseAuthUser?.uid ?? null}
              results={data.results}
              ateliers={data.ateliers}
              scratchProjects={data.scratchProjects}
              gameResults={data.gameResults}
              customGameActivities={data.customGameActivities}
              answers={gamesAnswers}
              onSelectAnswer={(questionId, optionIndex) => {
                setGamesAnswers((prev) => ({
                  ...prev,
                  [questionId]: optionIndex,
                }));
              }}
              onResetPractice={() => setGamesAnswers({})}
              onRecordGameResult={data.recordGameResult}
              onSyncGameUnlocks={data.syncStudentUnlockedGameCategories}
              onOpenExistingLogin={() => setShowGamesLoginModal(true)}
              onOpenProfile={() => handleSelectMainTab('profil')}
              onBackHome={() => handleSelectMainTab('accueil')}
              onLaunchGame1={handleOpenGame1}
              onLaunchGame2={handleOpenGame2}
              onLaunchGame3={handleOpenGame3}
              onLaunchGame4={handleOpenGame4}
            />
          )}

          {activeTab === 'game1' && (
            <Game1View
              student={activeStudent}
              school={primarySchool}
              firebaseUserUid={firebaseAuthUser?.uid ?? null}
              onRecordGameResult={data.recordGameResult}
              onBackToGames={handleOpenGames}
              onBackHome={() => handleSelectMainTab('accueil')}
            />
          )}

          {activeTab === 'game2' && (
            <Game2View
              student={activeStudent}
              school={primarySchool}
              firebaseUserUid={firebaseAuthUser?.uid ?? null}
              onRecordGameResult={data.recordGameResult}
              onBackToGames={handleOpenGames}
              onBackHome={() => handleSelectMainTab('accueil')}
            />
          )}

          {activeTab === 'game3' && (
            <Game3View
              student={activeStudent}
              school={primarySchool}
              firebaseUserUid={firebaseAuthUser?.uid ?? null}
              onRecordGameResult={data.recordGameResult}
              onBackToGames={handleOpenGames}
              onBackHome={() => handleSelectMainTab('accueil')}
            />
          )}

          {activeTab === 'game4' && (
            <Game4View
              student={activeStudent}
              school={primarySchool}
              firebaseUserUid={firebaseAuthUser?.uid ?? null}
              onRecordGameResult={data.recordGameResult}
              onBackToGames={handleOpenGames}
              onBackHome={() => handleSelectMainTab('accueil')}
            />
          )}

          {activeTab === 'lecons' && (
            <LessonsView
              lessons={data.lessons}
              exercises={data.exercises}
              results={data.results}
              exerciseSubmissions={data.exerciseSubmissions}
              recherches={data.recherches}
              student={activeStudent}
              school={primarySchool}
              isProfMode={isProfMode}
              initialLessonId={homeLessonId}
              onClearInitialLesson={() => setHomeLessonId(null)}
              onCreateLesson={data.createLesson}
              onUpdateLesson={data.updateLesson}
              onDeleteLesson={data.deleteLesson}
              onSaveExercise={data.saveExerciseDoc}
              onDeleteExercise={data.deleteExerciseDoc}
              onRecordResult={data.recordQuizResult}
              onSubmitExerciseFile={data.submitStudentExerciseFile}
              onDeleteExerciseSubmission={data.deleteExerciseSubmission}
              onValidateExerciseSubmission={data.validateExerciseSubmission}
              onDeleteOwnExerciseSubmission={(sub) =>
                activeStudent
                  ? data.deleteOwnExerciseSubmission(sub, activeStudent.id, data.results)
                  : Promise.reject(new Error('Non connecté'))
              }
              onSaveRechercheText={data.saveStudentRechercheText}
              onUploadRechercheDocx={data.uploadStudentRechercheDocx}
              onDeleteRechercheWork={data.deleteStudentRechercheWork}
            />
          )}

          {activeTab === 'ateliers' && (
            <AteliersView
              ateliers={data.ateliers}
              student={activeStudent}
              isProfMode={isProfMode}
              onCreateAtelier={data.createAtelier}
              onToggleLike={data.toggleAtelierLike}
              onToggleProjetSemaine={(atelier) =>
                data.toggleProjetSemaine(atelier, data.students)
              }
              onDeleteAtelier={data.deleteAtelier}
            />
          )}

          {activeTab === 'profil' && (
            <ProfileView
              student={activeStudent}
              results={data.results}
              lessons={data.lessons}
              ateliers={data.ateliers}
              scratchProjects={data.scratchProjects}
              exerciseSubmissions={data.exerciseSubmissions}
              gameResults={data.gameResults}
              formationProgress={formationProgressMap}
              onOpenFormation={handleOpenFormation}
              onOpenGames={() => handleSelectMainTab('jeux')}
              onSwitchStudent={handleStudentLogout}
              onUpdateAppearance={data.updateStudentProfileAppearance}
            />
          )}

          {activeTab === 'prof' && isProfMode && (
            <ProfDashboardView
              schools={data.schools}
              requests={data.requests}
              students={data.students}
              parents={data.parents}
              lessons={data.lessons}
              results={data.results}
              ateliers={data.ateliers}
              exerciseSubmissions={data.exerciseSubmissions}
              recherches={data.recherches}
              scratchProjects={data.scratchProjects}
              gameResults={data.gameResults}
              customGameActivities={data.customGameActivities}
              onSaveSchool={data.saveSchool}
              onAcceptRequest={(req) => data.acceptStudentRequest(req, existingStudentCodes)}
              onRefuseRequest={data.refuseStudentRequest}
              onDeleteStudent={data.deleteStudent}
              onRegenerateStudentCode={(st) =>
                data.regenerateStudentCode(st, existingStudentCodes)
              }
              onPublishAtelier={(atelier) =>
                data.publishAtelier(atelier, data.students)
              }
              onDeleteAtelier={data.deleteAtelier}
              onToggleProjetSemaine={(atelier) =>
                data.toggleProjetSemaine(atelier, data.students)
              }
              onDeleteExerciseSubmission={data.deleteExerciseSubmission}
              onValidateExerciseSubmission={data.validateExerciseSubmission}
              onValidateRechercheWork={data.validateRechercheWork}
              onDeleteRechercheWork={data.deleteRechercheWork}
              onAddResult={data.addResultByProf}
              onUpdateResult={data.updateResultByProf}
              onDeleteResult={data.deleteResult}
              onValidateScratchProject={data.validateScratchProject}
              onDeleteScratchProject={data.deleteScratchProject}
              onUpdateSchoolAssistantLimit={data.updateSchoolAssistantDailyLimit}
              onUpdateSchoolGameThresholds={data.updateSchoolGameThresholds}
              onUpdateSchoolGameCategoryStatuses={data.updateSchoolGameCategoryStatuses}
              onUpdateStudentAiQuota={data.updateStudentAiQuotaSettings}
              onSaveCustomGameActivity={data.saveCustomGameActivity}
              onDeleteCustomGameActivity={data.deleteCustomGameActivity}
              onResetStudentGameProgress={data.resetStudentGameProgress}
              onDeleteAllGameHistory={data.deleteAllGameHistory}
              profEmail={profUser?.email ?? null}
              onLogoutProf={handleLogoutProf}
            />
          )}
        </Suspense>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12 pb-20 md:pb-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            🤖 <span className="robotix-logo-brand font-extrabold text-blue-600">Informatique collège</span> ·{' '}
            {primarySchool?.nomEcole || t.footerSchoolFallback}
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={getContactPath()}
              data-testid="app-footer-contact"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  handleOpenContact();
                }
              }}
              className="font-bold text-slate-600 hover:text-blue-600 hover:underline transition-colors"
            >
              {t.navContact}
            </a>
            <span>{t.footerCopyright}</span>
          </div>
        </div>
      </footer>

      <Suspense fallback={null}>
        {showProfAuthModal && (
          <ProfAuthModal
            claimedProf={claimedProf}
            schoolsLoaded={data.schoolsLoaded}
            externalError={profAuthError}
            onClaimProfAccount={data.claimProfAccount}
            onAuthenticated={() => {
              pendingProfNavRef.current = false;
              setProfAuthError(null);
              setShowProfAuthModal(false);
              setShowParentModal(false);
              setShowGamesLoginModal(false);
              setActiveTab('prof');
            }}
            onClose={() => {
              pendingProfNavRef.current = false;
              setProfAuthError(null);
              setShowProfAuthModal(false);
            }}
          />
        )}

        {showGamesLoginModal && (
          <StudentIdentificationModal
            schools={data.schools}
            students={data.students}
            pendingRequest={pendingRequest}
            wasRefused={wasRefused}
            initialAuthTab="connexion"
            onSubmitRequest={async (payload) => {
              setWasRefused(false);
              const reqId = await data.createStudentRequest(payload);
              savePendingRequestId(reqId);
              setPendingRequestId(reqId);
            }}
            onReconnectValidatedStudent={(existingId) => {
              clearParentSession();
              setParentId(null);
              saveStudentId(existingId);
              setStudentId(existingId);
              setPendingRequestId(null);
              setWasRefused(false);
              setShowGamesLoginModal(false);
              setActiveTab('jeux');
              const matched = data.students.find((s) => s.id === existingId);
              if (matched && !matched.codeEleve && !generatedCodeGuardRef.current.has(matched.id)) {
                generatedCodeGuardRef.current.add(matched.id);
                data.ensureStudentCode(matched, existingStudentCodes).catch(() => {
                  generatedCodeGuardRef.current.delete(matched.id);
                });
              }
            }}
            onResetPending={() => {
              clearStudentSession();
              setPendingRequestId(null);
              setWasRefused(false);
            }}
            onOpenProfModal={() => {
              setShowGamesLoginModal(false);
              handleOpenModeProf();
            }}
            onClose={() => setShowGamesLoginModal(false)}
          />
        )}

        {showChatbotModal && (
          <EducationalChatbotModal
            student={activeStudent}
            schoolDailyLimit={primarySchool?.assistantDailyLimit}
            isProfMode={isProfMode}
            getProfIdToken={() =>
              auth?.currentUser ? auth.currentUser.getIdToken() : Promise.resolve(null)
            }
            onClose={() => setShowChatbotModal(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
