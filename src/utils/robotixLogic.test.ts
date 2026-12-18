import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATARS,
  CLASSES,
  buildGeminiQuizPrompt,
  buildParentShareMessage,
  buildParentWhatsAppProfMessage,
  buildParentWhatsAppProfUrl,
  computeDashboardStats,
  evaluateQuiz,
  filterLessonsForStudent,
  filterResultsForProf,
  filterValidatedStudentsForProf,
  filterVisibleLessonsForStudent,
  findStudentByNomPrenom,
  generateStudentCode,
  getAvatarEmoji,
  getParentScopedChildData,
  getRobotixLevel,
  isExerciseVisibleForStudent,
  isLessonHiddenFromStudents,
  isLessonVisibleForStudent,
  isValidNiveauClasse,
  mapGeminiQuestionsToExerciseQuestions,
  mergeStudentBadges,
  normaliserClasse,
  normaliserCodeEcole,
  normaliserGroupe,
  normalizeQuestionPointsTo20,
  PROF_RECHERCHE_TIP,
  formatNiveauCollege,
  formatNiveauOptionLabel,
  formatProfStudentNames,
  parseGoogleGeminiHttpResponse,
  resolveRechercheLink,
  sanitizeFrenchNameInput,
  assertAuthenticatedProfUser,
  formatFirebaseAuthError,
  formatFirestoreWriteError,
  shouldFallbackToRedirectAuth,
  EXERCISE_FILE_NATURES,
  buildRechercheRecordFields,
  canStudentDeleteExerciseSubmission,
  canStudentDeleteRechercheWork,
  filterExerciseSubmissionsForProf,
  filterExerciseSubmissionsForStudent,
  filterValidatedExercisesForStudent,
  resolveExerciseAppreciation,
  splitExerciseSubmissionsByValidation,
  validateProfExerciseReviewInput,
  buildAppNotifications,
  filterRecherchesForProf,
  filterRecherchesForStudentAndLesson,
  findUnvalidatedExerciseResultsForSubmission,
  validateAvatarOrPhotoSelection,
  validateExerciseSubmissionFile,
  validateProjectFileSize,
  validateRechercheDocxFile,
  validateRechercheUrl,
  validateStudentClasse,
  verifyParentChildLink,
  verifySchoolCode,
  ONLINE_SOFTWARE_LINKS,
  getLessonIllustrationTopic,
  getLessonSchoolYear,
  extractAvailableSchoolYears,
  getLessonShortDescription,
  computeLessonProgress,
  computeLessonsSummaryStats,
  filterLessonsAdvanced,
  computeStudentRealPoints,
  computeStudentAverage,
  getScratchBadgeLockedReason,
  evaluateStudentBadges,
  buildStudentSyncedStats,
} from './robotixLogic';
import { GEMINI_MODEL, buildGoogleGeminiUrl } from './geminiClient';
import type {
  Atelier,
  Exercise,
  ExerciseQuestion,
  Lesson,
  Result,
  School,
  ScratchProject,
  Student,
  StudentExerciseSubmission,
  StudentRechercheWork,
} from '../types';

test('AVATARS exposes only Fille and Garçon options', () => {
  assert.equal(AVATARS.length, 2);
  assert.deepEqual(
    AVATARS.map((a) => a.key),
    ['fille', 'garcon']
  );
  assert.equal(getAvatarEmoji('fille'), '👧');
  assert.equal(getAvatarEmoji('garcon'), '👦');
});

test('getRobotixLevel returns exact tiers and progress boundaries', () => {
  const l0 = getRobotixLevel(0);
  assert.equal(l0.nom, 'Apprenti');
  assert.equal(l0.pointsToNext, 51);

  const l50 = getRobotixLevel(50);
  assert.equal(l50.nom, 'Apprenti');
  assert.equal(l50.pointsToNext, 1);

  const l51 = getRobotixLevel(51);
  assert.equal(l51.nom, 'Explorateur');

  const l150 = getRobotixLevel(150);
  assert.equal(l150.nom, 'Explorateur');

  const l151 = getRobotixLevel(151);
  assert.equal(l151.nom, 'Super Explorateur');

  const l300 = getRobotixLevel(300);
  assert.equal(l300.nom, 'Super Explorateur');

  const l301 = getRobotixLevel(301);
  assert.equal(l301.nom, 'Maître Informaticien');
  assert.equal(l301.progressPercent, 100);
  assert.equal(l301.nextThreshold, null);
});

test('evaluateQuiz computes /20 score, accents-insensitive matching, and medals', () => {
  const questions: ExerciseQuestion[] = [
    {
      id: 'q1',
      question: 'Quel périphérique permet de déplacer le curseur ?',
      type: 'QCM',
      choix: ['La souris', 'Le haut-parleur'],
      bonneReponse: 'La souris',
      explication: 'La souris déplace le curseur sur l’écran !',
      points: 10,
    },
    {
      id: 'q2',
      question: 'La barre tout en bas de la fenêtre s’appelle le ...',
      type: 'Compléter',
      choix: [],
      bonneReponse: 'Ruban',
      explication: 'C’est le ruban !',
      points: 10,
    },
  ];

  const perfect = evaluateQuiz(questions, { q1: 'La souris', q2: '  ruban ' });
  assert.equal(perfect.scoreSur20, 20);
  assert.equal(perfect.medalBadgeId, 'badge_or');
  assert.ok(perfect.unlockedBadgeIds.includes('score_parfait'));

  const bronze = evaluateQuiz(questions, { q1: 'La souris', q2: 'robot' });
  assert.equal(bronze.scoreSur20, 10);
  assert.equal(bronze.medalBadgeId, 'badge_bronze');

  const zero = evaluateQuiz(questions, { q1: 'Le haut-parleur', q2: 'non' });
  assert.equal(zero.scoreSur20, 0);
  assert.equal(zero.medalBadgeId, null);
});

test('normalizeQuestionPointsTo20 sums exactly to 20', () => {
  const sample: ExerciseQuestion[] = Array.from({ length: 6 }, (_, i) => ({
    id: `q${i}`,
    question: `Q${i}`,
    type: 'Vrai/Faux',
    choix: ['Vrai', 'Faux'],
    bonneReponse: 'Vrai',
    explication: 'ok',
    points: 1,
  }));
  const normalized = normalizeQuestionPointsTo20(sample);
  const sum = Math.round(normalized.reduce((acc, q) => acc + q.points, 0) * 10) / 10;
  assert.equal(sum, 20);
});

test('verifySchoolCode matches case-insensitively and rejects invalid codes', () => {
  const schools: School[] = [
    { id: 'main', nomEcole: 'École Al Amal Fès', codeEcole: 'ROBOTIX-FEZ-2026' },
  ];
  assert.equal(verifySchoolCode(' robotix-fez-2026 ', schools)?.nomEcole, 'École Al Amal Fès');
  assert.equal(verifySchoolCode('MAUVAIS-CODE', schools), null);
  assert.equal(verifySchoolCode('', schools), null);
});

test('findStudentByNomPrenom finds validated students in normal or swapped order and rejects unknown students', () => {
  const students: Student[] = [
    {
      id: 's1',
      nom: 'El alami',
      prenom: 'Youssef',
      classe: '2APIC',
      groupe: 'Groupe B',
      avatar: 'garcon',
      points: 120,
      badges: ['badge_or'],
      derniereActivite: '2026-12-01',
    },
    {
      id: 's2',
      nom: 'Naji',
      prenom: 'Driss',
      classe: '1APIC',
      groupe: 'Groupe A',
      avatar: 'garcon',
      points: 60,
      badges: [],
      derniereActivite: '2026-12-01',
    },
    {
      id: 's3',
      nom: 'Bennani',
      prenom: 'Éléna',
      classe: '3APIC',
      groupe: 'Groupe B',
      avatar: 'fille',
      points: 60,
      badges: [],
      derniereActivite: '2026-12-01',
    },
  ];

  assert.equal(findStudentByNomPrenom('Naji', 'Driss', students)?.id, 's2');
  assert.equal(findStudentByNomPrenom('Driss', 'Naji', students)?.id, 's2');
  assert.equal(findStudentByNomPrenom('  el   alami ', 'YOUSSEF', students)?.id, 's1');
  assert.equal(findStudentByNomPrenom('Youssef', 'El alami', students)?.id, 's1');
  assert.equal(findStudentByNomPrenom('Alami', 'Youssef El', students)?.id, 's1');
  assert.equal(findStudentByNomPrenom('bennani', 'elena', students)?.id, 's3');
  assert.equal(findStudentByNomPrenom('Inconnu', 'Youssef', students), null);
  assert.equal(findStudentByNomPrenom('', 'Youssef', students), null);
  assert.equal(findStudentByNomPrenom('El alami', '   ', students), null);
});

test('mergeStudentBadges unlocks rank badges automatically at thresholds', () => {
  const badges = mergeStudentBadges(['premier_pas'], ['badge_or'], 320);
  assert.ok(badges.includes('premier_pas'));
  assert.ok(badges.includes('badge_or'));
  assert.ok(badges.includes('niveau_roboticien'));
  assert.ok(badges.includes('niveau_super'));
  assert.ok(badges.includes('niveau_maitre'));
});

test('computeDashboardStats aggregates students, ateliers, and averages accurately', () => {
  const students: Student[] = [
    {
      id: 's1',
      nom: 'El Amrani',
      prenom: 'Youssef',
      classe: '2APIC',
      groupe: 'Groupe A',
      avatar: 'garcon',
      points: 120,
      badges: ['badge_or'],
      derniereActivite: '2026-12-01',
    },
    {
      id: 's2',
      nom: 'Bennani',
      prenom: 'Salma',
      classe: '3APIC',
      groupe: 'Groupe B',
      avatar: 'fille',
      points: 60,
      badges: [],
      derniereActivite: '2026-12-01',
    },
  ];
  const ateliers: Atelier[] = [
    {
      id: 'a1',
      photo_URL: 'data:image/jpeg;base64,abc',
      titre: 'Robot suiveur',
      description: 'Mon premier robot',
      nom: 'El Amrani',
      prenom: 'Youssef',
      classe: '2APIC',
      groupe: 'Groupe A',
      studentId: 's1',
      statut: 'publie',
      likes: 4,
      projetSemaine: true,
    },
    {
      id: 'a2',
      photo_URL: 'data:image/jpeg;base64,def',
      titre: 'Jeu Robotique',
      description: 'En attente',
      nom: 'Bennani',
      prenom: 'Salma',
      classe: '3APIC',
      groupe: 'Groupe B',
      studentId: 's2',
      statut: 'en_attente',
      likes: 0,
      projetSemaine: false,
    },
  ];
  const results: Result[] = [
    { id: 'r1', studentId: 's1', lessonId: 'l1', score: 18, date: '2026-12-01' },
    { id: 'r2', studentId: 's1', lessonId: 'l2', score: 14, date: '2026-12-01' },
    { id: 'r3', studentId: 's2', lessonId: 'l1', score: 16, date: '2026-12-01' },
  ];

  const stats = computeDashboardStats(students, ateliers, results);
  assert.equal(stats.totalEleves, 2);
  assert.equal(stats.totalAteliersPublies, 1);
  assert.equal(stats.totalAteliersEnAttente, 1);
  assert.equal(stats.moyenneScores, 16);
  assert.equal(stats.completedByStudent.s1, 2);
  assert.equal(stats.avgByStudent.s1, 16);
});

test('filterLessonsForStudent enforces codeEcole, classe, groupe (A/B/Tous), and search isolation', () => {
  const youssef2APICA: Student = {
    id: 'st-youssef',
    nom: 'El Amrani',
    prenom: 'Youssef',
    classe: '2APIC',
    groupe: 'Groupe A',
    codeEcole: 'ROBOTIX-FEZ-2026',
    avatar: 'garcon',
    points: 40,
    badges: [],
    derniereActivite: '2026-12-01',
  };

  const driss1APICA: Student = {
    ...youssef2APICA,
    id: 'st-driss',
    prenom: 'Driss',
    classe: '1APIC',
  };

  const lessons: Lesson[] = [
    {
      id: 'l-2apic-a',
      codeEcole: 'ROBOTIX-FEZ-2026',
      classe: '2APIC',
      niveau: '2APIC',
      groupe: 'A',
      titre: 'Leçon Informatique Groupe A',
      contenu: 'Contenu A',
      resume: 'Contenu A',
      resumePDF_URL: '',
      statut: 'publie',
    },
    {
      id: 'l-2apic-tous',
      codeEcole: 'ROBOTIX-FEZ-2026',
      classe: '2APIC',
      niveau: '2APIC',
      groupe: 'Tous',
      titre: 'Les Boucles pour tous',
      contenu: 'Boucles',
      resume: 'Boucles',
      resumePDF_URL: '',
      statut: 'publie',
    },
    {
      id: 'l-2apic-b',
      codeEcole: 'ROBOTIX-FEZ-2026',
      classe: '2APIC',
      niveau: '2APIC',
      groupe: 'B',
      titre: 'Robotique Spécial Groupe B',
      contenu: 'Groupe B uniquement',
      resume: 'Groupe B uniquement',
      resumePDF_URL: '',
      statut: 'publie',
    },
    {
      id: 'l-1apic-tous',
      codeEcole: 'ROBOTIX-FEZ-2026',
      classe: '1APIC',
      niveau: '1APIC',
      groupe: 'Tous',
      titre: 'Capteurs Robot 1APIC',
      contenu: '1APIC',
      resume: '1APIC',
      resumePDF_URL: '',
      statut: 'publie',
    },
    {
      id: 'l-autre-ecole',
      codeEcole: 'AUTRE-ECOLE-2026',
      classe: '2APIC',
      niveau: '2APIC',
      groupe: 'Tous',
      titre: 'Leçon Autre École',
      contenu: 'Autre',
      resume: 'Autre',
      resumePDF_URL: '',
      statut: 'publie',
    },
  ];

  // Un élève de 2APIC voit uniquement les leçons 2APIC (jamais la leçon 1APIC)
  const visible = filterLessonsForStudent(lessons, youssef2APICA, 'ROBOTIX-FEZ-2026');
  assert.deepEqual(
    visible.map((l) => l.id),
    ['l-2apic-a', 'l-2apic-tous']
  );

  // Une leçon 1APIC apparaît uniquement pour les élèves de 1APIC
  const visible1APIC = filterLessonsForStudent(lessons, driss1APICA, 'ROBOTIX-FEZ-2026');
  assert.deepEqual(
    visible1APIC.map((l) => l.id),
    ['l-1apic-tous']
  );

  // Searching for "1APIC" or "Capteurs" or "Groupe B" must NEVER expose unauthorized lessons
  assert.deepEqual(
    filterLessonsForStudent(lessons, youssef2APICA, 'ROBOTIX-FEZ-2026', 'Capteurs'),
    []
  );
  assert.deepEqual(
    filterLessonsForStudent(lessons, youssef2APICA, 'ROBOTIX-FEZ-2026', 'Spécial Groupe B'),
    []
  );
  assert.deepEqual(
    filterLessonsForStudent(lessons, youssef2APICA, 'ROBOTIX-FEZ-2026', 'Boucles').map((l) => l.id),
    ['l-2apic-tous']
  );

  assert.equal(isLessonVisibleForStudent(lessons[2], youssef2APICA, 'ROBOTIX-FEZ-2026'), false);
  assert.equal(isLessonVisibleForStudent(lessons[3], youssef2APICA, 'ROBOTIX-FEZ-2026'), false);
  assert.equal(isLessonVisibleForStudent(lessons[3], driss1APICA, 'ROBOTIX-FEZ-2026'), true);
  assert.equal(isLessonVisibleForStudent(lessons[4], youssef2APICA, 'ROBOTIX-FEZ-2026'), false);

  // Evaluation group filtering
  const evalGroupeB: Exercise = {
    id: 'ex-b',
    lessonId: 'l-2apic-tous',
    codeEcole: 'ROBOTIX-FEZ-2026',
    classe: '2APIC',
    groupe: 'B',
    titre: 'Éval B',
    type: 'evaluation',
    questions: [],
    statut: 'publie',
    totalSur20: 20,
  };
  const evalGroupeA: Exercise = {
    ...evalGroupeB,
    id: 'ex-a',
    groupe: 'A',
  };
  assert.equal(
    isExerciseVisibleForStudent(evalGroupeB, lessons[1], youssef2APICA, 'ROBOTIX-FEZ-2026'),
    false
  );
  assert.equal(
    isExerciseVisibleForStudent(evalGroupeA, lessons[1], youssef2APICA, 'ROBOTIX-FEZ-2026'),
    true
  );
});

test('filterResultsForProf filters evaluation and exercise results by classe, groupe, and type', () => {
  const students: Student[] = [
    {
      id: 's1',
      nom: 'Naji',
      prenom: 'Driss',
      classe: '1APIC',
      groupe: 'Groupe A',
      avatar: 'garcon',
      points: 45,
      badges: [],
      derniereActivite: '2026-12-01',
    },
    {
      id: 's2',
      nom: 'El alami',
      prenom: 'Youssef',
      classe: '2APIC',
      groupe: 'Groupe B',
      avatar: 'garcon',
      points: 80,
      badges: [],
      derniereActivite: '2026-12-01',
    },
  ];
  const results: Result[] = [
    { id: 'r1', studentId: 's1', lessonId: 'l1', type: 'evaluation', score: 18, date: '2026-12-01' },
    { id: 'r2', studentId: 's1', lessonId: 'l1', type: 'exercice', score: 15, date: '2026-12-01' },
    { id: 'r3', studentId: 's2', lessonId: 'l2', type: 'evaluation', score: 19, date: '2026-12-01' },
  ];

  assert.equal(filterResultsForProf(results, students, 'Toutes', 'Tous').length, 3);
  assert.deepEqual(
    filterResultsForProf(results, students, '1APIC', 'Groupe A', 'evaluation').map((r) => r.id),
    ['r1']
  );
  assert.deepEqual(
    filterResultsForProf(results, students, '2APIC', 'Groupe B').map((r) => r.id),
    ['r3']
  );
  assert.deepEqual(filterResultsForProf(results, students, '2APIC', 'Groupe A'), []);
});

test('validateProjectFileSize enforces Firestore document size limits with and without photo', () => {
  const okWithPhoto = validateProjectFileSize(300 * 1024, true);
  assert.equal(okWithPhoto.ok, true);
  assert.equal(okWithPhoto.maxKb, 480);

  const tooBigWithPhoto = validateProjectFileSize(520 * 1024, true);
  assert.equal(tooBigWithPhoto.ok, false);
  assert.ok(tooBigWithPhoto.error?.includes('480 Ko'));

  const okWithoutPhoto = validateProjectFileSize(600 * 1024, false);
  assert.equal(okWithoutPhoto.ok, true);
  assert.equal(okWithoutPhoto.maxKb, 650);

  const tooBigWithoutPhoto = validateProjectFileSize(700 * 1024, false);
  assert.equal(tooBigWithoutPhoto.ok, false);
  assert.ok(tooBigWithoutPhoto.error?.includes('650 Ko'));
});

test('Prof Google Auth guard and Firestore/Auth error helpers work accurately', () => {
  assert.throws(
    () => assertAuthenticatedProfUser(null, 'créer une leçon'),
    /Authentification Google Professeur requise/
  );
  assert.doesNotThrow(() =>
    assertAuthenticatedProfUser({ uid: 'prof-1', email: 'prof@ecole.ma' }, 'créer une leçon')
  );

  assert.equal(shouldFallbackToRedirectAuth({ code: 'auth/popup-blocked' }), true);
  assert.equal(
    shouldFallbackToRedirectAuth({ code: 'auth/operation-not-supported-in-this-environment' }),
    false
  );
  assert.equal(shouldFallbackToRedirectAuth({ code: 'auth/popup-closed-by-user' }), false);
  assert.equal(shouldFallbackToRedirectAuth({ code: 'auth/unauthorized-domain' }), false);
  assert.equal(shouldFallbackToRedirectAuth({ code: 'auth/internal-error' }), false);

  assert.match(formatFirebaseAuthError({ code: 'auth/unauthorized-domain' }), /Authorized domains/);
  assert.match(formatFirebaseAuthError({ code: 'auth/popup-closed-by-user' }), /annulée/);
  assert.match(
    formatFirestoreWriteError({ code: 'permission-denied' }, 'supprimer la leçon'),
    /Permission Firestore refusée/
  );
});

test('generateStudentCode formats PRENOM-CLASSE-XXXX uppercase without accents or spaces', () => {
  assert.equal(generateStudentCode('Youssef', '3APIC', [], 4821), 'YOUSSEF-3APIC-4821');
  assert.equal(generateStudentCode('Salma', '2APIC', [], 9134), 'SALMA-2APIC-9134');
  assert.equal(generateStudentCode('Éléna Marie', '1APIC', [], 2050), 'ELENAMARIE-1APIC-2050');

  const randomCode = generateStudentCode('Driss', '1APIC', ['DRISS-1APIC-1111']);
  assert.match(randomCode, /^DRISS-1APIC-\d{4}$/);
  assert.notEqual(randomCode, 'DRISS-1APIC-1111');
});

test('buildParentShareMessage formats exact parent share message', () => {
  assert.equal(
    buildParentShareMessage('Youssef', 'YOUSSEF-3APIC-4821'),
    "Bonjour, voici le code secret de Youssef : YOUSSEF-3APIC-4821. Entrez-le dans l'Espace Parent."
  );
});

test('buildParentWhatsAppProfMessage and buildParentWhatsAppProfUrl build dynamic WhatsApp link with encodeURIComponent', () => {
  const driss = { prenom: 'Driss', nom: 'Naji', classe: '1APIC' as const };
  const expectedMsg =
    "Bonjour, je suis le parent de Driss Naji (1APIC). J'ai une question sur son suivi scolaire.";
  assert.equal(buildParentWhatsAppProfMessage(driss), expectedMsg);
  assert.equal(
    buildParentWhatsAppProfUrl(driss),
    `https://wa.me/212635230749?text=${encodeURIComponent(expectedMsg)}`
  );

  const youssef = { prenom: 'Youssef', nom: 'El Amrani', classe: '3APIC' as const };
  const expectedYoussefMsg =
    "Bonjour, je suis le parent de Youssef El Amrani (3APIC). J'ai une question sur son suivi scolaire.";
  assert.equal(buildParentWhatsAppProfMessage(youssef), expectedYoussefMsg);
  assert.equal(
    buildParentWhatsAppProfUrl(youssef),
    `https://wa.me/212635230749?text=${encodeURIComponent(expectedYoussefMsg)}`
  );
});

test('verifyParentChildLink validates codeEcole + codeEleve and isolates only the linked child', () => {
  const schools: School[] = [
    { id: 's-main', nomEcole: 'Collège Al Amal', codeEcole: 'ROBOTIX-FEZ-2026' },
  ];
  const students: Student[] = [
    {
      id: 'st-1',
      nom: 'El Amrani',
      prenom: 'Youssef',
      classe: '3APIC',
      groupe: 'Groupe A',
      codeEcole: 'ROBOTIX-FEZ-2026',
      codeEleve: 'YOUSSEF-3APIC-4821',
      avatar: 'garcon',
      points: 110,
      badges: ['badge_or'],
      derniereActivite: '2026-12-01',
    },
    {
      id: 'st-2',
      nom: 'Bennani',
      prenom: 'Salma',
      classe: '2APIC',
      groupe: 'Groupe B',
      codeEcole: 'ROBOTIX-FEZ-2026',
      codeEleve: 'SALMA-2APIC-9134',
      avatar: 'fille',
      points: 75,
      badges: [],
      derniereActivite: '2026-12-01',
    },
  ];

  const ok = verifyParentChildLink({
    codeEcoleInput: ' robotix-fez-2026 ',
    codeEleveInput: ' youssef-3apic-4821 ',
    students,
    schools,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.student?.id, 'st-1');

  const wrongChild = verifyParentChildLink({
    codeEcoleInput: 'ROBOTIX-FEZ-2026',
    codeEleveInput: 'YOUSSEF-3APIC-9999',
    students,
    schools,
  });
  assert.equal(wrongChild.ok, false);
  assert.equal(wrongChild.error, 'Code incorrect, demande le code à ton Prof');

  const wrongSchool = verifyParentChildLink({
    codeEcoleInput: 'AUTRE-ECOLE',
    codeEleveInput: 'YOUSSEF-3APIC-4821',
    students,
    schools,
  });
  assert.equal(wrongSchool.ok, false);
  assert.equal(wrongSchool.error, 'Code incorrect, demande le code à ton Prof');

  const scoped = getParentScopedChildData({
    eleveId: 'st-1',
    students,
    results: [
      { id: 'r1', studentId: 'st-1', lessonId: 'l1', score: 19, date: '2026-12-01' },
      { id: 'r2', studentId: 'st-2', lessonId: 'l1', score: 12, date: '2026-12-01' },
    ],
    ateliers: [],
  });
  assert.equal(scoped.child?.id, 'st-1');
  assert.deepEqual(
    scoped.results.map((r) => r.id),
    ['r1']
  );
});

test('CLASSES and strict validation accept ONLY 1APIC, 2APIC, 3APIC and reject all legacy levels', () => {
  assert.deepEqual([...CLASSES], ['1APIC', '2APIC', '3APIC']);

  for (const valid of ['1APIC', '2APIC', '3APIC']) {
    assert.equal(isValidNiveauClasse(valid), true);
    const res = validateStudentClasse(valid);
    assert.equal(res.ok, true);
    if (res.ok) assert.equal(res.classe, valid);
  }

  for (const invalid of ['', '   ', 'CP', 'CE1', 'CE2', 'CM1', 'CM2', '6', '6ème', '6eme', 'Primaire', '4APIC', null, undefined]) {
    assert.equal(isValidNiveauClasse(invalid), false, `Must reject ${String(invalid)}`);
    const res = validateStudentClasse(invalid);
    assert.equal(res.ok, false, `validateStudentClasse must reject ${String(invalid)}`);
  }
});

test('normaliserClasse, normaliserCodeEcole, and filterLessonsForStudent match normalized values strictly', () => {
  assert.equal(normaliserClasse('1APIC'), '1APIC');
  assert.equal(normaliserClasse(' 1 apic '), '1APIC');
  assert.equal(normaliserClasse('2apic'), '2APIC');
  assert.equal(normaliserClasse('3APIC'), '3APIC');
  assert.equal(normaliserCodeEcole('  ecole-a  '), 'ECOLE-A');
  assert.equal(normaliserGroupe('Groupe A'), 'A');
  assert.equal(normaliserGroupe('Tous'), 'TOUS');
  assert.equal(normaliserGroupe(''), '');

  const eleve3APIC: Student = {
    id: 'st-3apic',
    nom: 'Alaoui',
    prenom: 'Hiba',
    classe: '3APIC',
    groupe: 'Groupe A',
    codeEcole: ' robotix_2026 ',
    avatar: 'fille',
    points: 0,
    badges: [],
    derniereActivite: '',
  };

  const eleve1APIC: Student = {
    ...eleve3APIC,
    id: 'st-1apic',
    prenom: 'Sami',
    classe: '1APIC',
  };

  const normalizedLessons: Lesson[] = [
    {
      id: 'l-3apic-variant',
      titre: 'TEST-3APIC',
      contenu: 'Algorithme simple',
      resume: 'Algorithme simple',
      resumePDF_URL: '',
      classe: '3apic' as unknown as Lesson['classe'],
      niveau: '3apic' as unknown as Lesson['niveau'],
      groupe: 'Tous',
      codeEcole: 'ROBOTIX_2026',
      statut: 'publie',
    },
    {
      id: 'l-3apic-empty-grp',
      titre: 'Leçon sans groupe',
      contenu: 'Tableur',
      resume: 'Tableur',
      resumePDF_URL: '',
      classe: '3APIC',
      niveau: '3APIC',
      groupe: '' as unknown as Lesson['groupe'],
      codeEcole: 'ROBOTIX_2026 ',
      statut: 'publie',
    },
    {
      id: 'l-3apic-groupe-b',
      titre: 'Leçon Groupe B uniquement',
      contenu: 'B only',
      resume: 'B only',
      resumePDF_URL: '',
      classe: '3APIC',
      niveau: '3APIC',
      groupe: 'B',
      codeEcole: 'ROBOTIX_2026',
      statut: 'publie',
    },
    {
      id: 'l-autre-ecole',
      titre: 'Autre école 3APIC',
      contenu: 'Ne doit pas apparaître',
      resume: 'Ne doit pas apparaître',
      resumePDF_URL: '',
      classe: '3APIC',
      niveau: '3APIC',
      groupe: 'Tous',
      codeEcole: 'AUTRE_ECOLE',
      statut: 'publie',
    },
  ];

  assert.deepEqual(
    filterLessonsForStudent(normalizedLessons, eleve3APIC).map((l) => l.id),
    ['l-3apic-variant', 'l-3apic-empty-grp']
  );

  // Un élève de 1APIC ne doit JAMAIS voir les leçons 3APIC
  assert.deepEqual(filterLessonsForStudent(normalizedLessons, eleve1APIC), []);

  // Élève avec groupe vide voit toutes les leçons de sa classe et son école
  const eleveGroupeVide: Student = {
    ...eleve3APIC,
    groupe: '' as unknown as Student['groupe'],
  };
  assert.deepEqual(
    filterLessonsForStudent(normalizedLessons, eleveGroupeVide).map((l) => l.id),
    ['l-3apic-variant', 'l-3apic-empty-grp', 'l-3apic-groupe-b']
  );

  // Élève avec codeEcole vide et aucun fallback ne voit rien
  const eleveSansEcole: Student = {
    ...eleve3APIC,
    codeEcole: '',
  };
  assert.deepEqual(filterLessonsForStudent(normalizedLessons, eleveSansEcole), []);
});

test('GEMINI_MODEL and buildGoogleGeminiUrl target exclusively models/gemini-3.5-flash-lite', () => {
  assert.equal(GEMINI_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(
    buildGoogleGeminiUrl('TEST_KEY'),
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=TEST_KEY'
  );
  const prompt = buildGeminiQuizPrompt('Les touches du clavier', '2APIC', 5, 'exercice');
  assert.ok(prompt.includes('Les touches du clavier'));
  assert.ok(prompt.includes('Niveau : 2APIC'));
  assert.ok(prompt.includes('Nombre : 5'));
});

test('parseGoogleGeminiHttpResponse formats Google errors and parses candidate JSON cleanly', () => {
  const err404 = parseGoogleGeminiHttpResponse(404, false, 'NOT_FOUND');
  assert.equal(err404.ok, false);
  if (!err404.ok) {
    assert.equal(err404.error, 'Erreur Google - Code : 404 - NOT_FOUND');
  }

  const googleEnvelope = JSON.stringify({
    candidates: [
      {
        content: {
          parts: [
            {
              text: '```json\n{"questions":[{"question":"Quelle touche efface ?","options":["Entrée","Retour arrière","Espace","Maj"],"bonneReponse":1,"explication":"Retour arrière efface la lettre précédente."}]}\n```',
            },
          ],
        },
      },
    ],
  });

  const parsed = parseGoogleGeminiHttpResponse(200, true, googleEnvelope);
  assert.equal(parsed.ok, true);
  if (parsed.ok && !Array.isArray(parsed.data)) {
    const mapped = mapGeminiQuestionsToExerciseQuestions(
      Array.isArray(parsed.data.questions) ? parsed.data.questions : []
    );
    assert.equal(mapped.length, 1);
    assert.equal(mapped[0].bonneReponse, 'Retour arrière');
    assert.equal(mapped[0].points, 20);
  }
});

test('validateRechercheUrl accepts all https:// links and rejects empty or non-https links', () => {
  const validUrls = [
    'https://drive.google.com/file/d/1AbCdEfGhIjK/view?usp=sharing',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://fr.wikipedia.org/wiki/Robotique',
    'https://www.exemple.com/recherche-souris',
    'https://vimeo.com/123456789',
    'https://www.dailymotion.com/video/x8abcde',
  ];

  for (const url of validUrls) {
    const res = validateRechercheUrl(`  ${url}  `);
    assert.equal(res.ok, true, `Should accept ${url}`);
    if (res.ok) {
      assert.equal(res.url, url);
    }
  }

  for (const bad of ['', '   ', 'http://exemple.com', 'www.youtube.com', 'javascript:alert(1)', 'not a url']) {
    const res = validateRechercheUrl(bad);
    assert.equal(res.ok, false, `Should reject ${bad}`);
  }
});

test('resolveRechercheLink detects Google Drive, YouTube, Vimeo, Dailymotion, and generic web sites accurately', () => {
  const drive = resolveRechercheLink(
    'https://drive.google.com/file/d/1XyZ_987-abcDEF/view?usp=sharing'
  );
  assert.equal(drive.kind, 'drive');
  assert.equal(drive.embedUrl, 'https://drive.google.com/file/d/1XyZ_987-abcDEF/preview');

  const ytWatch = resolveRechercheLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s');
  assert.equal(ytWatch.kind, 'youtube');
  assert.equal(ytWatch.embedUrl, 'https://www.youtube.com/embed/dQw4w9WgXcQ');

  const ytShort = resolveRechercheLink('https://youtu.be/abc123XYZ_-?si=demo');
  assert.equal(ytShort.kind, 'youtube');
  assert.equal(ytShort.embedUrl, 'https://www.youtube.com/embed/abc123XYZ_-');

  const ytShorts = resolveRechercheLink('https://www.youtube.com/shorts/shortId_999');
  assert.equal(ytShorts.kind, 'youtube');
  assert.equal(ytShorts.embedUrl, 'https://www.youtube.com/embed/shortId_999');

  const vimeo = resolveRechercheLink('https://vimeo.com/987654321');
  assert.equal(vimeo.kind, 'web');
  assert.equal(vimeo.embedUrl, 'https://player.vimeo.com/video/987654321');
  assert.equal(vimeo.originalUrl, 'https://vimeo.com/987654321');

  const dm = resolveRechercheLink('https://www.dailymotion.com/video/x8abcde');
  assert.equal(dm.kind, 'web');
  assert.equal(dm.embedUrl, 'https://geo.dailymotion.com/player.html?video=x8abcde');

  const wiki = resolveRechercheLink('https://fr.wikipedia.org/wiki/Souris_(informatique)');
  assert.equal(wiki.kind, 'web');
  assert.equal(wiki.embedUrl, 'https://fr.wikipedia.org/wiki/Souris_(informatique)');
  assert.equal(wiki.originalUrl, 'https://fr.wikipedia.org/wiki/Souris_(informatique)');
});

test('formatNiveauCollege and PROF_RECHERCHE_TIP match Moroccan college level labels and exact tip copy', () => {
  assert.equal(formatNiveauCollege('1APIC'), '1APIC');
  assert.equal(formatNiveauCollege('2APIC'), '2APIC');
  assert.equal(formatNiveauCollege('3APIC'), '3APIC');
  assert.equal(formatNiveauOptionLabel('2APIC'), '2APIC');
  assert.equal(
    PROF_RECHERCHE_TIP,
    "Astuce : Pour Google Drive, mets ta vidéo en 'Toute personne ayant le lien peut voir' sinon les élèves verront 'Demande d'accès'. Pour YouTube, mets ta vidéo en 'Non répertoriée' ou 'Publique'."
  );
});

test('masquee flag hides lessons from students without deleting them and restores visibility when unhidden', () => {
  const eleve: Student = {
    id: 'st-1',
    nom: 'Naji',
    prenom: 'Driss',
    classe: '2APIC',
    groupe: 'Groupe A',
    codeEcole: 'ROBOTIX-2026',
    avatar: 'garcon',
    points: 20,
    badges: [],
    derniereActivite: '2026-12-03',
  };

  const visibleLesson: Lesson = {
    id: 'l-visible',
    codeEcole: 'ROBOTIX-2026',
    classe: '2APIC',
    niveau: '2APIC',
    groupe: 'Tous',
    titre: 'Leçon 1 : La souris',
    contenu: 'Résumé intact',
    resume: 'Résumé intact',
    resumePDF_URL: '',
    recherche_URL: 'https://youtu.be/dQw4w9WgXcQ',
    masquee: false,
    statut: 'publie',
  };

  const hiddenLesson: Lesson = {
    ...visibleLesson,
    id: 'l-hidden',
    titre: 'Leçon 2 : Masquée',
    masquee: true,
  };

  const defaultLesson: Lesson = {
    ...visibleLesson,
    id: 'l-default',
    titre: 'Leçon 3 : Sans champ masquee',
    masquee: undefined,
  };

  assert.equal(isLessonHiddenFromStudents(visibleLesson), false);
  assert.equal(isLessonHiddenFromStudents(hiddenLesson), true);
  assert.equal(isLessonHiddenFromStudents(defaultLesson), false);

  assert.deepEqual(
    filterVisibleLessonsForStudent([visibleLesson, hiddenLesson, defaultLesson]).map((l) => l.id),
    ['l-visible', 'l-default']
  );

  assert.deepEqual(
    filterLessonsForStudent([visibleLesson, hiddenLesson, defaultLesson], eleve, 'ROBOTIX-2026').map(
      (l) => l.id
    ),
    ['l-visible', 'l-default']
  );

  // Remettre sur "Afficher" restaure immédiatement la leçon avec son résumé et sa recherche
  const restored: Lesson = { ...hiddenLesson, masquee: false };
  assert.equal(isLessonVisibleForStudent(restored, eleve, 'ROBOTIX-2026'), true);
  assert.equal(restored.resume, 'Résumé intact');
  assert.equal(restored.recherche_URL, 'https://youtu.be/dQw4w9WgXcQ');
});

test('filterValidatedStudentsForProf filters live by name, first name, class, Arabic level, student code, and combined class filter', () => {
  const roster: Student[] = [
    {
      id: 'st-aya-1apic',
      nom: 'Benali',
      prenom: 'Aya',
      classe: '1APIC',
      groupe: 'Groupe A',
      codeEleve: 'AYA-1APIC-4821',
      avatar: 'fille',
      points: 40,
      badges: [],
      derniereActivite: '2026-12-03',
    },
    {
      id: 'st-aya-2apic',
      nom: 'El Idrissi',
      prenom: 'Aya',
      classe: '2APIC',
      groupe: 'Groupe B',
      codeEleve: 'AYA-2APIC-9012',
      avatar: 'fille',
      points: 65,
      badges: [],
      derniereActivite: '2026-12-03',
    },
    {
      id: 'st-youssef-1apic',
      nom: 'Amrani',
      prenom: 'Youssef',
      classe: '1APIC',
      groupe: 'Groupe A',
      codeEleve: 'YOUSSEF-1APIC-7733',
      avatar: 'garcon',
      points: 30,
      badges: [],
      derniereActivite: '2026-12-03',
    },
  ];

  // Recherche "Aya" -> uniquement les 2 Aya
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: 'Aya' }).map((s) => s.id),
    ['st-aya-1apic', 'st-aya-2apic']
  );

  // Recherche par nom de famille (insensible à la casse)
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: 'amrani' }).map((s) => s.id),
    ['st-youssef-1apic']
  );

  // Recherche par code élève / numéro
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: '9012' }).map((s) => s.id),
    ['st-aya-2apic']
  );

  // Recherche par libellé arabe du niveau collège
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: 'الثانية إعدادي' }).map((s) => s.id),
    ['st-aya-2apic']
  );

  // Filtre classe seul (1APIC)
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { classe: '1APIC' }).map((s) => s.id),
    ['st-aya-1apic', 'st-youssef-1apic']
  );

  // Recherche + filtre classe combinés ("Aya" + 1APIC)
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: 'Aya', classe: '1APIC' }).map((s) => s.id),
    ['st-aya-1apic']
  );

  // Aucun résultat -> tableau vide
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: 'InconnuXYZ' }),
    []
  );

  // Effacer -> tout le monde réapparaît, trié alphabétiquement sur le nom français MAJUSCULE
  assert.deepEqual(
    filterValidatedStudentsForProf(roster, { searchQuery: '', classe: 'Toutes', groupe: 'Tous' }).map((s) => s.id),
    ['st-aya-1apic', 'st-aya-2apic', 'st-youssef-1apic']
  );
});

test('sanitizeFrenchNameInput auto-uppercases letters, strips digits/symbols/accents, and works on paste', () => {
  assert.equal(sanitizeFrenchNameInput('aya benali'), 'AYA BENALI');
  assert.equal(sanitizeFrenchNameInput('aya123!@# benali_45'), 'AYA BENALI');
  assert.equal(sanitizeFrenchNameInput('Élodie François-2026'), 'ELODIE FRANCOIS');
  assert.equal(sanitizeFrenchNameInput('   youssef   el amrani  '), ' YOUSSEF EL AMRANI ');
  assert.equal(sanitizeFrenchNameInput('آية 123'), ' ');
});

test('formatProfStudentNames formats UPPERCASE French full name and optional Arabic name cleanly', () => {
  const withArabic = formatProfStudentNames({
    prenom: 'aya',
    nom: 'benali',
    prenomArabe: 'آية',
    nomArabe: 'بنعلي',
  });
  assert.equal(withArabic.frenchFullName, 'AYA BENALI');
  assert.equal(withArabic.arabicFullName, 'آية بنعلي');

  const frenchOnly = formatProfStudentNames({
    prenom: 'Driss',
    nom: 'Naji',
  });
  assert.equal(frenchOnly.frenchFullName, 'DRISS NAJI');
  assert.equal(frenchOnly.arabicFullName, '');
});

test('validateExerciseSubmissionFile and submission filters enforce Word, Image, and PDF rules strictly', () => {
  assert.deepEqual([...EXERCISE_FILE_NATURES], ['word', 'image', 'pdf']);

  const okWord = validateExerciseSubmissionFile(
    'devoir.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    120 * 1024,
    'word'
  );
  assert.equal(okWord.ok, true);
  if (okWord.ok) assert.equal(okWord.nature, 'word');

  const wrongWord = validateExerciseSubmissionFile('devoir.pdf', 'application/pdf', 100 * 1024, 'word');
  assert.equal(wrongWord.ok, false);

  const okImage = validateExerciseSubmissionFile('photo.jpg', 'image/jpeg', 2400 * 1024, 'image');
  assert.equal(okImage.ok, true);

  const wrongImage = validateExerciseSubmissionFile('doc.docx', 'application/msword', 50 * 1024, 'image');
  assert.equal(wrongImage.ok, false);

  const okPdf = validateExerciseSubmissionFile('reponse.pdf', 'application/pdf', 300 * 1024, 'pdf');
  assert.equal(okPdf.ok, true);

  const hugePdf = validateExerciseSubmissionFile('reponse.pdf', 'application/pdf', 900 * 1024, 'pdf');
  assert.equal(hugePdf.ok, false);

  const submissions: StudentExerciseSubmission[] = [
    {
      id: 'sub-1',
      studentId: 'st-1',
      eleveNom: 'BENALI',
      elevePrenom: 'AYA',
      classe: '1APIC',
      groupe: 'Groupe A',
      codeEcole: 'ECOLE-1',
      lessonId: 'l-1',
      lessonTitre: 'Clavier',
      natureFichier: 'word',
      fichier_nom: 'exo1.docx',
      fichier_data: 'data:application/octet-stream;base64,AAA=',
      fichier_taille_ko: 45,
      dateEnvoi: '2026-12-07T10:00:00Z',
    },
    {
      id: 'sub-2',
      studentId: 'st-2',
      eleveNom: 'AMRANI',
      elevePrenom: 'SAMI',
      classe: '2APIC',
      groupe: 'Groupe B',
      codeEcole: 'ECOLE-1',
      lessonId: 'l-1',
      lessonTitre: 'Clavier',
      natureFichier: 'pdf',
      fichier_nom: 'exo2.pdf',
      fichier_data: 'data:application/pdf;base64,AAA=',
      fichier_taille_ko: 80,
      dateEnvoi: '2026-12-07T11:00:00Z',
    },
  ];

  assert.deepEqual(
    filterExerciseSubmissionsForStudent(submissions, 'st-1', 'l-1').map((s) => s.id),
    ['sub-1']
  );
  assert.deepEqual(
    filterExerciseSubmissionsForProf(submissions, 'ecole-1', '1APIC', 'Tous', 'l-1').map((s) => s.id),
    ['sub-1']
  );
  assert.deepEqual(
    filterExerciseSubmissionsForProf(submissions, 'ecole-1', 'Toutes', 'Groupe B').map((s) => s.id),
    ['sub-2']
  );
});

test('canStudentDeleteExerciseSubmission enforces student ownership and blocks validated files', () => {
  const unvalidatedOwn: StudentExerciseSubmission = {
    id: 'sub-own',
    studentId: 'st-1',
    eleveNom: 'BENALI',
    elevePrenom: 'AYA',
    classe: '1APIC',
    groupe: 'Groupe A',
    codeEcole: 'ECOLE-1',
    lessonId: 'l-1',
    lessonTitre: 'Clavier',
    natureFichier: 'pdf',
    fichier_nom: 'devoir.pdf',
    fichier_data: 'data:application/pdf;base64,AAA=',
    fichier_taille_ko: 40,
    statutValidation: '',
    dateEnvoi: '2026-12-08T10:00:00Z',
  };

  assert.deepEqual(canStudentDeleteExerciseSubmission(unvalidatedOwn, 'st-1'), { allowed: true });

  const notValidatedYet: StudentExerciseSubmission = {
    ...unvalidatedOwn,
    statutValidation: 'non_valide',
  };
  assert.deepEqual(canStudentDeleteExerciseSubmission(notValidatedYet, 'st-1'), { allowed: true });

  const otherStudentAttempt = canStudentDeleteExerciseSubmission(unvalidatedOwn, 'st-2');
  assert.equal(otherStudentAttempt.allowed, false);

  const validatedByProf: StudentExerciseSubmission = {
    ...unvalidatedOwn,
    statutValidation: 'valide',
  };
  const blocked = canStudentDeleteExerciseSubmission(validatedByProf, 'st-1');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.reason, 'Déjà corrigé par le prof');

  const sampleResults: Result[] = [
    { id: 'r-ex', studentId: 'st-1', lessonId: 'l-1', type: 'exercice', score: 15, date: '2026-12-08' },
    { id: 'r-eval', studentId: 'st-1', lessonId: 'l-1', type: 'evaluation', score: 18, date: '2026-12-08' },
    { id: 'r-other', studentId: 'st-2', lessonId: 'l-1', type: 'exercice', score: 12, date: '2026-12-08' },
  ];
  assert.deepEqual(
    findUnvalidatedExerciseResultsForSubmission(sampleResults, unvalidatedOwn).map((r) => r.id),
    ['r-ex']
  );
  assert.deepEqual(findUnvalidatedExerciseResultsForSubmission(sampleResults, validatedByProf), []);
});

test('splitExerciseSubmissionsByValidation separates pending from validated and non_valide submissions', () => {
  const base: Omit<StudentExerciseSubmission, 'id' | 'statutValidation'> = {
    lessonId: 'l-1',
    lessonTitre: 'Word',
    studentId: 'st-1',
    eleveNom: 'BENALI',
    elevePrenom: 'AYA',
    classe: '1APIC',
    groupe: 'Groupe A',
    codeEcole: 'INFO-2026',
    natureFichier: 'word',
    fichier_nom: 'exo.docx',
    fichier_taille_ko: 15,
    fichier_data: 'data:application/octet-stream;base64,AA==',
    commentaireEleve: '',
    dateEnvoi: '2026-12-09T10:00:00.000Z',
  };
  const items: StudentExerciseSubmission[] = [
    { ...base, id: 's-pending-empty', statutValidation: '' },
    { ...base, id: 's-pending-undef' },
    { ...base, id: 's-valide', statutValidation: 'valide' },
    { ...base, id: 's-non-valide', statutValidation: 'non_valide' },
  ];
  const { pending, reviewed } = splitExerciseSubmissionsByValidation(items);
  assert.deepEqual(
    pending.map((s) => s.id),
    ['s-pending-empty', 's-pending-undef']
  );
  assert.deepEqual(
    reviewed.map((s) => s.id),
    ['s-valide', 's-non-valide']
  );
});

test('resolveExerciseAppreciation, validateProfExerciseReviewInput, and filterValidatedExercisesForStudent enforce mandatory Bravo or À refaire choice', () => {
  assert.equal(resolveExerciseAppreciation({ statutValidation: '', appreciationProf: '' }), null);
  assert.equal(resolveExerciseAppreciation({ statutValidation: 'valide' }), 'bravo');
  assert.equal(resolveExerciseAppreciation({ statutValidation: 'non_valide' }), 'a_refaire');
  assert.equal(
    resolveExerciseAppreciation({ statutValidation: 'valide', appreciationProf: 'bravo' }),
    'bravo'
  );
  assert.equal(
    resolveExerciseAppreciation({ statutValidation: 'non_valide', appreciationProf: 'a_refaire' }),
    'a_refaire'
  );

  const missingChoice = validateProfExerciseReviewInput({ appreciation: '' });
  assert.equal(missingChoice.ok, false);
  if (!missingChoice.ok) {
    assert.match(missingChoice.error, /Bravo.*À refaire/i);
  }

  const bravoOk = validateProfExerciseReviewInput({
    appreciation: 'bravo',
    remarqueProf: '  Très belle présentation !  ',
  });
  assert.deepEqual(bravoOk, {
    ok: true,
    appreciationProf: 'bravo',
    statutValidation: 'valide',
    remarqueProf: 'Très belle présentation !',
  });

  const retryOk = validateProfExerciseReviewInput({
    appreciation: 'a_refaire',
    remarqueProf: 'Corrige la formule SI.',
  });
  assert.deepEqual(retryOk, {
    ok: true,
    appreciationProf: 'a_refaire',
    statutValidation: 'non_valide',
    remarqueProf: 'Corrige la formule SI.',
  });

  const base: Omit<
    StudentExerciseSubmission,
    'id' | 'studentId' | 'statutValidation' | 'appreciationProf' | 'remarqueProf' | 'validatedAt'
  > = {
    lessonId: 'l-1',
    lessonTitre: 'Excel SI',
    eleveNom: 'BENALI',
    elevePrenom: 'AYA',
    classe: '2APIC',
    groupe: 'Groupe A',
    codeEcole: 'INFO-2026',
    natureFichier: 'word',
    fichier_nom: 'devoir.docx',
    fichier_taille_ko: 24,
    fichier_data: 'data:application/octet-stream;base64,AA==',
    commentaireEleve: '',
    dateEnvoi: '2026-12-10T10:00:00.000Z',
  };

  const subs: StudentExerciseSubmission[] = [
    { ...base, id: 'p-1', studentId: 'st-1', statutValidation: '' },
    {
      ...base,
      id: 'v-old',
      studentId: 'st-1',
      statutValidation: 'valide',
      appreciationProf: 'bravo',
      remarqueProf: 'Parfait !',
      validatedAt: '2026-12-11T10:00:00.000Z',
    },
    {
      ...base,
      id: 'v-new',
      studentId: 'st-1',
      statutValidation: 'non_valide',
      appreciationProf: 'a_refaire',
      remarqueProf: 'Vérifie la cellule B2.',
      validatedAt: '2026-12-12T10:00:00.000Z',
    },
    {
      ...base,
      id: 'v-other',
      studentId: 'st-2',
      statutValidation: 'valide',
      appreciationProf: 'bravo',
      remarqueProf: 'Top',
      validatedAt: '2026-12-13T10:00:00.000Z',
    },
  ];

  assert.deepEqual(
    filterValidatedExercisesForStudent(subs, 'st-1').map((s) => s.id),
    ['v-new', 'v-old']
  );
  assert.deepEqual(filterValidatedExercisesForStudent(subs, null), []);
});

test('validateAvatarOrPhotoSelection enforces choosing either an avatar or a valid photo', () => {
  const avatarChoice = validateAvatarOrPhotoSelection('avatar', 'fille', 'data:image/jpeg;base64,ignore');
  assert.equal(avatarChoice.ok, true);
  if (avatarChoice.ok) {
    assert.equal(avatarChoice.avatar, 'fille');
    assert.equal(avatarChoice.photo_URL, '');
  }

  const missingPhoto = validateAvatarOrPhotoSelection('photo', 'garcon', '');
  assert.equal(missingPhoto.ok, false);

  const invalidPhoto = validateAvatarOrPhotoSelection('photo', 'garcon', 'not-a-data-url');
  assert.equal(invalidPhoto.ok, false);

  const validPhoto = validateAvatarOrPhotoSelection('photo', 'garcon', 'data:image/jpeg;base64,/9j/4AAQ');
  assert.equal(validPhoto.ok, true);
  if (validPhoto.ok) {
    assert.equal(validPhoto.photo_URL, 'data:image/jpeg;base64,/9j/4AAQ');
  }
});

test('validateRechercheDocxFile accepts ONLY non-empty .docx files within size limit', () => {
  const valid = validateRechercheDocxFile('Mon_Travail.docx', 24_576);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.fileName, 'Mon_Travail.docx');
    assert.equal(valid.sizeKb, 24);
  }

  assert.equal(validateRechercheDocxFile('ancien.doc', 1024).ok, false);
  assert.equal(validateRechercheDocxFile('rapport.pdf', 1024).ok, false);
  assert.equal(validateRechercheDocxFile('image.png', 1024).ok, false);
  assert.equal(validateRechercheDocxFile('vide.docx', 0).ok, false);
  assert.equal(validateRechercheDocxFile('trop-gros.docx', 700 * 1024).ok, false);
});

test('canStudentDeleteRechercheWork blocks validated files and other students files', () => {
  const pendingOwn: StudentRechercheWork = {
    id: 'r-1',
    eleveId: 'st-1',
    nomEleve: 'BENALI AYA',
    classe: '1APIC',
    groupe: 'Groupe A',
    prof: 'Mahfoud Mustapha',
    type: 'docx',
    contenu: 'Texte recherche',
    fichierNom: 'recherche.docx',
    fichier_data: 'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,UEsDBBQ=',
    fichier_taille_ko: 12,
    date: '2026-12-08T10:00:00Z',
    statut: 'en_attente',
  };

  assert.deepEqual(canStudentDeleteRechercheWork(pendingOwn, 'st-1'), { allowed: true });
  assert.equal(canStudentDeleteRechercheWork(pendingOwn, 'st-2').allowed, false);

  const validatedOwn: StudentRechercheWork = { ...pendingOwn, statut: 'valide' };
  const blocked = canStudentDeleteRechercheWork(validatedOwn, 'st-1');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.reason, '✅ Votre fichier validé par votre prof');
});

test('buildRechercheRecordFields builds exact Firestore schema and filters scope properly', () => {
  const payload = buildRechercheRecordFields({
    student: {
      id: 'st-1',
      nom: 'BENALI',
      prenom: 'AYA',
      classe: '2APIC',
      groupe: 'Groupe B',
      codeEcole: 'info-2026',
    },
    type: 'docx',
    contenu: 'Les réseaux informatiques relient plusieurs ordinateurs.',
    fichierNom: 'reseaux.docx',
    fichier_data: 'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,UEsDBBQ=',
    fichier_taille_ko: 18,
    lessonId: 'l-5',
    lessonTitre: 'Réseaux',
    date: '2026-12-08T12:00:00Z',
  });

  assert.equal(payload.eleveId, 'st-1');
  assert.equal(payload.nomEleve, 'BENALI AYA');
  assert.equal(payload.classe, '2APIC');
  assert.equal(payload.groupe, 'Groupe B');
  assert.equal(payload.prof, 'Mahfoud Mustapha');
  assert.equal(payload.type, 'docx');
  assert.equal(payload.fichierNom, 'reseaux.docx');
  assert.equal(payload.fichier_taille_ko, 18);
  assert.ok(payload.fichier_data?.startsWith('data:'));
  assert.equal(payload.statut, 'en_attente');
  assert.equal(payload.codeEcole, 'INFO-2026');

  const items: StudentRechercheWork[] = [
    { id: 'rec-1', ...payload },
    {
      id: 'rec-2',
      ...payload,
      eleveId: 'st-2',
      classe: '1APIC',
      groupe: 'Groupe A',
      lessonId: 'l-9',
    },
  ];
  assert.deepEqual(
    filterRecherchesForStudentAndLesson(items, 'st-1', 'l-5').map((x) => x.id),
    ['rec-1']
  );
  assert.deepEqual(
    filterRecherchesForProf(items, 'INFO-2026', '2APIC', 'Groupe B').map((x) => x.id),
    ['rec-1']
  );
});

test('ONLINE_SOFTWARE_LINKS provides exact Google Docs and Google Sheets URLs with target _blank', () => {
  assert.deepEqual(ONLINE_SOFTWARE_LINKS, [
    {
      id: 'word',
      url: 'https://docs.google.com/document/u/0/',
      target: '_blank',
    },
    {
      id: 'excel',
      url: 'https://docs.google.com/spreadsheets/u/0/',
      target: '_blank',
    },
  ]);
});

test('getLessonIllustrationTopic, getLessonSchoolYear, and getLessonShortDescription handle real lesson metadata', () => {
  assert.equal(getLessonIllustrationTopic('Mise en forme de texte'), 'formatting');
  assert.equal(getLessonIllustrationTopic('Les composants de l’ordinateur'), 'hardware');
  assert.equal(getLessonIllustrationTopic('Initiation au tableur Excel'), 'spreadsheet');
  assert.equal(getLessonIllustrationTopic('Les boucles et algorithmes'), 'algorithm');
  assert.equal(getLessonIllustrationTopic('Sécurité sur Internet'), 'internet');
  assert.equal(getLessonIllustrationTopic('Créer un diaporama PowerPoint'), 'presentation');
  assert.equal(getLessonIllustrationTopic('Atelier libre'), 'general');

  assert.equal(getLessonSchoolYear('2026-10-15T10:00:00Z'), '2026-2027');
  assert.equal(getLessonSchoolYear('2026-03-10T10:00:00Z'), '2025-2026');

  const desc = getLessonShortDescription({
    titre: 'Mise en forme de texte',
    contenu: '# Mise en forme de texte\nApprenons à modifier la police, la taille et la couleur d’un texte.',
    resume: '',
  });
  assert.equal(desc, 'Apprenons à modifier la police, la taille et la couleur d’un texte.');

  const fallbackDesc = getLessonShortDescription({
    titre: 'Mise en forme de texte',
    contenu: '',
    resume: '',
  });
  assert.equal(fallbackDesc, 'Apprenons à mettre en forme un texte sur ordinateur.');
});

test('computeLessonProgress and computeLessonsSummaryStats calculate strictly from real Firebase records', () => {
  const l1: Lesson = {
    id: 'l-1',
    codeEcole: 'ECOLE-1',
    classe: '1APIC',
    niveau: '1APIC',
    groupe: 'Tous',
    titre: 'Mise en forme de texte',
    contenu: 'Texte Word',
    resume: 'Texte Word',
    resumePDF_URL: '',
    recherche_URL: 'https://youtu.be/abc123',
    statut: 'publie',
    createdAt: '2026-10-01T10:00:00Z',
  };
  const l2: Lesson = {
    id: 'l-2',
    codeEcole: 'ECOLE-1',
    classe: '1APIC',
    niveau: '1APIC',
    groupe: 'A',
    titre: 'Le clavier',
    contenu: 'Touches du clavier',
    resume: 'Touches du clavier',
    resumePDF_URL: '',
    statut: 'publie',
    createdAt: '2026-02-01T10:00:00Z',
  };

  const exercises: Exercise[] = [
    {
      id: 'ex-1',
      lessonId: 'l-1',
      type: 'exercice',
      questions: [
        {
          id: 'q1',
          question: 'Q1',
          type: 'QCM',
          choix: ['A', 'B'],
          bonneReponse: 'A',
          explication: 'ok',
          points: 20,
        },
      ],
      statut: 'publie',
      totalSur20: 20,
    },
    {
      id: 'ev-1',
      lessonId: 'l-1',
      type: 'evaluation',
      questions: [
        {
          id: 'q2',
          question: 'Q2',
          type: 'QCM',
          choix: ['A', 'B'],
          bonneReponse: 'A',
          explication: 'ok',
          points: 20,
        },
      ],
      statut: 'publie',
      totalSur20: 20,
    },
  ];

  // Student completed l-1 resume (opened), exercice (via result), evaluation (via result), recherche (via work)
  const results: Result[] = [
    { id: 'r1', studentId: 'st-1', lessonId: 'l-1', type: 'exercice', score: 18, date: '2026-10-02' },
    { id: 'r2', studentId: 'st-1', lessonId: 'l-1', type: 'evaluation', score: 19, date: '2026-10-03' },
  ];
  const recherches: StudentRechercheWork[] = [
    {
      id: 'rec-1',
      eleveId: 'st-1',
      nomEleve: 'BENALI AYA',
      classe: '1APIC',
      groupe: 'Groupe A',
      prof: 'Mahfoud Mustapha',
      type: 'texte',
      contenu: 'Recherche Word',
      lessonId: 'l-1',
      date: '2026-10-04',
      statut: 'valide',
    },
  ];

  const p1 = computeLessonProgress({
    lesson: l1,
    exercises,
    results,
    exerciseSubmissions: [],
    recherches,
    studentId: 'st-1',
    isResumeOpened: true,
  });
  assert.equal(p1.progressPercent, 100);
  assert.equal(p1.completed, true);

  const p2 = computeLessonProgress({
    lesson: l2,
    exercises,
    results,
    exerciseSubmissions: [],
    recherches,
    studentId: 'st-1',
    isResumeOpened: false,
  });
  assert.equal(p2.progressPercent, 0);
  assert.equal(p2.completed, false);

  const summary = computeLessonsSummaryStats({
    lessons: [l1, l2],
    exercises,
    results,
    exerciseSubmissions: [],
    recherches,
    studentId: 'st-1',
    openedLessonIds: new Set(['l-1']),
  });
  assert.deepEqual(summary, {
    totalLessons: 2,
    completedLessons: 1,
    progressPercent: 50,
    remainingLessons: 1,
  });

  const guestSummary = computeLessonsSummaryStats({
    lessons: [l1, l2],
    exercises,
    results,
    exerciseSubmissions: [],
    recherches,
    studentId: null,
    isProfMode: false,
  });
  assert.deepEqual(guestSummary, {
    totalLessons: 2,
    completedLessons: 0,
    progressPercent: 0,
    remainingLessons: 2,
  });
});

test('filterLessonsAdvanced combines search, year, group, and status filters without leaking hidden student lessons', () => {
  const lessons: Lesson[] = [
    {
      id: 'l-pub-2627',
      codeEcole: 'E1',
      classe: '1APIC',
      niveau: '1APIC',
      groupe: 'A',
      titre: 'Mise en forme de texte',
      contenu: 'Police et couleur',
      resume: 'Police et couleur',
      resumePDF_URL: '',
      statut: 'publie',
      masquee: false,
      createdAt: '2026-10-12T08:00:00Z',
    },
    {
      id: 'l-draft-2526',
      codeEcole: 'E1',
      classe: '1APIC',
      niveau: '1APIC',
      groupe: 'Tous',
      titre: 'Algorithmique',
      contenu: 'Boucles',
      resume: 'Boucles',
      resumePDF_URL: '',
      statut: 'brouillon',
      masquee: false,
      createdAt: '2026-02-12T08:00:00Z',
    },
    {
      id: 'l-hidden',
      codeEcole: 'E1',
      classe: '1APIC',
      niveau: '1APIC',
      groupe: 'Tous',
      titre: 'Leçon masquée',
      contenu: 'Secret',
      resume: 'Secret',
      resumePDF_URL: '',
      statut: 'publie',
      masquee: true,
      createdAt: '2026-10-12T08:00:00Z',
    },
  ];

  assert.deepEqual(extractAvailableSchoolYears(lessons), ['2026-2027', '2025-2026']);

  assert.deepEqual(
    filterLessonsAdvanced(lessons, {
      statusFilter: 'publie',
      yearFilter: '2026-2027',
      groupFilter: 'A',
      searchQuery: 'texte',
      isStudentOnly: true,
    }).map((l) => l.id),
    ['l-pub-2627']
  );

  // Even with statusFilter: 'all', hidden lessons never leak in student mode
  assert.deepEqual(
    filterLessonsAdvanced(lessons, {
      statusFilter: 'all',
      isStudentOnly: true,
    }).map((l) => l.id),
    ['l-pub-2627', 'l-draft-2526']
  );
});

test('buildAppNotifications builds real student and prof notifications from Firebase records', () => {
  const student: Student = {
    id: 'st-1',
    nom: 'ALAMI',
    prenom: 'DRISS',
    classe: '1APIC',
    groupe: 'Groupe A',
    avatar: 'garcon',
    points: 20,
    badges: [],
    derniereActivite: '2026-12-10',
    codeEcole: 'INFO-2026',
  };
  const lessons: Lesson[] = [
    {
      id: 'l-1',
      titre: 'La souris',
      classe: '1APIC',
      niveau: '1APIC',
      groupe: 'Tous',
      contenu: 'Contenu',
      resume: 'Résumé',
      resumePDF_URL: '',
      statut: 'publie',
      codeEcole: 'INFO-2026',
    },
    {
      id: 'l-2',
      titre: 'Le clavier',
      classe: '1APIC',
      niveau: '1APIC',
      groupe: 'Tous',
      contenu: 'Contenu',
      resume: 'Résumé',
      resumePDF_URL: '',
      statut: 'publie',
      codeEcole: 'INFO-2026',
    },
    {
      id: 'l-hidden',
      titre: 'Cachée',
      classe: '1APIC',
      niveau: '1APIC',
      groupe: 'Tous',
      contenu: 'Contenu',
      resume: 'Résumé',
      resumePDF_URL: '',
      statut: 'publie',
      masquee: true,
      codeEcole: 'INFO-2026',
    },
  ];
  const submissions: StudentExerciseSubmission[] = [
    {
      id: 'sub-1',
      lessonId: 'l-1',
      lessonTitre: 'La souris',
      studentId: 'st-1',
      eleveNom: 'ALAMI',
      elevePrenom: 'DRISS',
      classe: '1APIC',
      groupe: 'Groupe A',
      codeEcole: 'INFO-2026',
      natureFichier: 'word',
      fichier_nom: 'souris.docx',
      fichier_taille_ko: 12,
      fichier_data: 'data:text/plain;base64,QQ==',
      statutValidation: 'valide',
      dateEnvoi: '2026-12-10',
    },
  ];
  const studentNotifs = buildAppNotifications({
    student,
    isProfMode: false,
    schoolCode: 'INFO-2026',
    lessons,
    exercises: [],
    results: [],
    exerciseSubmissions: submissions,
    recherches: [],
    requests: [],
    ateliers: [],
  });
  assert.equal(studentNotifs.length, 2);
  assert.equal(studentNotifs[0].id, 'ex-valide-sub-1');
  assert.equal(studentNotifs[1].id, 'lesson-todo-l-2');

  const profNotifs = buildAppNotifications({
    student: null,
    isProfMode: true,
    schoolCode: 'INFO-2026',
    lessons,
    exercises: [],
    results: [],
    exerciseSubmissions: [{ ...submissions[0], id: 'sub-2', statutValidation: '' }],
    recherches: [],
    requests: [
      {
        id: 'req-1',
        nom: 'BENALI',
        prenom: 'AYA',
        classe: '1APIC',
        groupe: 'Groupe A',
        avatar: 'fille',
        codeEcole: 'INFO-2026',
        createdAt: '2026-12-10',
      },
    ],
    ateliers: [],
  });
  assert.equal(profNotifs.length, 2);
  assert.equal(profNotifs[0].targetTab, 'prof');
});

test('evaluateQuiz awards exact scoreSur20 as earnedXp without artificial 1.5x bonus', () => {
  const questions: ExerciseQuestion[] = [
    {
      id: 'q1',
      question: 'Q1',
      type: 'QCM',
      choix: ['A', 'B'],
      bonneReponse: 'A',
      explication: 'ok',
      points: 16,
    },
    {
      id: 'q2',
      question: 'Q2',
      type: 'QCM',
      choix: ['A', 'B'],
      bonneReponse: 'A',
      explication: 'ok',
      points: 4,
    },
  ];

  const perfect = evaluateQuiz(questions, { q1: 'A', q2: 'A' });
  assert.equal(perfect.scoreSur20, 20);
  assert.equal(perfect.earnedXp, 20);

  const partial = evaluateQuiz(questions, { q1: 'B', q2: 'A' });
  assert.equal(partial.scoreSur20, 4);
  assert.equal(partial.earnedXp, 4);

  const zero = evaluateQuiz(questions, { q1: 'B', q2: 'B' });
  assert.equal(zero.scoreSur20, 0);
  assert.equal(zero.earnedXp, 0);
});

test('computeStudentRealPoints & computeStudentAverage compute exact sum 44 and 14.7/20 for 20+20+4', () => {
  const results: Result[] = [
    {
      id: 'r1',
      studentId: 'mohammed',
      lessonId: 'l1',
      titre: 'Introduction de Scratch',
      type: 'exercice',
      score: 20,
      date: '2026-12-14T10:00:00Z',
    },
    {
      id: 'r2',
      studentId: 'mohammed',
      lessonId: 'l2',
      titre: 'Interface Scratch',
      type: 'evaluation',
      score: 20,
      date: '2026-12-14T11:00:00Z',
    },
    {
      id: 'r3',
      studentId: 'mohammed',
      lessonId: 'l3',
      titre: 'Les blocs de Scratch',
      type: 'exercice',
      score: 4,
      date: '2026-12-14T12:00:00Z',
    },
    // Autre élève ne doit jamais interférer
    {
      id: 'r4',
      studentId: 'autre',
      lessonId: 'l1',
      type: 'exercice',
      score: 18,
      date: '2026-12-14T12:00:00Z',
    },
  ];

  assert.equal(computeStudentRealPoints('mohammed', results), 44);
  assert.equal(computeStudentAverage('mohammed', results), 14.7);

  // Après modification d'une note (4 -> 11) => 20 + 20 + 11 = 51 pts, moyenne 17/20
  const edited = results.map((r) => (r.id === 'r3' ? { ...r, score: 11 } : r));
  assert.equal(computeStudentRealPoints('mohammed', edited), 51);
  assert.equal(computeStudentAverage('mohammed', edited), 17);

  // Après suppression d'une note (r3 supprimé) => 20 + 20 = 40 pts, moyenne 20/20
  const afterDelete = results.filter((r) => r.id !== 'r3');
  assert.equal(computeStudentRealPoints('mohammed', afterDelete), 40);
  assert.equal(computeStudentAverage('mohammed', afterDelete), 20);
  assert.equal(computeStudentRealPoints('inconnu', results), 0);
  assert.equal(computeStudentAverage('inconnu', results), 0);
});

test('atelier deletion removes Constructeur d Atelier and Projet de la Semaine badges cleanly', () => {
  const results: Result[] = [
    { id: 'r1', studentId: 'st-1', lessonId: 'l1', type: 'exercice', score: 20, date: '2026-12-10T10:00:00Z' },
  ];
  const ateliers: Atelier[] = [
    {
      id: 'at-1',
      photo_URL: 'data:image/jpeg;base64,abc',
      titre: 'Robot suiveur',
      description: 'Demo',
      nom: 'JADRANE',
      prenom: 'MOHAMMED',
      classe: '1APIC',
      groupe: 'Groupe A',
      studentId: 'st-1',
      statut: 'publie',
      likes: 2,
      projetSemaine: true,
      createdAt: '2026-12-11T10:00:00Z',
    },
  ];

  const withAtelier = evaluateStudentBadges({
    studentId: 'st-1',
    results,
    ateliers,
    scratchProjects: [],
  });
  assert.equal(withAtelier.realPoints, 20);
  assert.ok(withAtelier.unlockedIds.includes('constructeur'));
  assert.ok(withAtelier.unlockedIds.includes('etoile_semaine'));

  // Suppression de l'atelier par le prof -> badges constructeur & etoile_semaine supprimés immédiatement
  const afterAtelierDeleted = evaluateStudentBadges({
    studentId: 'st-1',
    results,
    ateliers: [],
    scratchProjects: [],
    existingEarnedDates: withAtelier.earnedDates,
  });
  assert.equal(afterAtelierDeleted.unlockedIds.includes('constructeur'), false);
  assert.equal(afterAtelierDeleted.unlockedIds.includes('etoile_semaine'), false);
  assert.equal(afterAtelierDeleted.earnedDates.constructeur, undefined);
  assert.equal(afterAtelierDeleted.earnedDates.etoile_semaine, undefined);

  // Si l'élève possède encore un autre atelier publié (non élu semaine), constructeur reste actif mais pas etoile_semaine
  const secondAtelier: Atelier = {
    ...ateliers[0],
    id: 'at-2',
    projetSemaine: false,
    createdAt: '2026-12-12T10:00:00Z',
  };
  const withSecondOnly = evaluateStudentBadges({
    studentId: 'st-1',
    results,
    ateliers: [secondAtelier],
    scratchProjects: [],
  });
  assert.equal(withSecondOnly.unlockedIds.includes('constructeur'), true);
  assert.equal(withSecondOnly.unlockedIds.includes('etoile_semaine'), false);
});

test('projet_scratch badge stays locked until prof validates and displays Projet non réalisé when missing', () => {
  const baseParams = {
    studentId: 'st-1',
    results: [
      { id: 'r1', studentId: 'st-1', lessonId: 'l1', type: 'exercice' as const, score: 20, date: '2026-12-14T10:00:00Z' },
    ],
    ateliers: [],
  };

  // 1. Aucun projet Scratch -> verrouillé avec mention "Projet non réalisé"
  assert.equal(getScratchBadgeLockedReason('st-1', []), 'Projet non réalisé');
  const noProjectEval = evaluateStudentBadges({ ...baseParams, scratchProjects: [] });
  const lockedScratch = noProjectEval.lockedBadges.find((b) => b.id === 'projet_scratch');
  assert.ok(lockedScratch);
  assert.equal(lockedScratch.status, 'verrouille');
  assert.equal(lockedScratch.unlocked, false);
  assert.equal(lockedScratch.earnedAt, null);
  assert.equal(lockedScratch.lockedReason, 'Projet non réalisé');
  assert.equal(noProjectEval.unlockedIds.includes('projet_scratch'), false);

  // 2. Projet déposé mais en attente -> toujours verrouillé
  const pendingProj: ScratchProject = {
    id: 'sp-1',
    studentId: 'st-1',
    eleveNom: 'JADRANE',
    elevePrenom: 'MOHAMMED',
    classe: '1APIC',
    groupe: 'Groupe A',
    titre: 'Labyrinthe Scratch',
    description: 'Mon jeu',
    statut: 'en_attente',
    createdAt: '2026-12-14T14:00:00Z',
  };
  const pendingEval = evaluateStudentBadges({ ...baseParams, scratchProjects: [pendingProj] });
  const pendingBadge = pendingEval.lockedBadges.find((b) => b.id === 'projet_scratch');
  assert.equal(pendingBadge?.lockedReason, 'En attente de validation du professeur');
  assert.equal(pendingEval.unlockedIds.includes('projet_scratch'), false);

  // 3. Projet refusé par le prof -> toujours verrouillé
  const refusedProj: ScratchProject = { ...pendingProj, statut: 'refuse' };
  const refusedEval = evaluateStudentBadges({ ...baseParams, scratchProjects: [refusedProj] });
  assert.equal(refusedEval.unlockedIds.includes('projet_scratch'), false);

  // 4. Projet validé par le prof -> badge débloqué avec date de validation
  const validatedProj: ScratchProject = {
    ...pendingProj,
    statut: 'valide',
    validatedAt: '2026-12-14T15:30:00Z',
  };
  const validatedEval = evaluateStudentBadges({ ...baseParams, scratchProjects: [validatedProj] });
  const unlockedBadge = validatedEval.unlockedBadges.find((b) => b.id === 'projet_scratch');
  assert.ok(unlockedBadge);
  assert.equal(unlockedBadge.status, 'obtenu');
  assert.equal(unlockedBadge.earnedAt, '2026-12-14T15:30:00Z');
});

test('evaluateStudentBadges deduplicates badges, preserves earnedAt dates, and syncs rank badges on point changes', () => {
  const results: Result[] = [
    { id: 'r1', studentId: 'st-1', lessonId: 'l1', type: 'exercice', score: 20, date: '2026-12-01T10:00:00Z' },
    { id: 'r2', studentId: 'st-1', lessonId: 'l2', type: 'evaluation', score: 20, date: '2026-12-02T10:00:00Z' },
    { id: 'r3', studentId: 'st-1', lessonId: 'l3', type: 'exercice', score: 12, date: '2026-12-03T10:00:00Z' },
  ];

  // 20 + 20 + 12 = 52 >= 51 -> Rang Explorateur débloqué; pas de doublons sur score_parfait/badge_or
  const synced = buildStudentSyncedStats({
    studentId: 'st-1',
    results,
    ateliers: [],
    scratchProjects: [],
    existingEarnedDates: {
      premier_pas: '2026-11-28T09:00:00Z',
    },
  });

  assert.equal(synced.points, 52);
  assert.equal(new Set(synced.badges).size, synced.badges.length);
  assert.ok(synced.badges.includes('premier_pas'));
  assert.ok(synced.badges.includes('score_parfait'));
  assert.ok(synced.badges.includes('badge_or'));
  assert.ok(synced.badges.includes('badge_argent'));
  assert.ok(synced.badges.includes('niveau_roboticien'));
  // Date d'obtention existante conservée
  assert.equal(synced.badgeEarnedDates.premier_pas, '2026-11-28T09:00:00Z');
});


