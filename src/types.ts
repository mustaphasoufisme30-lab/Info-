export type NiveauClasse = '1APIC' | '2APIC' | '3APIC';
export type GroupeClasse = 'Groupe A' | 'Groupe B';
export type TargetGroupe = 'A' | 'B' | 'Tous';
export type AvatarKey = 'fille' | 'garcon';
export type QuestionType = 'QCM' | 'Vrai/Faux' | 'Compléter';
export type PublicationStatut = 'brouillon' | 'publie';
export type AtelierStatut = 'en_attente' | 'publie';
export type ActiveTab =
  | 'accueil'
  | 'lecons'
  | 'ateliers'
  | 'jeux'
  | 'game1'
  | 'game2'
  | 'game3'
  | 'game4'
  | 'profil'
  | 'prof'
  | 'contact'
  | 'formation-word'
  | 'formation-excel'
  | 'formation-web'
  | 'formation-python';
export type FormationTrack = 'word' | 'excel' | 'web' | 'python';

export interface School {
  id: string;
  nomEcole: string;
  codeEcole: string;
  assistantDailyLimit?: number;
  gameUnlockThresholds?: Record<string, number>;
  gameCategoryStatuses?: Record<string, 'open' | 'locked'>;
  profUid?: string;
  profEmail?: string;
  profClaimedAt?: string;
}

export interface StudentRequest {
  id: string;
  nom: string;
  prenom: string;
  nomArabe?: string;
  prenomArabe?: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  avatar: AvatarKey;
  photo_URL?: string;
  codeEcole: string;
  codeEleve?: string;
  createdAt: string;
}

export type XpActivityType =
  | 'lesson'
  | 'exercice'
  | 'evaluation'
  | 'submission_bravo'
  | 'recherche'
  | 'atelier'
  | 'atelier_semaine'
  | 'scratch'
  | 'prof_activity';

export interface XpActivityEntry {
  key: string;
  type: XpActivityType;
  title: string;
  xp: number;
  sourceId: string;
  lessonId?: string;
  awardedAt: string;
  awardedBy: 'server' | 'prof' | 'legacy';
  uid?: string;
}

export interface Student {
  id: string;
  firebaseUid?: string;
  nom: string;
  prenom: string;
  nomArabe?: string;
  prenomArabe?: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  codeEcole?: string;
  codeEleve?: string;
  parentId?: string;
  parentNom?: string;
  avatar: AvatarKey;
  photo_URL?: string;
  points: number;
  xpActivities?: Record<string, XpActivityEntry>;
  badges: string[];
  badgeEarnedDates?: Record<string, string>;
  derniereActivite: string;
  formationProgress?: unknown;
  aiQuotaDate?: string;
  aiQuotaUsed?: number;
  aiQuotaLimit?: number;
  aiLastUsedAt?: string;
  unlockedGameCategories?: string[];
}

export interface ParentAccount {
  id: string;
  nom: string;
  codeEcole: string;
  eleveId: string;
  codeEleve: string;
  createdAt: string;
}

export interface Lesson {
  id: string;
  codeEcole: string;
  classe: NiveauClasse;
  niveau: NiveauClasse;
  groupe: TargetGroupe;
  titre: string;
  contenu: string;
  resume: string;
  resumeBrouillon?: string;
  resumePDF_URL: string;
  resumeFileName?: string;
  resumeFileType?: 'pdf' | 'image' | 'url' | '';
  recherche_URL?: string;
  masquee?: boolean;
  statut: PublicationStatut;
  createdAt?: string;
}

export interface ExerciseQuestion {
  id: string;
  question: string;
  type: QuestionType;
  choix: string[];
  bonneReponse: string;
  explication: string;
  points: number;
}

export interface Exercise {
  id: string;
  lessonId: string;
  codeEcole?: string;
  classe?: NiveauClasse;
  groupe?: TargetGroupe;
  titre?: string;
  contenu?: string;
  type: 'exercice' | 'evaluation';
  questions: ExerciseQuestion[];
  fichier_URL?: string;
  fichier_nom?: string;
  fichier_type?: 'pdf' | 'image' | 'url' | '';
  statut: PublicationStatut;
  totalSur20: number;
  updatedAt?: string;
}

export type ExerciseFileNature = 'word' | 'image' | 'pdf';
export type ExerciseSubmissionValidationStatus = '' | 'valide' | 'non_valide';
export type ExerciseTeacherAppreciation = '' | 'bravo' | 'a_refaire';

export interface StudentExerciseSubmission {
  id: string;
  studentId: string;
  eleveNom: string;
  elevePrenom: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  codeEcole: string;
  lessonId: string;
  lessonTitre: string;
  natureFichier: ExerciseFileNature;
  fichier_nom: string;
  fichier_data: string;
  fichier_taille_ko: number;
  commentaireEleve?: string;
  statutValidation?: ExerciseSubmissionValidationStatus;
  appreciationProf?: ExerciseTeacherAppreciation;
  remarqueProf?: string;
  validatedAt?: string;
  dateEnvoi: string;
}

export interface Result {
  id: string;
  studentId: string;
  lessonId: string;
  titre?: string;
  codeEcole?: string;
  classe?: NiveauClasse;
  groupe?: GroupeClasse;
  type?: 'exercice' | 'evaluation';
  score: number;
  date: string;
  badgeGagne?: string;
  answers?: Record<string, string>;
}

export interface Atelier {
  id: string;
  photo_URL: string;
  fichier_URL?: string;
  fichier_nom?: string;
  fichier_taille_ko?: number;
  titre: string;
  description: string;
  nom: string;
  prenom: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  studentId: string;
  statut: AtelierStatut;
  likes: number;
  likedBy?: string[];
  projetSemaine: boolean;
  createdAt?: string;
}

export type RechercheWorkType = 'texte' | 'docx';
export type RechercheWorkStatus = 'en_attente' | 'valide';

export interface StudentRechercheWork {
  id: string;
  eleveId: string;
  nomEleve: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  prof: string;
  type: RechercheWorkType;
  contenu: string;
  fichierNom?: string;
  fichier_data?: string;
  fichier_taille_ko?: number;
  fichierTailleKo?: number;
  lessonId?: string;
  lessonTitre?: string;
  codeEcole?: string;
  date: string;
  statut: RechercheWorkStatus;
}

export type ScratchProjectStatus = 'en_attente' | 'valide' | 'refuse';

export interface ScratchProject {
  id: string;
  studentId: string;
  eleveNom: string;
  elevePrenom: string;
  classe: NiveauClasse;
  groupe: GroupeClasse;
  codeEcole?: string;
  titre: string;
  description: string;
  lienScratch?: string;
  fichier_URL?: string;
  fichier_nom?: string;
  statut: ScratchProjectStatus;
  commentaireProf?: string;
  createdAt: string;
  validatedAt?: string;
}

export interface GameAttemptDetail {
  activityId: string;
  title: string;
  correct: boolean;
  explanation: string;
  feedbackSummary: string;
}

export interface GameResultRecord {
  id: string;
  studentId: string;
  studentUid?: string;
  categoryId: string;
  level: NiveauClasse;
  difficulty: 'facile' | 'moyen' | 'difficile';
  score: number;
  correctCount: number;
  wrongCount: number;
  total: number;
  percent: number;
  stars: 0 | 1 | 2 | 3;
  durationSeconds: number;
  encouragement: string;
  details: GameAttemptDetail[];
  attemptKey: string;
  completedAt: string;
  gameXpEarned?: number;
}

export interface GameProgressRecord {
  studentId: string;
  studentUid?: string;
  totalGameXp: number;
  byCategory: Record<string, { earnedXp: number; maxXp: number; remainingXp: number; completedCombosCount: number }>;
  rewardKeys: string[];
  updatedAt: string;
}

export interface CustomGameActivityRecord {
  id: string;
  category:
    | 'culture'
    | 'html_css'
    | 'scratch'
    | 'python'
    | 'excel'
    | 'robotique'
    | 'cybersecurite'
    | 'logique';
  level: NiveauClasse;
  difficulty: 'facile' | 'moyen' | 'difficile';
  kind: 'mcq' | 'fill_code';
  title: string;
  instruction: string;
  explanation: string;
  prompt?: string;
  codeSnippet?: string;
  options?: string[];
  correctIndex?: number;
  codeBefore?: string;
  codeAfter?: string;
  placeholder?: string;
  canonicalAnswer?: string;
  acceptedAnswers?: string[];
  inputLabel?: string;
  updatedAt: string;
  updatedBy?: string;
}
