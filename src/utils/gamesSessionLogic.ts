import type { ActiveTab, NiveauClasse, Student } from '../types';
import { isRealFirebaseAuthUid } from './xpLogic';

export const GAMES_PATH = '/jeux';
export const GAME1_PATH = '/game1';
export const GAME2_PATH = '/game2';
export const GAME3_PATH = '/game3';
export const GAME4_PATH = '/game4';

export function getGamesPath(): string {
  return GAMES_PATH;
}

export function getGame1Path(): string {
  return GAME1_PATH;
}

export function getGame2Path(): string {
  return GAME2_PATH;
}

export function getGame3Path(): string {
  return GAME3_PATH;
}

export function getGame4Path(): string {
  return GAME4_PATH;
}

export function isGamesRoute(pathname: string): boolean {
  const clean = (pathname || '/').trim().toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/jeux' || clean === '/jeux-defis';
}

export function isGame1Route(pathname: string): boolean {
  const clean = (pathname || '/').trim().toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/game1';
}

export function isGame2Route(pathname: string): boolean {
  const clean = (pathname || '/').trim().toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/game2';
}

export function isGame3Route(pathname: string): boolean {
  const clean = (pathname || '/').trim().toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/game3';
}

export function isGame4Route(pathname: string): boolean {
  const clean = (pathname || '/').trim().toLowerCase().replace(/\/+$/, '') || '/';
  return clean === '/game4';
}

export type StudentConnectionSource = 'firebase_uid' | 'session_cookie' | 'none';

export interface ResolvedConnectedStudent {
  student: Student | null;
  source: StudentConnectionSource;
  matchedAuthUid: string | null;
}

/**
 * Resolves the active student account without requiring re-registration:
 * 1) Priority to a real Firebase Authentication UID linked to students/{id}.firebaseUid
 * 2) Fallback to the existing persisted student session cookie (legacy flow)
 * 3) Returns null when no valid student session is active
 */
export function resolveConnectedStudent(input: {
  authUid?: string | null;
  cookieStudentId?: string | null;
  students: Student[];
}): ResolvedConnectedStudent {
  const authUid = (input.authUid ?? '').trim();
  if (authUid) {
    const byUid = input.students.find(
      (s) => isRealFirebaseAuthUid(s.firebaseUid, s.id) && s.firebaseUid === authUid
    );
    if (byUid) {
      return {
        student: byUid,
        source: 'firebase_uid',
        matchedAuthUid: authUid,
      };
    }
  }

  const cookieId = (input.cookieStudentId ?? '').trim();
  if (cookieId) {
    const byCookie = input.students.find((s) => s.id === cookieId);
    if (byCookie) {
      return {
        student: byCookie,
        source: 'session_cookie',
        matchedAuthUid:
          authUid && isRealFirebaseAuthUid(byCookie.firebaseUid, byCookie.id)
            ? authUid
            : null,
      };
    }
  }

  return {
    student: null,
    source: 'none',
    matchedAuthUid: null,
  };
}

/**
 * Internal navigation policy helper:
 * Only explicit user logout triggers signOut() or clears the student session.
 */
export function shouldSignOutOnNavigation(input: {
  targetTab: ActiveTab;
  isExplicitLogout: boolean;
}): boolean {
  if (input.isExplicitLogout) return true;
  return false;
}

export type GameCategoryId =
  | 'culture'
  | 'html_css'
  | 'scratch'
  | 'python'
  | 'excel'
  | 'robotique'
  | 'cybersecurite'
  | 'logique';

export interface GameCategoryDefinition {
  id: GameCategoryId;
  order: number;
  title: string;
  shortTitle: string;
  description: string;
  iconBgClass: string;
  accentTextClass: string;
  activeBorderClass: string;
  activeBgClass: string;
}

export const GAME_LEVELS: NiveauClasse[] = ['1APIC', '2APIC', '3APIC'];

/**
 * The 8 required categories in the exact order requested.
 */
export const GAME_CATEGORIES: GameCategoryDefinition[] = [
  {
    id: 'culture',
    order: 1,
    title: 'Culture informatique',
    shortTitle: 'Culture',
    description: 'Matériel, logiciels, unités de stockage, réseaux et histoire du numérique.',
    iconBgClass: 'bg-sky-600 text-white',
    accentTextClass: 'text-sky-700',
    activeBorderClass: 'border-sky-500',
    activeBgClass: 'bg-sky-50/70',
  },
  {
    id: 'html_css',
    order: 2,
    title: 'Défis HTML/CSS',
    shortTitle: 'HTML/CSS',
    description: 'Balises de structure, liens, images, styles CSS et mise en page web.',
    iconBgClass: 'bg-indigo-600 text-white',
    accentTextClass: 'text-indigo-700',
    activeBorderClass: 'border-indigo-500',
    activeBgClass: 'bg-indigo-50/70',
  },
  {
    id: 'scratch',
    order: 3,
    title: 'Défis Scratch',
    shortTitle: 'Scratch',
    description: 'Blocs d’événements, boucles, lutins, variables et petits jeux animés.',
    iconBgClass: 'bg-amber-500 text-white',
    accentTextClass: 'text-amber-700',
    activeBorderClass: 'border-amber-500',
    activeBgClass: 'bg-amber-50/70',
  },
  {
    id: 'python',
    order: 4,
    title: 'Défis Python',
    shortTitle: 'Python',
    description: 'Variables, affichage, conditions, boucles for/while et fonctions simples.',
    iconBgClass: 'bg-[#306998] text-[#FFD43B]',
    accentTextClass: 'text-[#306998]',
    activeBorderClass: 'border-[#306998]',
    activeBgClass: 'bg-sky-50/70',
  },
  {
    id: 'excel',
    order: 5,
    title: 'Défis Excel',
    shortTitle: 'Excel',
    description: 'Cellules, formules SOMME/MOYENNE, condition SI et graphiques de données.',
    iconBgClass: 'bg-[#107C41] text-white',
    accentTextClass: 'text-[#107C41]',
    activeBorderClass: 'border-[#107C41]',
    activeBgClass: 'bg-emerald-50/70',
  },
  {
    id: 'robotique',
    order: 6,
    title: 'Robotique',
    shortTitle: 'Robotique',
    description: 'Capteurs, actionneurs, microcontrôleurs et programmation d’un robot autonome.',
    iconBgClass: 'bg-blue-700 text-white',
    accentTextClass: 'text-blue-700',
    activeBorderClass: 'border-blue-600',
    activeBgClass: 'bg-blue-50/70',
  },
  {
    id: 'cybersecurite',
    order: 7,
    title: 'Cybersécurité',
    shortTitle: 'Cybersécurité',
    description: 'Mots de passe forts, phishing, vie privée et bonnes pratiques sur Internet.',
    iconBgClass: 'bg-slate-800 text-white',
    accentTextClass: 'text-slate-800',
    activeBorderClass: 'border-slate-700',
    activeBgClass: 'bg-slate-100/80',
  },
  {
    id: 'logique',
    order: 8,
    title: 'Logique et algorithmes',
    shortTitle: 'Logique',
    description: 'Suites logiques, binaire, organigrammes, conditions et raisonnement pas à pas.',
    iconBgClass: 'bg-teal-600 text-white',
    accentTextClass: 'text-teal-700',
    activeBorderClass: 'border-teal-600',
    activeBgClass: 'bg-teal-50/70',
  },
];

export interface GameChallengeQuestion {
  id: string;
  category: GameCategoryId;
  level: NiveauClasse;
  difficulty: 'Facile' | 'Moyen' | 'Défi';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const GAME_CHALLENGES: GameChallengeQuestion[] = [
  // 1. Culture informatique (1APIC, 2APIC, 3APIC)
  {
    id: 'cult-1a-1',
    category: 'culture',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Quel périphérique permet de saisir du texte et des chiffres dans l’ordinateur ?',
    options: ['Le clavier', 'L’imprimante', 'Le haut-parleur', 'L’écran'],
    correctIndex: 0,
    explanation: 'Le clavier est un périphérique d’entrée qui transmet les caractères à l’ordinateur.',
  },
  {
    id: 'cult-1a-2',
    category: 'culture',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Quel est le rôle principal du système d’exploitation (Windows, Linux…) ?',
    options: [
      'Gérer le matériel et lancer les programmes',
      'Refroidir uniquement le processeur',
      'Imprimer des photos sans câble',
      'Remplacer la mémoire RAM',
    ],
    correctIndex: 0,
    explanation: 'Le système d’exploitation pilote les composants et permet d’utiliser les logiciels.',
  },
  {
    id: 'cult-2a-1',
    category: 'culture',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Quelle mémoire perd toutes ses données lorsque l’ordinateur s’éteint ?',
    options: ['Le disque dur', 'La clé USB', 'La mémoire vive (RAM)', 'Le SSD'],
    correctIndex: 2,
    explanation: 'La RAM est une mémoire volatile utilisée temporairement pendant l’exécution.',
  },
  {
    id: 'cult-2a-2',
    category: 'culture',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Combien de bits contient un octet ?',
    options: ['4 bits', '8 bits', '16 bits', '100 bits'],
    correctIndex: 1,
    explanation: 'Un octet (byte) regroupe exactement 8 bits (0 ou 1).',
  },
  {
    id: 'cult-3a-1',
    category: 'culture',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Quel équipement relie un réseau local (salle informatique) à Internet ?',
    options: ['Un routeur', 'Un scanner', 'Un pavé tactile', 'Un disque optique'],
    correctIndex: 0,
    explanation: 'Le routeur achemine les paquets de données entre le réseau local et Internet.',
  },
  {
    id: 'cult-3a-2',
    category: 'culture',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Quel protocole sécurisé chiffre les échanges entre un navigateur et un site web ?',
    options: ['HTTP', 'FTP', 'HTTPS', 'BMP'],
    correctIndex: 2,
    explanation: 'HTTPS ajoute un chiffrement TLS pour protéger la confidentialité des données.',
  },

  // 2. Défis HTML/CSS (1APIC, 2APIC, 3APIC)
  {
    id: 'html-1a-1',
    category: 'html_css',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Quelle balise HTML affiche un paragraphe de texte ?',
    options: ['<p>', '<img>', '<br>', '<table>'],
    correctIndex: 0,
    explanation: 'La balise <p>…</p> définit un paragraphe classique dans une page web.',
  },
  {
    id: 'html-1a-2',
    category: 'html_css',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Quelle balise représente le titre principal d’une page web ?',
    options: ['<h6>', '<h1>', '<meta>', '<head>'],
    correctIndex: 1,
    explanation: '<h1> est le niveau de titre le plus important affiché dans la page.',
  },
  {
    id: 'html-2a-1',
    category: 'html_css',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Quel attribut indique l’adresse de destination d’un lien <a> ?',
    options: ['src', 'href', 'alt', 'type'],
    correctIndex: 1,
    explanation: 'href contient l’URL cible vers laquelle l’utilisateur est redirigé.',
  },
  {
    id: 'html-2a-2',
    category: 'html_css',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Quelle propriété CSS change la couleur du texte d’un élément ?',
    options: ['background-color', 'font-size', 'color', 'border'],
    correctIndex: 2,
    explanation: 'La propriété color modifie la couleur d’affichage du texte.',
  },
  {
    id: 'html-3a-1',
    category: 'html_css',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Quelle valeur CSS de display place des cartes en grille flexible sur une ligne ?',
    options: ['display: none;', 'display: flex;', 'display: inline;', 'display: block;'],
    correctIndex: 1,
    explanation: 'Flexbox (display: flex;) aligne et répartit facilement des éléments en ligne ou colonne.',
  },
  {
    id: 'html-3a-2',
    category: 'html_css',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Pourquoi faut-il toujours renseigner l’attribut alt sur une image <img> ?',
    options: [
      'Pour accélérer le clavier',
      'Pour l’accessibilité et le texte de remplacement si l’image ne charge pas',
      'Pour changer le fond de page en bleu',
      'Pour supprimer la bordure du navigateur',
    ],
    correctIndex: 1,
    explanation: 'L’attribut alt décrit l’image pour les lecteurs d’écran et en cas d’échec de chargement.',
  },

  // 3. Défis Scratch (1APIC, 2APIC, 3APIC)
  {
    id: 'scr-1a-1',
    category: 'scratch',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Quel bloc démarre le script lorsque l’élève lance le projet Scratch ?',
    options: [
      'quand le drapeau vert est cliqué',
      'dire Bonjour pendant 2 secondes',
      'avancer de 10 pas',
      'aller à x: 0 y: 0',
    ],
    correctIndex: 0,
    explanation: 'Le drapeau vert est l’événement principal pour démarrer une animation ou un jeu.',
  },
  {
    id: 'scr-1a-2',
    category: 'scratch',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Quel bloc permet de répéter un mouvement sans jamais s’arrêter ?',
    options: ['répéter 10 fois', 'répéter indéfiniment', 'attendre 1 seconde', 'montrer'],
    correctIndex: 1,
    explanation: 'répéter indéfiniment crée une boucle continue tant que le programme tourne.',
  },
  {
    id: 'scr-2a-1',
    category: 'scratch',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Quel élément Scratch faut-il créer pour compter le score d’un joueur ?',
    options: ['Un costume', 'Un arrière-plan', 'Une variable', 'Un son'],
    correctIndex: 2,
    explanation: 'Une variable mémorise et met à jour une valeur comme le score ou les vies.',
  },
  {
    id: 'scr-2a-2',
    category: 'scratch',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Quel bloc vérifie si un lutin touche un obstacle avant d’enlever une vie ?',
    options: [
      'si <touche le couleur / lutin ?> alors',
      'basculer sur le costume suivant',
      'changer le volume de -10',
      'mettre la taille à 100 %',
    ],
    correctIndex: 0,
    explanation: 'La condition « si … alors » déclenche une action uniquement lorsque le capteur est vrai.',
  },
  {
    id: 'scr-3a-1',
    category: 'scratch',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Quelle fonctionnalité Scratch évite de copier 5 fois la même suite de blocs ?',
    options: [
      'Créer un bloc personnalisé (Mes blocs)',
      'Dupliquer l’écran',
      'Changer la langue en anglais',
      'Effacer le stylo',
    ],
    correctIndex: 0,
    explanation: 'Un bloc personnalisé regroupe des instructions réutilisables comme une fonction.',
  },
  {
    id: 'scr-3a-2',
    category: 'scratch',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Quel mécanisme permet à deux lutins de se synchroniser à un moment précis ?',
    options: [
      'Envoyer / quand je reçois un message',
      'Attendre 50 secondes au hasard',
      'Cacher la scène',
      'Changer l’épaisseur du stylo',
    ],
    correctIndex: 0,
    explanation: 'La diffusion de messages coordonne précisément les actions entre plusieurs lutins.',
  },

  // 4. Défis Python (1APIC, 2APIC, 3APIC)
  {
    id: 'py-1a-1',
    category: 'python',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Quelle instruction Python affiche « Bonjour » à l’écran ?',
    options: ['echo("Bonjour")', 'print("Bonjour")', 'show("Bonjour")', 'affiche("Bonjour")'],
    correctIndex: 1,
    explanation: 'print() affiche un message ou la valeur d’une variable dans la console.',
  },
  {
    id: 'py-1a-2',
    category: 'python',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Quel symbole permet d’ajouter un commentaire ignoré par Python ?',
    options: ['#', '//', '--', '/*'],
    correctIndex: 0,
    explanation: 'Tout ce qui suit le symbole # sur une ligne est un commentaire explicatif.',
  },
  {
    id: 'py-2a-1',
    category: 'python',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Que renvoie l’expression Python : 2 * (3 + 4) ?',
    options: ['10', '14', '24', '9'],
    correctIndex: 1,
    explanation: 'Python calcule d’abord la parenthèse (3 + 4 = 7), puis multiplie par 2 → 14.',
  },
  {
    id: 'py-2a-2',
    category: 'python',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Combien de fois s’exécute la boucle : for i in range(4): ?',
    options: ['3 fois', '4 fois', '5 fois', '1 fois'],
    correctIndex: 1,
    explanation: 'range(4) produit les valeurs 0, 1, 2 et 3 : exactement 4 tours de boucle.',
  },
  {
    id: 'py-3a-1',
    category: 'python',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Quel mot-clé sert à définir une fonction réutilisable en Python ?',
    options: ['func', 'def', 'define', 'class'],
    correctIndex: 1,
    explanation: 'Le mot-clé def introduit la définition d’une fonction suivie de son nom et ().',
  },
  {
    id: 'py-3a-2',
    category: 'python',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Soit notes = [12, 16, 14]. Que vaut len(notes) ?',
    options: ['2', '3', '16', '42'],
    correctIndex: 1,
    explanation: 'La fonction len() retourne le nombre d’éléments contenus dans la liste (ici 3).',
  },

  // 5. Défis Excel (1APIC, 2APIC, 3APIC)
  {
    id: 'xl-1a-1',
    category: 'excel',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Par quel caractère commence toujours une formule dans Excel ?',
    options: ['=', '#', '$', '&'],
    correctIndex: 0,
    explanation: 'Le signe égal (=) indique à Excel qu’il doit calculer la cellule.',
  },
  {
    id: 'xl-1a-2',
    category: 'excel',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Comment appelle-t-on l’intersection d’une colonne (C) et d’une ligne (5) ?',
    options: ['La case 5C', 'La cellule C5', 'La feuille C5', 'Le tableau 5'],
    correctIndex: 1,
    explanation: 'Une référence s’écrit toujours lettre de colonne puis numéro de ligne : C5.',
  },
  {
    id: 'xl-2a-1',
    category: 'excel',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Quelle formule calcule la moyenne des cellules B2 à B10 ?',
    options: ['=SOMME(B2:B10)', '=MOYENNE(B2:B10)', '=MAX(B2:B10)', '=NB(B2:B10)'],
    correctIndex: 1,
    explanation: 'MOYENNE additionne la plage B2:B10 puis divise par le nombre de valeurs numériques.',
  },
  {
    id: 'xl-2a-2',
    category: 'excel',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Que signifie la notation B2:B6 dans une formule Excel ?',
    options: [
      'Uniquement B2 et B6',
      'La plage continue de B2 jusqu’à B6',
      'B2 divisé par B6',
      'Une erreur de syntaxe',
    ],
    correctIndex: 1,
    explanation: 'Les deux-points (:) désignent toutes les cellules comprises entre B2 et B6.',
  },
  {
    id: 'xl-3a-1',
    category: 'excel',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Quelle formule affiche « Admis » si la note en D2 est ≥ 10, sinon « Rattrapage » ?',
    options: [
      '=SI(D2>=10;"Admis";"Rattrapage")',
      '=SOMME(D2>=10;"Admis")',
      '=MOYENNE(D2;"Admis")',
      '=MAX(D2>=10;"Rattrapage")',
    ],
    correctIndex: 0,
    explanation: 'La fonction SI évalue un test logique puis choisit entre la valeur vraie et la valeur fausse.',
  },
  {
    id: 'xl-3a-2',
    category: 'excel',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'À quoi sert la référence absolue $B$1 lorsqu’on recopie une formule ?',
    options: [
      'À verrouiller la cellule B1 pour qu’elle ne change pas',
      'À effacer le contenu de B1',
      'À formater B1 en monnaie',
      'À masquer la ligne 1',
    ],
    correctIndex: 0,
    explanation: 'Le symbole $ fige la colonne et la ligne lors d’un copier-coller ou glisser-déposer.',
  },

  // 6. Robotique (1APIC, 2APIC, 3APIC)
  {
    id: 'rob-1a-1',
    category: 'robotique',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'À quoi sert un capteur sur un robot éducatif ?',
    options: [
      'À mesurer son environnement (distance, lumière, obstacle)',
      'À décorer uniquement la coque',
      'À imprimer une feuille',
      'À remplacer la batterie',
    ],
    correctIndex: 0,
    explanation: 'Les capteurs transforment une grandeur physique en signal exploitable par le robot.',
  },
  {
    id: 'rob-1a-2',
    category: 'robotique',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Lequel de ces éléments est un actionneur d’un robot ?',
    options: ['Un moteur électrique', 'Une pile AAA', 'Un capteur de lumière', 'Un bouton poussoir'],
    correctIndex: 0,
    explanation: 'Un actionneur exécute une action réelle (tourner une roue, allumer une LED, émettre un son).',
  },
  {
    id: 'rob-2a-1',
    category: 'robotique',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Quel capteur utilise un robot suiveur de ligne noire sur fond blanc ?',
    options: ['Un capteur infrarouge', 'Un thermomètre', 'Un microphone', 'Un baromètre'],
    correctIndex: 0,
    explanation: 'Le capteur infrarouge détecte la différence de réflexion entre une surface claire et sombre.',
  },
  {
    id: 'rob-2a-2',
    category: 'robotique',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Quelle carte joue souvent le rôle de « cerveau » programmable dans un robot scolaire ?',
    options: ['Une carte microcontrôleur (Arduino / micro:bit)', 'Une carte mémoire SD', 'Une carte audio', 'Une clé Bluetooth'],
    correctIndex: 0,
    explanation: 'Le microcontrôleur lit les capteurs, exécute le programme et commande les actionneurs.',
  },
  {
    id: 'rob-3a-1',
    category: 'robotique',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Comment un capteur à ultrasons calcule-t-il la distance d’un obstacle ?',
    options: [
      'En mesurant le temps d’aller-retour d’une onde sonore',
      'En pesant l’obstacle',
      'En prenant une photographie en couleur',
      'En chauffant l’air devant le robot',
    ],
    correctIndex: 0,
    explanation: 'On utilise la vitesse du son et le temps entre l’émission et la réception de l’écho.',
  },
  {
    id: 'rob-3a-2',
    category: 'robotique',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Que permet la boucle « lire capteur → décider → commander moteurs » en robotique ?',
    options: [
      'Un comportement autonome adapté à l’environnement',
      'Une extinction définitive du robot',
      'Une impression papier automatique',
      'Une copie de fichier Excel',
    ],
    correctIndex: 0,
    explanation: 'Cette boucle de rétroaction permet au robot de réagir en temps réel aux obstacles.',
  },

  // 7. Cybersécurité (1APIC, 2APIC, 3APIC)
  {
    id: 'cyb-1a-1',
    category: 'cybersecurite',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Quel mot de passe est le plus solide parmi ces choix ?',
    options: ['123456', 'azerty', 'M0t!P@sse-Coll3ge', 'prenom2026'],
    correctIndex: 2,
    explanation: 'Un mot de passe fort mélange majuscules, minuscules, chiffres, symboles et reste long.',
  },
  {
    id: 'cyb-1a-2',
    category: 'cybersecurite',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Que faire si un inconnu te demande ton mot de passe par message ?',
    options: [
      'Ne jamais le donner et prévenir un adulte / professeur',
      'Le donner s’il dit être gentil',
      'L’envoyer sur un groupe public',
      'Enregistrer son numéro dans la bio',
    ],
    correctIndex: 0,
    explanation: 'Ton mot de passe est strictement personnel et ne doit jamais être partagé.',
  },
  {
    id: 'cyb-2a-1',
    category: 'cybersecurite',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Qu’est-ce que l’hameçonnage (phishing) ?',
    options: [
      'Un faux message qui tente de voler des informations personnelles',
      'Un jeu de pêche en ligne',
      'Un antivirus officiel',
      'Une mise à jour de navigateur',
    ],
    correctIndex: 0,
    explanation: 'Le phishing imite un site ou un service connu pour soutirer identifiants ou mots de passe.',
  },
  {
    id: 'cyb-2a-2',
    category: 'cybersecurite',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Pourquoi faut-il installer les mises à jour de son appareil ?',
    options: [
      'Pour corriger des failles de sécurité',
      'Pour supprimer ses documents scolaires',
      'Pour ralentir volontairement l’écran',
      'Uniquement pour changer le fond d’écran',
    ],
    correctIndex: 0,
    explanation: 'Les mises à jour ferment les vulnérabilités exploitées par les logiciels malveillants.',
  },
  {
    id: 'cyb-3a-1',
    category: 'cybersecurite',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Quel est l’avantage de la double authentification (2FA) ?',
    options: [
      'Ajouter une deuxième preuve (code temporaire) en plus du mot de passe',
      'Utiliser le même mot de passe partout',
      'Rendre son compte visible par tout le monde',
      'Désactiver la sécurité Wi-Fi',
    ],
    correctIndex: 0,
    explanation: 'Même si un mot de passe fuite, le compte reste bloqué sans le second facteur.',
  },
  {
    id: 'cyb-3a-2',
    category: 'cybersecurite',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Quel réflexe adopter sur un réseau Wi-Fi public non sécurisé ?',
    options: [
      'Éviter d’y saisir ses mots de passe ou données sensibles',
      'Envoyer son code d’accès en message clair',
      'Désactiver le pare-feu de l’appareil',
      'Ouvrir toutes les pièces jointes inconnues',
    ],
    correctIndex: 0,
    explanation: 'Un réseau ouvert peut être intercepté : privilégie les sites HTTPS et limite les actions sensibles.',
  },

  // 8. Logique et algorithmes (1APIC, 2APIC, 3APIC)
  {
    id: 'log-1a-1',
    category: 'logique',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Complète la suite logique : 2, 4, 6, 8, …',
    options: ['9', '10', '11', '12'],
    correctIndex: 1,
    explanation: 'On ajoute +2 à chaque étape : 8 + 2 = 10.',
  },
  {
    id: 'log-1a-2',
    category: 'logique',
    level: '1APIC',
    difficulty: 'Facile',
    question: 'Qu’est-ce qu’un algorithme ?',
    options: [
      'Une suite finie d’étapes ordonnées pour résoudre un problème',
      'Un câble reliant l’écran à l’unité centrale',
      'Un logiciel de dessin uniquement',
      'Une photo haute résolution',
    ],
    correctIndex: 0,
    explanation: 'Un algorithme décrit précisément l’ordre des actions à effectuer.',
  },
  {
    id: 'log-2a-1',
    category: 'logique',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'En binaire, à quel nombre décimal correspond 101 ?',
    options: ['3', '5', '6', '7'],
    correctIndex: 1,
    explanation: '1×4 + 0×2 + 1×1 = 5.',
  },
  {
    id: 'log-2a-2',
    category: 'logique',
    level: '2APIC',
    difficulty: 'Moyen',
    question: 'Si x = 5, puis x = x + 3, puis x = x * 2, quelle est la valeur finale de x ?',
    options: ['11', '16', '13', '26'],
    correctIndex: 1,
    explanation: '5 + 3 = 8, puis 8 × 2 = 16.',
  },
  {
    id: 'log-3a-1',
    category: 'logique',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'En logique booléenne, quand l’expression (A ET B) est-elle vraie ?',
    options: [
      'Uniquement quand A et B sont toutes les deux vraies',
      'Dès qu’une seule est fausse',
      'Même si A et B sont fausses',
      'Seulement quand A est fausse',
    ],
    correctIndex: 0,
    explanation: 'L’opérateur ET exige que chaque condition soit satisfaite en même temps.',
  },
  {
    id: 'log-3a-2',
    category: 'logique',
    level: '3APIC',
    difficulty: 'Défi',
    question: 'Pour trouver un prénom dans une liste triée de 16 noms, combien d’essais au maximum demande la recherche dichotomique ?',
    options: ['16 essais', '4 essais', '12 essais', '15 essais'],
    correctIndex: 1,
    explanation: 'En coupant la liste par 2 à chaque étape (16 → 8 → 4 → 2 → 1), 4 comparaisons suffisent.',
  },
];

export function filterChallengesByCategoryAndLevel(input: {
  category: GameCategoryId | 'all';
  level: NiveauClasse;
}): GameChallengeQuestion[] {
  return GAME_CHALLENGES.filter((item) => {
    const matchLevel = item.level === input.level;
    const matchCategory = input.category === 'all' || item.category === input.category;
    return matchLevel && matchCategory;
  });
}

export function getCategoryById(id: GameCategoryId): GameCategoryDefinition {
  return GAME_CATEGORIES.find((cat) => cat.id === id) ?? GAME_CATEGORIES[0];
}

export interface GamesSessionScoreSummary {
  answeredCount: number;
  correctCount: number;
  totalQuestions: number;
  accuracyPercent: number;
}

export function computeGamesSessionSummary(
  answers: Record<string, number>,
  questions: GameChallengeQuestion[] = GAME_CHALLENGES
): GamesSessionScoreSummary {
  const totalQuestions = questions.length;
  let answeredCount = 0;
  let correctCount = 0;
  for (const q of questions) {
    if (Object.prototype.hasOwnProperty.call(answers, q.id)) {
      answeredCount += 1;
      if (answers[q.id] === q.correctIndex) {
        correctCount += 1;
      }
    }
  }
  const accuracyPercent =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  return {
    answeredCount,
    correctCount,
    totalQuestions,
    accuracyPercent,
  };
}
