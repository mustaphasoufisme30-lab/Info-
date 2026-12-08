export type NiveauClasse = '1APIC' | '2APIC' | '3APIC';
export type GroupeClasse = 'Groupe A' | 'Groupe B';
export type TargetGroupe = 'A' | 'B' | 'Tous';
export type AvatarKey = 'fille' | 'garcon';
export type QuestionType = 'QCM' | 'Vrai/Faux' | 'Compléter';
export type PublicationStatut = 'brouillon' | 'publie';
export type AtelierStatut = 'en_attente' | 'publie';
export type ActiveTab = 'accueil' | 'lecons' | 'scratch' | 'ateliers' | 'profil' | 'prof';
export type ScratchDifficulty = 'Facile' | 'Moyen' | 'Difficile';
export type ScratchFeedbackStatus = '' | 'bravo' | 'a_refaire';

export interface School {
  id: string;
  nomEcole: string;
  codeEcole: string;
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
  derniereActivite: string;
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
  dateEnvoi: string;
}

export interface Result {
  id: string;
  studentId: string;
  lessonId: string;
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

export interface ScratchExercise {
  id: string;
  titre: string;
  consigne: string;
  classe: NiveauClasse;
  groupe: TargetGroupe;
  codeEcole: string;
  lienExempleScratch: string;
  niveau: ScratchDifficulty;
  nomProf?: string;
  createdAt?: string;
}

export interface ScratchProject {
  id: string;
  eleveId: string;
  elevePrenom: string;
  eleveNom?: string;
  classe: NiveauClasse;
  groupe?: GroupeClasse;
  codeEcole: string;
  titre: string;
  fichier_nom?: string;
  fichier_data?: string;
  fichier_taille_ko?: number;
  lienProjet?: string;
  dateCreation: string;
  exerciceId?: string;
  note?: string;
  statutEvaluation?: ScratchFeedbackStatus;
  commentaireProf?: string;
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

