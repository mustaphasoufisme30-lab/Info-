import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  Atelier,
  Result,
  ScratchProject,
  Student,
  StudentExerciseSubmission,
  StudentRechercheWork,
} from '../types';
import {
  XP_REWARDS,
  applyXpActivityAward,
  buildXpActivityKey,
  computeOfficialXpBreakdown,
  isRealFirebaseAuthUid,
  planXpMigration,
  pruneInvalidXpActivities,
  resolveCanonicalXpForActivity,
  revokeMultipleXpActivities,
  revokeXpActivity,
} from './xpLogic';
import { computeStudentAverage, evaluateStudentBadges } from './robotixLogic';
import { handleXpAwardRequest } from './xpServer';

const sampleResults: Result[] = [
  {
    id: 'r1',
    studentId: 'st-1',
    lessonId: 'l1',
    titre: 'Bases de Word',
    type: 'exercice',
    score: 16,
    date: '2026-12-10T10:00:00Z',
  },
  {
    id: 'r2',
    studentId: 'st-1',
    lessonId: 'l2',
    titre: 'Évaluation Excel',
    type: 'evaluation',
    score: 14,
    date: '2026-12-11T10:00:00Z',
  },
];

test('single official XP counter preserves 100% of legacy results without adding a second counter', () => {
  const breakdown = computeOfficialXpBreakdown({
    studentId: 'st-1',
    results: sampleResults,
    xpActivities: {},
  });
  assert.equal(breakdown.totalXp, 30);
  assert.equal(breakdown.legacyResultsXp, 30);
  assert.equal(breakdown.validatedActivitiesXp, 0);
  assert.equal(breakdown.activityCount, 2);

  // Vérifie cohérence exacte avec evaluateStudentBadges (qui alimente students.points)
  const evalSummary = evaluateStudentBadges({
    studentId: 'st-1',
    results: sampleResults,
    xpActivities: {},
  });
  assert.equal(evalSummary.realPoints, 30);
  assert.equal(evalSummary.average, 15);
});

test('opening a page / unvalidated / a_refaire / failed evaluation (<10) award zero XP', () => {
  assert.equal(
    resolveCanonicalXpForActivity({ type: 'lesson', validated: false }),
    null
  );
  assert.equal(
    resolveCanonicalXpForActivity({ type: 'submission_bravo', appreciationProf: 'a_refaire' }),
    null
  );
  assert.equal(
    resolveCanonicalXpForActivity({ type: 'evaluation', scoreSur20: 9.5 }),
    null
  );
  assert.equal(
    resolveCanonicalXpForActivity({ type: 'evaluation', scoreSur20: 10 }),
    10
  );
  assert.equal(
    resolveCanonicalXpForActivity({ type: 'submission_bravo', appreciationProf: 'bravo' }),
    XP_REWARDS.submission_bravo
  );
  assert.equal(
    resolveCanonicalXpForActivity({ type: 'prof_activity', customXp: 999 }),
    XP_REWARDS.maxCustomProfXp
  );
});

test('applyXpActivityAward enforces strict idempotence and never double-credits the same activity', () => {
  const first = applyXpActivityAward({
    studentId: 'st-1',
    studentUid: 'firebase-auth-uid-1234567890',
    results: sampleResults,
    existingXpActivities: {},
    type: 'submission_bravo',
    sourceId: 'sub-42',
    title: 'TP Word Tableaux',
    lessonId: 'l1',
    appreciationProf: 'bravo',
    awardedBy: 'prof',
    nowIso: '2026-12-18T12:00:00Z',
  });
  assert.equal(first.awarded, true);
  assert.equal(first.alreadyAwarded, false);
  assert.equal(first.key, 'submission_bravo:sub-42');
  assert.equal(first.nextTotalXp, 45);

  // Deuxième appel identique -> strictement bloqué !
  const second = applyXpActivityAward({
    studentId: 'st-1',
    studentUid: 'firebase-auth-uid-1234567890',
    results: sampleResults,
    existingXpActivities: first.nextXpActivities,
    type: 'submission_bravo',
    sourceId: 'sub-42',
    title: 'TP Word Tableaux',
    lessonId: 'l1',
    appreciationProf: 'bravo',
    awardedBy: 'prof',
    nowIso: '2026-12-18T12:05:00Z',
  });
  assert.equal(second.awarded, false);
  assert.equal(second.alreadyAwarded, true);
  assert.equal(second.nextTotalXp, 45);

  // La moyenne scolaire /20 reste strictement isolée des XP bonus (16+14)/2 = 15
  assert.equal(computeStudentAverage('st-1', sampleResults), 15);
  const evalAfterBonus = evaluateStudentBadges({
    studentId: 'st-1',
    results: sampleResults,
    xpActivities: first.nextXpActivities,
  });
  assert.equal(evalAfterBonus.realPoints, 45);
  assert.equal(evalAfterBonus.average, 15);

  // Révocation propre si le prof change "Bravo" -> "À refaire"
  const revoked = revokeXpActivity({
    studentId: 'st-1',
    results: sampleResults,
    existingXpActivities: first.nextXpActivities,
    type: 'submission_bravo',
    sourceId: 'sub-42',
  });
  assert.equal(revoked.removed, true);
  assert.equal(revoked.nextTotalXp, 30);
});

test('buildXpActivityKey rejects empty sourceId and sanitizes unsafe characters', () => {
  assert.throws(() => buildXpActivityKey('lesson', '   '));
  assert.equal(buildXpActivityKey('lesson', 'abc/123?x=1'), 'lesson:abc_123_x_1');
});

test('isRealFirebaseAuthUid distinguishes real Auth UIDs from legacy Firestore doc IDs', () => {
  assert.equal(isRealFirebaseAuthUid('docId123456789012345', 'docId123456789012345'), false);
  assert.equal(isRealFirebaseAuthUid('short', 'st-1'), false);
  assert.equal(isRealFirebaseAuthUid('k9LmNpQrStUvWxYz1234567890', 'st-1'), true);
});

test('planXpMigration reports read-only migration state without modifying existing data', () => {
  const students: Student[] = [
    {
      id: 'st-1',
      firebaseUid: 'st-1', // Legacy doc ID masquerading as firebaseUid
      nom: 'ALAMI',
      prenom: 'SARA',
      classe: '1APIC',
      groupe: 'Groupe A',
      avatar: 'fille',
      points: 30,
      badges: [],
      derniereActivite: '',
    },
  ];
  const submissions: StudentExerciseSubmission[] = [
    {
      id: 'sub-1',
      studentId: 'st-1',
      eleveNom: 'ALAMI',
      elevePrenom: 'SARA',
      classe: '1APIC',
      groupe: 'Groupe A',
      codeEcole: 'ECO1',
      lessonId: 'l1',
      lessonTitre: 'TP Word',
      natureFichier: 'word',
      fichier_nom: 'tp.docx',
      fichier_data: '',
      fichier_taille_ko: 12,
      statutValidation: 'valide',
      appreciationProf: 'bravo',
      dateEnvoi: '2026-12-12T10:00:00Z',
    },
    {
      id: 'sub-2',
      studentId: 'st-1',
      eleveNom: 'ALAMI',
      elevePrenom: 'SARA',
      classe: '1APIC',
      groupe: 'Groupe A',
      codeEcole: 'ECO1',
      lessonId: 'l1',
      lessonTitre: 'TP Word 2',
      natureFichier: 'word',
      fichier_nom: 'tp2.docx',
      fichier_data: '',
      fichier_taille_ko: 12,
      statutValidation: 'non_valide',
      appreciationProf: 'a_refaire',
      dateEnvoi: '2026-12-12T11:00:00Z',
    },
  ];
  const recherches: StudentRechercheWork[] = [
    {
      id: 'rec-1',
      eleveId: 'st-1',
      nomEleve: 'Sara Alami',
      classe: '1APIC',
      groupe: 'Groupe A',
      prof: 'Prof',
      type: 'texte',
      contenu: 'Recherche IA',
      date: '2026-12-13T10:00:00Z',
      statut: 'valide',
    },
  ];
  const ateliers: Atelier[] = [
    {
      id: 'at-1',
      photo_URL: 'https://example.com/a.jpg',
      titre: 'Robot',
      description: 'Demo',
      nom: 'ALAMI',
      prenom: 'SARA',
      classe: '1APIC',
      groupe: 'Groupe A',
      studentId: 'st-1',
      statut: 'publie',
      likes: 1,
      projetSemaine: true,
      createdAt: '2026-12-14T10:00:00Z',
    },
  ];
  const scratchProjects: ScratchProject[] = [
    {
      id: 'sp-1',
      studentId: 'st-1',
      eleveNom: 'ALAMI',
      elevePrenom: 'SARA',
      classe: '1APIC',
      groupe: 'Groupe A',
      titre: 'Labyrinthe',
      description: 'Jeu',
      statut: 'valide',
      createdAt: '2026-12-15T10:00:00Z',
    },
  ];

  const preview = planXpMigration({
    students,
    results: sampleResults,
    exerciseSubmissions: submissions,
    recherches,
    ateliers,
    scratchProjects,
  });

  assert.equal(preview.totalStudents, 1);
  assert.equal(preview.studentsMissingRealAuthUid, 1);
  assert.equal(preview.studentsWithLegacyPointsMismatch, 0);
  assert.deepEqual(preview.eligibleBackfillActivities, {
    submissionsBravo: 1,
    recherchesValidees: 1,
    ateliersPublies: 1,
    projetsSemaine: 1,
    scratchValides: 1,
  });
  // 30 (results) + 15 (bravo) + 15 (recherche) + 20 (atelier) + 10 (semaine) + 25 (scratch) = 115
  assert.equal(preview.perStudent[0].projectedTotalXpWithBackfill, 115);
  // Données originales inchangées
  assert.equal(students[0].points, 30);
});

test('handleXpAwardRequest rejects unauthenticated calls, prevents student self-awarding, and is idempotent for prof', async () => {
  // 1. Sans jeton -> 401
  const noAuth = await handleXpAwardRequest(
    { action: 'award', studentId: 'st-1', type: 'lesson', sourceId: 'l1' },
    {},
    {}
  );
  assert.equal(noAuth.status, 401);

  // Mock Firestore REST state
  let studentUpdateTime = '2026-12-18T10:00:00Z';
  let studentXpFields: Record<string, unknown> = {};
  let studentPoints = 30;
  let commitCount = 0;

  const mockFetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    if (url.endsWith('/students/st-1') && (!init?.method || init.method === 'GET')) {
      return new Response(
        JSON.stringify({
          updateTime: studentUpdateTime,
          fields: {
            firebaseUid: { stringValue: 'student-auth-uid-9999999999' },
            points: { doubleValue: studentPoints },
            xpActivities: { mapValue: { fields: studentXpFields } },
          },
        }),
        { status: 200 }
      );
    }
    if (url.endsWith('/exercise_submissions/sub-1')) {
      return new Response(
        JSON.stringify({
          fields: {
            studentId: { stringValue: 'st-1' },
            lessonId: { stringValue: 'l1' },
            lessonTitre: { stringValue: 'TP Word' },
            statutValidation: { stringValue: 'valide' },
            appreciationProf: { stringValue: 'bravo' },
          },
        }),
        { status: 200 }
      );
    }
    if (url.endsWith(':runQuery')) {
      return new Response(
        JSON.stringify([
          {
            document: {
              name: 'projects/info-f6979/databases/(default)/documents/results/r1',
              fields: {
                studentId: { stringValue: 'st-1' },
                lessonId: { stringValue: 'l1' },
                type: { stringValue: 'exercice' },
                score: { doubleValue: 16 },
                date: { stringValue: '2026-12-10T10:00:00Z' },
              },
            },
          },
          {
            document: {
              name: 'projects/info-f6979/databases/(default)/documents/results/r2',
              fields: {
                studentId: { stringValue: 'st-1' },
                lessonId: { stringValue: 'l2' },
                type: { stringValue: 'evaluation' },
                score: { doubleValue: 14 },
                date: { stringValue: '2026-12-11T10:00:00Z' },
              },
            },
          },
        ]),
        { status: 200 }
      );
    }
    if (url.endsWith(':commit')) {
      commitCount += 1;
      const body = JSON.parse(String(init?.body ?? '{}'));
      const update = body.writes?.[0]?.update?.fields;
      studentPoints = Number(update?.points?.doubleValue ?? studentPoints);
      studentXpFields = update?.xpActivities?.mapValue?.fields ?? {};
      studentUpdateTime = `2026-12-18T10:00:0${commitCount}Z`;
      return new Response(JSON.stringify({ writeResults: [{}] }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  // 2. Élève authentifié essaie de s'attribuer submission_bravo -> 403
  const studentAttempt = await handleXpAwardRequest(
    { action: 'award', studentId: 'st-1', type: 'submission_bravo', sourceId: 'sub-1' },
    { FIREBASE_PROJECT_ID: 'info-f6979' },
    { authorization: 'Bearer student-token' },
    {
      fetchFn: mockFetch,
      verifyIdTokenFn: async () => ({ uid: 'student-auth-uid-9999999999', email: 'eleve@example.com' }),
      getServiceAccountTokenFn: async () => 'mock-sa-token',
    }
  );
  assert.equal(studentAttempt.status, 403);
  assert.equal(commitCount, 0);

  // 3. Prof authentifié valide -> +15 XP (ignore toute valeur falsifiée côté client)
  const profAward1 = await handleXpAwardRequest(
    {
      action: 'award',
      studentId: 'st-1',
      type: 'submission_bravo',
      sourceId: 'sub-1',
      xp: 99999,
      customXp: 99999,
    },
    { FIREBASE_PROJECT_ID: 'info-f6979', PROF_ALLOWED_EMAILS: 'prof@ecole.ma' },
    { authorization: 'Bearer prof-token' },
    {
      fetchFn: mockFetch,
      verifyIdTokenFn: async () => ({ uid: 'prof-uid-1234567890', email: 'prof@ecole.ma' }),
      getServiceAccountTokenFn: async () => 'mock-sa-token',
    }
  );
  assert.equal(profAward1.status, 200);
  assert.equal(profAward1.body.awarded, true);
  assert.equal(profAward1.body.totalXp, 45);
  assert.equal(commitCount, 1);

  // 4. Deuxième appel identique par le prof -> idempotent (aucun nouveau commit)
  const profAward2 = await handleXpAwardRequest(
    { action: 'award', studentId: 'st-1', type: 'submission_bravo', sourceId: 'sub-1' },
    { FIREBASE_PROJECT_ID: 'info-f6979', PROF_ALLOWED_EMAILS: 'prof@ecole.ma' },
    { authorization: 'Bearer prof-token' },
    {
      fetchFn: mockFetch,
      verifyIdTokenFn: async () => ({ uid: 'prof-uid-1234567890', email: 'prof@ecole.ma' }),
      getServiceAccountTokenFn: async () => 'mock-sa-token',
    }
  );
  assert.equal(profAward2.status, 200);
  assert.equal(profAward2.body.awarded, false);
  assert.equal(profAward2.body.alreadyAwarded, true);
  assert.equal(profAward2.body.totalXp, 45);
  assert.equal(commitCount, 1);
});

test('deleting a validated 20 XP work drops Adil total XP from 50 to 30 and updates badges', () => {
  const adilResults: Result[] = [
    {
      id: 'res-adil-1',
      studentId: 'adil-1',
      lessonId: 'l1',
      titre: 'Exercice 1',
      type: 'exercice',
      score: 15,
      date: '2026-12-10T10:00:00Z',
    },
    {
      id: 'res-adil-2',
      studentId: 'adil-1',
      lessonId: 'l2',
      titre: 'Exercice 2',
      type: 'exercice',
      score: 15,
      date: '2026-12-11T10:00:00Z',
    },
  ];
  const afterAtelier = applyXpActivityAward({
    studentId: 'adil-1',
    results: adilResults,
    existingXpActivities: {},
    type: 'atelier',
    sourceId: 'at-adil-1',
    title: 'Robot suiveur',
    awardedBy: 'prof',
    nowIso: '2026-12-12T10:00:00Z',
  });
  assert.equal(afterAtelier.nextTotalXp, 50);

  // Le prof supprime l'atelier (20 XP) -> Adil passe immédiatement de 50 XP à 30 XP
  const afterDelete = revokeXpActivity({
    studentId: 'adil-1',
    results: adilResults,
    existingXpActivities: afterAtelier.nextXpActivities,
    type: 'atelier',
    sourceId: 'at-adil-1',
  });
  assert.equal(afterDelete.removed, true);
  assert.equal(afterDelete.nextTotalXp, 30);

  const summary = evaluateStudentBadges({
    studentId: 'adil-1',
    results: adilResults,
    ateliers: [],
    xpActivities: afterDelete.nextXpActivities,
  });
  assert.equal(summary.realPoints, 30);
  assert.equal(summary.unlockedIds.includes('constructeur'), false);
});

test('revokeMultipleXpActivities removes both atelier and atelier_semaine atomically without resurrection', () => {
  const baseResults: Result[] = [
    {
      id: 'res-1',
      studentId: 'st-at',
      lessonId: 'l1',
      titre: 'Quiz',
      type: 'exercice',
      score: 20,
      date: '2026-12-10T10:00:00Z',
    },
  ];
  const withAtelier = applyXpActivityAward({
    studentId: 'st-at',
    results: baseResults,
    existingXpActivities: {},
    type: 'atelier',
    sourceId: 'at-42',
    title: 'Atelier Robot',
    awardedBy: 'prof',
    nowIso: '2026-12-11T10:00:00Z',
  });
  const withSemaine = applyXpActivityAward({
    studentId: 'st-at',
    results: baseResults,
    existingXpActivities: withAtelier.nextXpActivities,
    type: 'atelier_semaine',
    sourceId: 'at-42',
    title: 'Projet de la semaine : Atelier Robot',
    awardedBy: 'prof',
    nowIso: '2026-12-11T10:05:00Z',
  });
  assert.equal(withSemaine.nextTotalXp, 50);

  const revoked = revokeMultipleXpActivities({
    studentId: 'st-at',
    results: baseResults,
    existingXpActivities: withSemaine.nextXpActivities,
    items: [
      { type: 'atelier_semaine', sourceId: 'at-42' },
      { type: 'atelier', sourceId: 'at-42' },
    ],
  });
  assert.equal(revoked.removed, true);
  assert.deepEqual(revoked.removedKeys.sort(), ['atelier:at-42', 'atelier_semaine:at-42']);
  assert.equal(revoked.nextTotalXp, 20);
  assert.equal(Object.keys(revoked.nextXpActivities).length, 0);
});

test('pruneInvalidXpActivities strips deleted or unvalidated works while keeping valid works and quiz/prof activities', () => {
  const results: Result[] = [
    {
      id: 'r1',
      studentId: 'st-p',
      lessonId: 'l1',
      titre: 'Quiz',
      type: 'exercice',
      score: 16,
      date: '2026-12-10T10:00:00Z',
    },
  ];
  const validSub: StudentExerciseSubmission = {
    id: 'sub-valid',
    studentId: 'st-p',
    eleveNom: 'Test',
    elevePrenom: 'User',
    classe: '1APIC',
    groupe: 'Groupe A',
    codeEcole: 'ECO1',
    lessonId: 'l1',
    lessonTitre: 'TP Validé',
    natureFichier: 'pdf',
    fichier_nom: 'ok.pdf',
    fichier_data: '',
    fichier_taille_ko: 10,
    statutValidation: 'valide',
    appreciationProf: 'bravo',
    dateEnvoi: '2026-12-11T10:00:00Z',
  };
  const pendingRec: StudentRechercheWork = {
    id: 'rec-pending',
    eleveId: 'st-p',
    nomEleve: 'Test User',
    classe: '1APIC',
    groupe: 'Groupe A',
    prof: 'Prof',
    type: 'texte',
    contenu: 'Brouillon',
    date: '2026-12-12T10:00:00Z',
    statut: 'en_attente',
  };

  let xpMap = applyXpActivityAward({
    studentId: 'st-p',
    results,
    existingXpActivities: {},
    type: 'submission_bravo',
    sourceId: 'sub-valid',
    title: 'TP Validé',
    appreciationProf: 'bravo',
    awardedBy: 'prof',
  }).nextXpActivities;
  xpMap = applyXpActivityAward({
    studentId: 'st-p',
    results,
    existingXpActivities: xpMap,
    type: 'submission_bravo',
    sourceId: 'sub-deleted',
    title: 'TP Supprimé',
    appreciationProf: 'bravo',
    awardedBy: 'prof',
  }).nextXpActivities;
  xpMap = applyXpActivityAward({
    studentId: 'st-p',
    results,
    existingXpActivities: xpMap,
    type: 'recherche',
    sourceId: 'rec-pending',
    title: 'Recherche non validée',
    awardedBy: 'prof',
  }).nextXpActivities;
  xpMap = applyXpActivityAward({
    studentId: 'st-p',
    results,
    existingXpActivities: xpMap,
    type: 'prof_activity',
    sourceId: 'bonus-1',
    title: 'Bonus participation',
    customXp: 5,
    awardedBy: 'prof',
  }).nextXpActivities;

  const pruned = pruneInvalidXpActivities({
    studentId: 'st-p',
    results,
    existingXpActivities: xpMap,
    exerciseSubmissions: [validSub],
    recherches: [pendingRec],
    ateliers: [],
    scratchProjects: [],
  });
  assert.equal(pruned.changed, true);
  assert.deepEqual(pruned.removedKeys.sort(), [
    'recherche:rec-pending',
    'submission_bravo:sub-deleted',
  ]);
  // 16 (quiz) + 15 (sub-valid) + 5 (prof_activity) = 36 XP
  assert.equal(pruned.nextTotalXp, 36);
  assert.ok(pruned.nextXpActivities['submission_bravo:sub-valid']);
  assert.ok(pruned.nextXpActivities['prof_activity:bonus-1']);
});
