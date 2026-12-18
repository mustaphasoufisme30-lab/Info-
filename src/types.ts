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
  badges: string[];
  badgeEarnedDates?: Record<string, string>;
  derniereActivite: string;
  formationProgress?: unknown;
  aiQuotaDate?: string;
  aiQuotaUsed?: number;
  aiQuotaLimit?: number;
  aiLastUsedAt?: string;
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

