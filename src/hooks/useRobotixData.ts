import { useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../firebase';
import type {
  Atelier,
  AvatarKey,
  CustomGameActivityRecord,
  Exercise,
  GameResultRecord,
  ExerciseFileNature,
  ExerciseQuestion,
  ExerciseSubmissionValidationStatus,
  GroupeClasse,
  Lesson,
  NiveauClasse,
  ParentAccount,
  PublicationStatut,
  RechercheWorkStatus,
  Result,
  School,
  ScratchProject,
  ScratchProjectStatus,
  Student,
  StudentExerciseSubmission,
  StudentRechercheWork,
  StudentRequest,
  TargetGroupe,
  XpActivityEntry,
  XpActivityType,
} from '../types';
import {
  applyXpActivityAward,
  computeOfficialXpBreakdown,
  pruneInvalidXpActivities,
  revokeMultipleXpActivities,
  revokeXpActivity,
  roundXp,
  sanitizeXpActivitiesMap,
} from '../utils/xpLogic';
import {
  sanitizeGameUnlockThresholds,
  sanitizeUnlockedGameCategories,
  validateGameUnlockThresholds,
} from '../utils/gamesUnlockLogic';
import {
  deduplicateGameResults,
  sanitizeGameResultRecord,
} from '../utils/gamesRewardsLogic';
import { sanitizeCustomGameActivityRecord } from '../utils/gamesAdminLogic';
import {
  computeStudentGameXpProgress,
  sanitizeGameCategoryOverrides,
  type GameCategoryOverridesMap,
} from '../utils/gamesCardsConfig';
import {
  assertAuthenticatedProfUser,
  buildRechercheRecordFields,
  buildStudentSyncedStats,
  canStudentDeleteExerciseSubmission,
  canStudentDeleteRechercheWork,
  findUnvalidatedExerciseResultsForSubmission,
  formatFirestoreWriteError,
  isValidNiveauClasse,
  normalizeTargetGroup,
  validateRechercheDocxFile,
} from '../utils/robotixLogic';
import { generateUniqueSecretCode } from '../utils/studentAuthLogic';
import {
  PROF_ALREADY_CLAIMED_MESSAGE,
  extractClaimedProf,
  hasClaimedProfAccount,
  isAuthorizedProfUser,
  normalizeProfEmail,
  resolvePrimarySchool,
} from '../utils/profAuthLogic';
import {
  getCasablancaDateKey,
  parseOptionalDailyQuotaLimit,
  sanitizeDailyQuotaLimit,
} from '../utils/assistantQuota';
import { extractDocxTextFromFile, readRechercheDocxAsDataUrl } from '../utils/mediaAndPdf';

function toValidClasse(value: unknown): NiveauClasse {
  return isValidNiveauClasse(value) ? value : '1APIC';
}

function assertValidClasse(value: unknown): NiveauClasse {
  if (!isValidNiveauClasse(value)) {
    throw new Error('Niveau de classe invalide. Valeurs autorisées : 1APIC, 2APIC, 3APIC.');
  }
  return value;
}

export interface RobotixDataState {
  schools: School[];
  requests: StudentRequest[];
  students: Student[];
  parents: ParentAccount[];
  lessons: Lesson[];
  exercises: Exercise[];
  results: Result[];
  ateliers: Atelier[];
  exerciseSubmissions: StudentExerciseSubmission[];
  recherches: StudentRechercheWork[];
  scratchProjects: ScratchProject[];
  gameResults: GameResultRecord[];
  customGameActivities: CustomGameActivityRecord[];
  loading: boolean;
  firestoreWarning: string | null;
  firestoreError: string | null;
}

export function useRobotixData() {
  const [schools, setSchools] = useState<School[]>([]);
  const [requests, setRequests] = useState<StudentRequest[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [parents, setParents] = useState<ParentAccount[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [ateliers, setAteliers] = useState<Atelier[]>([]);
  const [exerciseSubmissions, setExerciseSubmissions] = useState<StudentExerciseSubmission[]>([]);
  const [recherches, setRecherches] = useState<StudentRechercheWork[]>([]);
  const [scratchProjects, setScratchProjects] = useState<ScratchProject[]>([]);
  const [gameResults, setGameResults] = useState<GameResultRecord[]>([]);
  const [customGameActivities, setCustomGameActivities] = useState<CustomGameActivityRecord[]>([]);
  const [loadedFlags, setLoadedFlags] = useState({
    schools: false,
    students: false,
    requests: false,
  });
  const [loadedXpFlags, setLoadedXpFlags] = useState({
    students: false,
    results: false,
    exerciseSubmissions: false,
    recherches: false,
    ateliers: false,
    scratchProjects: false,
  });
  const [authUserUid, setAuthUserUid] = useState<string | null>(() => auth?.currentUser?.uid ?? null);
  const [authUserIsAnon, setAuthUserIsAnon] = useState<boolean>(() =>
    Boolean(auth?.currentUser?.isAnonymous)
  );
  const reconciledXpSignatureRef = useRef<string>('');
  const [firestoreWarning, setFirestoreWarning] = useState<string | null>(null);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const clearFirestoreError = useCallback(() => setFirestoreError(null), []);

  const studentsRef = useRef<Student[]>([]);
  const resultsRef = useRef<Result[]>([]);
  const ateliersRef = useRef<Atelier[]>([]);
  const exerciseSubmissionsRef = useRef<StudentExerciseSubmission[]>([]);
  const recherchesRef = useRef<StudentRechercheWork[]>([]);
  const scratchProjectsRef = useRef<ScratchProject[]>([]);
  const gameResultsRef = useRef<GameResultRecord[]>([]);
  const schoolsRef = useRef<School[]>([]);
  studentsRef.current = students;
  resultsRef.current = results;
  ateliersRef.current = ateliers;
  exerciseSubmissionsRef.current = exerciseSubmissions;
  recherchesRef.current = recherches;
  scratchProjectsRef.current = scratchProjects;
  gameResultsRef.current = gameResults;
  schoolsRef.current = schools;

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (user) => {
      setAuthUserUid(user?.uid ?? null);
      setAuthUserIsAnon(Boolean(user?.isAnonymous));
    });
  }, []);

  useEffect(() => {
    let active = true;
    testFirestoreConnection().then((res) => {
      if (active && !res.ok && res.message) {
        setFirestoreWarning(res.message);
      }
    });

    const loadingFallbackTimer = window.setTimeout(() => {
      if (active) {
        setLoadedFlags({ schools: true, students: true, requests: true });
      }
    }, 2500);

    const handleSnapError = (colName: string) => (err: unknown) => {
      const info = handleFirestoreError(err, OperationType.LIST, colName);
      if (active) {
        if (colName === 'schools' || colName === 'students' || colName === 'requests') {
          setLoadedFlags((prev) => ({ ...prev, [colName]: true }));
        }
        if (info.error.toLowerCase().includes('permission')) {
          setFirestoreWarning(
            'Accès Firestore refusé par les règles de sécurité du projet info-f6979. Active les règles de lecture/écriture Firestore dans ta console Firebase.'
          );
        }
      }
    };

    const unsubSchools = onSnapshot(
      collection(db, 'schools'),
      (snap) => {
        setSchools(
          snap.docs.map((d) => ({
            id: d.id,
            nomEcole: String(d.data().nomEcole ?? ''),
            codeEcole: String(d.data().codeEcole ?? ''),
            assistantDailyLimit: parseOptionalDailyQuotaLimit(d.data().assistantDailyLimit),
            gameUnlockThresholds: d.data().gameUnlockThresholds
              ? sanitizeGameUnlockThresholds(d.data().gameUnlockThresholds)
              : undefined,
            gameCategoryStatuses: d.data().gameCategoryStatuses
              ? sanitizeGameCategoryOverrides(d.data().gameCategoryStatuses)
              : undefined,
            profUid:
              typeof d.data().profUid === 'string' && d.data().profUid.trim()
                ? d.data().profUid.trim()
                : undefined,
            profEmail:
              typeof d.data().profEmail === 'string' && d.data().profEmail.trim()
                ? normalizeProfEmail(d.data().profEmail)
                : undefined,
            profClaimedAt:
              typeof d.data().profClaimedAt === 'string' && d.data().profClaimedAt.trim()
                ? d.data().profClaimedAt.trim()
                : undefined,
          }))
        );
        setLoadedFlags((prev) => ({ ...prev, schools: true }));
      },
      handleSnapError('schools')
    );

    const unsubRequests = onSnapshot(
      collection(db, 'requests'),
      (snap) => {
        const list: StudentRequest[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            nom: String(data.nom ?? ''),
            prenom: String(data.prenom ?? ''),
            nomArabe: typeof data.nomArabe === 'string' && data.nomArabe.trim() ? data.nomArabe.trim() : undefined,
            prenomArabe:
              typeof data.prenomArabe === 'string' && data.prenomArabe.trim()
                ? data.prenomArabe.trim()
                : undefined,
            classe: toValidClasse(data.classe),
            groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
            avatar: (data.avatar === 'fille' ? 'fille' : 'garcon') as AvatarKey,
            photo_URL:
              typeof data.photo_URL === 'string' && data.photo_URL.trim()
                ? data.photo_URL.trim()
                : undefined,
            codeEcole: String(data.codeEcole ?? ''),
            codeEleve:
              typeof data.codeEleve === 'string' && data.codeEleve.trim()
                ? data.codeEleve.trim().toUpperCase()
                : undefined,
            createdAt: String(data.createdAt ?? new Date().toISOString()),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setRequests(list);
        setLoadedFlags((prev) => ({ ...prev, requests: true }));
      },
      handleSnapError('requests')
    );

    const unsubStudents = onSnapshot(
      collection(db, 'students'),
      (snap) => {
        const list: Student[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            nom: String(data.nom ?? ''),
            prenom: String(data.prenom ?? ''),
            nomArabe: typeof data.nomArabe === 'string' && data.nomArabe.trim() ? data.nomArabe.trim() : undefined,
            prenomArabe:
              typeof data.prenomArabe === 'string' && data.prenomArabe.trim()
                ? data.prenomArabe.trim()
                : undefined,
            classe: toValidClasse(data.classe),
            groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
            codeEcole: String(data.codeEcole ?? ''),
            codeEleve: (() => {
              const raw = data.CodeEleve ?? data.codeEleve;
              return typeof raw === 'string' && raw.trim() ? raw.trim().toUpperCase() : undefined;
            })(),
            parentId:
              typeof data.parentId === 'string' && data.parentId.trim()
                ? data.parentId.trim()
                : undefined,
            parentNom:
              typeof data.parentNom === 'string' && data.parentNom.trim()
                ? data.parentNom.trim()
                : undefined,
            avatar: (data.avatar === 'fille' ? 'fille' : 'garcon') as AvatarKey,
            photo_URL:
              typeof data.photo_URL === 'string' && data.photo_URL.trim()
                ? data.photo_URL.trim()
                : undefined,
            points: Number(data.points ?? 0),
            xpActivities: sanitizeXpActivitiesMap(data.xpActivities),
            badges: Array.isArray(data.badges) ? data.badges.map(String) : [],
            badgeEarnedDates:
              data.badgeEarnedDates && typeof data.badgeEarnedDates === 'object'
                ? Object.fromEntries(
                    Object.entries(data.badgeEarnedDates as Record<string, unknown>)
                      .filter(([, v]) => typeof v === 'string' && v.trim().length > 0)
                      .map(([k, v]) => [k, String(v)])
                  )
                : undefined,
            derniereActivite: String(data.derniereActivite ?? ''),
            formationProgress: data.formationProgress ?? undefined,
            firebaseUid:
              typeof data.firebaseUid === 'string' && data.firebaseUid.trim()
                ? data.firebaseUid.trim()
                : undefined,
            aiQuotaDate:
              typeof data.aiQuotaDate === 'string' && data.aiQuotaDate.trim()
                ? data.aiQuotaDate.trim()
                : undefined,
            aiQuotaUsed:
              typeof data.aiQuotaUsed === 'number' && Number.isFinite(data.aiQuotaUsed)
                ? Math.max(0, Math.floor(data.aiQuotaUsed))
                : undefined,
            aiQuotaLimit: parseOptionalDailyQuotaLimit(data.aiQuotaLimit),
            aiLastUsedAt:
              typeof data.aiLastUsedAt === 'string' && data.aiLastUsedAt.trim()
                ? data.aiLastUsedAt.trim()
                : undefined,
            unlockedGameCategories: sanitizeUnlockedGameCategories(data.unlockedGameCategories),
          };
        });
        list.sort((a, b) => b.points - a.points);
        setStudents(list);
        setLoadedFlags((prev) => ({ ...prev, students: true }));
        setLoadedXpFlags((prev) => ({ ...prev, students: true }));
      },
      handleSnapError('students')
    );

    const unsubParents = onSnapshot(
      collection(db, 'parents'),
      (snap) => {
        const list: ParentAccount[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            nom: String(data.nom ?? ''),
            codeEcole: String(data.codeEcole ?? ''),
            eleveId: String(data.eleveId ?? ''),
            codeEleve: String(data.codeEleve ?? ''),
            createdAt: String(data.createdAt ?? ''),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setParents(list);
      },
      handleSnapError('parents')
    );

    const unsubLessons = onSnapshot(
      collection(db, 'lessons'),
      (snap) => {
        const list: Lesson[] = snap.docs.map((d) => {
          const data = d.data();
          const classe = toValidClasse(data.classe ?? data.niveau);
          const resumeText = String(data.resume ?? data.contenu ?? '');
          return {
            id: d.id,
            codeEcole: String(data.codeEcole ?? ''),
            classe,
            niveau: classe,
            groupe: normalizeTargetGroup(typeof data.groupe === 'string' ? data.groupe : 'Tous'),
            titre: String(data.titre ?? ''),
            contenu: String(data.contenu ?? resumeText),
            resume: resumeText,
            resumeBrouillon:
              typeof data.resumeBrouillon === 'string' ? data.resumeBrouillon : undefined,
            resumePDF_URL: String(data.resumePDF_URL ?? ''),
            resumeFileName: typeof data.resumeFileName === 'string' ? data.resumeFileName : '',
            resumeFileType: (data.resumeFileType as Lesson['resumeFileType']) ?? '',
            recherche_URL: typeof data.recherche_URL === 'string' ? data.recherche_URL : '',
            masquee: data.masquee === true,
            statut: (data.statut as PublicationStatut) ?? 'brouillon',
            createdAt: String(data.createdAt ?? ''),
          };
        });
        list.sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
        setLessons(list);
      },
      handleSnapError('lessons')
    );

    const unsubExercises = onSnapshot(
      collection(db, 'exercises'),
      (snap) => {
        const list: Exercise[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            lessonId: String(data.lessonId ?? ''),
            codeEcole: typeof data.codeEcole === 'string' ? data.codeEcole : undefined,
            classe: isValidNiveauClasse(data.classe ?? data.niveau)
              ? ((data.classe ?? data.niveau) as NiveauClasse)
              : undefined,
            groupe:
              typeof data.groupe === 'string' ? normalizeTargetGroup(data.groupe) : undefined,
            titre: typeof data.titre === 'string' ? data.titre : undefined,
            contenu: typeof data.contenu === 'string' ? data.contenu : undefined,
            type: data.type === 'evaluation' ? 'evaluation' : 'exercice',
            questions: Array.isArray(data.questions)
              ? (data.questions as ExerciseQuestion[])
              : [],
            fichier_URL: typeof data.fichier_URL === 'string' ? data.fichier_URL : '',
            fichier_nom: typeof data.fichier_nom === 'string' ? data.fichier_nom : '',
            fichier_type: (data.fichier_type as Exercise['fichier_type']) ?? '',
            statut: (data.statut as PublicationStatut) ?? 'brouillon',
            totalSur20: Number(data.totalSur20 ?? 20),
            updatedAt: String(data.updatedAt ?? ''),
          };
        });
        setExercises(list);
      },
      handleSnapError('exercises')
    );

    const unsubResults = onSnapshot(
      collection(db, 'results'),
      (snap) => {
        const list: Result[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            studentId: String(data.studentId ?? ''),
            lessonId: String(data.lessonId ?? ''),
            titre: typeof data.titre === 'string' && data.titre.trim() ? data.titre.trim() : undefined,
            codeEcole: typeof data.codeEcole === 'string' ? data.codeEcole : undefined,
            classe: isValidNiveauClasse(data.classe) ? data.classe : undefined,
            groupe: (data.groupe as GroupeClasse | undefined) ?? undefined,
            type: data.type === 'evaluation' ? 'evaluation' : 'exercice',
            score: Number(data.score ?? 0),
            date: String(data.date ?? ''),
            badgeGagne: typeof data.badgeGagne === 'string' ? data.badgeGagne : undefined,
            answers:
              data.answers && typeof data.answers === 'object'
                ? (data.answers as Record<string, string>)
                : undefined,
          };
        });
        list.sort((a, b) => b.date.localeCompare(a.date));
        setResults(list);
        setLoadedXpFlags((prev) => ({ ...prev, results: true }));
      },
      handleSnapError('results')
    );

    const unsubAteliers = onSnapshot(
      collection(db, 'ateliers'),
      (snap) => {
        const list: Atelier[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            photo_URL: String(data.photo_URL ?? ''),
            fichier_URL: typeof data.fichier_URL === 'string' ? data.fichier_URL : '',
            fichier_nom: typeof data.fichier_nom === 'string' ? data.fichier_nom : '',
            fichier_taille_ko:
              typeof data.fichier_taille_ko === 'number' ? data.fichier_taille_ko : undefined,
            titre: String(data.titre ?? ''),
            description: String(data.description ?? ''),
            nom: String(data.nom ?? ''),
            prenom: String(data.prenom ?? ''),
            classe: toValidClasse(data.classe),
            groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
            studentId: String(data.studentId ?? ''),
            statut: data.statut === 'publie' ? 'publie' : 'en_attente',
            likes: Number(data.likes ?? 0),
            likedBy: Array.isArray(data.likedBy) ? data.likedBy.map(String) : [],
            projetSemaine: Boolean(data.projetSemaine),
            createdAt: String(data.createdAt ?? ''),
          };
        });
        list.sort((a, b) => {
          if (a.projetSemaine !== b.projetSemaine) return a.projetSemaine ? -1 : 1;
          return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
        });
        setAteliers(list);
        setLoadedXpFlags((prev) => ({ ...prev, ateliers: true }));
      },
      handleSnapError('ateliers')
    );

    const unsubExerciseSubmissions = onSnapshot(
      collection(db, 'exercise_submissions'),
      (snap) => {
        const list: StudentExerciseSubmission[] = snap.docs.map((d) => {
          const data = d.data();
          const rawNature = String(data.natureFichier ?? 'pdf');
          const natureFichier: ExerciseFileNature =
            rawNature === 'word' || rawNature === 'image' ? rawNature : 'pdf';
          return {
            id: d.id,
            studentId: String(data.studentId ?? ''),
            eleveNom: String(data.eleveNom ?? ''),
            elevePrenom: String(data.elevePrenom ?? ''),
            classe: toValidClasse(data.classe),
            groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
            codeEcole: String(data.codeEcole ?? ''),
            lessonId: String(data.lessonId ?? ''),
            lessonTitre: String(data.lessonTitre ?? ''),
            natureFichier,
            fichier_nom: String(data.fichier_nom ?? ''),
            fichier_data: String(data.fichier_data ?? ''),
            fichier_taille_ko: Number(data.fichier_taille_ko ?? 0),
            commentaireEleve:
              typeof data.commentaireEleve === 'string' ? data.commentaireEleve : '',
            statutValidation:
              data.statutValidation === 'valide' || data.statutValidation === 'non_valide'
                ? (data.statutValidation as ExerciseSubmissionValidationStatus)
                : '',
            appreciationProf:
              data.appreciationProf === 'bravo' || data.appreciationProf === 'a_refaire'
                ? data.appreciationProf
                : '',
            remarqueProf: typeof data.remarqueProf === 'string' ? data.remarqueProf : '',
            validatedAt: typeof data.validatedAt === 'string' ? data.validatedAt : '',
            dateEnvoi: String(data.dateEnvoi ?? ''),
          };
        });
        list.sort((a, b) => (b.dateEnvoi ?? '').localeCompare(a.dateEnvoi ?? ''));
        setExerciseSubmissions(list);
        setLoadedXpFlags((prev) => ({ ...prev, exerciseSubmissions: true }));
      },
      handleSnapError('exercise_submissions')
    );

    const unsubRecherches = onSnapshot(
      collection(db, 'recherches'),
      (snap) => {
        const list: StudentRechercheWork[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            eleveId: String(data.eleveId ?? ''),
            nomEleve: String(data.nomEleve ?? ''),
            classe: toValidClasse(data.classe),
            groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
            prof: String(data.prof ?? 'Mahfoud Mustapha'),
            type: data.type === 'docx' ? 'docx' : 'texte',
            contenu: String(data.contenu ?? ''),
            fichierNom: typeof data.fichierNom === 'string' ? data.fichierNom : undefined,
            fichier_data: typeof data.fichier_data === 'string' ? data.fichier_data : undefined,
            fichier_taille_ko:
              typeof data.fichier_taille_ko === 'number'
                ? data.fichier_taille_ko
                : typeof data.fichierTailleKo === 'number'
                  ? data.fichierTailleKo
                  : undefined,
            fichierTailleKo:
              typeof data.fichierTailleKo === 'number'
                ? data.fichierTailleKo
                : typeof data.fichier_taille_ko === 'number'
                  ? data.fichier_taille_ko
                  : undefined,
            lessonId: typeof data.lessonId === 'string' ? data.lessonId : undefined,
            lessonTitre: typeof data.lessonTitre === 'string' ? data.lessonTitre : undefined,
            codeEcole: typeof data.codeEcole === 'string' ? data.codeEcole : undefined,
            date: String(data.date ?? ''),
            statut: data.statut === 'valide' ? 'valide' : 'en_attente',
          };
        });
        list.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
        setRecherches(list);
        setLoadedXpFlags((prev) => ({ ...prev, recherches: true }));
      },
      handleSnapError('recherches')
    );

    const unsubScratchProjects = onSnapshot(
      collection(db, 'scratch_projects'),
      (snap) => {
        const list: ScratchProject[] = snap.docs.map((d) => {
          const data = d.data();
          const statut: ScratchProjectStatus =
            data.statut === 'valide' || data.statut === 'refuse' ? data.statut : 'en_attente';
          return {
            id: d.id,
            studentId: String(data.studentId ?? ''),
            eleveNom: String(data.eleveNom ?? ''),
            elevePrenom: String(data.elevePrenom ?? ''),
            classe: toValidClasse(data.classe),
            groupe: (data.groupe as GroupeClasse) ?? 'Groupe A',
            codeEcole: typeof data.codeEcole === 'string' ? data.codeEcole : undefined,
            titre: String(data.titre ?? ''),
            description: String(data.description ?? ''),
            lienScratch: typeof data.lienScratch === 'string' ? data.lienScratch : undefined,
            fichier_URL: typeof data.fichier_URL === 'string' ? data.fichier_URL : undefined,
            fichier_nom: typeof data.fichier_nom === 'string' ? data.fichier_nom : undefined,
            statut,
            commentaireProf:
              typeof data.commentaireProf === 'string' ? data.commentaireProf : undefined,
            createdAt: String(data.createdAt ?? ''),
            validatedAt: typeof data.validatedAt === 'string' ? data.validatedAt : undefined,
          };
        });
        list.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
        setScratchProjects(list);
        setLoadedXpFlags((prev) => ({ ...prev, scratchProjects: true }));
      },
      handleSnapError('scratch_projects')
    );

    // Isolated game results collection (never affects students.points, XP, grades, or unlocks)
    const unsubGameResults = onSnapshot(
      collection(db, 'game_results'),
      (snap) => {
        const list: GameResultRecord[] = [];
        for (const d of snap.docs) {
          const parsed = sanitizeGameResultRecord(d.id, d.data() as Record<string, unknown>);
          if (parsed) list.push(parsed);
        }
        setGameResults(deduplicateGameResults(list));
      },
      () => {
        // Non-blocking fallback when live Firestore rules for game_results are not deployed yet
      }
    );

    const unsubCustomGameActivities = onSnapshot(
      collection(db, 'custom_game_activities'),
      (snap) => {
        const list: CustomGameActivityRecord[] = [];
        for (const d of snap.docs) {
          const parsed = sanitizeCustomGameActivityRecord(
            d.id,
            d.data() as Record<string, unknown>
          );
          if (parsed) list.push(parsed);
        }
        list.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
        setCustomGameActivities(list);
      },
      () => {
        // Non-blocking fallback when live Firestore rules for custom_game_activities are not deployed yet
      }
    );

    return () => {
      active = false;
      window.clearTimeout(loadingFallbackTimer);
      unsubSchools();
      unsubRequests();
      unsubStudents();
      unsubParents();
      unsubLessons();
      unsubExercises();
      unsubResults();
      unsubAteliers();
      unsubExerciseSubmissions();
      unsubRecherches();
      unsubScratchProjects();
      unsubGameResults();
      unsubCustomGameActivities();
    };
  }, []);

  // --- MUTATIONS ---

  const syncStudentComputedStats = useCallback(
    async (
      studentId: string,
      overrides?: {
        results?: Result[];
        ateliers?: Atelier[];
        scratchProjects?: ScratchProject[];
        xpActivities?: Record<string, XpActivityEntry>;
      }
    ) => {
      if (!studentId) return;
      const existingStudent = studentsRef.current.find((s) => s.id === studentId);
      const effectiveResults = overrides?.results ?? resultsRef.current;
      const effectiveAteliers = overrides?.ateliers ?? ateliersRef.current;
      const effectiveScratch = overrides?.scratchProjects ?? scratchProjectsRef.current;
      const effectiveXpActivities =
        overrides?.xpActivities ?? existingStudent?.xpActivities ?? {};

      const synced = buildStudentSyncedStats({
        studentId,
        results: effectiveResults,
        ateliers: effectiveAteliers,
        scratchProjects: effectiveScratch,
        xpActivities: effectiveXpActivities,
        existingEarnedDates: existingStudent?.badgeEarnedDates,
      });

      const nowIso = new Date().toISOString();
      const patch: Record<string, unknown> = {
        points: synced.points,
        badges: synced.badges,
        badgeEarnedDates: synced.badgeEarnedDates,
        derniereActivite: nowIso,
      };
      if (overrides?.xpActivities !== undefined) {
        patch.xpActivities = effectiveXpActivities;
      }

      await updateDoc(doc(db, 'students', studentId), patch);
      // Mise à jour optimiste du ref afin d'éviter toute écriture concurrente avec une carte xpActivities périmée
      studentsRef.current = studentsRef.current.map((s) =>
        s.id === studentId
          ? {
              ...s,
              points: synced.points,
              badges: synced.badges,
              badgeEarnedDates: synced.badgeEarnedDates,
              derniereActivite: nowIso,
              ...(overrides?.xpActivities !== undefined
                ? { xpActivities: effectiveXpActivities }
                : {}),
            }
          : s
      );
    },
    []
  );

  const awardValidatedActivityXp = useCallback(
    async (params: {
      studentId: string;
      type: XpActivityType;
      sourceId: string;
      title: string;
      lessonId?: string;
      appreciationProf?: '' | 'bravo' | 'a_refaire';
      customXp?: number;
      overrides?: {
        ateliers?: Atelier[];
        scratchProjects?: ScratchProject[];
      };
    }) => {
      const { studentId, type, sourceId, title, lessonId, appreciationProf, customXp, overrides } =
        params;
      if (!studentId || !sourceId) return;
      const existingStudent = studentsRef.current.find((s) => s.id === studentId);
      const currentUser = auth?.currentUser;

      // 1. Voie sécurisée serveur (prioritaire dès que FIREBASE_SERVICE_ACCOUNT_JSON est configuré)
      if (currentUser) {
        try {
          const idToken = await currentUser.getIdToken();
          const resp = await fetch('/api/xp-award', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              action: 'award',
              studentId,
              type,
              sourceId,
              title,
              ...(customXp !== undefined ? { customXp } : {}),
            }),
          });
          if (resp.ok) {
            // Resynchronise uniquement les badges selon le total officiel enregistré côté serveur
            const data = (await resp.json().catch(() => null)) as {
              entry?: XpActivityEntry;
            } | null;
            const nextMap = {
              ...(existingStudent?.xpActivities ?? {}),
              ...(data?.entry ? { [data.entry.key]: data.entry } : {}),
            };
            await syncStudentComputedStats(studentId, {
              ...overrides,
              xpActivities: nextMap,
            });
            return;
          }
          // Si le serveur renvoie un refus métier explicite (ex: 400/403), ne pas contourner
          if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
            return;
          }
        } catch {
          // Fallback prof authentifié ci-dessous uniquement si la route serveur n'est pas joignable
        }
      }

      // 2. Fallback rétrocompatible strictement réservé au professeur authentifié Firebase
      const claimedProf = extractClaimedProf(resolvePrimarySchool(schoolsRef.current));
      if (!currentUser || !isAuthorizedProfUser(currentUser, claimedProf)) return;
      const decision = applyXpActivityAward({
        studentId,
        results: resultsRef.current,
        existingXpActivities: existingStudent?.xpActivities,
        type,
        sourceId,
        title,
        lessonId,
        appreciationProf,
        customXp,
        validated: true,
        awardedBy: 'prof',
      });
      await syncStudentComputedStats(studentId, {
        ...overrides,
        xpActivities: decision.nextXpActivities,
      });
    },
    [syncStudentComputedStats]
  );

  const revokeValidatedActivityXp = useCallback(
    async (params: {
      studentId: string;
      type: XpActivityType;
      sourceId: string;
      overrides?: {
        ateliers?: Atelier[];
        scratchProjects?: ScratchProject[];
      };
    }) => {
      const { studentId, type, sourceId, overrides } = params;
      if (!studentId || !sourceId) return;
      const existingStudent = studentsRef.current.find((s) => s.id === studentId);
      const currentUser = auth?.currentUser;

      if (currentUser) {
        try {
          const idToken = await currentUser.getIdToken();
          const resp = await fetch('/api/xp-award', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              action: 'revoke',
              studentId,
              type,
              sourceId,
            }),
          });
          if (resp.ok) {
            const rev = revokeXpActivity({
              studentId,
              results: resultsRef.current,
              existingXpActivities: existingStudent?.xpActivities,
              type,
              sourceId,
            });
            await syncStudentComputedStats(studentId, {
              ...overrides,
              xpActivities: rev.nextXpActivities,
            });
            return;
          }
          if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
            return;
          }
        } catch {
          // Fallback prof authentifié ci-dessous
        }
      }

      const claimedProf = extractClaimedProf(resolvePrimarySchool(schoolsRef.current));
      if (!currentUser || !isAuthorizedProfUser(currentUser, claimedProf)) return;
      const rev = revokeXpActivity({
        studentId,
        results: resultsRef.current,
        existingXpActivities: existingStudent?.xpActivities,
        type,
        sourceId,
      });
      await syncStudentComputedStats(studentId, {
        ...overrides,
        xpActivities: rev.nextXpActivities,
      });
    },
    [syncStudentComputedStats]
  );

  const revokeMultipleValidatedActivityXp = useCallback(
    async (params: {
      studentId: string;
      items: Array<{ type: XpActivityType; sourceId: string }>;
      overrides?: {
        ateliers?: Atelier[];
        scratchProjects?: ScratchProject[];
      };
    }) => {
      const { studentId, items, overrides } = params;
      if (!studentId || items.length === 0) return;
      const existingStudent = studentsRef.current.find((s) => s.id === studentId);
      const currentUser = auth?.currentUser;
      const claimedProf = extractClaimedProf(resolvePrimarySchool(schoolsRef.current));
      if (!currentUser || !isAuthorizedProfUser(currentUser, claimedProf)) return;

      for (const item of items) {
        if (!item.sourceId) continue;
        try {
          const idToken = await currentUser.getIdToken();
          const resp = await fetch('/api/xp-award', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              action: 'revoke',
              studentId,
              type: item.type,
              sourceId: item.sourceId,
            }),
          });
          if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
            return;
          }
        } catch {
          // Fallback prof authentifié ci-dessous
        }
      }

      const rev = revokeMultipleXpActivities({
        studentId,
        results: resultsRef.current,
        existingXpActivities: existingStudent?.xpActivities,
        items,
      });
      await syncStudentComputedStats(studentId, {
        ...overrides,
        xpActivities: rev.nextXpActivities,
      });
    },
    [syncStudentComputedStats]
  );

  // Réconciliation automatique côté professeur : nettoie les entrées XP orphelines
  // (travail supprimé) ou non validées dès que les 6 collections autoritatives sont chargées.
  useEffect(() => {
    if (!authUserUid || authUserIsAnon) return;
    if (!loadedFlags.schools) return;
    const claimedProf = extractClaimedProf(resolvePrimarySchool(schools));
    if (
      !isAuthorizedProfUser(
        { uid: authUserUid, email: auth?.currentUser?.email ?? null, isAnonymous: authUserIsAnon },
        claimedProf
      )
    ) {
      return;
    }
    const allLoaded =
      loadedXpFlags.students &&
      loadedXpFlags.results &&
      loadedXpFlags.exerciseSubmissions &&
      loadedXpFlags.recherches &&
      loadedXpFlags.ateliers &&
      loadedXpFlags.scratchProjects;
    if (!allLoaded) return;
    // Ne jamais lancer la réconciliation depuis un compte élève lié à Firebase Auth
    if (students.some((s) => s.firebaseUid && s.firebaseUid === authUserUid)) return;

    const pendingFixes: Array<{
      studentId: string;
      nextXpActivities: Record<string, XpActivityEntry>;
      sig: string;
    }> = [];

    for (const st of students) {
      const pruned = pruneInvalidXpActivities({
        studentId: st.id,
        results,
        existingXpActivities: st.xpActivities,
        exerciseSubmissions,
        recherches,
        ateliers,
        scratchProjects,
      });
      const expectedTotal = computeOfficialXpBreakdown({
        studentId: st.id,
        results,
        xpActivities: pruned.nextXpActivities,
      }).totalXp;
      const pointsMismatch = roundXp(st.points) !== expectedTotal;
      if (pruned.changed || pointsMismatch) {
        pendingFixes.push({
          studentId: st.id,
          nextXpActivities: pruned.nextXpActivities,
          sig: `${st.id}:${expectedTotal}:${pruned.removedKeys.sort().join(',')}`,
        });
      }
    }

    if (pendingFixes.length === 0) return;
    const batchSig = pendingFixes.map((f) => f.sig).join('|');
    if (reconciledXpSignatureRef.current === batchSig) return;
    reconciledXpSignatureRef.current = batchSig;

    void Promise.all(
      pendingFixes.map((fix) =>
        syncStudentComputedStats(fix.studentId, {
          xpActivities: fix.nextXpActivities,
        }).catch(() => {
          // Non bloquant : sera retenté à la prochaine mise à jour si nécessaire
        })
      )
    );
  }, [
    authUserUid,
    authUserIsAnon,
    loadedFlags.schools,
    loadedXpFlags,
    schools,
    students,
    results,
    exerciseSubmissions,
    recherches,
    ateliers,
    scratchProjects,
    syncStudentComputedStats,
  ]);

  const reportWriteError = useCallback(
    (error: unknown, operationType: OperationType, path: string, actionLabel: string): never => {
      handleFirestoreError(error, operationType, path);
      const friendly = formatFirestoreWriteError(error, actionLabel);
      setFirestoreError(friendly);
      throw new Error(friendly);
    },
    []
  );

  const requireProfAuthForWrite = useCallback(
    (actionLabel: string) => {
      try {
        const claimedProf = extractClaimedProf(resolvePrimarySchool(schoolsRef.current));
        assertAuthenticatedProfUser(auth?.currentUser, actionLabel, claimedProf);
      } catch (err) {
        const msg = formatFirestoreWriteError(err, actionLabel);
        setFirestoreError(msg);
        throw new Error(msg);
      }
    },
    []
  );

  const claimProfAccount = useCallback(
    async (params: { uid: string; email: string }) => {
      const currentUser = auth?.currentUser;
      if (!currentUser || currentUser.isAnonymous || currentUser.uid !== params.uid) {
        throw new Error('Authentification Firebase requise pour enregistrer le compte professeur.');
      }
      const normalizedEmail = normalizeProfEmail(params.email || currentUser.email);
      if (!normalizedEmail) {
        throw new Error('Adresse email professeur invalide.');
      }
      const targetSchool = resolvePrimarySchool(schoolsRef.current);
      const targetId = targetSchool?.id || 'ecole_principale';

      // Vérifie côté Firestore qu'aucun autre compte prof n'est déjà enregistré
      const snap = await getDoc(doc(db, 'schools', targetId));
      if (snap.exists()) {
        const data = snap.data();
        const existingClaimed = {
          profUid: typeof data.profUid === 'string' ? data.profUid : undefined,
          profEmail: typeof data.profEmail === 'string' ? data.profEmail : undefined,
        };
        if (hasClaimedProfAccount(existingClaimed)) {
          if (isAuthorizedProfUser(currentUser, existingClaimed)) {
            return;
          }
          throw new Error(PROF_ALREADY_CLAIMED_MESSAGE);
        }
      }

      const claimedAt = new Date().toISOString();
      await setDoc(
        doc(db, 'schools', targetId),
        {
          profUid: currentUser.uid,
          profEmail: normalizedEmail,
          profClaimedAt: claimedAt,
        },
        { merge: true }
      );

      // Mise à jour optimiste pour éviter toute latence avant l'écho onSnapshot
      const nextSchools = schoolsRef.current.map((s) =>
        s.id === targetId
          ? { ...s, profUid: currentUser.uid, profEmail: normalizedEmail, profClaimedAt: claimedAt }
          : s
      );
      if (nextSchools.some((s) => s.id === targetId)) {
        schoolsRef.current = nextSchools;
        setSchools(nextSchools);
      } else {
        const fallbackSchool: School = {
          id: targetId,
          nomEcole: '',
          codeEcole: '',
          profUid: currentUser.uid,
          profEmail: normalizedEmail,
          profClaimedAt: claimedAt,
        };
        schoolsRef.current = [...schoolsRef.current, fallbackSchool];
        setSchools(schoolsRef.current);
      }
    },
    []
  );

  const saveSchool = useCallback(
    async (nomEcole: string, codeEcole: string, existingId?: string) => {
      const id = existingId || 'ecole_principale';
      requireProfAuthForWrite('enregistrer les paramètres de l’école');
      setFirestoreError(null);
      try {
        await setDoc(
          doc(db, 'schools', id),
          {
            nomEcole: nomEcole.trim(),
            codeEcole: codeEcole.trim().toUpperCase(),
          },
          { merge: true }
        );
      } catch (error) {
        reportWriteError(
          error,
          OperationType.WRITE,
          `schools/${id}`,
          'enregistrer les paramètres de l’école'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const createStudentRequest = useCallback(
    async (payload: Omit<StudentRequest, 'id' | 'createdAt' | 'codeEleve'>): Promise<string> => {
      setFirestoreError(null);
      try {
        const validClasse = assertValidClasse(payload.classe);
        const cleanNom = payload.nom.trim().toUpperCase();
        const cleanPrenom = payload.prenom.trim().toUpperCase();
        const cleanNomArabe = payload.nomArabe?.trim() || '';
        const cleanPrenomArabe = payload.prenomArabe?.trim() || '';
        const autoCode = generateUniqueSecretCode({
          prenom: cleanPrenom,
          classe: validClasse,
          existingCodes: [],
        });
        const ref = await addDoc(collection(db, 'requests'), {
          ...payload,
          classe: validClasse,
          nom: cleanNom,
          prenom: cleanPrenom,
          nomArabe: cleanNomArabe,
          prenomArabe: cleanPrenomArabe,
          photo_URL: payload.photo_URL?.trim() || '',
          codeEcole: payload.codeEcole.trim().toUpperCase(),
          codeEleve: autoCode,
          createdAt: new Date().toISOString(),
        });
        return ref.id;
      } catch (error) {
        return reportWriteError(
          error,
          OperationType.CREATE,
          'requests',
          'envoyer la demande d’inscription'
        );
      }
    },
    [reportWriteError]
  );

  const acceptStudentRequest = useCallback(
    async (request: StudentRequest, existingCodes: string[] = []) => {
      requireProfAuthForWrite('valider la demande d’un élève');
      setFirestoreError(null);
      try {
        const validClasse = assertValidClasse(request.classe);
        const cleanNom = request.nom.trim().toUpperCase();
        const cleanPrenom = request.prenom.trim().toUpperCase();
        const requestedCode = request.codeEleve?.trim().toUpperCase() || '';
        const existingSet = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
        const codeEleve =
          requestedCode && !existingSet.has(requestedCode)
            ? requestedCode
            : generateUniqueSecretCode({
                prenom: cleanPrenom,
                classe: validClasse,
                existingCodes,
              });
        // On réutilise l'ID de la demande comme studentId pour la bascule instantanée côté élève
        await setDoc(doc(db, 'students', request.id), {
          nom: cleanNom,
          prenom: cleanPrenom,
          nomArabe: request.nomArabe?.trim() || '',
          prenomArabe: request.prenomArabe?.trim() || '',
          classe: validClasse,
          groupe: request.groupe,
          codeEcole: request.codeEcole,
          codeEleve,
          points: 0,
          badges: [],
          avatar: request.avatar,
          photo_URL: request.photo_URL?.trim() || '',
          firebaseUid: request.id,
          aiQuotaDate: '',
          aiQuotaUsed: 0,
          derniereActivite: new Date().toISOString(),
        });
        await deleteDoc(doc(db, 'requests', request.id));
      } catch (error) {
        reportWriteError(
          error,
          OperationType.WRITE,
          `students/${request.id}`,
          'valider la demande de l’élève'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const ensureStudentCode = useCallback(
    async (student: Student, existingCodes: string[] = []): Promise<string> => {
      if (student.codeEleve && student.codeEleve.trim()) {
        return student.codeEleve.trim().toUpperCase();
      }
      const nextCode = generateUniqueSecretCode({
        prenom: student.prenom,
        classe: student.classe,
        existingCodes,
      });
      try {
        await updateDoc(doc(db, 'students', student.id), {
          codeEleve: nextCode,
        });
        return nextCode;
      } catch (error) {
        return reportWriteError(
          error,
          OperationType.UPDATE,
          `students/${student.id}`,
          'attribuer le code élève'
        );
      }
    },
    [reportWriteError]
  );

  const regenerateStudentCode = useCallback(
    async (student: Student, existingCodes: string[] = []): Promise<string> => {
      requireProfAuthForWrite('régénérer le code de l’élève');
      setFirestoreError(null);
      const taken = [...existingCodes, student.codeEleve ?? ''].filter(Boolean);
      const nextCode = generateUniqueSecretCode({
        prenom: student.prenom,
        classe: student.classe,
        existingCodes: taken,
      });
      try {
        await updateDoc(doc(db, 'students', student.id), {
          codeEleve: nextCode,
        });
        if (student.parentId) {
          await updateDoc(doc(db, 'parents', student.parentId), {
            codeEleve: nextCode,
          }).catch(() => {});
        }
        return nextCode;
      } catch (error) {
        return reportWriteError(
          error,
          OperationType.UPDATE,
          `students/${student.id}`,
          'régénérer le code de l’élève'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const linkParentToStudent = useCallback(
    async (params: {
      parentNom: string;
      codeEcole: string;
      student: Student;
    }): Promise<string> => {
      setFirestoreError(null);
      const cleanNom = params.parentNom.trim();
      const cleanSchool = params.codeEcole.trim().toUpperCase();
      const cleanCodeEleve = (params.student.codeEleve ?? '').trim().toUpperCase();
      try {
        const parentRef = await addDoc(collection(db, 'parents'), {
          nom: cleanNom,
          codeEcole: cleanSchool,
          eleveId: params.student.id,
          codeEleve: cleanCodeEleve,
          createdAt: new Date().toISOString(),
        });
        await updateDoc(doc(db, 'students', params.student.id), {
          parentId: parentRef.id,
          parentNom: cleanNom,
        });
        return parentRef.id;
      } catch (error) {
        return reportWriteError(
          error,
          OperationType.WRITE,
          'parents',
          'lier le compte parent à l’élève'
        );
      }
    },
    [reportWriteError]
  );

  const refuseStudentRequest = useCallback(
    async (requestId: string) => {
      requireProfAuthForWrite('refuser la demande d’un élève');
      setFirestoreError(null);
      try {
        await deleteDoc(doc(db, 'requests', requestId));
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `requests/${requestId}`,
          'refuser la demande de l’élève'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const deleteStudent = useCallback(
    async (studentId: string) => {
      requireProfAuthForWrite('supprimer un élève');
      setFirestoreError(null);
      try {
        await deleteDoc(doc(db, 'students', studentId));
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `students/${studentId}`,
          'supprimer l’élève'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const createLesson = useCallback(
    async (
      titre: string,
      classe: NiveauClasse,
      groupe: TargetGroupe,
      codeEcole: string
    ): Promise<string> => {
      requireProfAuthForWrite('créer une leçon');
      setFirestoreError(null);
      try {
        const validClasse = assertValidClasse(classe);
        const ref = await addDoc(collection(db, 'lessons'), {
          codeEcole: codeEcole.trim().toUpperCase(),
          classe: validClasse,
          niveau: validClasse,
          groupe: normalizeTargetGroup(groupe),
          titre: titre.trim(),
          contenu: '',
          resume: '',
          resumeBrouillon: '',
          resumePDF_URL: '',
          resumeFileName: '',
          resumeFileType: '',
          recherche_URL: '',
          masquee: false,
          statut: 'brouillon',
          createdAt: new Date().toISOString(),
        });
        return ref.id;
      } catch (error) {
        return reportWriteError(error, OperationType.CREATE, 'lessons', 'créer la leçon');
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const updateLesson = useCallback(
    async (lessonId: string, patch: Partial<Lesson>) => {
      requireProfAuthForWrite('modifier une leçon');
      setFirestoreError(null);
      try {
        const cleanPatch: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(patch)) {
          if (v !== undefined && k !== 'id') {
            cleanPatch[k] = v;
          }
        }
        if (patch.classe !== undefined) {
          const validClasse = assertValidClasse(patch.classe);
          cleanPatch.classe = validClasse;
          cleanPatch.niveau = validClasse;
        } else if (patch.niveau !== undefined) {
          const validClasse = assertValidClasse(patch.niveau);
          cleanPatch.classe = validClasse;
          cleanPatch.niveau = validClasse;
        }
        if (patch.resume !== undefined && patch.contenu === undefined) {
          cleanPatch.contenu = patch.resume;
        }
        if (patch.contenu !== undefined && patch.resume === undefined) {
          cleanPatch.resume = patch.contenu;
        }
        if (patch.groupe) {
          cleanPatch.groupe = normalizeTargetGroup(patch.groupe);
        }
        await updateDoc(doc(db, 'lessons', lessonId), cleanPatch);
      } catch (error) {
        reportWriteError(
          error,
          OperationType.UPDATE,
          `lessons/${lessonId}`,
          'mettre à jour la leçon'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const deleteLesson = useCallback(
    async (lessonId: string) => {
      requireProfAuthForWrite('supprimer une leçon');
      setFirestoreError(null);
      try {
        await deleteDoc(doc(db, 'lessons', lessonId));
        await Promise.all([
          deleteDoc(doc(db, 'exercises', `${lessonId}_exercice`)).catch(() => {}),
          deleteDoc(doc(db, 'exercises', `${lessonId}_evaluation`)).catch(() => {}),
        ]);
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `lessons/${lessonId}`,
          'supprimer la leçon'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const deleteExerciseDoc = useCallback(
    async (lessonId: string, type: 'exercice' | 'evaluation') => {
      const actionLabel =
        type === 'evaluation' ? 'supprimer l’évaluation' : 'supprimer l’exercice';
      requireProfAuthForWrite(actionLabel);
      setFirestoreError(null);
      const docId = `${lessonId}_${type}`;
      try {
        await deleteDoc(doc(db, 'exercises', docId));
      } catch (error) {
        reportWriteError(error, OperationType.DELETE, `exercises/${docId}`, actionLabel);
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const saveExerciseDoc = useCallback(
    async (
      lessonId: string,
      type: 'exercice' | 'evaluation',
      questions: ExerciseQuestion[],
      statut: PublicationStatut,
      meta: {
        codeEcole: string;
        classe: NiveauClasse;
        groupe: TargetGroupe;
        titre: string;
        contenu?: string;
        fichier_URL?: string;
        fichier_nom?: string;
        fichier_type?: 'pdf' | 'image' | 'url' | '';
      }
    ) => {
      requireProfAuthForWrite(
        type === 'evaluation' ? 'enregistrer l’évaluation' : 'enregistrer l’exercice'
      );
      setFirestoreError(null);
      const docId = `${lessonId}_${type}`;
      try {
        const validClasse = assertValidClasse(meta.classe);
        await setDoc(doc(db, 'exercises', docId), {
          lessonId,
          codeEcole: meta.codeEcole.trim().toUpperCase(),
          classe: validClasse,
          groupe: normalizeTargetGroup(meta.groupe),
          titre: meta.titre.trim(),
          contenu:
            meta.contenu ??
            (questions.length > 0
              ? questions.map((q, idx) => `${idx + 1}. ${q.question}`).join('\n')
              : meta.fichier_nom || ''),
          type,
          questions,
          fichier_URL: meta.fichier_URL ?? '',
          fichier_nom: meta.fichier_nom ?? '',
          fichier_type: meta.fichier_type ?? '',
          statut,
          totalSur20: 20,
          updatedAt: new Date().toISOString(),
        });
      } catch (error) {
        reportWriteError(
          error,
          OperationType.WRITE,
          `exercises/${docId}`,
          type === 'evaluation' ? 'enregistrer l’évaluation' : 'enregistrer l’exercice'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const recordQuizResult = useCallback(
    async (params: {
      student: Student;
      lessonId: string;
      type: 'exercice' | 'evaluation';
      scoreSur20: number;
      earnedXp: number;
      unlockedBadgeIds: string[];
      medalLabel?: string;
      answers?: Record<string, string>;
    }) => {
      setFirestoreError(null);
      const now = new Date().toISOString();
      const exactScore = Math.max(0, Math.min(20, Math.round(params.scoreSur20 * 10) / 10));
      try {
        const ref = await addDoc(collection(db, 'results'), {
          studentId: params.student.id,
          lessonId: params.lessonId,
          codeEcole: params.student.codeEcole ?? '',
          classe: params.student.classe,
          groupe: params.student.groupe,
          type: params.type,
          score: exactScore,
          date: now,
          badgeGagne: params.medalLabel ?? '',
          answers: params.answers ?? {},
        });

        const nextResults: Result[] = [
          ...resultsRef.current,
          {
            id: ref.id,
            studentId: params.student.id,
            lessonId: params.lessonId,
            codeEcole: params.student.codeEcole ?? '',
            classe: params.student.classe,
            groupe: params.student.groupe,
            type: params.type,
            score: exactScore,
            date: now,
            badgeGagne: params.medalLabel ?? '',
            answers: params.answers ?? {},
          },
        ];

        await syncStudentComputedStats(params.student.id, { results: nextResults });
      } catch (error) {
        reportWriteError(
          error,
          OperationType.WRITE,
          'results',
          'enregistrer le résultat du quiz'
        );
      }
    },
    [reportWriteError, syncStudentComputedStats]
  );

  const createAtelier = useCallback(
    async (payload: {
      photo_URL: string;
      fichier_URL?: string;
      fichier_nom?: string;
      fichier_taille_ko?: number;
      titre: string;
      description: string;
      student: Student;
    }) => {
      setFirestoreError(null);
      try {
        await addDoc(collection(db, 'ateliers'), {
          photo_URL: payload.photo_URL,
          fichier_URL: payload.fichier_URL ?? '',
          fichier_nom: payload.fichier_nom ?? '',
          fichier_taille_ko: payload.fichier_taille_ko ?? 0,
          titre: payload.titre.trim(),
          description: payload.description.trim(),
          nom: payload.student.nom,
          prenom: payload.student.prenom,
          classe: payload.student.classe,
          groupe: payload.student.groupe,
          studentId: payload.student.id,
          statut: 'en_attente',
          likes: 0,
          likedBy: [],
          projetSemaine: false,
          createdAt: new Date().toISOString(),
        });
      } catch (error) {
        reportWriteError(error, OperationType.CREATE, 'ateliers', 'publier le projet atelier');
      }
    },
    [reportWriteError]
  );

  const publishAtelier = useCallback(
    async (atelier: Atelier, _studentList: Student[]) => {
      requireProfAuthForWrite('publier un projet atelier');
      setFirestoreError(null);
      try {
        await updateDoc(doc(db, 'ateliers', atelier.id), { statut: 'publie' });
        const nextAteliers = ateliersRef.current.map((a) =>
          a.id === atelier.id ? { ...a, statut: 'publie' as const } : a
        );
        if (atelier.studentId) {
          await awardValidatedActivityXp({
            studentId: atelier.studentId,
            type: 'atelier',
            sourceId: atelier.id,
            title: atelier.titre,
            overrides: { ateliers: nextAteliers },
          });
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.UPDATE,
          `ateliers/${atelier.id}`,
          'valider et publier l’atelier'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, awardValidatedActivityXp]
  );

  const deleteAtelier = useCallback(
    async (atelierId: string) => {
      requireProfAuthForWrite('supprimer un projet atelier');
      setFirestoreError(null);
      try {
        let ownerId = ateliersRef.current.find((a) => a.id === atelierId)?.studentId ?? '';
        if (!ownerId) {
          const snap = await getDoc(doc(db, 'ateliers', atelierId));
          if (snap.exists()) {
            ownerId = String(snap.data().studentId ?? '');
          }
        }
        await deleteDoc(doc(db, 'ateliers', atelierId));
        if (ownerId) {
          const remainingAteliers = ateliersRef.current.filter((a) => a.id !== atelierId);
          await revokeMultipleValidatedActivityXp({
            studentId: ownerId,
            items: [
              { type: 'atelier_semaine', sourceId: atelierId },
              { type: 'atelier', sourceId: atelierId },
            ],
            overrides: { ateliers: remainingAteliers },
          });
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `ateliers/${atelierId}`,
          'supprimer l’atelier'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, revokeMultipleValidatedActivityXp]
  );

  const toggleAtelierLike = useCallback(
    async (atelier: Atelier, actorId: string) => {
      setFirestoreError(null);
      try {
        const currentLikedBy = Array.isArray(atelier.likedBy) ? atelier.likedBy : [];
        const alreadyLiked = currentLikedBy.includes(actorId);
        const nextLikedBy = alreadyLiked
          ? currentLikedBy.filter((id) => id !== actorId)
          : [...currentLikedBy, actorId];
        const nextLikes = Math.max(0, alreadyLiked ? atelier.likes - 1 : atelier.likes + 1);
        await updateDoc(doc(db, 'ateliers', atelier.id), {
          likes: nextLikes,
          likedBy: nextLikedBy,
        });
      } catch (error) {
        reportWriteError(
          error,
          OperationType.UPDATE,
          `ateliers/${atelier.id}`,
          'enregistrer le J’aime'
        );
      }
    },
    [reportWriteError]
  );

  const toggleProjetSemaine = useCallback(
    async (atelier: Atelier, _studentList: Student[]) => {
      requireProfAuthForWrite('élire le Projet de la semaine');
      setFirestoreError(null);
      try {
        const nextValue = !atelier.projetSemaine;
        await updateDoc(doc(db, 'ateliers', atelier.id), {
          projetSemaine: nextValue,
        });
        if (atelier.studentId) {
          const nextAteliers = ateliersRef.current.map((a) =>
            a.id === atelier.id ? { ...a, projetSemaine: nextValue } : a
          );
          if (nextValue) {
            await awardValidatedActivityXp({
              studentId: atelier.studentId,
              type: 'atelier_semaine',
              sourceId: atelier.id,
              title: `Projet de la semaine : ${atelier.titre}`,
              overrides: { ateliers: nextAteliers },
            });
          } else {
            await revokeValidatedActivityXp({
              studentId: atelier.studentId,
              type: 'atelier_semaine',
              sourceId: atelier.id,
              overrides: { ateliers: nextAteliers },
            });
          }
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.UPDATE,
          `ateliers/${atelier.id}`,
          'mettre à jour le Projet de la semaine'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, awardValidatedActivityXp, revokeValidatedActivityXp]
  );

  const submitStudentExerciseFile = useCallback(
    async (payload: {
      student: Student;
      codeEcole: string;
      lessonId: string;
      lessonTitre: string;
      natureFichier: ExerciseFileNature;
      fichier_nom: string;
      fichier_data: string;
      fichier_taille_ko: number;
      commentaireEleve?: string;
    }) => {
      setFirestoreError(null);
      try {
        await addDoc(collection(db, 'exercise_submissions'), {
          studentId: payload.student.id,
          eleveNom: payload.student.nom,
          elevePrenom: payload.student.prenom,
          classe: payload.student.classe,
          groupe: payload.student.groupe,
          codeEcole: (payload.student.codeEcole || payload.codeEcole || '').trim().toUpperCase(),
          lessonId: payload.lessonId,
          lessonTitre: payload.lessonTitre.trim(),
          natureFichier: payload.natureFichier,
          fichier_nom: payload.fichier_nom.trim(),
          fichier_data: payload.fichier_data,
          fichier_taille_ko: payload.fichier_taille_ko,
          commentaireEleve: payload.commentaireEleve?.trim() || '',
          statutValidation: '',
          appreciationProf: '',
          remarqueProf: '',
          validatedAt: '',
          dateEnvoi: new Date().toISOString(),
        });
      } catch (error) {
        reportWriteError(
          error,
          OperationType.CREATE,
          'exercise_submissions',
          'envoyer votre exercice'
        );
      }
    },
    [reportWriteError]
  );

  const deleteExerciseSubmission = useCallback(
    async (submissionId: string) => {
      requireProfAuthForWrite('supprimer un exercice envoyé');
      setFirestoreError(null);
      try {
        let ownerId =
          exerciseSubmissionsRef.current.find((s) => s.id === submissionId)?.studentId ?? '';
        if (!ownerId) {
          const snap = await getDoc(doc(db, 'exercise_submissions', submissionId));
          if (snap.exists()) {
            ownerId = String(snap.data().studentId ?? '');
          }
        }
        await deleteDoc(doc(db, 'exercise_submissions', submissionId));
        if (ownerId) {
          await revokeValidatedActivityXp({
            studentId: ownerId,
            type: 'submission_bravo',
            sourceId: submissionId,
          });
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `exercise_submissions/${submissionId}`,
          'supprimer l’exercice envoyé'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, revokeValidatedActivityXp]
  );

  const validateExerciseSubmission = useCallback(
    async (
      submissionId: string,
      statutValidation: 'valide' | 'non_valide',
      options?: {
        appreciationProf?: 'bravo' | 'a_refaire';
        remarqueProf?: string;
      }
    ) => {
      requireProfAuthForWrite('valider un exercice envoyé');
      setFirestoreError(null);
      const appreciationProf =
        options?.appreciationProf === 'bravo' || options?.appreciationProf === 'a_refaire'
          ? options.appreciationProf
          : statutValidation === 'valide'
            ? 'bravo'
            : 'a_refaire';
      const remarqueProf = (options?.remarqueProf ?? '').trim().slice(0, 600);
      try {
        let sub = exerciseSubmissionsRef.current.find((s) => s.id === submissionId);
        let ownerId = sub?.studentId ?? '';
        let title = sub?.lessonTitre || sub?.fichier_nom || 'Exercice déposé (Bravo)';
        let lessonId = sub?.lessonId;
        if (!ownerId) {
          const snap = await getDoc(doc(db, 'exercise_submissions', submissionId));
          if (snap.exists()) {
            const data = snap.data();
            ownerId = String(data.studentId ?? '');
            title = String(data.lessonTitre || data.fichier_nom || title);
            lessonId = typeof data.lessonId === 'string' ? data.lessonId : lessonId;
          }
        }
        await updateDoc(doc(db, 'exercise_submissions', submissionId), {
          statutValidation,
          appreciationProf,
          remarqueProf,
          validatedAt: new Date().toISOString(),
        });
        if (ownerId) {
          if (statutValidation === 'valide' && appreciationProf === 'bravo') {
            await awardValidatedActivityXp({
              studentId: ownerId,
              type: 'submission_bravo',
              sourceId: submissionId,
              title,
              lessonId,
              appreciationProf: 'bravo',
            });
          } else {
            await revokeValidatedActivityXp({
              studentId: ownerId,
              type: 'submission_bravo',
              sourceId: submissionId,
            });
          }
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.UPDATE,
          `exercise_submissions/${submissionId}`,
          statutValidation === 'valide' ? 'valider l’exercice' : 'marquer l’exercice à refaire'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, awardValidatedActivityXp, revokeValidatedActivityXp]
  );

  const deleteOwnExerciseSubmission = useCallback(
    async (
      submission: StudentExerciseSubmission,
      currentStudentId: string,
      allResults: Result[]
    ) => {
      setFirestoreError(null);
      const permission = canStudentDeleteExerciseSubmission(submission, currentStudentId);
      if (!permission.allowed) {
        const reason = permission.reason || 'Suppression impossible.';
        setFirestoreError(reason);
        throw new Error(reason);
      }

      try {
        await deleteDoc(doc(db, 'exercise_submissions', submission.id));
        const matchingResults = findUnvalidatedExerciseResultsForSubmission(
          allResults,
          submission
        );
        if (matchingResults.length > 0) {
          await Promise.all(
            matchingResults.map((res) =>
              deleteDoc(doc(db, 'results', res.id)).catch(() => {})
            )
          );
          const deletedIds = new Set(matchingResults.map((r) => r.id));
          const remainingResults = resultsRef.current.filter((r) => !deletedIds.has(r.id));
          await syncStudentComputedStats(currentStudentId, { results: remainingResults });
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `exercise_submissions/${submission.id}`,
          'supprimer votre fichier d’exercice'
        );
      }
    },
    [reportWriteError, syncStudentComputedStats]
  );

  const addResultByProf = useCallback(
    async (params: {
      student: Student;
      lessonId?: string;
      titre: string;
      type: 'exercice' | 'evaluation';
      scoreSur20: number;
      date?: string;
    }) => {
      requireProfAuthForWrite('ajouter une note');
      setFirestoreError(null);
      const exactScore = Math.max(0, Math.min(20, Math.round(params.scoreSur20 * 10) / 10));
      const cleanTitle = params.titre.trim() || 'Évaluation';
      const now = params.date?.trim() || new Date().toISOString();
      try {
        const ref = await addDoc(collection(db, 'results'), {
          studentId: params.student.id,
          lessonId: params.lessonId?.trim() || '',
          titre: cleanTitle,
          codeEcole: params.student.codeEcole ?? '',
          classe: params.student.classe,
          groupe: params.student.groupe,
          type: params.type,
          score: exactScore,
          date: now,
          badgeGagne: '',
        });
        const nextResults: Result[] = [
          ...resultsRef.current,
          {
            id: ref.id,
            studentId: params.student.id,
            lessonId: params.lessonId?.trim() || '',
            titre: cleanTitle,
            codeEcole: params.student.codeEcole ?? '',
            classe: params.student.classe,
            groupe: params.student.groupe,
            type: params.type,
            score: exactScore,
            date: now,
            badgeGagne: '',
          },
        ];
        await syncStudentComputedStats(params.student.id, { results: nextResults });
      } catch (error) {
        reportWriteError(error, OperationType.CREATE, 'results', 'ajouter une note');
      }
    },
    [requireProfAuthForWrite, reportWriteError, syncStudentComputedStats]
  );

  const updateResultByProf = useCallback(
    async (params: {
      resultId: string;
      studentId: string;
      scoreSur20: number;
      type?: 'exercice' | 'evaluation';
      titre?: string;
    }) => {
      requireProfAuthForWrite('modifier une note');
      setFirestoreError(null);
      const exactScore = Math.max(0, Math.min(20, Math.round(params.scoreSur20 * 10) / 10));
      const patch: Record<string, unknown> = { score: exactScore };
      if (params.type) patch.type = params.type;
      if (params.titre !== undefined) patch.titre = params.titre.trim();
      try {
        await updateDoc(doc(db, 'results', params.resultId), patch);
        const nextResults = resultsRef.current.map((r) =>
          r.id === params.resultId
            ? {
                ...r,
                score: exactScore,
                ...(params.type ? { type: params.type } : {}),
                ...(params.titre !== undefined ? { titre: params.titre.trim() } : {}),
              }
            : r
        );
        await syncStudentComputedStats(params.studentId, { results: nextResults });
      } catch (error) {
        reportWriteError(
          error,
          OperationType.UPDATE,
          `results/${params.resultId}`,
          'modifier la note'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, syncStudentComputedStats]
  );

  const deleteResult = useCallback(
    async (resultId: string) => {
      requireProfAuthForWrite('supprimer un résultat');
      setFirestoreError(null);
      try {
        let studentId = resultsRef.current.find((r) => r.id === resultId)?.studentId ?? '';
        if (!studentId) {
          const snap = await getDoc(doc(db, 'results', resultId));
          if (snap.exists()) {
            studentId = String(snap.data().studentId ?? '');
          }
        }
        await deleteDoc(doc(db, 'results', resultId));
        if (studentId) {
          const remainingResults = resultsRef.current.filter((r) => r.id !== resultId);
          await syncStudentComputedStats(studentId, { results: remainingResults });
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `results/${resultId}`,
          'supprimer le résultat'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, syncStudentComputedStats]
  );

  const updateStudentProfileAppearance = useCallback(
    async (studentId: string, avatar: AvatarKey, photoUrl: string) => {
      setFirestoreError(null);
      try {
        await updateDoc(doc(db, 'students', studentId), {
          avatar,
          photo_URL: photoUrl.trim(),
        });
      } catch (error) {
        reportWriteError(
          error,
          OperationType.UPDATE,
          `students/${studentId}`,
          'mettre à jour l’avatar ou la photo de profil'
        );
      }
    },
    [reportWriteError]
  );

  const saveStudentRechercheText = useCallback(
    async (payload: {
      student: Student;
      codeEcole: string;
      lessonId: string;
      lessonTitre: string;
      contenu: string;
    }): Promise<string> => {
      setFirestoreError(null);
      const cleanContent = payload.contenu.trim();
      if (!cleanContent) {
        const msg = 'Tape d’abord le texte de ta recherche avant de télécharger le PDF.';
        setFirestoreError(msg);
        throw new Error(msg);
      }
      try {
        const record = buildRechercheRecordFields({
          student: payload.student,
          type: 'texte',
          contenu: cleanContent,
          lessonId: payload.lessonId,
          lessonTitre: payload.lessonTitre,
          codeEcole: payload.codeEcole,
        });
        const created = await addDoc(collection(db, 'recherches'), record);
        return created.id;
      } catch (error) {
        return reportWriteError(
          error,
          OperationType.CREATE,
          'recherches',
          'enregistrer le travail de recherche'
        );
      }
    },
    [reportWriteError]
  );

  const uploadStudentRechercheDocx = useCallback(
    async (payload: {
      student: Student;
      codeEcole: string;
      lessonId: string;
      lessonTitre: string;
      file: File;
    }): Promise<StudentRechercheWork> => {
      setFirestoreError(null);
      const check = validateRechercheDocxFile(payload.file.name, payload.file.size);
      if (!check.ok) {
        setFirestoreError(check.error);
        throw new Error(check.error);
      }
      try {
        const [{ dataUrl, fileName, sizeKb }, extractedText] = await Promise.all([
          readRechercheDocxAsDataUrl(payload.file),
          extractDocxTextFromFile(payload.file).catch(() => ''),
        ]);

        const record = buildRechercheRecordFields({
          student: payload.student,
          type: 'docx',
          contenu: extractedText,
          lessonId: payload.lessonId,
          lessonTitre: payload.lessonTitre,
          codeEcole: payload.codeEcole,
          fichierNom: fileName,
          fichier_data: dataUrl,
          fichier_taille_ko: sizeKb,
        });
        const created = await addDoc(collection(db, 'recherches'), record);
        return {
          id: created.id,
          ...record,
        };
      } catch (error) {
        return reportWriteError(
          error,
          OperationType.CREATE,
          'recherches',
          'envoyer le fichier DOCX de recherche'
        );
      }
    },
    [reportWriteError]
  );

  const deleteStudentRechercheWork = useCallback(
    async (work: StudentRechercheWork, currentStudentId: string) => {
      setFirestoreError(null);
      const permission = canStudentDeleteRechercheWork(work, currentStudentId);
      if (!permission.allowed) {
        const msg = permission.reason || 'Action non autorisée.';
        setFirestoreError(msg);
        throw new Error(msg);
      }
      try {
        await deleteDoc(doc(db, 'recherches', work.id));
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `recherches/${work.id}`,
          'supprimer le fichier de recherche'
        );
      }
    },
    [reportWriteError]
  );

  const validateRechercheWork = useCallback(
    async (workId: string, statut: RechercheWorkStatus) => {
      requireProfAuthForWrite(
        statut === 'valide' ? 'valider la recherche' : 'remettre la recherche en attente'
      );
      setFirestoreError(null);
      try {
        const work = recherchesRef.current.find((w) => w.id === workId);
        let ownerId = work?.eleveId ?? '';
        let title = work?.lessonTitre || 'Recherche pédagogique validée';
        let lessonId = work?.lessonId;
        if (!ownerId) {
          const snap = await getDoc(doc(db, 'recherches', workId));
          if (snap.exists()) {
            const data = snap.data();
            ownerId = String(data.eleveId ?? '');
            title = String(data.lessonTitre || title);
            lessonId = typeof data.lessonId === 'string' ? data.lessonId : lessonId;
          }
        }
        await updateDoc(doc(db, 'recherches', workId), { statut });
        if (ownerId) {
          if (statut === 'valide') {
            await awardValidatedActivityXp({
              studentId: ownerId,
              type: 'recherche',
              sourceId: workId,
              title,
              lessonId,
            });
          } else {
            await revokeValidatedActivityXp({
              studentId: ownerId,
              type: 'recherche',
              sourceId: workId,
            });
          }
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.UPDATE,
          `recherches/${workId}`,
          'mettre à jour le statut de la recherche'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, awardValidatedActivityXp, revokeValidatedActivityXp]
  );

  const deleteRechercheWork = useCallback(
    async (workId: string) => {
      requireProfAuthForWrite('supprimer un travail de recherche');
      setFirestoreError(null);
      try {
        let ownerId = recherchesRef.current.find((w) => w.id === workId)?.eleveId ?? '';
        if (!ownerId) {
          const snap = await getDoc(doc(db, 'recherches', workId));
          if (snap.exists()) {
            ownerId = String(snap.data().eleveId ?? '');
          }
        }
        await deleteDoc(doc(db, 'recherches', workId));
        if (ownerId) {
          await revokeValidatedActivityXp({
            studentId: ownerId,
            type: 'recherche',
            sourceId: workId,
          });
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `recherches/${workId}`,
          'supprimer le travail de recherche'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, revokeValidatedActivityXp]
  );

  const saveStudentFormationProgress = useCallback(
    async (studentId: string, formationProgress: unknown) => {
      if (!studentId) return;
      try {
        await updateDoc(doc(db, 'students', studentId), {
          formationProgress,
          derniereActivite: new Date().toISOString(),
        });
      } catch {
        // Garde la progression en localStorage si Firestore refuse ou est hors ligne
      }
    },
    []
  );

  const submitScratchProject = useCallback(
    async (payload: {
      student: Student;
      codeEcole?: string;
      titre: string;
      description: string;
      lienScratch?: string;
      fichier_URL?: string;
      fichier_nom?: string;
    }) => {
      setFirestoreError(null);
      const cleanTitre = payload.titre.trim();
      const cleanDescription = payload.description.trim();
      if (!cleanTitre) {
        const msg = 'Indique un titre pour ton projet Scratch.';
        setFirestoreError(msg);
        throw new Error(msg);
      }
      try {
        await addDoc(collection(db, 'scratch_projects'), {
          studentId: payload.student.id,
          eleveNom: payload.student.nom,
          elevePrenom: payload.student.prenom,
          classe: payload.student.classe,
          groupe: payload.student.groupe,
          codeEcole: (payload.student.codeEcole || payload.codeEcole || '').trim().toUpperCase(),
          titre: cleanTitre,
          description: cleanDescription,
          lienScratch: payload.lienScratch?.trim() || '',
          fichier_URL: payload.fichier_URL || '',
          fichier_nom: payload.fichier_nom || '',
          statut: 'en_attente',
          commentaireProf: '',
          createdAt: new Date().toISOString(),
        });
      } catch (error) {
        reportWriteError(
          error,
          OperationType.CREATE,
          'scratch_projects',
          'envoyer le projet Scratch'
        );
      }
    },
    [reportWriteError]
  );

  const validateScratchProject = useCallback(
    async (projectId: string, statut: 'valide' | 'refuse', commentaireProf?: string) => {
      requireProfAuthForWrite(
        statut === 'valide' ? 'valider le projet Scratch' : 'refuser le projet Scratch'
      );
      setFirestoreError(null);
      try {
        let ownerId = scratchProjectsRef.current.find((p) => p.id === projectId)?.studentId ?? '';
        if (!ownerId) {
          const snap = await getDoc(doc(db, 'scratch_projects', projectId));
          if (snap.exists()) {
            ownerId = String(snap.data().studentId ?? '');
          }
        }
        const validatedAt = new Date().toISOString();
        await updateDoc(doc(db, 'scratch_projects', projectId), {
          statut,
          commentaireProf: commentaireProf?.trim() || '',
          validatedAt,
        });
        if (ownerId) {
          const nextProjects = scratchProjectsRef.current.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  statut,
                  commentaireProf: commentaireProf?.trim() || '',
                  validatedAt,
                }
              : p
          );
          if (statut === 'valide') {
            const proj = scratchProjectsRef.current.find((p) => p.id === projectId);
            await awardValidatedActivityXp({
              studentId: ownerId,
              type: 'scratch',
              sourceId: projectId,
              title: proj?.titre || 'Projet Scratch validé',
              overrides: { scratchProjects: nextProjects },
            });
          } else {
            await revokeValidatedActivityXp({
              studentId: ownerId,
              type: 'scratch',
              sourceId: projectId,
              overrides: { scratchProjects: nextProjects },
            });
          }
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.UPDATE,
          `scratch_projects/${projectId}`,
          statut === 'valide' ? 'valider le projet Scratch' : 'refuser le projet Scratch'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, awardValidatedActivityXp, revokeValidatedActivityXp]
  );

  const deleteScratchProject = useCallback(
    async (projectId: string) => {
      requireProfAuthForWrite('supprimer un projet Scratch');
      setFirestoreError(null);
      try {
        let ownerId = scratchProjectsRef.current.find((p) => p.id === projectId)?.studentId ?? '';
        if (!ownerId) {
          const snap = await getDoc(doc(db, 'scratch_projects', projectId));
          if (snap.exists()) {
            ownerId = String(snap.data().studentId ?? '');
          }
        }
        await deleteDoc(doc(db, 'scratch_projects', projectId));
        if (ownerId) {
          const remaining = scratchProjectsRef.current.filter((p) => p.id !== projectId);
          await revokeValidatedActivityXp({
            studentId: ownerId,
            type: 'scratch',
            sourceId: projectId,
            overrides: { scratchProjects: remaining },
          });
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `scratch_projects/${projectId}`,
          'supprimer le projet Scratch'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError, revokeValidatedActivityXp]
  );

  const updateSchoolAssistantDailyLimit = useCallback(
    async (dailyLimit: number, schoolId?: string) => {
      const id = schoolId || 'ecole_principale';
      requireProfAuthForWrite("configurer le quota journalier de l'assistant IA");
      setFirestoreError(null);
      try {
        await setDoc(
          doc(db, 'schools', id),
          {
            assistantDailyLimit: sanitizeDailyQuotaLimit(dailyLimit),
          },
          { merge: true }
        );
      } catch (error) {
        reportWriteError(
          error,
          OperationType.WRITE,
          `schools/${id}`,
          "mettre à jour le quota journalier de l'assistant IA"
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const updateSchoolGameThresholds = useCallback(
    async (thresholds: Record<string, number | string>, schoolId?: string) => {
      const id = schoolId || 'ecole_principale';
      requireProfAuthForWrite('configurer les seuils XP des jeux et défis');
      const validation = validateGameUnlockThresholds(thresholds);
      if (!validation.ok) {
        throw new Error(validation.error);
      }
      setFirestoreError(null);
      try {
        await setDoc(
          doc(db, 'schools', id),
          {
            gameUnlockThresholds: validation.thresholds,
          },
          { merge: true }
        );
      } catch (error) {
        reportWriteError(
          error,
          OperationType.WRITE,
          `schools/${id}`,
          'mettre à jour les seuils XP des jeux et défis'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  /**
   * Updates explicit teacher overrides ('open' | 'locked') for individual game categories on `schools/{id}`.
   * Categories omitted from the map follow automatic XP unlocking. Strictly prof-only.
   * Uses mergeFields so removing an override ('auto') cleanly deletes that key in Firestore.
   */
  const updateSchoolGameCategoryStatuses = useCallback(
    async (statuses: GameCategoryOverridesMap | Record<string, unknown>, schoolId?: string) => {
      const id = schoolId || 'ecole_principale';
      requireProfAuthForWrite('modifier le statut des catégories de jeux et défis');
      const normalized = sanitizeGameCategoryOverrides(statuses);
      setFirestoreError(null);
      try {
        await setDoc(
          doc(db, 'schools', id),
          {
            gameCategoryStatuses: normalized,
          },
          { mergeFields: ['gameCategoryStatuses'] }
        );
      } catch (error) {
        reportWriteError(
          error,
          OperationType.WRITE,
          `schools/${id}`,
          'mettre à jour les statuts des catégories de jeux'
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const syncStudentUnlockedGameCategories = useCallback(async (studentId: string) => {
    const cleanId = studentId.trim();
    if (!cleanId || !auth?.currentUser) return null;
    try {
      const token = await auth.currentUser.getIdToken();
      if (!token) return null;
      // Server computes official XP directly from Firestore and never trusts client XP.
      const res = await fetch('/api/games-unlock', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'sync',
          studentId: cleanId,
        }),
      });
      if (!res.ok) return null;
      return (await res.json().catch(() => null)) as {
        ok?: boolean;
        unlockedIds?: string[];
        newlyUnlockedIds?: string[];
      } | null;
    } catch {
      return null;
    }
  }, []);

  /**
   * Saves a completed game round in the isolated `game_results` collection.
   * Uses a deterministic doc ID (`attemptKey`) to prevent duplicates.
   * STRICT SEPARATION: NEVER modifies students.points, xpActivities, badges, results, or unlocks.
   */
  const recordGameResult = useCallback(
    async (record: GameResultRecord): Promise<{ ok: boolean; savedToFirestore: boolean; error?: string }> => {
      const existing = gameResultsRef.current.some(
        (r) => r.attemptKey === record.attemptKey || r.id === record.id
      );
      if (existing) {
        return { ok: true, savedToFirestore: true };
      }

      // Immediately update local in-memory state (deduplicated) for responsive UI
      const nextAllResults = deduplicateGameResults([record, ...gameResultsRef.current]);
      setGameResults(nextAllResults);

      try {
        await setDoc(doc(db, 'game_results', record.id), record);

        // Best-effort save of isolated `game_progress/{studentId}` summary (capped at 1 200 XP)
        // NEVER modifies school grades (`results`), /20 average, evaluations, or `students.points`.
        try {
          const studentRecords = nextAllResults.filter(
            (r) =>
              r.studentId === record.studentId ||
              Boolean(record.studentUid && r.studentUid && r.studentUid === record.studentUid)
          );
          const progress = computeStudentGameXpProgress(
            studentRecords,
            schoolsRef.current[0]?.gameUnlockThresholds
          );
          const byCategoryPayload: Record<string, number> = {};
          for (const [k, v] of Object.entries(progress.byCategory)) {
            byCategoryPayload[k] = v.earnedXp;
          }
          await setDoc(
            doc(db, 'game_progress', record.studentId),
            {
              studentId: record.studentId,
              ...(record.studentUid ? { studentUid: record.studentUid } : {}),
              totalGameXp: progress.totalEarnedXp,
              byCategory: byCategoryPayload,
              rewardKeys: progress.rewardKeys,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch {
          // Non-blocking: game_results remains the source of truth if game_progress write is blocked
        }

        return { ok: true, savedToFirestore: true };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Enregistrement Firestore indisponible.';
        return { ok: false, savedToFirestore: false, error: message };
      }
    },
    []
  );

  const saveCustomGameActivity = useCallback(
    async (activity: CustomGameActivityRecord) => {
      requireProfAuthForWrite('gérer les activités et questions des jeux');
      setFirestoreError(null);
      try {
        await setDoc(doc(db, 'custom_game_activities', activity.id), activity);
      } catch (error) {
        reportWriteError(
          error,
          OperationType.WRITE,
          `custom_game_activities/${activity.id}`,
          "enregistrer l'activité personnalisée"
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const deleteCustomGameActivity = useCallback(
    async (activityId: string) => {
      requireProfAuthForWrite('supprimer une activité personnalisée');
      setFirestoreError(null);
      try {
        await deleteDoc(doc(db, 'custom_game_activities', activityId));
      } catch (error) {
        reportWriteError(
          error,
          OperationType.DELETE,
          `custom_game_activities/${activityId}`,
          "supprimer l'activité personnalisée"
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  /**
   * Resets ONLY isolated game results (`game_results`) for a single student.
   * STRICT SEPARATION: NEVER modifies students.points, xpActivities, badges, results, or unlockedGameCategories.
   */
  const resetStudentGameProgress = useCallback(
    async (
      studentId: string
    ): Promise<{ ok: boolean; deletedCount: number; viaServer: boolean }> => {
      requireProfAuthForWrite('réinitialiser la progression de jeu');
      const cleanId = studentId.trim();
      if (!cleanId) throw new Error('Élève invalide.');

      const matchingDocs = gameResultsRef.current.filter((r) => r.studentId === cleanId);
      let viaServer = false;
      let deletedCount = matchingDocs.length;

      // Prefer authoritative server endpoint when configured
      if (auth?.currentUser) {
        try {
          const token = await auth.currentUser.getIdToken();
          if (token) {
            const resp = await fetch('/api/games-unlock', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              credentials: 'same-origin',
              body: JSON.stringify({
                action: 'reset_game_progress',
                studentId: cleanId,
              }),
            });
            if (resp.ok) {
              const json = (await resp.json().catch(() => ({}))) as { deletedCount?: number };
              deletedCount = Number(json.deletedCount ?? matchingDocs.length);
              viaServer = true;
            } else if (resp.status === 403 || resp.status === 401) {
              const json = (await resp.json().catch(() => ({}))) as { error?: string };
              throw new Error(json.error || 'Action réservée au professeur autorisé.');
            }
          }
        } catch (err) {
          if (err instanceof Error && err.message.includes('professeur autorisé')) {
            throw err;
          }
          // Fall back to authenticated prof Firestore delete below when server service account is unconfigured
        }
      }

      if (!viaServer) {
        try {
          await Promise.all(
            matchingDocs.map((r) => deleteDoc(doc(db, 'game_results', r.id)))
          );
        } catch (error) {
          reportWriteError(
            error,
            OperationType.DELETE,
            'game_results',
            'réinitialiser la progression de jeu'
          );
        }
      }

      setGameResults((prev) => prev.filter((r) => r.studentId !== cleanId));
      return { ok: true, deletedCount, viaServer };
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const updateStudentAiQuotaSettings = useCallback(
    async (
      studentId: string,
      params: { aiQuotaLimit?: number | null; resetToday?: boolean }
    ) => {
      requireProfAuthForWrite("gérer le quota IA de l'élève");
      setFirestoreError(null);
      try {
        const patch: Record<string, unknown> = {};
        if (params.aiQuotaLimit === null) {
          patch.aiQuotaLimit = deleteField();
        } else if (typeof params.aiQuotaLimit === 'number') {
          patch.aiQuotaLimit = sanitizeDailyQuotaLimit(params.aiQuotaLimit);
        }
        if (params.resetToday) {
          patch.aiQuotaDate = getCasablancaDateKey();
          patch.aiQuotaUsed = 0;
          patch.aiLastUsedAt = '';
        }
        if (Object.keys(patch).length > 0) {
          await updateDoc(doc(db, 'students', studentId), patch);
        }
        if (params.resetToday && auth?.currentUser) {
          const token = await auth.currentUser.getIdToken().catch(() => null);
          if (token) {
            await fetch('/api/assistant-chat', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              credentials: 'same-origin',
              body: JSON.stringify({
                action: 'admin-reset',
                studentId,
              }),
            }).catch(() => {});
          }
        }
      } catch (error) {
        reportWriteError(
          error,
          OperationType.UPDATE,
          `students/${studentId}`,
          "mettre à jour le quota IA de l'élève"
        );
      }
    },
    [requireProfAuthForWrite, reportWriteError]
  );

  const loading = !(loadedFlags.schools && loadedFlags.students && loadedFlags.requests);

  return {
    schools,
    requests,
    students,
    parents,
    lessons,
    exercises,
    results,
    ateliers,
    exerciseSubmissions,
    recherches,
    scratchProjects,
    gameResults,
    customGameActivities,
    loading,
    schoolsLoaded: loadedFlags.schools,
    firestoreWarning,
    firestoreError,
    clearFirestoreError,
    claimProfAccount,
    saveSchool,
    createStudentRequest,
    acceptStudentRequest,
    ensureStudentCode,
    regenerateStudentCode,
    linkParentToStudent,
    refuseStudentRequest,
    deleteStudent,
    createLesson,
    updateLesson,
    deleteLesson,
    saveExerciseDoc,
    deleteExerciseDoc,
    recordQuizResult,
    createAtelier,
    publishAtelier,
    deleteAtelier,
    toggleAtelierLike,
    toggleProjetSemaine,
    submitStudentExerciseFile,
    deleteExerciseSubmission,
    validateExerciseSubmission,
    deleteOwnExerciseSubmission,
    addResultByProf,
    updateResultByProf,
    deleteResult,
    updateStudentProfileAppearance,
    saveStudentRechercheText,
    uploadStudentRechercheDocx,
    deleteStudentRechercheWork,
    validateRechercheWork,
    deleteRechercheWork,
    saveStudentFormationProgress,
    submitScratchProject,
    validateScratchProject,
    deleteScratchProject,
    updateSchoolAssistantDailyLimit,
    updateSchoolGameThresholds,
    updateSchoolGameCategoryStatuses,
    syncStudentUnlockedGameCategories,
    recordGameResult,
    saveCustomGameActivity,
    deleteCustomGameActivity,
    resetStudentGameProgress,
    updateStudentAiQuotaSettings,
  };
}
