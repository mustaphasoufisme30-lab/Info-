import type { PythonChapter, PythonPresetExample } from '../utils/formationLogic';

export const INITIAL_PYTHON_CODE = `# Mon premier programme Python
print("Bienvenue dans la formation Python")
print("Apprenons à programmer !")`;

export const PYTHON_COURSE_OBJECTIVES: string[] = [
  'Comprendre la logique algorithmique et écrire tes premiers programmes en Python dès zéro.',
  'Maîtriser les variables, types de données, calculs mathématiques, entrées input() et affichages f-strings.',
  'Prendre des décisions avec les conditions (if / elif / else) et automatiser des répétitions avec for et while.',
  'Manipuler les chaînes de caractères, listes, tuples, dictionnaires et fichiers texte.',
  'Structurer tes programmes avec des fonctions réutilisables (def), importer des modules et gérer les erreurs (try/except).',
  'Réaliser de vrais mini-projets (calculatrice, jeu de devinettes, gestion des notes) directement dans le navigateur.',
];

export const PYTHON_PRESET_EXAMPLES: PythonPresetExample[] = [
  {
    id: 'preset-hello',
    number: 1,
    title: 'Exemple 1 : Afficher un message',
    description: 'Utilise print() pour afficher plusieurs messages à l’écran.',
    code: `print("Bienvenue dans la formation Python")
print("Apprenons à programmer !")`,
    expectedOutput: `Bienvenue dans la formation Python
Apprenons à programmer !`,
  },
  {
    id: 'preset-moyenne',
    number: 2,
    title: 'Exemple 2 : Calculer une moyenne',
    description: 'Calcule automatiquement la moyenne de 3 notes avec des parenthèses.',
    code: `note1 = 15
note2 = 12
note3 = 18

moyenne = (note1 + note2 + note3) / 3

print("La moyenne est :", moyenne)`,
    expectedOutput: 'La moyenne est : 15.0',
  },
  {
    id: 'preset-minmax',
    number: 3,
    title: 'Exemple 3 : Maximum et minimum',
    description: 'Trouve le plus grand et le plus petit nombre grâce à max() et min().',
    code: `a = 12
b = 25
c = 8

maximum = max(a, b, c)
minimum = min(a, b, c)

print("Maximum :", maximum)
print("Minimum :", minimum)`,
    expectedOutput: `Maximum : 25
Minimum : 8`,
  },
  {
    id: 'preset-condition',
    number: 4,
    title: 'Exemple 4 : Condition if / else',
    description: 'Affiche Admis ou Non admis selon la note de l’élève.',
    code: `note = 14

if note >= 10:
    print("Admis")
else:
    print("Non admis")`,
    expectedOutput: 'Admis',
  },
  {
    id: 'preset-boucle',
    number: 5,
    title: 'Exemple 5 : Boucle for',
    description: 'Affiche les nombres de 1 à 10 grâce à range(1, 11).',
    code: `for i in range(1, 11):
    print(i)`,
    expectedOutput: `1
2
...
10`,
  },
];

export const PYTHON_CHAPTERS: PythonChapter[] = [
  {
    id: 'py-chap-1',
    number: 1,
    title: 'Introduction à Python',
    durationMin: 20,
    topics: [
      "Qu'est-ce que Python ?",
      'Pourquoi apprendre Python ?',
      "Domaines d'utilisation",
      'Installation de Python',
      'Environnement de programmation',
      'Hello World !',
    ],
    objectives: [
      'Comprendre ce qu’est le langage Python et à quoi il sert dans le monde réel.',
      'Découvrir comment installer Python ou utiliser directement un environnement en ligne.',
      'Écrire et exécuter son tout premier programme : Hello World !',
    ],
    summary:
      'Découvre Python, le langage de programmation clair et moderne utilisé à l’école, en science, en intelligence artificielle et dans le Web.',
    explanation: [
      'Python est un langage de programmation créé en 1991 par Guido van Rossum. Sa grande force est sa syntaxe très lisible, proche de l’anglais courant, ce qui en fait le meilleur langage pour débuter la programmation.',
      'Pourquoi apprendre Python ? Parce qu’avec très peu de lignes de code, on peut créer des calculs automatiques, des jeux, des sites Web, analyser des données ou programmer des robots et de l’intelligence artificielle.',
      'Sur un ordinateur personnel, on installe Python depuis python.org puis on utilise un éditeur comme IDLE, VS Code ou Thonny. Ici sur Informatique Collège, tu disposes directement d’un véritable simulateur Python intégré dans ton navigateur, sans rien installer !',
    ],
    codeExample: `# Premier programme Python
print("Hello World !")
print("Bienvenue dans l'informatique au collège !")`,
    lineByLine: [
      {
        codeLine: '# Premier programme Python',
        meaning: 'Ligne de commentaire ignorée par Python : elle sert à documenter ton code.',
      },
      {
        codeLine: 'print("Hello World !")',
        meaning: 'La fonction print() affiche le texte entre guillemets dans la console.',
      },
      {
        codeLine: 'print("Bienvenue dans l\'informatique au collège !")',
        meaning: 'Affiche une deuxième ligne de bienvenue juste en dessous.',
      },
    ],
    expectedOutput: `Hello World !
Bienvenue dans l'informatique au collège !`,
    illustrationTitle: 'Les repères clés du programmeur débutant',
    illustrationItems: [
      { symbol: 'print("...")', role: 'Affiche un message à l’écran dans la console.' },
      { symbol: '# commentaire', role: 'Note explicative pour l’humain, ignorée par Python.' },
      { symbol: '.py', role: 'Extension officielle d’un fichier programme Python.' },
      { symbol: 'IDE / Simulateur', role: 'Espace combinant l’éditeur de code et la console de résultat.' },
    ],
    tip: 'Lis toujours tes programmes de haut en bas : Python exécute chaque instruction ligne après ligne, dans l’ordre.',
    mistakeToAvoid:
      'Oublier les guillemets autour d’un texte dans print(Hello) provoque une erreur NameError car Python croit que Hello est une variable.',
    correctedExercises: [
      {
        title: 'Exercice 1.1 : Carte d’accueil du club informatique',
        instructions:
          'Écris un programme qui affiche exactement deux lignes : « Bonjour Python ! » puis « Je suis prêt à coder. ».',
        starterCode: `print("...")`,
        solutionCode: `print("Bonjour Python !")
print("Je suis prêt à coder.")`,
        expectedOutput: `Bonjour Python !
Je suis prêt à coder.`,
        explanation:
          'Chaque appel à print() affiche son texte puis passe automatiquement à la ligne suivante.',
      },
    ],
    quiz: [
      {
        id: 'py-q1-1',
        question: 'Quelle fonction Python permet d’afficher un message à l’écran ?',
        options: ['echo()', 'print()', 'show()', 'display()'],
        correctIndex: 1,
        explanation: 'En Python, la fonction print() affiche du texte ou des valeurs dans la console.',
      },
      {
        id: 'py-q1-2',
        question: 'Quel symbole permet d’écrire un commentaire ignoré par Python ?',
        options: ['//', '/*', '#', '--'],
        correctIndex: 2,
        explanation: 'Tout ce qui suit le symbole # sur une ligne est un commentaire Python.',
      },
      {
        id: 'py-q1-3',
        question: 'Quelle est l’extension d’un fichier source Python ?',
        options: ['.pt', '.py', '.html', '.exe'],
        correctIndex: 1,
        explanation: 'Les scripts Python portent l’extension .py (exemple : calcul.py).',
      },
    ],
  },
  {
    id: 'py-chap-2',
    number: 2,
    title: 'Les variables et les types de données',
    durationMin: 25,
    topics: [
      'Déclaration',
      'int',
      'float',
      'str',
      'bool',
      'type()',
      'Règles de nommage',
    ],
    objectives: [
      'Créer une variable avec le signe = pour mémoriser une information.',
      'Distinguer les 4 types fondamentaux : int, float, str et bool.',
      'Respecter les règles de nommage et inspecter un type avec type().',
    ],
    summary:
      'Une variable est une boîte étiquetée en mémoire pour stocker un nombre, un texte ou un état vrai/faux.',
    explanation: [
      'Pour créer une variable en Python, on écrit simplement : nom_variable = valeur. Par exemple : age = 13. Python devine automatiquement le type de la donnée.',
      'Les 4 types principaux sont : int (entier comme 15 ou -3), float (nombre décimal avec un point comme 14.5), str (chaîne de caractères entre guillemets comme "Aya") et bool (booléen valant True ou False).',
      'Règles de nommage : un nom de variable contient des lettres, des chiffres et le tiret bas _, ne doit jamais commencer par un chiffre, ne contient pas d’espace et respecte la casse (age et Age sont deux variables différentes). La fonction type(x) indique le type d’une variable.',
    ],
    codeExample: `prenom = "Salma"
age = 13
moyenne = 16.5
est_inscrite = True

print(prenom, type(prenom))
print(age, type(age))
print(moyenne, type(moyenne))
print(est_inscrite, type(est_inscrite))`,
    lineByLine: [
      { codeLine: 'prenom = "Salma"', meaning: 'Crée une variable texte de type str.' },
      { codeLine: 'age = 13', meaning: 'Crée une variable entière de type int.' },
      { codeLine: 'moyenne = 16.5', meaning: 'Crée une variable décimale de type float (avec un point).' },
      { codeLine: 'est_inscrite = True', meaning: 'Crée un booléen de type bool (True avec T majuscule).' },
      { codeLine: 'print(prenom, type(prenom))', meaning: 'Affiche la valeur et son type <class \'str\'>.' },
    ],
    expectedOutput: `Salma <class 'str'>
13 <class 'int'>
16.5 <class 'float'>
True <class 'bool'>`,
    illustrationTitle: 'Les 4 types essentiels en Python',
    illustrationItems: [
      { symbol: 'int (ex : 14)', role: 'Nombre entier positif, négatif ou nul.' },
      { symbol: 'float (ex : 14.75)', role: 'Nombre à virgule (on utilise un point en Python).' },
      { symbol: 'str (ex : "Collège")', role: 'Chaîne de caractères placée entre guillemets.' },
      { symbol: 'bool (True / False)', role: 'Valeur logique Vrai ou Faux (majuscule obligatoire).' },
    ],
    tip: 'Utilise le style snake_case (mots séparés par _, ex : note_maths) pour nommer clairement tes variables.',
    mistakeToAvoid:
      'Écrire une virgule à la place d’un point dans un nombre décimal (moyenne = 14,5 crée un tuple au lieu d’un float !). Toujours utiliser le point : 14.5.',
    correctedExercises: [
      {
        title: 'Exercice 2.1 : Fiche élève avec 4 types',
        instructions:
          'Déclare une variable classe (str), niveau (int), note (float) et present (bool), puis affiche-les avec print().',
        starterCode: `classe = "2APIC"
# Complète niveau, note et present`,
        solutionCode: `classe = "2APIC"
niveau = 2
note = 17.5
present = True
print(classe, niveau, note, present)`,
        expectedOutput: '2APIC 2 17.5 True',
        explanation: 'Chaque variable reçoit une valeur du type adapté sans avoir à déclarer le type manuellement.',
      },
    ],
    quiz: [
      {
        id: 'py-q2-1',
        question: 'Quel est le type de la valeur "15" (entre guillemets) en Python ?',
        options: ['int', 'float', 'str', 'bool'],
        correctIndex: 2,
        explanation: 'Tout ce qui est placé entre guillemets est une chaîne de caractères (str), même des chiffres.',
      },
      {
        id: 'py-q2-2',
        question: 'Lequel de ces noms de variables est valide en Python ?',
        options: ['2note', 'note eleve', 'note_eleve', 'class'],
        correctIndex: 2,
        explanation: 'Un nom valide ne commence pas par un chiffre, n’a pas d’espace et n’est pas un mot réservé.',
      },
      {
        id: 'py-q2-3',
        question: 'Comment écrire correctement un booléen vrai en Python ?',
        options: ['true', 'TRUE', 'True', 'Vrai'],
        correctIndex: 2,
        explanation: 'En Python, les booléens s’écrivent exactement True et False avec une majuscule initiale.',
      },
    ],
  },
  {
    id: 'py-chap-3',
    number: 3,
    title: 'Les opérations et les calculs',
    durationMin: 25,
    topics: [
      '+',
      '-',
      '*',
      '/',
      '//',
      '%',
      '**',
      'Priorité des opérations',
    ],
    objectives: [
      'Effectuer les opérations arithmétiques courantes (+, -, *, /).',
      'Utiliser la division entière //, le reste modulo % et la puissance **.',
      'Appliquer les règles de priorité des opérations avec des parenthèses.',
    ],
    summary:
      'Python fonctionne comme une calculatrice scientifique très rapide capable de manipuler des entiers, restes et puissances.',
    explanation: [
      'Les opérateurs de base sont : + (addition), - (soustraction), * (multiplication) et / (division qui renvoie toujours un float, par exemple 10 / 2 donne 5.0).',
      'Python propose aussi trois opérateurs très utiles en algorithmique : // (division entière : 17 // 5 vaut 3), % (modulo, c’est-à-dire le reste de la division entière : 17 % 5 vaut 2, très utile pour tester la parité avec n % 2 == 0) et ** (puissance : 2 ** 3 vaut 8).',
      'Priorité : Python calcule d’abord les parenthèses (), puis les puissances **, puis *, /, //, % de gauche à droite, et enfin + et -. Pour calculer une moyenne, les parenthèses autour de la somme sont indispensables !',
    ],
    codeExample: `a = 17
b = 5

print("Addition :", a + b)
print("Soustraction :", a - b)
print("Multiplication :", a * b)
print("Division :", a / b)
print("Division entière :", a // b)
print("Modulo (reste) :", a % b)
print("Puissance 2**4 :", 2 ** 4)
print("Moyenne :", (14 + 16 + 18) / 3)`,
    lineByLine: [
      { codeLine: 'print("Division :", a / b)', meaning: '17 / 5 donne le nombre décimal 3.4.' },
      { codeLine: 'print("Division entière :", a // b)', meaning: '17 // 5 donne le quotient entier 3.' },
      { codeLine: 'print("Modulo (reste) :", a % b)', meaning: '17 % 5 donne le reste 2 (car 17 = 5 * 3 + 2).' },
      { codeLine: 'print("Puissance 2**4 :", 2 ** 4)', meaning: 'Calcule 2 exposant 4, soit 16.' },
      { codeLine: 'print("Moyenne :", (14 + 16 + 18) / 3)', meaning: 'Les parenthèses additionnent d’abord les 3 notes avant de diviser par 3.' },
    ],
    expectedOutput: `Addition : 22
Soustraction : 12
Multiplication : 85
Division : 3.4
Division entière : 3
Modulo (reste) : 2
Puissance 2**4 : 16
Moyenne : 16.0`,
    illustrationTitle: 'Mémo des 7 opérateurs mathématiques',
    illustrationItems: [
      { symbol: '+  -  *  /', role: 'Quatre opérations classiques (/ donne un float).' },
      { symbol: '//', role: 'Quotient entier : 10 // 3 vaut 3.' },
      { symbol: '%', role: 'Reste modulo : 10 % 3 vaut 1 (pair si n % 2 == 0).' },
      { symbol: '**', role: 'Puissance : 3 ** 2 vaut 9.' },
    ],
    tip: 'Pour savoir si un nombre n est pair, teste toujours n % 2 == 0 : si le reste de la division par 2 vaut 0, il est pair.',
    mistakeToAvoid:
      'Écrire moyenne = 14 + 16 + 18 / 3 sans parenthèses : Python diviserait seulement 18 par 3 (18/3 = 6) et trouverait 36 au lieu de 16 !',
    correctedExercises: [
      {
        title: 'Exercice 3.1 : Partage de bonbons',
        instructions:
          'Avec 29 bonbons à partager équitablement entre 4 élèves, affiche le nombre par élève (//) et le reste (%).',
        starterCode: `bonbons = 29
eleves = 4
# Calcule par_eleve et reste`,
        solutionCode: `bonbons = 29
eleves = 4
par_eleve = bonbons // eleves
reste = bonbons % eleves
print("Par élève :", par_eleve)
print("Reste :", reste)`,
        expectedOutput: `Par élève : 7
Reste : 1`,
        explanation: '29 = 4 * 7 + 1 : chaque élève reçoit 7 bonbons et il en reste 1.',
      },
    ],
    quiz: [
      {
        id: 'py-q3-1',
        question: 'Que vaut l’expression 15 // 4 en Python ?',
        options: ['3.75', '3', '4', '1'],
        correctIndex: 1,
        explanation: 'L’opérateur // réalise la division entière : 4 rentre 3 fois dans 15.',
      },
      {
        id: 'py-q3-2',
        question: 'Que vaut 15 % 4 ?',
        options: ['3', '0.75', '4', '1'],
        correctIndex: 0,
        explanation: '15 = 4 * 3 + 3, donc le reste (modulo %) est égal à 3.',
      },
      {
        id: 'py-q3-3',
        question: 'Que donne 2 + 3 * 4 en Python ?',
        options: ['20', '14', '24', '9'],
        correctIndex: 1,
        explanation: 'La multiplication est prioritaire sur l’addition : 3 * 4 = 12, puis 2 + 12 = 14.',
      },
    ],
  },
  {
    id: 'py-chap-4',
    number: 4,
    title: "Les instructions d'affichage et de saisie",
    durationMin: 25,
    topics: ['print()', 'input()', 'int() / float() / str()', 'f-strings'],
    objectives: [
      'Dialoguer avec l’utilisateur grâce à input().',
      'Convertir une saisie texte en nombre avec int() ou float().',
      'Formater des phrases élégantes avec les f-strings (f"...").',
    ],
    summary:
      'Rends tes programmes interactifs en posant des questions à l’utilisateur et en affichant des réponses personnalisées.',
    explanation: [
      'La fonction input("Question : ") met le programme en pause, affiche la question dans la console et renvoie ce que l’utilisateur tape sous forme de chaîne de caractères (str).',
      'Attention : même si l’utilisateur tape 15, input() renvoie le texte "15". Pour faire des calculs, il faut donc convertir avec int(input(...)) pour un entier ou float(input(...)) pour un nombre décimal. Inversement, str(nombre) convertit un nombre en texte.',
      'Pour afficher proprement des variables dans une phrase, utilise une f-string en plaçant f devant les guillemets et les variables entre accolades : print(f"Bonjour {prenom}, tu as {age} ans !").',
    ],
    codeExample: `prenom = input("Quel est ton prénom ? ")
annee_naissance = int(input("En quelle année es-tu né(e) ? "))
age = 2026 - annee_naissance

print(f"Bonjour {prenom} ! Tu as environ {age} ans.")`,
    lineByLine: [
      { codeLine: 'prenom = input("Quel est ton prénom ? ")', meaning: 'Demande le prénom et le stocke dans la variable str prenom.' },
      { codeLine: 'annee_naissance = int(input("En quelle année es-tu né(e) ? "))', meaning: 'Lit le texte tapé puis le convertit en entier int.' },
      { codeLine: 'age = 2026 - annee_naissance', meaning: 'Calcule l’âge approximatif avec une soustraction.' },
      { codeLine: 'print(f"Bonjour {prenom} ! Tu as environ {age} ans.")', meaning: 'Insère directement les variables dans la f-string.' },
    ],
    expectedOutput: `Quel est ton prénom ? Yassine
En quelle année es-tu né(e) ? 2012
Bonjour Yassine ! Tu as environ 14 ans.`,
    illustrationTitle: 'Conversions & affichage formaté',
    illustrationItems: [
      { symbol: 'input("...")', role: 'Retourne toujours du texte (type str).' },
      { symbol: 'int(texte)', role: 'Convertit un texte entier en nombre int.' },
      { symbol: 'float(texte)', role: 'Convertit un texte décimal en nombre float.' },
      { symbol: 'f"Score : {s}/20"', role: 'f-string : remplace {s} par la valeur de la variable.' },
    ],
    tip: 'Les f-strings permettent même de formater les décimales : f"{moyenne:.2f}" affiche exactement 2 chiffres après la virgule.',
    mistakeToAvoid:
      'Oublier int() autour de input() puis faire age + 1 déclenche une TypeError, car on ne peut pas additionner du texte et un entier.',
    correctedExercises: [
      {
        title: 'Exercice 4.1 : Calculatrice d’aire interactive',
        instructions:
          'Demande la longueur et la largeur d’un rectangle avec float(input(...)) puis affiche son aire avec une f-string.',
        starterCode: `longueur = float(input("Longueur : "))
# Complète largeur et aire`,
        solutionCode: `longueur = float(input("Longueur : "))
largeur = float(input("Largeur : "))
aire = longueur * largeur
print(f"L'aire du rectangle est {aire}")`,
        expectedOutput: `Longueur : 6
Largeur : 4
L'aire du rectangle est 24.0`,
        explanation: 'float() convertit les saisies pour autoriser aussi les dimensions décimales.',
      },
    ],
    quiz: [
      {
        id: 'py-q4-1',
        question: 'Quel est le type retourné par la fonction input() ?',
        options: ['int', 'float', 'str', 'bool'],
        correctIndex: 2,
        explanation: 'input() retourne toujours une chaîne de caractères (str), même si l’utilisateur tape des chiffres.',
      },
      {
        id: 'py-q4-2',
        question: 'Comment convertir la saisie input() en nombre entier ?',
        options: ['str(input())', 'int(input())', 'num(input())', 'bool(input())'],
        correctIndex: 1,
        explanation: 'On imbrique int(input()) pour transformer directement la saisie en entier.',
      },
      {
        id: 'py-q4-3',
        question: 'Quelle syntaxe affiche correctement la variable score dans une f-string ?',
        options: ['"Score : {score}"', 'f"Score : {score}"', 'f"Score : [score]"', 'print(f, score)'],
        correctIndex: 1,
        explanation: 'Une f-string commence par la lettre f juste avant le guillemet ouvrant et utilise {variable}.',
      },
    ],
  },
  {
    id: 'py-chap-5',
    number: 5,
    title: 'Les conditions',
    durationMin: 30,
    topics: ['Comparaisons', 'and / or / not', 'if', 'elif', 'else', 'Conditions imbriquées'],
    objectives: [
      'Comparer des valeurs avec ==, !=, <, <=, >, >=.',
      'Combiner plusieurs conditions avec and, or et not.',
      'Écrire des structures if / elif / else avec une indentation correcte.',
    ],
    summary:
      'Les conditions permettent au programme de choisir quel bloc d’instructions exécuter selon une situation donnée.',
    explanation: [
      'Les opérateurs de comparaison produisent un booléen (True ou False) : == (égal à), != (différent de), < (inférieur), <= (inférieur ou égal), > (supérieur), >= (supérieur ou égal). Attention : = affecte une variable, tandis que == compare deux valeurs !',
      'On utilise if condition:, suivi d’un bloc décalé de 4 espaces (indentation). On peut ajouter elif (sinon si) pour tester d’autres cas, et else: (sinon) pour le cas par défaut. On peut aussi combiner avec and (les deux vraies), or (au moins une vraie) et not (inverse).',
      'On peut imbriquer un if à l’intérieur d’un autre if lorsque la deuxième vérification dépend de la première.',
    ],
    codeExample: `note = 15

if note >= 16:
    print("Très bien")
elif note >= 12:
    print("Bien / Assez bien")
elif note >= 10:
    print("Admis")
else:
    print("Non admis")`,
    lineByLine: [
      { codeLine: 'if note >= 16:', meaning: 'Vérifie d’abord si la note est supérieure ou égale à 16.' },
      { codeLine: 'elif note >= 12:', meaning: 'Sinon, si la note vaut au moins 12, exécute ce bloc.' },
      { codeLine: 'elif note >= 10:', meaning: 'Sinon, si la note vaut au moins 10, affiche Admis.' },
      { codeLine: 'else:', meaning: 'Dans tous les autres cas (note < 10), affiche Non admis.' },
    ],
    expectedOutput: 'Bien / Assez bien',
    illustrationTitle: 'Comparaisons & Logique booléenne',
    illustrationItems: [
      { symbol: '==  !=  <  >', role: 'Opérateurs de comparaison (== pour tester l’égalité).' },
      { symbol: 'and / or / not', role: 'Opérateurs logiques pour combiner des tests.' },
      { symbol: 'if / elif / else', role: 'Branchement conditionnel terminé par deux-points « : ».' },
      { symbol: '4 espaces', role: 'Indentation obligatoire pour délimiter le bloc exécuté.' },
    ],
    tip: 'Dans une chaîne if / elif / else sur des seuils (ex : notes), teste toujours du plus grand vers le plus petit (16, puis 12, puis 10).',
    mistakeToAvoid:
      'Oublier les deux-points « : » à la fin de la ligne if, ou écrire = au lieu de == pour tester une égalité.',
    correctedExercises: [
      {
        title: 'Exercice 5.1 : Tarif cinéma selon l’âge',
        instructions:
          'Si age < 12 affiche « Tarif enfant », sinon si age <= 18 affiche « Tarif jeune », sinon affiche « Tarif adulte ».',
        starterCode: `age = 15
# Écris la condition if / elif / else`,
        solutionCode: `age = 15
if age < 12:
    print("Tarif enfant")
elif age <= 18:
    print("Tarif jeune")
else:
    print("Tarif adulte")`,
        expectedOutput: 'Tarif jeune',
        explanation: 'Comme 15 n’est pas < 12 mais est <= 18, Python entre dans la branche elif.',
      },
    ],
    quiz: [
      {
        id: 'py-q5-1',
        question: 'Quel opérateur vérifie si deux valeurs sont égales en Python ?',
        options: ['=', '==', '===', 'is equal'],
        correctIndex: 1,
        explanation: '= sert à stocker une valeur dans une variable ; == sert à comparer deux valeurs.',
      },
      {
        id: 'py-q5-2',
        question: 'Que signifie l’opérateur logique « and » ?',
        options: [
          'Une seule condition doit être vraie',
          'Les deux conditions doivent être vraies en même temps',
          'Aucune condition n’est vraie',
          'Inverse le résultat',
        ],
        correctIndex: 1,
        explanation: 'A and B vaut True uniquement si A est True ET B est True.',
      },
      {
        id: 'py-q5-3',
        question: 'Que faut-il toujours placer à la fin d’une ligne if, elif ou else ?',
        options: ['Un point-virgule ;', 'Deux-points :', 'Une accolade {', 'Une flèche ->'],
        correctIndex: 1,
        explanation: 'Les deux-points : annoncent le début d’un bloc indenté en Python.',
      },
    ],
  },
  {
    id: 'py-chap-6',
    number: 6,
    title: 'Les boucles',
    durationMin: 30,
    topics: ['Boucle for', 'range()', 'Boucle while', 'break & continue', 'Boucles imbriquées'],
    objectives: [
      'Répéter un traitement un nombre connu de fois avec for et range().',
      'Répéter tant qu’une condition reste vraie avec while.',
      'Contrôler une boucle avec break et continue et éviter les boucles infinies.',
    ],
    summary:
      'Les boucles évitent de réécrire dix fois le même code en automatisant les répétitions.',
    explanation: [
      'La boucle for parcourt une séquence : for i in range(1, 6): répète le bloc pour i = 1, 2, 3, 4, 5 (attention : la borne de fin 6 est exclue !). range(5) parcourt 0, 1, 2, 3, 4.',
      'La boucle while condition: répète tant que la condition est vraie. Il faut toujours faire évoluer la variable de test dans la boucle (ex : compteur = compteur + 1) pour éviter une boucle infinie.',
      'L’instruction break interrompt immédiatement la boucle en cours, tandis que continue passe directement au tour suivant. On peut aussi imbriquer deux boucles for pour afficher des tables ou des grilles.',
    ],
    codeExample: `# Boucle for avec range
for i in range(1, 6):
    print("Tour n°", i)

# Boucle while
compteur = 3
while compteur > 0:
    print("Décollage dans", compteur)
    compteur -= 1
print("Partez !")`,
    lineByLine: [
      { codeLine: 'for i in range(1, 6):', meaning: 'Fait varier i de 1 inclus à 6 exclu (soit 1, 2, 3, 4, 5).' },
      { codeLine: 'while compteur > 0:', meaning: 'Répète tant que compteur est strictement positif.' },
      { codeLine: 'compteur -= 1', meaning: 'Diminue compteur de 1 à chaque tour pour que la boucle se termine.' },
    ],
    expectedOutput: `Tour n° 1
Tour n° 2
Tour n° 3
Tour n° 4
Tour n° 5
Décollage dans 3
Décollage dans 2
Décollage dans 1
Partez !`,
    illustrationTitle: 'for vs while en un coup d’œil',
    illustrationItems: [
      { symbol: 'range(debut, fin)', role: 'Génère les entiers de debut jusqu’à fin - 1.' },
      { symbol: 'for x in ...:', role: 'Idéal quand on connaît le nombre de répétitions.' },
      { symbol: 'while condition:', role: 'Idéal quand on répète jusqu’à un événement.' },
      { symbol: 'break / continue', role: 'Sortir de la boucle / sauter au tour suivant.' },
    ],
    tip: 'Pour afficher les nombres de 1 à N inclus, écris toujours range(1, N + 1).',
    mistakeToAvoid:
      'Oublier d’incrémenter ou décrémenter la variable dans une boucle while provoque une boucle infinie.',
    correctedExercises: [
      {
        title: 'Exercice 6.1 : Somme des nombres de 1 à 5',
        instructions: 'Calcule et affiche la somme 1 + 2 + 3 + 4 + 5 à l’aide d’une boucle for.',
        starterCode: `somme = 0
# Complète la boucle for`,
        solutionCode: `somme = 0
for i in range(1, 6):
    somme += i
print("Somme =", somme)`,
        expectedOutput: 'Somme = 15',
        explanation: 'À chaque tour, i s’ajoute à somme (0 -> 1 -> 3 -> 6 -> 10 -> 15).',
      },
    ],
    quiz: [
      {
        id: 'py-q6-1',
        question: 'Quels nombres génère range(1, 5) ?',
        options: ['1, 2, 3, 4, 5', '1, 2, 3, 4', '0, 1, 2, 3, 4', '0, 1, 2, 3, 4, 5'],
        correctIndex: 1,
        explanation: 'range(debut, fin) inclut debut (1) et s’arrête juste avant fin (5).',
      },
      {
        id: 'py-q6-2',
        question: 'À quoi sert l’instruction break dans une boucle ?',
        options: [
          'Recommencer la boucle à zéro',
          'Arrêter immédiatement la boucle',
          'Mettre le programme en pause',
          'Effacer la console',
        ],
        correctIndex: 1,
        explanation: 'break sort immédiatement de la boucle en cours.',
      },
      {
        id: 'py-q6-3',
        question: 'Quelle boucle utilise-t-on lorsque l’on ne connaît pas à l’avance le nombre d’essais ?',
        options: ['for', 'while', 'def', 'import'],
        correctIndex: 1,
        explanation: 'La boucle while s’exécute tant qu’une condition reste vraie (exemple : jeu de devinettes).',
      },
    ],
  },
  {
    id: 'py-chap-7',
    number: 7,
    title: 'Les chaînes de caractères',
    durationMin: 25,
    topics: ['Concaténation', 'Indices & découpage', 'upper() / lower()', 'replace()', 'find()', 'len()'],
    objectives: [
      'Assembler et mesurer des chaînes de caractères avec + et len().',
      'Extraire un caractère ou une tranche (slicing) par son indice.',
      'Transformer un texte avec upper(), lower(), replace() et find().',
    ],
    summary:
      'Manipule du texte avec précision : majuscules, extraction de lettres, recherche de mots et remplacements.',
    explanation: [
      'En Python, chaque lettre d’une chaîne possède une position appelée indice, en commençant à 0 ! Dans mot = "Python", mot[0] vaut "P", mot[1] vaut "y" et mot[-1] donne le dernier caractère "n".',
      'Le découpage (slicing) mot[debut:fin] extrait une sous-chaîne : mot[0:2] renvoie "Py". La fonction len(mot) donne la longueur totale (6 ici). On peut aussi concaténer deux chaînes avec +.',
      'Les méthodes utiles : .upper() met en MAJUSCULES, .lower() met en minuscules, .replace("a", "b") remplace un texte, et .find("th") retourne l’indice de départ (ou -1 si absent).',
    ],
    codeExample: `phrase = "Bonjour le Collège"

print("Longueur :", len(phrase))
print("Premier caractère :", phrase[0])
print("Mot 1 :", phrase[0:7])
print("Majuscules :", phrase.upper())
print("Minuscules :", phrase.lower())
print("Remplacé :", phrase.replace("Collège", "Python"))
print("Position de 'Collège' :", phrase.find("Collège"))`,
    lineByLine: [
      { codeLine: 'print("Longueur :", len(phrase))', meaning: 'Compte tous les caractères, espaces compris.' },
      { codeLine: 'print("Premier caractère :", phrase[0])', meaning: 'Le premier caractère est toujours à l’indice 0.' },
      { codeLine: 'print("Mot 1 :", phrase[0:7])', meaning: 'Extrait les caractères d’indice 0 à 6 inclus.' },
      { codeLine: 'phrase.replace("Collège", "Python")', meaning: 'Renvoie une nouvelle chaîne en remplaçant Collège par Python.' },
    ],
    expectedOutput: `Longueur : 18
Premier caractère : B
Mot 1 : Bonjour
Majuscules : BONJOUR LE COLLÈGE
Minuscules : bonjour le collège
Remplacé : Bonjour le Python
Position de 'Collège' : 11`,
    illustrationTitle: 'Boîte à outils des chaînes (str)',
    illustrationItems: [
      { symbol: 'len(s)', role: 'Nombre de caractères de s.' },
      { symbol: 's[i] / s[a:b]', role: 'Caractère à l’indice i (dès 0) ou tranche a..b-1.' },
      { symbol: 's.upper() / s.lower()', role: 'Convertit en majuscules ou minuscules.' },
      { symbol: 's.replace() / s.find()', role: 'Remplace un morceau ou cherche sa position.' },
    ],
    tip: 'Les méthodes comme .upper() ou .replace() ne modifient pas la chaîne d’origine : elles renvoient une nouvelle chaîne ! Pense à l’afficher ou la stocker.',
    mistakeToAvoid:
      'Compter les indices à partir de 1 : en Python, le 1er caractère est toujours à l’indice 0.',
    correctedExercises: [
      {
        title: 'Exercice 7.1 : Initiales et longueur d’un prénom',
        instructions: 'Pour prenom = "salma", affiche son nombre de lettres et sa version en majuscules.',
        starterCode: `prenom = "salma"
# Affiche len(prenom) et prenom.upper()`,
        solutionCode: `prenom = "salma"
print(len(prenom))
print(prenom.upper())`,
        expectedOutput: `5
SALMA`,
        explanation: 'len("salma") vaut 5 et .upper() renvoie "SALMA".',
      },
    ],
    quiz: [
      {
        id: 'py-q7-1',
        question: 'Si mot = "Robot", que vaut mot[0] ?',
        options: ['"o"', '"R"', '"Robot"', '0'],
        correctIndex: 1,
        explanation: 'L’indice 0 désigne toujours le premier caractère de la chaîne, soit "R".',
      },
      {
        id: 'py-q7-2',
        question: 'Que renvoie "python".upper() ?',
        options: ['"Python"', '"PYTHON"', '"python"', '6'],
        correctIndex: 1,
        explanation: 'La méthode .upper() transforme toutes les lettres en majuscules.',
      },
      {
        id: 'py-q7-3',
        question: 'Que renvoie "Bonjour".find("z") lorsque la lettre est absente ?',
        options: ['0', 'None', '-1', 'Erreur'],
        correctIndex: 2,
        explanation: '.find() renvoie -1 lorsqu’il ne trouve pas le texte recherché.',
      },
    ],
  },
  {
    id: 'py-chap-8',
    number: 8,
    title: 'Les listes',
    durationMin: 30,
    topics: ['Création', 'Accès & modification', 'append / insert / remove / pop', 'Parcours', 'Tri', 'Recherche'],
    objectives: [
      'Stocker plusieurs valeurs ordonnées dans une liste [...].',
      'Ajouter, insérer, modifier et supprimer des éléments.',
      'Parcourir, trier et rechercher un élément dans une liste.',
    ],
    summary:
      'Une liste regroupe plusieurs éléments (notes, prénoms, scores) dans une seule variable modifiable.',
    explanation: [
      'On crée une liste avec des crochets : notes = [14, 17, 12]. Comme les chaînes, les indices commencent à 0 : notes[0] vaut 14. On peut modifier un élément directement : notes[1] = 18.',
      'Méthodes principales : append(x) ajoute x à la fin, insert(i, x) insère x à la position i, remove(x) supprime la première occurrence de x, et pop() retire et renvoie le dernier élément (ou pop(i) à l’indice i).',
      'Pour parcourir une liste, on écrit for n in notes:. Pour la trier, on utilise notes.sort() (sur place) ou sorted(notes) (nouvelle liste). L’opérateur in teste si une valeur est présente dans la liste.',
    ],
    codeExample: `notes = [12, 16, 10]
notes.append(18)
notes.insert(1, 14)
print("Liste :", notes)

notes.sort()
print("Triée :", notes)
print("16 est présent ?", 16 in notes)

for n in notes:
    print("Note :", n)`,
    lineByLine: [
      { codeLine: 'notes.append(18)', meaning: 'Ajoute 18 à la fin de la liste.' },
      { codeLine: 'notes.insert(1, 14)', meaning: 'Insère 14 à l’indice 1 sans écraser les autres éléments.' },
      { codeLine: 'notes.sort()', meaning: 'Trie la liste par ordre croissant.' },
      { codeLine: '16 in notes', meaning: 'Renvoie True si 16 appartient à la liste, False sinon.' },
    ],
    expectedOutput: `Liste : [12, 14, 16, 10, 18]
Triée : [10, 12, 14, 16, 18]
16 est présent ? True
Note : 10
Note : 12
Note : 14
Note : 16
Note : 18`,
    illustrationTitle: 'Méthodes clés des listes Python',
    illustrationItems: [
      { symbol: 'liste.append(val)', role: 'Ajoute val à la fin de la liste.' },
      { symbol: 'liste.insert(i, val)', role: 'Insère val à la position i.' },
      { symbol: 'liste.remove(val) / pop()', role: 'Supprime par valeur ou par position.' },
      { symbol: 'liste.sort() / len(liste)', role: 'Trie la liste / donne le nombre d’éléments.' },
    ],
    tip: 'sum(notes) / len(notes) calcule la moyenne d’une liste de notes en une seule ligne !',
    mistakeToAvoid:
      'Écrire notes = notes.sort() : la méthode .sort() renvoie None ! Écris simplement notes.sort() sur une ligne seule.',
    correctedExercises: [
      {
        title: 'Exercice 8.1 : Gestion d’une liste de matières',
        instructions:
          'Crée une liste matieres = ["Maths", "Français"], ajoute "Informatique" avec append(), puis affiche la liste triée.',
        starterCode: `matieres = ["Maths", "Français"]
# Ajoute Informatique puis trie et affiche`,
        solutionCode: `matieres = ["Maths", "Français"]
matieres.append("Informatique")
matieres.sort()
print(matieres)`,
        expectedOutput: "['Français', 'Informatique', 'Maths']",
        explanation: 'append ajoute à la fin et sort() range par ordre alphabétique.',
      },
    ],
    quiz: [
      {
        id: 'py-q8-1',
        question: 'Quelle méthode ajoute un élément tout à la fin d’une liste ?',
        options: ['add()', 'append()', 'push()', 'insert_end()'],
        correctIndex: 1,
        explanation: 'append(element) ajoute toujours l’élément à la fin de la liste.',
      },
      {
        id: 'py-q8-2',
        question: 'Si L = [10, 20, 30], que vaut L[1] ?',
        options: ['10', '20', '30', 'Erreur'],
        correctIndex: 1,
        explanation: 'L[0] est 10, L[1] est 20 et L[2] est 30.',
      },
      {
        id: 'py-q8-3',
        question: 'Que permet le mot-clé « in » dans « 15 in notes » ?',
        options: [
          'Ajouter 15 dans notes',
          'Vérifier si 15 est présent dans notes',
          'Supprimer 15',
          'Trier notes',
        ],
        correctIndex: 1,
        explanation: 'L’opérateur in retourne True si l’élément existe dans la liste, False sinon.',
      },
    ],
  },
  {
    id: 'py-chap-9',
    number: 9,
    title: 'Les fonctions',
    durationMin: 30,
    topics: ['def', 'Paramètres & arguments', 'return', 'Sans / avec paramètres', 'Portée des variables'],
    objectives: [
      'Définir une fonction personnalisée avec le mot-clé def.',
      'Transmettre des paramètres et renvoyer un résultat avec return.',
      'Comprendre la portée locale d’une variable créée dans une fonction.',
    ],
    summary:
      'Les fonctions découpent un programme complexe en petits blocs réutilisables et faciles à tester.',
    explanation: [
      'Une fonction se déclare avec def nom_fonction(param1, param2): suivi d’un bloc indenté. Elle peut ne prendre aucun paramètre (ex : def saluer():) ou plusieurs paramètres.',
      'Le mot-clé return renvoie une valeur utilisable dans le reste du programme et termine immédiatement la fonction. Ne confonds pas print() (qui affiche seulement à l’écran) avec return (qui renvoie la valeur pour la réutiliser dans un calcul !).',
      'Portée des variables : une variable créée à l’intérieur d’une fonction est locale à cette fonction et n’existe pas à l’extérieur.',
    ],
    codeExample: `def calculer_moyenne(a, b, c):
    somme = a + b + c
    return somme / 3

resultat = calculer_moyenne(12, 15, 18)
print("Moyenne calculée :", resultat)`,
    lineByLine: [
      { codeLine: 'def calculer_moyenne(a, b, c):', meaning: 'Définit une fonction recevant 3 paramètres.' },
      { codeLine: 'somme = a + b + c', meaning: 'somme est une variable locale interne à la fonction.' },
      { codeLine: 'return somme / 3', meaning: 'Renvoie la moyenne au code qui a appelé la fonction.' },
      { codeLine: 'resultat = calculer_moyenne(12, 15, 18)', meaning: 'Appelle la fonction avec les arguments 12, 15 et 18.' },
    ],
    expectedOutput: 'Moyenne calculée : 15.0',
    illustrationTitle: 'Anatomie d’une fonction Python',
    illustrationItems: [
      { symbol: 'def ma_fct(x):', role: 'En-tête : mot-clé def, nom, paramètres entre () et « : ».' },
      { symbol: 'Arguments', role: 'Valeurs réelles passées lors de l’appel ma_fct(5).' },
      { symbol: 'return val', role: 'Renvoie val comme résultat exploitable.' },
      { symbol: 'Portée locale', role: 'Les variables créées dans def restent privées à la fonction.' },
    ],
    tip: 'Une fonction bien nommée commence souvent par un verbe d’action : calculer_aire, verifier_note, afficher_menu.',
    mistakeToAvoid:
      'Oublier return dans une fonction de calcul fait qu’elle renvoie None lorsque tu stockes son résultat dans une variable.',
    correctedExercises: [
      {
        title: 'Exercice 9.1 : Fonction est_pair(n)',
        instructions:
          'Écris une fonction est_pair(n) qui retourne True si n est pair, et False sinon.',
        starterCode: `def est_pair(n):
    # Retourne True ou False`,
        solutionCode: `def est_pair(n):
    return n % 2 == 0

print(est_pair(8))
print(est_pair(7))`,
        expectedOutput: `True
False`,
        explanation: 'n % 2 == 0 est déjà un booléen (True ou False) que l’on peut directement retourner.',
      },
    ],
    quiz: [
      {
        id: 'py-q9-1',
        question: 'Quel mot-clé permet de définir une fonction en Python ?',
        options: ['func', 'function', 'def', 'create'],
        correctIndex: 2,
        explanation: 'En Python, toute fonction commence par def suivi de son nom et de parenthèses.',
      },
      {
        id: 'py-q9-2',
        question: 'À quoi sert l’instruction return dans une fonction ?',
        options: [
          'Afficher du texte dans la console',
          'Renvoyer une valeur utilisable à l’appelant',
          'Redémarrer le programme',
          'Importer un module',
        ],
        correctIndex: 1,
        explanation: 'return renvoie le résultat de la fonction pour qu’il puisse être stocké ou réutilisé.',
      },
      {
        id: 'py-q9-3',
        question: 'Une variable créée à l’intérieur d’une fonction est accessible partout par défaut.',
        options: ['Vrai', 'Faux'],
        correctIndex: 1,
        explanation: 'Faux : sa portée est locale, elle n’existe que pendant l’exécution de la fonction.',
      },
    ],
  },
  {
    id: 'py-chap-10',
    number: 10,
    title: 'Les dictionnaires et les tuples',
    durationMin: 25,
    topics: ['Dictionnaires {}', 'Clés & valeurs', 'Modifier & parcourir', 'Tuples ()', 'Comparaison'],
    objectives: [
      'Associer des clés à des valeurs avec un dictionnaire {cle: valeur}.',
      'Ajouter, modifier et parcourir les paires d’un dictionnaire.',
      'Créer un tuple non modifiable () et savoir quand choisir liste, tuple ou dictionnaire.',
    ],
    summary:
      'Organise des fiches structurées avec les dictionnaires et protège des données fixes grâce aux tuples.',
    explanation: [
      'Un dictionnaire stocke des paires clé: valeur entre accolades : eleve = {"nom": "Amine", "classe": "2APIC", "note": 16}. On accède à une valeur par sa clé : eleve["nom"]. On ajoute ou modifie avec eleve["note"] = 17.',
      'Pour parcourir un dictionnaire, on utilise for cle, valeur in eleve.items():. Les méthodes .keys() et .values() donnent respectivement les clés et les valeurs.',
      'Un tuple s’écrit avec des parenthèses : coords = (34.0, -6.8). Contrairement à une liste [...], un tuple est immuable : on ne peut pas modifier ses éléments après création. Liste = suite modifiable, Tuple = suite fixe, Dictionnaire = paires clé/valeur.',
    ],
    codeExample: `eleve = {"nom": "Kenza", "classe": "3APIC", "note": 15}
eleve["note"] = 17
eleve["mention"] = "Très bien"

for cle, val in eleve.items():
    print(cle, ":", val)

dimensions = (1920, 1080)
print("Tuple dimensions :", dimensions[0], "x", dimensions[1])`,
    lineByLine: [
      { codeLine: 'eleve = {"nom": "Kenza", "classe": "3APIC", "note": 15}', meaning: 'Crée un dictionnaire à 3 clés.' },
      { codeLine: 'eleve["note"] = 17', meaning: 'Met à jour la valeur associée à la clé "note".' },
      { codeLine: 'eleve["mention"] = "Très bien"', meaning: 'Ajoute une nouvelle clé "mention" au dictionnaire.' },
      { codeLine: 'for cle, val in eleve.items():', meaning: 'Parcourt chaque paire (clé, valeur).' },
      { codeLine: 'dimensions = (1920, 1080)', meaning: 'Crée un tuple fixe non modifiable.' },
    ],
    expectedOutput: `nom : Kenza
classe : 3APIC
note : 17
mention : Très bien
Tuple dimensions : 1920 x 1080`,
    illustrationTitle: 'Liste vs Tuple vs Dictionnaire',
    illustrationItems: [
      { symbol: 'Liste [a, b, c]', role: 'Ordonnée, indexée par 0, 1, 2…, modifiable.' },
      { symbol: 'Tuple (a, b)', role: 'Ordonné, indexé, non modifiable (immuable).' },
      { symbol: 'Dict {"k": v}', role: 'Paires clé -> valeur, accès direct par nom de clé.' },
      { symbol: '.items()', role: 'Permet de parcourir clés et valeurs d’un dictionnaire.' },
    ],
    tip: 'Utilise dict.get("cle", defaut) pour lire une clé sans provoquer de KeyError si elle n’existe pas encore.',
    mistakeToAvoid:
      'Tenter de modifier un élément d’un tuple (coords[0] = 10) provoque une erreur TypeError.',
    correctedExercises: [
      {
        title: 'Exercice 10.1 : Fiche produit',
        instructions:
          'Crée un dictionnaire livre = {"titre": "Python Facile", "pages": 120}, modifie pages à 140 puis affiche-le.',
        starterCode: `livre = {"titre": "Python Facile", "pages": 120}
# Modifie pages à 140 et affiche`,
        solutionCode: `livre = {"titre": "Python Facile", "pages": 120}
livre["pages"] = 140
print(livre["titre"], "-", livre["pages"], "pages")`,
        expectedOutput: 'Python Facile - 140 pages',
        explanation: 'L’affectation sur une clé existante remplace son ancienne valeur.',
      },
    ],
    quiz: [
      {
        id: 'py-q10-1',
        question: 'Quels délimiteurs utilise-t-on pour créer un dictionnaire ?',
        options: ['[]', '()', '{}', '<>'],
        correctIndex: 2,
        explanation: 'Un dictionnaire s’écrit entre accolades {cle: valeur}.',
      },
      {
        id: 'py-q10-2',
        question: 'Quelle est la particularité d’un tuple par rapport à une liste ?',
        options: [
          'Il ne peut contenir que des textes',
          'Il ne peut pas être modifié après sa création',
          'Il n’a pas d’indices',
          'Il est toujours trié',
        ],
        correctIndex: 1,
        explanation: 'Un tuple est immuable : on ne peut ni ajouter, ni supprimer, ni remplacer ses éléments.',
      },
      {
        id: 'py-q10-3',
        question: 'Quelle méthode permet de parcourir à la fois les clés et les valeurs d’un dictionnaire d ?',
        options: ['d.all()', 'd.pairs()', 'd.items()', 'd.list()'],
        correctIndex: 2,
        explanation: 'for k, v in d.items(): parcourt chaque paire clé-valeur.',
      },
    ],
  },
  {
    id: 'py-chap-11',
    number: 11,
    title: 'Les fichiers',
    durationMin: 25,
    topics: ['open()', 'read()', 'write()', 'with open()', 'Modes r / w / a'],
    objectives: [
      'Créer et écrire dans un fichier texte avec Python.',
      'Lire le contenu d’un fichier existant.',
      'Utiliser la bonne pratique with open(...) pour fermer automatiquement le fichier.',
    ],
    summary:
      'Sauvegarde durablement des notes, scores ou messages dans des fichiers texte et relis-les en Python.',
    explanation: [
      'Pour manipuler un fichier, Python utilise la fonction open(nom_fichier, mode, encoding="utf-8"). Les modes principaux sont : "w" (write : crée ou écrase pour écrire), "a" (append : ajoute à la fin sans effacer), et "r" (read : lecture seule).',
      'La syntaxe moderne recommandée est with open("fichier.txt", "w", encoding="utf-8") as f: — grâce au bloc with, Python ferme automatiquement le fichier dès la sortie du bloc indenté, même en cas d’erreur.',
      'Dans notre simulateur sécurisé, les fichiers sont créés dans un espace mémoire virtuel isolé : tu peux tester librement write() et read() sans risque pour ton ordinateur !',
    ],
    codeExample: `# 1. Écriture dans un fichier
with open("journal.txt", "w", encoding="utf-8") as f:
    f.write("Jour 1 : J'apprends Python !\\n")
    f.write("Jour 2 : Les fichiers sont faciles.\\n")

# 2. Lecture complète du fichier
with open("journal.txt", "r", encoding="utf-8") as f:
    contenu = f.read()

print("Contenu du fichier :")
print(contenu)`,
    lineByLine: [
      { codeLine: 'with open("journal.txt", "w", encoding="utf-8") as f:', meaning: 'Ouvre (ou crée) le fichier en écriture et le ferme automatiquement ensuite.' },
      { codeLine: 'f.write("Jour 1 : J\'apprends Python !\\n")', meaning: 'Écrit une ligne dans le fichier (\\n fait un retour à la ligne).' },
      { codeLine: 'with open("journal.txt", "r", encoding="utf-8") as f:', meaning: 'Ouvre le même fichier en mode lecture ("r").' },
      { codeLine: 'contenu = f.read()', meaning: 'Lit tout le texte du fichier dans la variable contenu.' },
    ],
    expectedOutput: `Contenu du fichier :
Jour 1 : J'apprends Python !
Jour 2 : Les fichiers sont faciles.`,
    illustrationTitle: 'Les modes d’ouverture de fichiers',
    illustrationItems: [
      { symbol: '"r" (Read)', role: 'Lit un fichier déjà existant (erreur s’il n’existe pas).' },
      { symbol: '"w" (Write)', role: 'Crée un fichier ou remplace tout son contenu.' },
      { symbol: '"a" (Append)', role: 'Ajoute de nouvelles lignes à la fin du fichier.' },
      { symbol: 'with open(...) as f:', role: 'Garantit la fermeture propre et automatique.' },
    ],
    tip: 'Ajoute toujours \\n à la fin de chaque texte passé à f.write() pour que la ligne suivante soit séparée.',
    mistakeToAvoid:
      'Ouvrir un fichier en mode "w" en pensant ajouter une ligne : "w" efface tout ce qui existait avant ! Utilise "a" pour ajouter.',
    correctedExercises: [
      {
        title: 'Exercice 11.1 : Sauvegarder et relire une note',
        instructions:
          'Écris "Note Python : 18/20" dans un fichier "resultat.txt" puis relis-le et affiche son contenu.',
        starterCode: `with open("resultat.txt", "w", encoding="utf-8") as f:
    # Écris la phrase
# Ouvre ensuite en mode "r" et affiche f.read()`,
        solutionCode: `with open("resultat.txt", "w", encoding="utf-8") as f:
    f.write("Note Python : 18/20")

with open("resultat.txt", "r", encoding="utf-8") as f:
    print(f.read())`,
        expectedOutput: 'Note Python : 18/20',
        explanation: 'Le premier bloc with crée le fichier, le second le rouvre en lecture.',
      },
    ],
    quiz: [
      {
        id: 'py-q11-1',
        question: 'Quel mode permet d’ajouter du texte à la fin d’un fichier sans l’effacer ?',
        options: ['"r"', '"w"', '"a"', '"x"'],
        correctIndex: 2,
        explanation: 'Le mode "a" (append) ajoute à la fin du fichier existant.',
      },
      {
        id: 'py-q11-2',
        question: 'Pourquoi préfère-t-on « with open(...) as f: » ?',
        options: [
          'Il compresse le fichier',
          'Il ferme automatiquement le fichier à la fin du bloc',
          'Il traduit le fichier en anglais',
          'Il supprime les doublons',
        ],
        correctIndex: 1,
        explanation: 'with garantit la fermeture automatique du fichier dès qu’on sort du bloc indenté.',
      },
      {
        id: 'py-q11-3',
        question: 'Que se passe-t-il si on ouvre un fichier inexistant en mode "r" ?',
        options: [
          'Il est créé automatiquement',
          'Une erreur FileNotFoundError se produit',
          'Il retourne 0',
          'Rien ne se passe',
        ],
        correctIndex: 1,
        explanation: 'Le mode lecture "r" exige que le fichier existe déjà.',
      },
    ],
  },
  {
    id: 'py-chap-12',
    number: 12,
    title: 'Les modules',
    durationMin: 25,
    topics: ["Qu'est-ce qu'un module ?", 'import', 'from ... import', 'Module math', 'Module random'],
    objectives: [
      'Comprendre le rôle des modules de la bibliothèque standard Python.',
      'Importer un module avec import ou from ... import.',
      'Calculer avec math (sqrt, pi, ceil) et générer du hasard avec random (randint, choice).',
    ],
    summary:
      'Réutilise les boîtes à outils prêtes à l’emploi de Python : mathématiques avancées et tirages aléatoires.',
    explanation: [
      'Un module est un fichier Python rempli de fonctions et constantes déjà programmées par d’autres développeurs. Pour l’utiliser, on écrit import nom_module en haut de son programme.',
      'Deux syntaxes existent : import math (on écrit ensuite math.sqrt(25)) ou from math import sqrt, pi (on appelle directement sqrt(25)).',
      'Le module math fournit sqrt() (racine carrée), pi, floor(), ceil(). Le module random fournit randint(a, b) (entier aléatoire entre a et b inclus) et choice(liste) (élément choisi au hasard).',
    ],
    codeExample: `import math
from random import randint, choice

racine = math.sqrt(81)
print("Racine carrée de 81 :", racine)
print("Valeur approchée de pi :", round(math.pi, 2))

de = randint(1, 6)
couleur = choice(["Bleu", "Or", "Vert"])
print("Lancer de dé :", de)
print("Couleur tirée :", couleur)`,
    lineByLine: [
      { codeLine: 'import math', meaning: 'Charge tout le module mathématique.' },
      { codeLine: 'from random import randint, choice', meaning: 'Importe uniquement randint et choice depuis random.' },
      { codeLine: 'racine = math.sqrt(81)', meaning: 'Calcule la racine carrée de 81 (soit 9.0).' },
      { codeLine: 'de = randint(1, 6)', meaning: 'Tire un entier aléatoire entre 1 et 6 inclus.' },
    ],
    expectedOutput: `Racine carrée de 81 : 9.0
Valeur approchée de pi : 3.14
Lancer de dé : 4
Couleur tirée : Bleu`,
    illustrationTitle: 'Modules standards indispensables',
    illustrationItems: [
      { symbol: 'import math', role: 'Accès à math.sqrt(), math.pi, math.pow().' },
      { symbol: 'random.randint(a, b)', role: 'Nombre entier aléatoire entre a et b inclus.' },
      { symbol: 'random.choice(liste)', role: 'Tire un élément au hasard dans une liste.' },
      { symbol: 'from m import fct', role: 'Importe directement une fonction précise.' },
    ],
    tip: 'Place toujours toutes tes lignes import tout en haut de ton fichier Python.',
    mistakeToAvoid:
      'Nommer ton propre fichier random.py ou math.py empêche Python d’importer le vrai module officiel !',
    correctedExercises: [
      {
        title: 'Exercice 12.1 : Aire d’un disque',
        instructions:
          'Importe math, puis calcule l’aire d’un cercle de rayon 5 (formule : math.pi * rayon ** 2) arrondie à 2 décimales.',
        starterCode: `import math
rayon = 5
# Calcule et affiche round(aire, 2)`,
        solutionCode: `import math
rayon = 5
aire = math.pi * (rayon ** 2)
print("Aire :", round(aire, 2))`,
        expectedOutput: 'Aire : 78.54',
        explanation: 'math.pi fournit la constante π et round(..., 2) arrondit à deux chiffres après la virgule.',
      },
    ],
    quiz: [
      {
        id: 'py-q12-1',
        question: 'Que fait math.sqrt(49) ?',
        options: ['Calcule 49 au carré', 'Calcule la racine carrée de 49 (7.0)', 'Divise par 2', 'Arrondit 49'],
        correctIndex: 1,
        explanation: 'sqrt signifie square root (racine carrée) : 7 × 7 = 49.',
      },
      {
        id: 'py-q12-2',
        question: 'Quelle fonction tire un nombre entier entre 1 et 10 inclus ?',
        options: ['random.randint(1, 10)', 'random.range(1, 10)', 'math.random(10)', 'random.pick(1, 10)'],
        correctIndex: 0,
        explanation: 'randint(1, 10) inclut les deux bornes 1 et 10.',
      },
      {
        id: 'py-q12-3',
        question: 'Si on écrit « from math import pi », comment utilise-t-on pi ensuite ?',
        options: ['math.pi', 'pi', 'import.pi', 'sqrt(pi)'],
        correctIndex: 1,
        explanation: 'Avec from ... import ..., le symbole importé est directement accessible par son nom.',
      },
    ],
  },
  {
    id: 'py-chap-13',
    number: 13,
    title: 'Les erreurs et les exceptions',
    durationMin: 25,
    topics: ['Erreurs de syntaxe', "Erreurs d'exécution", 'try', 'except', 'finally', 'Saisie sécurisée'],
    objectives: [
      'Distinguer une erreur de syntaxe (SyntaxError) d’une exception à l’exécution.',
      'Protéger son programme contre les plantages avec try et except.',
      'Sécuriser une saisie utilisateur et utiliser finally.',
    ],
    summary:
      'Apprends à lire les messages d’erreur Python et à empêcher ton programme de planter lorsqu’un utilisateur saisit une valeur incorrecte.',
    explanation: [
      'Une erreur de syntaxe (SyntaxError, IndentationError) empêche le programme de démarrer : une parenthèse, un guillemet ou un « : » manque. Une erreur d’exécution (exception) arrive pendant le fonctionnement : ZeroDivisionError (division par 0) ou ValueError (taper "abc" dans int()).',
      'Pour gérer proprement ces imprévus, on place le code risqué dans un bloc try: et la réaction en cas de problème dans except TypeErreur:.',
      'Le bloc optionnel finally: s’exécute toujours à la fin, qu’il y ait eu une erreur ou non (par exemple pour afficher « Fin de l’opération »).',
    ],
    codeExample: `try:
    nombre = int(input("Entre un nombre entier : "))
    resultat = 100 / nombre
    print("100 divisé par", nombre, "=", resultat)
except ValueError:
    print("Erreur : tu dois saisir des chiffres uniquement !")
except ZeroDivisionError:
    print("Erreur : impossible de diviser par zéro !")
finally:
    print("Fin de la vérification.")`,
    lineByLine: [
      { codeLine: 'try:', meaning: 'Démarre la zone surveillée pouvant déclencher une erreur.' },
      { codeLine: 'except ValueError:', meaning: 'Capture uniquement les erreurs de conversion (ex : lettres au lieu de chiffres).' },
      { codeLine: 'except ZeroDivisionError:', meaning: 'Capture spécifiquement la division par 0.' },
      { codeLine: 'finally:', meaning: 'S’exécute systématiquement à la fin du bloc try/except.' },
    ],
    expectedOutput: `Entre un nombre entier : abc
Erreur : tu dois saisir des chiffres uniquement !
Fin de la vérification.`,
    illustrationTitle: 'Exceptions courantes à connaître',
    illustrationItems: [
      { symbol: 'SyntaxError / IndentationError', role: 'Erreur d’écriture détectée avant l’exécution.' },
      { symbol: 'ValueError', role: 'Ex : int("bonjour") qui ne peut pas devenir un entier.' },
      { symbol: 'ZeroDivisionError', role: 'Ex : 10 / 0 interdit en mathématiques.' },
      { symbol: 'try / except / finally', role: 'Capture proprement les erreurs sans planter.' },
    ],
    tip: 'Précise toujours le nom de l’erreur après except (ex : except ValueError:) plutôt qu’un except vide, pour ne pas masquer d’autres bugs.',
    mistakeToAvoid:
      'Mettre tout le programme dans un seul except sans message d’explication : l’utilisateur ne comprendrait pas ce qui s’est mal passé.',
    correctedExercises: [
      {
        title: 'Exercice 13.1 : Division protégée',
        instructions:
          'Complète un bloc try/except ZeroDivisionError pour calculer 20 / diviseur (avec diviseur = 0) et afficher un message clair.',
        starterCode: `diviseur = 0
# Protège print(20 / diviseur) avec try / except`,
        solutionCode: `diviseur = 0
try:
    print(20 / diviseur)
except ZeroDivisionError:
    print("Division par zéro impossible !")`,
        expectedOutput: 'Division par zéro impossible !',
        explanation: 'Le bloc except ZeroDivisionError intercepte l’erreur et évite l’arrêt brutal.',
      },
    ],
    quiz: [
      {
        id: 'py-q13-1',
        question: 'Quelle exception se produit si on exécute int("salut") ?',
        options: ['SyntaxError', 'ZeroDivisionError', 'ValueError', 'NameError'],
        correctIndex: 2,
        explanation: 'Le type str est valide, mais la valeur "salut" ne représente pas un entier : c’est une ValueError.',
      },
      {
        id: 'py-q13-2',
        question: 'Quel bloc s’exécute uniquement lorsqu’une erreur survient dans try ?',
        options: ['else', 'except', 'finally', 'break'],
        correctIndex: 1,
        explanation: 'Le bloc except réagit lorsqu’une exception est levée dans try.',
      },
      {
        id: 'py-q13-3',
        question: 'Quand s’exécute le bloc finally ?',
        options: [
          'Seulement en cas d’erreur',
          'Seulement s’il n’y a aucune erreur',
          'Dans tous les cas, avec ou sans erreur',
          'Jamais',
        ],
        correctIndex: 2,
        explanation: 'finally s’exécute toujours à la sortie du try/except.',
      },
    ],
  },
  {
    id: 'py-chap-14',
    number: 14,
    title: 'Les projets pratiques',
    durationMin: 40,
    topics: [
      'Calculatrice simple',
      'Maximum & minimum',
      'Pair ou impair',
      'Table de multiplication',
      'Jeu de devinettes',
      'Gestion des notes',
      'Calcul de moyenne',
      "Liste d'élèves",
    ],
    objectives: [
      'Combiner variables, conditions, boucles, listes et fonctions dans de vrais mini-projets.',
      'Construire des programmes utiles pour la classe : notes, moyennes, tables et jeux.',
      'Tester et améliorer son code dans le simulateur Python et dans les Défis.',
    ],
    summary:
      'Passe à la pratique avec 8 mini-projets concrets regroupant toutes les notions vues dans les 13 chapitres précédents !',
    explanation: [
      'Ce chapitre rassemble les 8 projets classiques du collégien programmeur : 1) Calculatrice simple (+, -, *, /), 2) Recherche du maximum et du minimum, 3) Test pair/impair avec %, 4) Table de multiplication avec for, 5) Jeu de devinettes avec random et while, 6) Gestion des notes d’une classe, 7) Calcul de moyenne avec mention, et 8) Gestion d’une liste d’élèves.',
      'Avant de coder un projet, décompose toujours le problème en 3 étapes : Entrées (ce que reçoit le programme), Traitement (calculs, conditions, boucles), et Sortie (ce qu’affiche print ou renvoie return).',
      'Clique sur « Tester dans le simulateur » puis explore les onglets « Exercices pratiques » et « Défis » pour mettre tes connaissances à l’épreuve !',
    ],
    codeExample: `# Mini-projet : Gestion des notes et moyenne d'une classe
eleves = ["Aya", "Youssef", "Salma", "Adam"]
notes = [16.5, 13.0, 18.0, 11.5]

for i in range(len(eleves)):
    statut = "Admis" if notes[i] >= 10 else "À revoir"
    print(f"{eleves[i]} : {notes[i]}/20 -> {statut}")

moyenne = sum(notes) / len(notes)
print(f"Moyenne de classe : {moyenne:.2f}/20")
print("Meilleure note :", max(notes), "| Plus basse :", min(notes))`,
    lineByLine: [
      { codeLine: 'eleves = ["Aya", "Youssef", "Salma", "Adam"]', meaning: 'Liste des prénoms des élèves.' },
      { codeLine: 'for i in range(len(eleves)):', meaning: 'Parcourt simultanément élève et note grâce à l’indice i.' },
      { codeLine: 'moyenne = sum(notes) / len(notes)', meaning: 'Calcule automatiquement la moyenne générale.' },
      { codeLine: 'max(notes) / min(notes)', meaning: 'Extrait la note la plus haute et la plus basse.' },
    ],
    expectedOutput: `Aya : 16.5/20 -> Admis
Youssef : 13.0/20 -> Admis
Salma : 18.0/20 -> Admis
Adam : 11.5/20 -> Admis
Moyenne de classe : 14.75/20
Meilleure note : 18.0 | Plus basse : 11.5`,
    illustrationTitle: 'Les 8 mini-projets du chapitre',
    illustrationItems: [
      { symbol: '1. Calculatrice & 2. Max/Min', role: 'Opérations, conditions et comparaisons.' },
      { symbol: '3. Pair/Impair & 4. Table', role: 'Modulo % et boucle for range(1, 11).' },
      { symbol: '5. Jeu de devinettes', role: 'random.randint() + boucle while + indices.' },
      { symbol: '6-8. Notes, Moyenne & Élèves', role: 'Listes, sum(), len(), fonctions et f-strings.' },
    ],
    tip: 'Lorsque tu as terminé un mini-projet, essaie de l’enrichir avec une protection try/except pour éviter les erreurs de saisie !',
    mistakeToAvoid:
      'Se lancer directement dans 30 lignes de code sans tester chaque petite étape : teste toujours ton programme toutes les 3 ou 4 lignes.',
    correctedExercises: [
      {
        title: 'Exercice 14.1 : Table de multiplication + Moyenne',
        instructions:
          'Affiche la table de 6 de 6 x 1 à 6 x 5, puis calcule la moyenne de la liste [10, 14, 18].',
        starterCode: `for i in range(1, 6):
    # Affiche 6 x i = ...`,
        solutionCode: `for i in range(1, 6):
    print(f"6 x {i} = {6 * i}")

notes = [10, 14, 18]
print("Moyenne :", sum(notes) / len(notes))`,
        expectedOutput: `6 x 1 = 6
6 x 2 = 12
6 x 3 = 18
6 x 4 = 24
6 x 5 = 30
Moyenne : 14.0`,
        explanation: 'Combine boucle for pour la table et fonctions natives sum()/len() pour la moyenne.',
      },
    ],
    quiz: [
      {
        id: 'py-q14-1',
        question: 'Quelle étape doit toujours précéder l’écriture d’un long programme ?',
        options: [
          'Supprimer les commentaires',
          'Identifier les entrées, le traitement et les sorties attendues',
          'Tout écrire en une seule ligne',
          'Ignorer les tests',
        ],
        correctIndex: 1,
        explanation: 'Décomposer le problème en Entrées -> Traitement -> Sorties rend le code clair et fiable.',
      },
      {
        id: 'py-q14-2',
        question: 'Quelle expression calcule la moyenne d’une liste non vide L ?',
        options: ['max(L) / 2', 'sum(L) / len(L)', 'len(L) / sum(L)', 'L.moyenne()'],
        correctIndex: 1,
        explanation: 'La moyenne est la somme des éléments sum(L) divisée par leur nombre len(L).',
      },
      {
        id: 'py-q14-3',
        question: 'Dans un jeu de devinettes, quelle condition indique que le joueur a trouvé le nombre secret ?',
        options: ['essai = secret', 'essai == secret', 'essai != secret', 'essai > secret'],
        correctIndex: 1,
        explanation: 'On teste l’égalité avec == entre l’essai du joueur et le nombre secret.',
      },
    ],
  },
];
