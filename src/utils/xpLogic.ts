import type {
  Atelier,
  Result,
  ScratchProject,
  Student,
  StudentExerciseSubmission,
  StudentRechercheWork,
  XpActivityEntry,
  XpActivityType,
} from '../types';

/**
 * Barème officiel centralisé des XP pédagogiques d'Informatique Collège.
 * Les montants sont calculés uniquement par cette source de vérité
 * (jamais choisis librement par le client).
 */
export const XP_REWARDS = {
  lesson: 10,
  submission_bravo: 15,
  recherche: 15,
  atelier: 20,
  atelier_semaine: 10,
  scratch: 25,
  evaluationMinScoreSur20: 10,
  maxCustomProfXp: 50,
} as const;

export const XP_ACTIVITY_LABELS: Record<XpActivityType, string> = {
  lesson: 'Leçon validée',
  exercice: 'Exercice corrigé',
  evaluation: 'Évaluation réussie',
  submission_bravo: 'Exercice déposé (Bravo)',
  recherche: 'Recherche validée',
  atelier: 'Atelier publié',
  atelier_semaine: 'Projet de la semaine',
  scratch: 'Projet Scratch validé',
  prof_activity: 'Activité validée par le prof',
};

const VALID_XP_ACTIVITY_TYPES = new Set<XpActivityType>([
  'lesson',
  'exercice',
  'evaluation',
  'submission_bravo',
  'recherche',
  'atelier',
  'atelier_semaine',
  'scratch',
  'prof_activity',
]);

export function sanitizeActivityIdPart(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 80);
}

/**
 * Génère une clé canonique unique identifiant de manière univoque
 * chaque activité pédagogique validée (empêche tout double crédit XP).
 */
export function buildXpActivityKey(type: XpActivityType, sourceId: string): string {
  const safeId = sanitizeActivityIdPart(sourceId);
  if (!safeId) {
    throw new Error('Identifiant source requis pour générer une clé XP unique.');
  }
  if (type === 'exercice' || type === 'evaluation') {
    return `${type}:${safeId}`;
  }
  return `${type}:${safeId}`;
}

export function isValidXpActivityKey(key: string): boolean {
  return /^(lesson|exercice|evaluation|submission_bravo|recherche|atelier|atelier_semaine|scratch|prof_activity):[a-zA-Z0-9_-]{1,80}$/.test(
    key
  );
}

export function isRealFirebaseAuthUid(uid?: string | null, studentDocId?: string | null): boolean {
  if (!uid || typeof uid !== 'string') return false;
  const trimmed = uid.trim();
  if (!trimmed) return false;
  // L'ancien flux stockait parfois l'ID de document Firestore dans firebaseUid
  if (studentDocId && trimmed === studentDocId.trim()) return false;
  return /^[a-zA-Z0-9_-]{16,128}$/.test(trimmed);
}

export function roundXp(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value * 10) / 10;
}

export function sanitizeXpActivitiesMap(raw: unknown): Record<string, XpActivityEntry> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, XpActivityEntry> = {};
  for (const [rawKey, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isValidXpActivityKey(rawKey)) continue;
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const item = value as Partial<XpActivityEntry>;
    const type = item.type;
    if (!type || !VALID_XP_ACTIVITY_TYPES.has(type)) continue;
    const xp = roundXp(Number(item.xp ?? 0));
    if (xp <= 0) continue;
    const sourceId = sanitizeActivityIdPart(String(item.sourceId ?? rawKey.split(':')[1] ?? ''));
    if (!sourceId) continue;
    const awardedAt =
      typeof item.awardedAt === 'string' && item.awardedAt.trim()
        ? item.awardedAt.trim().slice(0, 64)
        : '';
    const title =
      typeof item.title === 'string' && item.title.trim()
        ? item.title.trim().slice(0, 140)
        : XP_ACTIVITY_LABELS[type];
    const awardedBy: XpActivityEntry['awardedBy'] =
      item.awardedBy === 'server' || item.awardedBy === 'prof' || item.awardedBy === 'legacy'
        ? item.awardedBy
        : 'server';

    out[rawKey] = {
      key: rawKey,
      type,
      title,
      xp,
      sourceId,
      ...(typeof item.lessonId === 'string' && item.lessonId.trim()
        ? { lessonId: item.lessonId.trim().slice(0, 100) }
        : {}),
      awardedAt,
      awardedBy,
      ...(typeof item.uid === 'string' && item.uid.trim()
        ? { uid: item.uid.trim().slice(0, 128) }
        : {}),
    };
  }
  return out;
}

/**
 * Calcule le barème XP officiel d'une activité validée côté serveur/métier.
 * Retourne null si l'activité n'ouvre pas droit à des XP (ex: note < 10 en évaluation,
 * exercice non validé ou marqué "À refaire").
 */
export function resolveCanonicalXpForActivity(input: {
  type: XpActivityType;
  scoreSur20?: number;
  customXp?: number;
  validated?: boolean;
  appreciationProf?: '' | 'bravo' | 'a_refaire';
}): number | null {
  if (input.validated === false) return null;

  switch (input.type) {
    case 'lesson':
      return XP_REWARDS.lesson;
    case 'submission_bravo':
      if (input.appreciationProf && input.appreciationProf !== 'bravo') return null;
      return XP_REWARDS.submission_bravo;
    case 'recherche':
      return XP_REWARDS.recherche;
    case 'atelier':
      return XP_REWARDS.atelier;
    case 'atelier_semaine':
      return XP_REWARDS.atelier_semaine;
    case 'scratch':
      return XP_REWARDS.scratch;
    case 'exercice': {
      const score = roundXp(Math.min(20, Math.max(0, Number(input.scoreSur20 ?? 0))));
      return score > 0 ? score : null;
    }
    case 'evaluation': {
      const score = roundXp(Math.min(20, Math.max(0, Number(input.scoreSur20 ?? 0))));
      if (score < XP_REWARDS.evaluationMinScoreSur20) return null;
      return score;
    }
    case 'prof_activity': {
      const raw = Number(input.customXp ?? 0);
      if (!Number.isFinite(raw) || raw <= 0) return null;
      return roundXp(Math.min(XP_REWARDS.maxCustomProfXp, raw));
    }
    default:
      return null;
  }
}

export interface OfficialXpBreakdown {
  totalXp: number;
  legacyResultsXp: number;
  validatedActivitiesXp: number;
  entries: XpActivityEntry[];
  resultKeys: string[];
  activityCount: number;
}

/**
 * Source unique de calcul du total officiel XP (`students.points`).
 * - Préserve 100 % des points historiques issus de la collection `results`.
 * - Ajoute les activités pédagogiques validées et uniques de `xpActivities`.
 * - Ne comptabilise jamais deux fois une même clé canonique.
 * - N'affecte jamais la moyenne scolaire /20 (qui reste calculée uniquement depuis `results`).
 */
export function computeOfficialXpBreakdown(params: {
  studentId: string;
  results: Result[];
  xpActivities?: Record<string, XpActivityEntry> | null;
}): OfficialXpBreakdown {
  const { studentId, results } = params;
  if (!studentId) {
    return {
      totalXp: 0,
      legacyResultsXp: 0,
      validatedActivitiesXp: 0,
      entries: [],
      resultKeys: [],
      activityCount: 0,
    };
  }

  const sanitizedMap = sanitizeXpActivitiesMap(params.xpActivities);
  const seenKeys = new Set<string>();
  const entries: XpActivityEntry[] = [];
  const resultKeys: string[] = [];

  let legacyResultsXp = 0;
  for (const r of results) {
    if (r.studentId !== studentId) continue;
    const score = roundXp(Number.isFinite(r.score) && r.score > 0 ? r.score : 0);
    if (score <= 0) continue;

    const activityType: XpActivityType = r.type === 'evaluation' ? 'evaluation' : 'exercice';
    const canonicalKey = buildXpActivityKey(activityType, r.id);
    // Aussi marquer la clé lessonId si un quiz a été enregistré avec la même leçon
    if (seenKeys.has(canonicalKey)) continue;

    seenKeys.add(canonicalKey);
    resultKeys.push(canonicalKey);
    legacyResultsXp += score;
    entries.push({
      key: canonicalKey,
      type: activityType,
      title:
        (typeof r.titre === 'string' && r.titre.trim()) ||
        (activityType === 'evaluation' ? 'Évaluation' : 'Exercice corrigé'),
      xp: score,
      sourceId: r.id,
      ...(r.lessonId ? { lessonId: r.lessonId } : {}),
      awardedAt: r.date || '',
      awardedBy: 'legacy',
    });
  }

  let validatedActivitiesXp = 0;
  for (const [key, entry] of Object.entries(sanitizedMap)) {
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    validatedActivitiesXp += entry.xp;
    entries.push(entry);
  }

  entries.sort((a, b) => (b.awardedAt || '').localeCompare(a.awardedAt || ''));

  const roundedLegacy = roundXp(legacyResultsXp);
  const roundedValidated = roundXp(validatedActivitiesXp);

  return {
    totalXp: roundXp(roundedLegacy + roundedValidated),
    legacyResultsXp: roundedLegacy,
    validatedActivitiesXp: roundedValidated,
    entries,
    resultKeys,
    activityCount: entries.length,
  };
}

export interface XpAwardDecision {
  awarded: boolean;
  alreadyAwarded: boolean;
  reason?: string;
  key: string;
  entry: XpActivityEntry | null;
  nextTotalXp: number;
  nextXpActivities: Record<string, XpActivityEntry>;
}

/**
 * Applique une attribution XP idempotente sur le registre `xpActivities`
 * et recalcule le total officiel unique `students.points`.
 */
export function applyXpActivityAward(params: {
  studentId: string;
  studentUid?: string;
  results: Result[];
  existingXpActivities?: Record<string, XpActivityEntry> | null;
  type: XpActivityType;
  sourceId: string;
  title: string;
  lessonId?: string;
  scoreSur20?: number;
  customXp?: number;
  validated?: boolean;
  appreciationProf?: '' | 'bravo' | 'a_refaire';
  awardedBy: 'server' | 'prof';
  nowIso?: string;
}): XpAwardDecision {
  const existingMap = sanitizeXpActivitiesMap(params.existingXpActivities);
  const key = buildXpActivityKey(params.type, params.sourceId);
  const currentBreakdown = computeOfficialXpBreakdown({
    studentId: params.studentId,
    results: params.results,
    xpActivities: existingMap,
  });

  if (existingMap[key] || currentBreakdown.resultKeys.includes(key)) {
    return {
      awarded: false,
      alreadyAwarded: true,
      reason: 'Cette activité a déjà attribué ses XP.',
      key,
      entry: existingMap[key] ?? null,
      nextTotalXp: currentBreakdown.totalXp,
      nextXpActivities: existingMap,
    };
  }

  // Anti-doublon quiz par leçon pour exercice/evaluation en ligne
  if (
    (params.type === 'exercice' || params.type === 'evaluation') &&
    params.lessonId &&
    Object.values(existingMap).some(
      (e) => e.type === params.type && e.lessonId && e.lessonId === params.lessonId
    )
  ) {
    return {
      awarded: false,
      alreadyAwarded: true,
      reason: 'Les XP pour cette leçon et ce type d’activité ont déjà été attribués.',
      key,
      entry: null,
      nextTotalXp: currentBreakdown.totalXp,
      nextXpActivities: existingMap,
    };
  }

  const xp = resolveCanonicalXpForActivity({
    type: params.type,
    scoreSur20: params.scoreSur20,
    customXp: params.customXp,
    validated: params.validated,
    appreciationProf: params.appreciationProf,
  });

  if (xp === null || xp <= 0) {
    return {
      awarded: false,
      alreadyAwarded: false,
      reason: 'Activité non éligible aux XP (non validée ou score insuffisant).',
      key,
      entry: null,
      nextTotalXp: currentBreakdown.totalXp,
      nextXpActivities: existingMap,
    };
  }

  const entry: XpActivityEntry = {
    key,
    type: params.type,
    title: (params.title || XP_ACTIVITY_LABELS[params.type]).trim().slice(0, 140),
    xp,
    sourceId: sanitizeActivityIdPart(params.sourceId),
    ...(params.lessonId ? { lessonId: params.lessonId.trim().slice(0, 100) } : {}),
    awardedAt: params.nowIso || new Date().toISOString(),
    awardedBy: params.awardedBy,
    ...(params.studentUid ? { uid: params.studentUid.trim().slice(0, 128) } : {}),
  };

  const nextXpActivities: Record<string, XpActivityEntry> = {
    ...existingMap,
    [key]: entry,
  };

  const nextBreakdown = computeOfficialXpBreakdown({
    studentId: params.studentId,
    results: params.results,
    xpActivities: nextXpActivities,
  });

  return {
    awarded: true,
    alreadyAwarded: false,
    key,
    entry,
    nextTotalXp: nextBreakdown.totalXp,
    nextXpActivities,
  };
}

export function revokeXpActivity(params: {
  studentId: string;
  results: Result[];
  existingXpActivities?: Record<string, XpActivityEntry> | null;
  type: XpActivityType;
  sourceId: string;
}): {
  removed: boolean;
  key: string;
  nextTotalXp: number;
  nextXpActivities: Record<string, XpActivityEntry>;
} {
  const existingMap = sanitizeXpActivitiesMap(params.existingXpActivities);
  const key = buildXpActivityKey(params.type, params.sourceId);
  if (!existingMap[key]) {
    const unchanged = computeOfficialXpBreakdown({
      studentId: params.studentId,
      results: params.results,
      xpActivities: existingMap,
    });
    return {
      removed: false,
      key,
      nextTotalXp: unchanged.totalXp,
      nextXpActivities: existingMap,
    };
  }

  const nextXpActivities = { ...existingMap };
  delete nextXpActivities[key];
  const nextBreakdown = computeOfficialXpBreakdown({
    studentId: params.studentId,
    results: params.results,
    xpActivities: nextXpActivities,
  });
  return {
    removed: true,
    key,
    nextTotalXp: nextBreakdown.totalXp,
    nextXpActivities,
  };
}

/**
 * Révoque plusieurs activités XP en une seule passe atomique afin d'éviter
 * toute condition de course qui réécrirait une clé déjà supprimée.
 */
export function revokeMultipleXpActivities(params: {
  studentId: string;
  results: Result[];
  existingXpActivities?: Record<string, XpActivityEntry> | null;
  items: Array<{ type: XpActivityType; sourceId: string }>;
}): {
  removed: boolean;
  removedKeys: string[];
  nextTotalXp: number;
  nextXpActivities: Record<string, XpActivityEntry>;
} {
  const existingMap = sanitizeXpActivitiesMap(params.existingXpActivities);
  const nextXpActivities = { ...existingMap };
  const removedKeys: string[] = [];

  for (const item of params.items) {
    if (!item.sourceId || !item.sourceId.trim()) continue;
    const key = buildXpActivityKey(item.type, item.sourceId);
    if (nextXpActivities[key]) {
      delete nextXpActivities[key];
      removedKeys.push(key);
    }
  }

  const nextBreakdown = computeOfficialXpBreakdown({
    studentId: params.studentId,
    results: params.results,
    xpActivities: nextXpActivities,
  });

  return {
    removed: removedKeys.length > 0,
    removedKeys,
    nextTotalXp: nextBreakdown.totalXp,
    nextXpActivities,
  };
}

/**
 * Nettoie les entrées `xpActivities` orphelines (travail supprimé) ou non validées
 * (statut différent de validé/publié) par rapport aux collections Firestore autoritatives.
 * Ne touche jamais aux entrées `lesson`, `exercice`, `evaluation` ni `prof_activity`.
 */
export function pruneInvalidXpActivities(params: {
  studentId: string;
  results: Result[];
  existingXpActivities?: Record<string, XpActivityEntry> | null;
  exerciseSubmissions: StudentExerciseSubmission[];
  recherches: StudentRechercheWork[];
  ateliers: Atelier[];
  scratchProjects: ScratchProject[];
}): {
  changed: boolean;
  removedKeys: string[];
  nextTotalXp: number;
  nextXpActivities: Record<string, XpActivityEntry>;
} {
  const existingMap = sanitizeXpActivitiesMap(params.existingXpActivities);
  const nextXpActivities = { ...existingMap };
  const removedKeys: string[] = [];

  const subById = new Map<string, StudentExerciseSubmission>();
  for (const sub of params.exerciseSubmissions) {
    subById.set(sanitizeActivityIdPart(sub.id), sub);
  }
  const recById = new Map<string, StudentRechercheWork>();
  for (const rec of params.recherches) {
    recById.set(sanitizeActivityIdPart(rec.id), rec);
  }
  const atelierById = new Map<string, Atelier>();
  for (const at of params.ateliers) {
    atelierById.set(sanitizeActivityIdPart(at.id), at);
  }
  const scratchById = new Map<string, ScratchProject>();
  for (const sp of params.scratchProjects) {
    scratchById.set(sanitizeActivityIdPart(sp.id), sp);
  }

  for (const [key, entry] of Object.entries(existingMap)) {
    const safeSourceId = sanitizeActivityIdPart(entry.sourceId);
    let stillValid = true;

    switch (entry.type) {
      case 'submission_bravo': {
        const sub = subById.get(safeSourceId);
        stillValid = Boolean(
          sub &&
            sub.studentId === params.studentId &&
            sub.statutValidation === 'valide' &&
            sub.appreciationProf === 'bravo'
        );
        break;
      }
      case 'recherche': {
        const rec = recById.get(safeSourceId);
        stillValid = Boolean(rec && rec.eleveId === params.studentId && rec.statut === 'valide');
        break;
      }
      case 'atelier': {
        const at = atelierById.get(safeSourceId);
        stillValid = Boolean(at && at.studentId === params.studentId && at.statut === 'publie');
        break;
      }
      case 'atelier_semaine': {
        const at = atelierById.get(safeSourceId);
        stillValid = Boolean(
          at && at.studentId === params.studentId && at.statut === 'publie' && at.projetSemaine
        );
        break;
      }
      case 'scratch': {
        const sp = scratchById.get(safeSourceId);
        stillValid = Boolean(sp && sp.studentId === params.studentId && sp.statut === 'valide');
        break;
      }
      default:
        stillValid = true;
        break;
    }

    if (!stillValid) {
      delete nextXpActivities[key];
      removedKeys.push(key);
    }
  }

  const nextBreakdown = computeOfficialXpBreakdown({
    studentId: params.studentId,
    results: params.results,
    xpActivities: nextXpActivities,
  });

  return {
    changed: removedKeys.length > 0,
    removedKeys,
    nextTotalXp: nextBreakdown.totalXp,
    nextXpActivities,
  };
}

export interface XpMigrationPreview {
  totalStudents: number;
  studentsMissingRealAuthUid: number;
  studentsWithLegacyPointsMismatch: number;
  eligibleBackfillActivities: {
    submissionsBravo: number;
    recherchesValidees: number;
    ateliersPublies: number;
    projetsSemaine: number;
    scratchValides: number;
  };
  duplicateQuizResultsDetected: number;
  perStudent: Array<{
    studentId: string;
    fullName: string;
    hasRealAuthUid: boolean;
    currentStoredPoints: number;
    currentLegacyResultsXp: number;
    projectedTotalXpWithBackfill: number;
  }>;
}

/**
 * Analyse en lecture seule (dry-run) l'état de migration nécessaire
 * avant toute écriture sur les données existantes.
 */
export function planXpMigration(params: {
  students: Student[];
  results: Result[];
  exerciseSubmissions?: StudentExerciseSubmission[];
  recherches?: StudentRechercheWork[];
  ateliers?: Atelier[];
  scratchProjects?: ScratchProject[];
}): XpMigrationPreview {
  const submissions = params.exerciseSubmissions ?? [];
  const recherches = params.recherches ?? [];
  const ateliers = params.ateliers ?? [];
  const scratchProjects = params.scratchProjects ?? [];

  let studentsMissingRealAuthUid = 0;
  let studentsWithLegacyPointsMismatch = 0;
  let duplicateQuizResultsDetected = 0;

  let submissionsBravo = 0;
  let recherchesValidees = 0;
  let ateliersPublies = 0;
  let projetsSemaine = 0;
  let scratchValides = 0;

  const perStudent = params.students.map((st) => {
    const hasRealAuthUid = isRealFirebaseAuthUid(st.firebaseUid, st.id);
    if (!hasRealAuthUid) studentsMissingRealAuthUid += 1;

    const myResults = params.results.filter((r) => r.studentId === st.id);
    const seenLessonTypes = new Set<string>();
    for (const r of myResults) {
      if (!r.lessonId) continue;
      const combo = `${r.type || 'exercice'}:${r.lessonId}`;
      if (seenLessonTypes.has(combo)) duplicateQuizResultsDetected += 1;
      seenLessonTypes.add(combo);
    }

    const baseBreakdown = computeOfficialXpBreakdown({
      studentId: st.id,
      results: params.results,
      xpActivities: st.xpActivities,
    });
    if (roundXp(st.points) !== baseBreakdown.totalXp) {
      studentsWithLegacyPointsMismatch += 1;
    }

    let simulatedMap = sanitizeXpActivitiesMap(st.xpActivities);

    for (const sub of submissions) {
      if (sub.studentId !== st.id) continue;
      if (sub.statutValidation === 'valide' && sub.appreciationProf === 'bravo') {
        const key = buildXpActivityKey('submission_bravo', sub.id);
        if (!simulatedMap[key]) {
          submissionsBravo += 1;
          simulatedMap = applyXpActivityAward({
            studentId: st.id,
            results: params.results,
            existingXpActivities: simulatedMap,
            type: 'submission_bravo',
            sourceId: sub.id,
            title: sub.lessonTitre || sub.fichier_nom,
            lessonId: sub.lessonId,
            appreciationProf: 'bravo',
            awardedBy: 'prof',
            nowIso: sub.validatedAt || sub.dateEnvoi,
          }).nextXpActivities;
        }
      }
    }

    for (const rec of recherches) {
      if (rec.eleveId !== st.id || rec.statut !== 'valide') continue;
      const key = buildXpActivityKey('recherche', rec.id);
      if (!simulatedMap[key]) {
        recherchesValidees += 1;
        simulatedMap = applyXpActivityAward({
          studentId: st.id,
          results: params.results,
          existingXpActivities: simulatedMap,
          type: 'recherche',
          sourceId: rec.id,
          title: rec.lessonTitre || 'Recherche pédagogique',
          lessonId: rec.lessonId,
          awardedBy: 'prof',
          nowIso: rec.date,
        }).nextXpActivities;
      }
    }

    for (const at of ateliers) {
      if (at.studentId !== st.id || at.statut !== 'publie') continue;
      const key = buildXpActivityKey('atelier', at.id);
      if (!simulatedMap[key]) {
        ateliersPublies += 1;
        simulatedMap = applyXpActivityAward({
          studentId: st.id,
          results: params.results,
          existingXpActivities: simulatedMap,
          type: 'atelier',
          sourceId: at.id,
          title: at.titre,
          awardedBy: 'prof',
          nowIso: at.createdAt,
        }).nextXpActivities;
      }
      if (at.projetSemaine) {
        const wKey = buildXpActivityKey('atelier_semaine', at.id);
        if (!simulatedMap[wKey]) {
          projetsSemaine += 1;
          simulatedMap = applyXpActivityAward({
            studentId: st.id,
            results: params.results,
            existingXpActivities: simulatedMap,
            type: 'atelier_semaine',
            sourceId: at.id,
            title: `Projet de la semaine : ${at.titre}`,
            awardedBy: 'prof',
            nowIso: at.createdAt,
          }).nextXpActivities;
        }
      }
    }

    for (const sp of scratchProjects) {
      if (sp.studentId !== st.id || sp.statut !== 'valide') continue;
      const key = buildXpActivityKey('scratch', sp.id);
      if (!simulatedMap[key]) {
        scratchValides += 1;
        simulatedMap = applyXpActivityAward({
          studentId: st.id,
          results: params.results,
          existingXpActivities: simulatedMap,
          type: 'scratch',
          sourceId: sp.id,
          title: sp.titre,
          awardedBy: 'prof',
          nowIso: sp.validatedAt || sp.createdAt,
        }).nextXpActivities;
      }
    }

    const projected = computeOfficialXpBreakdown({
      studentId: st.id,
      results: params.results,
      xpActivities: simulatedMap,
    });

    return {
      studentId: st.id,
      fullName: `${st.prenom} ${st.nom}`.trim(),
      hasRealAuthUid,
      currentStoredPoints: roundXp(st.points),
      currentLegacyResultsXp: baseBreakdown.legacyResultsXp,
      projectedTotalXpWithBackfill: projected.totalXp,
    };
  });

  return {
    totalStudents: params.students.length,
    studentsMissingRealAuthUid,
    studentsWithLegacyPointsMismatch,
    eligibleBackfillActivities: {
      submissionsBravo,
      recherchesValidees,
      ateliersPublies,
      projetsSemaine,
      scratchValides,
    },
    duplicateQuizResultsDetected,
    perStudent,
  };
}
