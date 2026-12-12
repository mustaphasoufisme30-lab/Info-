import type { PythonChallenge, PythonPracticeExercise } from '../utils/formationLogic';

export const PYTHON_PRACTICE_EXERCISES: PythonPracticeExercise[] = [
  // ======================== NIVEAU 1 : DÉBUTANT (6) ========================
  {
    id: 'py-ex-1',
    number: 1,
    level: 'debutant',
    title: 'Afficher un message',
    durationMin: 8,
    description: 'Utilise print() pour afficher un accueil en deux lignes distinctes.',
    instructions: [
      'Affiche exactement la phrase « Bonjour Python » sur la première ligne.',
      'Affiche « Je code au collège » sur la deuxième ligne.',
    ],
    starterCode: `# Écris tes deux instructions print() ci-dessous
print("...")`,
    expectedOutputExample: `Bonjour Python
Je code au collège`,
    solutionCode: `print("Bonjour Python")
print("Je code au collège")`,
    explanation:
      'Deux appels successifs à print() affichent chaque message sur sa propre ligne.',
    tests: [
      {
        id: 't1-lines',
        label: 'Affiche au moins deux lignes non vides',
        hint: 'Utilise deux appels à print(), un par phrase.',
        assertionScript: `assert len([ln for ln in lines if ln.strip()]) >= 2, f"Attendu 2 lignes, obtenu {len(lines)} ligne(s)."`,
      },
      {
        id: 't1-content',
        label: 'Affiche les deux messages demandés dans l’ordre',
        hint: 'Vérifie l’orthographe exacte : « Bonjour Python » puis « Je code au collège ».',
        assertionScript: `norm = [ln.strip().lower() for ln in lines if ln.strip()]
assert len(norm) >= 2 and "bonjour python" in norm[0], "La 1re ligne doit contenir : Bonjour Python"
assert "je code au collège" in norm[1] or "je code au college" in norm[1], "La 2e ligne doit contenir : Je code au collège"`,
      },
    ],
  },
  {
    id: 'py-ex-2',
    number: 2,
    level: 'debutant',
    title: 'Déclarer des variables',
    durationMin: 10,
    description: 'Crée et affiche des variables de différents types (str, int, float).',
    instructions: [
      'Déclare une variable prenom (chaîne de caractères, ex : "Aya").',
      'Déclare une variable age (entier int, ex : 13) et une variable moyenne (décimal float, ex : 15.5).',
      'Affiche ces trois informations avec print().',
    ],
    starterCode: `prenom = "Aya"
# Ajoute age (int) et moyenne (float), puis affiche-les`,
    expectedOutputExample: 'Aya 13 15.5',
    solutionCode: `prenom = "Aya"
age = 13
moyenne = 15.5
print(prenom, age, moyenne)`,
    explanation:
      'Python associe automatiquement les types str, int et float selon les valeurs affectées.',
    tests: [
      {
        id: 't2-vars',
        label: 'Définit prenom (str), age (int) et moyenne (float)',
        hint: 'Déclare bien les 3 variables prenom, age et moyenne avec les bons types.',
        assertionScript: `assert 'prenom' in ns and isinstance(ns['prenom'], str) and len(ns['prenom'].strip()) > 0, "prenom doit être une chaîne (str) non vide"
assert 'age' in ns and isinstance(ns['age'], int) and not isinstance(ns['age'], bool) and ns['age'] > 0, "age doit être un entier (int) positif"
assert 'moyenne' in ns and isinstance(ns['moyenne'], float), "moyenne doit être un décimal (float), ex : 15.5"`,
      },
      {
        id: 't2-print',
        label: 'Affiche les valeurs des variables dans la console',
        hint: 'Utilise print(prenom, age, moyenne) pour afficher les 3 valeurs.',
        assertionScript: `assert str(ns['prenom']) in stdout and str(ns['age']) in stdout and str(ns['moyenne']) in stdout, "Les valeurs des 3 variables doivent apparaître dans la sortie print()"`,
      },
    ],
  },
  {
    id: 'py-ex-3',
    number: 3,
    level: 'debutant',
    title: 'Effectuer des calculs',
    durationMin: 10,
    description: 'Calcule une somme, un produit, un quotient entier et un reste modulo.',
    instructions: [
      'À partir de a = 23 et b = 5, calcule somme = a + b, produit = a * b, quotient = a // b et reste = a % b.',
      'Affiche les quatre résultats dans la console.',
    ],
    starterCode: `a = 23
b = 5
# Calcule somme, produit, quotient et reste`,
    expectedOutputExample: `28 115 4 3`,
    solutionCode: `a = 23
b = 5
somme = a + b
produit = a * b
quotient = a // b
reste = a % b
print(somme, produit, quotient, reste)`,
    explanation:
      'L’opérateur // calcule la division entière (4) et % donne le reste (3), car 23 = 5 × 4 + 3.',
    tests: [
      {
        id: 't3-vals',
        label: 'Calcule exactement somme (28), produit (115), quotient (4), reste (3)',
        hint: 'Vérifie que tu utilises // pour quotient et % pour reste.',
        assertionScript: `assert ns.get('somme') == 28, f"somme attendue : 28, obtenu : {ns.get('somme')}"
assert ns.get('produit') == 115, f"produit attendu : 115, obtenu : {ns.get('produit')}"
assert ns.get('quotient') == 4, f"quotient (//) attendu : 4, obtenu : {ns.get('quotient')}"
assert ns.get('reste') == 3, f"reste (%) attendu : 3, obtenu : {ns.get('reste')}"`,
      },
      {
        id: 't3-out',
        label: 'Affiche les résultats calculés avec print()',
        hint: 'Affiche somme, produit, quotient et reste avec print().',
        assertionScript: `for val in ('28', '115', '4', '3'):
    assert val in stdout, f"La valeur {val} doit être affichée dans la console"`,
      },
    ],
  },
  {
    id: 'py-ex-4',
    number: 4,
    level: 'debutant',
    title: 'Calculer une moyenne',
    durationMin: 10,
    description: 'Écris une fonction calculer_moyenne(n1, n2, n3) puis affiche la moyenne de 14, 16 et 18.',
    instructions: [
      'Définis une fonction calculer_moyenne(n1, n2, n3) qui retourne (n1 + n2 + n3) / 3.',
      'Appelle cette fonction avec (14, 16, 18) et affiche le résultat.',
    ],
    starterCode: `def calculer_moyenne(n1, n2, n3):
    # Retourne la moyenne des 3 notes
    pass

print(calculer_moyenne(14, 16, 18))`,
    expectedOutputExample: '16.0',
    solutionCode: `def calculer_moyenne(n1, n2, n3):
    return (n1 + n2 + n3) / 3

print(calculer_moyenne(14, 16, 18))`,
    explanation:
      'Les parenthèses autour de (n1 + n2 + n3) assurent que l’addition s’effectue avant la division par 3.',
    tests: [
      {
        id: 't4-fn',
        label: 'La fonction calculer_moyenne(n1, n2, n3) retourne la bonne moyenne sur plusieurs jeux de notes',
        hint: 'Pense aux parenthèses : return (n1 + n2 + n3) / 3.',
        assertionScript: `fn = ns.get('calculer_moyenne')
assert callable(fn), "Définis la fonction calculer_moyenne(n1, n2, n3)"
assert abs(fn(14, 16, 18) - 16.0) < 1e-6, "calculer_moyenne(14, 16, 18) doit retourner 16.0"
assert abs(fn(10, 15, 20) - 15.0) < 1e-6, "calculer_moyenne(10, 15, 20) doit retourner 15.0"
assert abs(fn(11, 12, 13) - 12.0) < 1e-6, "calculer_moyenne(11, 12, 13) doit retourner 12.0"`,
      },
      {
        id: 't4-out',
        label: 'Affiche 16.0 dans la console',
        hint: 'Appelle print(calculer_moyenne(14, 16, 18)).',
        assertionScript: `assert "16" in stdout, "La console doit afficher la moyenne 16.0"`,
      },
    ],
  },
  {
    id: 'py-ex-5',
    number: 5,
    level: 'debutant',
    title: 'Déterminer le maximum de trois nombres',
    durationMin: 12,
    description: 'Écris une fonction maximum_trois(a, b, c) qui renvoie le plus grand de trois nombres.',
    instructions: [
      'Définis maximum_trois(a, b, c) qui retourne le plus grand des trois arguments.',
      'Affiche le résultat pour (12, 27, 9).',
    ],
    starterCode: `def maximum_trois(a, b, c):
    # Retourne le plus grand parmi a, b, c
    pass

print(maximum_trois(12, 27, 9))`,
    expectedOutputExample: '27',
    solutionCode: `def maximum_trois(a, b, c):
    return max(a, b, c)

print(maximum_trois(12, 27, 9))`,
    explanation:
      'Tu peux utiliser directement max(a, b, c) ou comparer successivement avec if / elif / else.',
    tests: [
      {
        id: 't5-fn',
        label: 'maximum_trois fonctionne quel que soit l’ordre des nombres (positifs ou négatifs)',
        hint: 'Teste les cas où le maximum est en 1re, 2e ou 3e position.',
        assertionScript: `fn = ns.get('maximum_trois')
assert callable(fn), "Définis la fonction maximum_trois(a, b, c)"
assert fn(12, 27, 9) == 27
assert fn(50, 10, 20) == 50
assert fn(3, 8, 41) == 41
assert fn(-5, -2, -10) == -2`,
      },
      {
        id: 't5-out',
        label: 'Affiche 27 pour (12, 27, 9)',
        hint: 'Appelle print(maximum_trois(12, 27, 9)).',
        assertionScript: `assert "27" in stdout, "Affiche 27 dans la console"`,
      },
    ],
  },
  {
    id: 'py-ex-6',
    number: 6,
    level: 'debutant',
    title: 'Vérifier si un nombre est pair ou impair',
    durationMin: 12,
    description: 'Utilise le reste modulo % 2 pour tester la parité dans une fonction parite(n).',
    instructions: [
      'Définis une fonction parite(n) qui retourne "Pair" si n est pair, et "Impair" sinon.',
      'Affiche parite(14) et parite(9).',
    ],
    starterCode: `def parite(n):
    # Retourne "Pair" ou "Impair"
    pass

print(parite(14))
print(parite(9))`,
    expectedOutputExample: `Pair
Impair`,
    solutionCode: `def parite(n):
    if n % 2 == 0:
        return "Pair"
    else:
        return "Impair"

print(parite(14))
print(parite(9))`,
    explanation:
      'Si n % 2 == 0, la division par 2 a un reste nul, donc n est pair.',
    tests: [
      {
        id: 't6-fn',
        label: 'parite(n) retourne "Pair" pour 0, 2, 14 et "Impair" pour 1, 9, -3',
        hint: 'Utilise if n % 2 == 0: return "Pair" else: return "Impair".',
        assertionScript: `fn = ns.get('parite')
assert callable(fn), "Définis la fonction parite(n)"
assert fn(14) == "Pair" and fn(0) == "Pair" and fn(2) == "Pair"
assert fn(9) == "Impair" and fn(1) == "Impair" and fn(-3) == "Impair"`,
      },
      {
        id: 't6-out',
        label: 'Affiche Pair puis Impair dans la console',
        hint: 'Appelle print(parite(14)) et print(parite(9)).',
        assertionScript: `assert "Pair" in stdout and "Impair" in stdout`,
      },
    ],
  },

  // ======================== NIVEAU 2 : INTERMÉDIAIRE (6) ========================
  {
    id: 'py-ex-7',
    number: 7,
    level: 'intermediaire',
    title: 'Utiliser les conditions (mentions)',
    durationMin: 15,
    description: 'Écris une fonction evaluer_note(note) renvoyant la mention scolaire adaptée.',
    instructions: [
      'Définis evaluer_note(note) selon le barème :',
      '• note >= 16 -> "Très bien"',
      '• note >= 12 -> "Bien"',
      '• note >= 10 -> "Admis"',
      '• note < 10 -> "Insuffisant"',
    ],
    starterCode: `def evaluer_note(note):
    # Complète avec if / elif / else
    pass

print(evaluer_note(15))`,
    expectedOutputExample: 'Bien',
    solutionCode: `def evaluer_note(note):
    if note >= 16:
        return "Très bien"
    elif note >= 12:
        return "Bien"
    elif note >= 10:
        return "Admis"
    else:
        return "Insuffisant"

print(evaluer_note(15))`,
    explanation:
      'On teste d’abord les seuils les plus élevés (16, puis 12, puis 10) avec elif.',
    tests: [
      {
        id: 't7-thresholds',
        label: 'Teste tous les seuils (18, 16, 14, 12, 10, 8)',
        hint: 'Vérifie l’ordre des conditions et les bornes >= 16, >= 12, >= 10.',
        assertionScript: `fn = ns.get('evaluer_note')
assert callable(fn), "Définis la fonction evaluer_note(note)"
assert fn(18) == "Très bien" and fn(16) == "Très bien"
assert fn(15) == "Bien" and fn(12) == "Bien"
assert fn(11) == "Admis" and fn(10) == "Admis"
assert fn(9.5) == "Insuffisant" and fn(4) == "Insuffisant"`,
      },
    ],
  },
  {
    id: 'py-ex-8',
    number: 8,
    level: 'intermediaire',
    title: 'Créer des boucles (somme et pairs)',
    durationMin: 15,
    description: 'Utilise une boucle for pour calculer la somme des entiers pairs de 1 à n.',
    instructions: [
      'Définis somme_pairs(n) qui retourne la somme de tous les nombres pairs compris entre 1 et n inclus.',
      'Exemple : pour n = 10, 2 + 4 + 6 + 8 + 10 = 30.',
    ],
    starterCode: `def somme_pairs(n):
    total = 0
    # Parcours 1..n avec for et additionne les nombres pairs
    return total

print(somme_pairs(10))`,
    expectedOutputExample: '30',
    solutionCode: `def somme_pairs(n):
    total = 0
    for i in range(1, n + 1):
        if i % 2 == 0:
            total += i
    return total

print(somme_pairs(10))`,
    explanation:
      'range(1, n + 1) parcourt chaque entier de 1 à n ; if i % 2 == 0 sélectionne les pairs.',
    tests: [
      {
        id: 't8-fn',
        label: 'somme_pairs retourne 30 pour n=10, 12 pour n=6 et 0 pour n=1',
        hint: 'Vérifie que la borne n est bien incluse grâce à range(1, n + 1).',
        assertionScript: `fn = ns.get('somme_pairs')
assert callable(fn), "Définis la fonction somme_pairs(n)"
assert fn(10) == 30, f"somme_pairs(10) doit valoir 30, obtenu {fn(10)}"
assert fn(6) == 12, f"somme_pairs(6) doit valoir 12, obtenu {fn(6)}"
assert fn(1) == 0, f"somme_pairs(1) doit valoir 0, obtenu {fn(1)}"`,
      },
    ],
  },
  {
    id: 'py-ex-9',
    number: 9,
    level: 'intermediaire',
    title: 'Afficher une table de multiplication',
    durationMin: 15,
    description: 'Affiche la table complète d’un nombre n de 1 à 10.',
    instructions: [
      'Écris un programme qui affiche la table de multiplication de 7 (de 7 x 1 = 7 jusqu’à 7 x 10 = 70).',
      'Chaque ligne doit contenir le produit exact (7, 14, 21, ..., 70).',
    ],
    starterCode: `n = 7
for i in range(1, 11):
    # Affiche n x i = n * i`,
    expectedOutputExample: `7 x 1 = 7
7 x 2 = 14
...
7 x 10 = 70`,
    solutionCode: `n = 7
for i in range(1, 11):
    print(f"{n} x {i} = {n * i}")`,
    explanation:
      'La boucle for i in range(1, 11) parcourt 1 à 10 et affiche chaque multiplication.',
    tests: [
      {
        id: 't9-rows',
        label: 'Affiche les 10 lignes de la table de 7 (7, 14, 21, ..., 70)',
        hint: 'Utilise for i in range(1, 11): print(f"7 x {i} = {7 * i}").',
        assertionScript: `non_empty = [ln for ln in lines if ln.strip()]
assert len(non_empty) == 10, f"Attendu 10 lignes, obtenu {len(non_empty)}"
for idx in range(1, 11):
    expected = str(7 * idx)
    assert expected in non_empty[idx - 1], f"Ligne {idx} doit contenir {expected}"`,
      },
    ],
  },
  {
    id: 'py-ex-10',
    number: 10,
    level: 'intermediaire',
    title: 'Calculer une factorielle',
    durationMin: 15,
    description: 'Calcule n! = 1 × 2 × ... × n avec une boucle.',
    instructions: [
      'Définis une fonction factorielle(n) qui retourne la factorielle de n (avec factorielle(0) = 1).',
      'Exemple : factorielle(5) retourne 120.',
    ],
    starterCode: `def factorielle(n):
    resultat = 1
    # Multiplie resultat par chaque entier de 1 à n
    return resultat

print(factorielle(5))`,
    expectedOutputExample: '120',
    solutionCode: `def factorielle(n):
    resultat = 1
    for i in range(1, n + 1):
        resultat *= i
    return resultat

print(factorielle(5))`,
    explanation:
      'On initialise resultat à 1 (élément neutre de la multiplication), puis on multiplie de 1 à n.',
    tests: [
      {
        id: 't10-fn',
        label: 'Calcule correctement 0! = 1, 1! = 1, 5! = 120 et 6! = 720',
        hint: 'Initialise resultat = 1 et utilise range(1, n + 1).',
        assertionScript: `fn = ns.get('factorielle')
assert callable(fn), "Définis la fonction factorielle(n)"
assert fn(0) == 1, "factorielle(0) doit valoir 1"
assert fn(1) == 1
assert fn(5) == 120, f"factorielle(5) doit valoir 120, obtenu {fn(5)}"
assert fn(6) == 720`,
      },
    ],
  },
  {
    id: 'py-ex-11',
    number: 11,
    level: 'intermediaire',
    title: 'Parcourir une liste',
    durationMin: 15,
    description: 'Parcours une liste de notes et compte combien sont supérieures ou égales à 10.',
    instructions: [
      'Définis compter_admis(notes) qui parcourt la liste notes et retourne le nombre de notes >= 10.',
      'Affiche le résultat pour [8, 12, 15, 9, 10, 17].',
    ],
    starterCode: `def compter_admis(notes):
    compteur = 0
    # Parcours notes avec for
    return compteur

print(compter_admis([8, 12, 15, 9, 10, 17]))`,
    expectedOutputExample: '4',
    solutionCode: `def compter_admis(notes):
    compteur = 0
    for note in notes:
        if note >= 10:
            compteur += 1
    return compteur

print(compter_admis([8, 12, 15, 9, 10, 17]))`,
    explanation:
      'La boucle for note in notes: examine chaque élément et incrémente compteur si note >= 10.',
    tests: [
      {
        id: 't11-fn',
        label: 'Compte exactement les notes >= 10 sur plusieurs listes (y compris liste vide)',
        hint: 'Attention : la note 10 pile compte comme admise (>= 10).',
        assertionScript: `fn = ns.get('compter_admis')
assert callable(fn), "Définis la fonction compter_admis(notes)"
assert fn([8, 12, 15, 9, 10, 17]) == 4
assert fn([5, 9.5, 0]) == 0
assert fn([10, 20]) == 2
assert fn([]) == 0`,
      },
    ],
  },
  {
    id: 'py-ex-12',
    number: 12,
    level: 'intermediaire',
    title: "Calculer le maximum et le minimum d'une liste",
    durationMin: 15,
    description: 'Détermine à la fois le minimum et le maximum d’une liste de nombres.',
    instructions: [
      'Définis min_max(liste) qui retourne le tuple (minimum, maximum) d’une liste non vide.',
      'Affiche min_max([14, 7, 19, 11, 5, 16]).',
    ],
    starterCode: `def min_max(liste):
    # Retourne (minimum, maximum)
    pass

print(min_max([14, 7, 19, 11, 5, 16]))`,
    expectedOutputExample: '(5, 19)',
    solutionCode: `def min_max(liste):
    petit = liste[0]
    grand = liste[0]
    for x in liste:
        if x < petit:
            petit = x
        if x > grand:
            grand = x
    return (petit, grand)

print(min_max([14, 7, 19, 11, 5, 16]))`,
    explanation:
      'On peut parcourir la liste en gardant en mémoire petit et grand (ou retourner (min(liste), max(liste))).',
    tests: [
      {
        id: 't12-fn',
        label: 'Retourne (min, max) sur des listes variées',
        hint: 'Retourne bien un tuple (minimum, maximum) dans cet ordre.',
        assertionScript: `fn = ns.get('min_max')
assert callable(fn), "Définis la fonction min_max(liste)"
assert tuple(fn([14, 7, 19, 11, 5, 16])) == (5, 19)
assert tuple(fn([-10, -2, -30])) == (-30, -2)
assert tuple(fn([42])) == (42, 42)`,
      },
    ],
  },

  // ======================== NIVEAU 3 : AVANCÉ (6) ========================
  {
    id: 'py-ex-13',
    number: 13,
    level: 'avance',
    title: 'Créer des fonctions',
    durationMin: 15,
    description: 'Écris deux fonctions complémentaires pour analyser un prix avec remise.',
    instructions: [
      'Définis prix_final(prix, remise_pct) qui retourne le prix après réduction : prix * (1 - remise_pct / 100).',
      'Arrondis le résultat à 2 décimales avec round(..., 2).',
    ],
    starterCode: `def prix_final(prix, remise_pct):
    # Calcule et retourne le prix final arrondi à 2 décimales
    pass

print(prix_final(200, 15))`,
    expectedOutputExample: '170.0',
    solutionCode: `def prix_final(prix, remise_pct):
    return round(prix * (1 - remise_pct / 100), 2)

print(prix_final(200, 15))`,
    explanation:
      'Une remise de 15 % revient à multiplier le prix par (1 - 0.15) = 0.85.',
    tests: [
      {
        id: 't13-fn',
        label: 'Calcule le prix après remise pour plusieurs pourcentages',
        hint: 'Formule : round(prix * (1 - remise_pct / 100), 2).',
        assertionScript: `fn = ns.get('prix_final')
assert callable(fn), "Définis la fonction prix_final(prix, remise_pct)"
assert fn(200, 15) == 170.0
assert fn(100, 25) == 75.0
assert fn(80, 0) == 80.0`,
      },
    ],
  },
  {
    id: 'py-ex-14',
    number: 14,
    level: 'avance',
    title: 'Manipuler les dictionnaires',
    durationMin: 18,
    description: 'Calcule la moyenne d’un bulletin stocké dans un dictionnaire {matiere: note}.',
    instructions: [
      'Définis moyenne_bulletin(bulletin) prenant un dictionnaire {matiere: note}.',
      'La fonction doit retourner la moyenne des valeurs du dictionnaire.',
    ],
    starterCode: `def moyenne_bulletin(bulletin):
    # Additionne les notes du dictionnaire et divise par son nombre de matières
    pass

notes_aya = {"Maths": 16, "Français": 14, "Informatique": 18}
print(moyenne_bulletin(notes_aya))`,
    expectedOutputExample: '16.0',
    solutionCode: `def moyenne_bulletin(bulletin):
    notes = list(bulletin.values())
    return sum(notes) / len(notes)

notes_aya = {"Maths": 16, "Français": 14, "Informatique": 18}
print(moyenne_bulletin(notes_aya))`,
    explanation:
      'bulletin.values() extrait toutes les notes du dictionnaire, puis sum()/len() donne la moyenne.',
    tests: [
      {
        id: 't14-fn',
        label: 'Calcule correctement la moyenne de n’importe quel dictionnaire de notes',
        hint: 'Utilise bulletin.values() pour récupérer les notes.',
        assertionScript: `fn = ns.get('moyenne_bulletin')
assert callable(fn), "Définis la fonction moyenne_bulletin(bulletin)"
assert abs(fn({"Maths": 16, "Français": 14, "Informatique": 18}) - 16.0) < 1e-6
assert abs(fn({"SVT": 10, "Anglais": 20}) - 15.0) < 1e-6`,
      },
    ],
  },
  {
    id: 'py-ex-15',
    number: 15,
    level: 'avance',
    title: 'Créer une calculatrice',
    durationMin: 20,
    description: 'Implémente une calculatrice gérant +, -, *, / et la division par zéro.',
    instructions: [
      'Définis calculer(a, b, op) qui retourne :',
      '• a + b si op == "+"',
      '• a - b si op == "-"',
      '• a * b si op == "*"',
      '• a / b si op == "/" (ou "Erreur : division par zéro" si b == 0).',
    ],
    starterCode: `def calculer(a, b, op):
    # Gère +, -, *, / et b == 0
    pass

print(calculer(12, 4, "+"))
print(calculer(10, 0, "/"))`,
    expectedOutputExample: `16
Erreur : division par zéro`,
    solutionCode: `def calculer(a, b, op):
    if op == "+":
        return a + b
    elif op == "-":
        return a - b
    elif op == "*":
        return a * b
    elif op == "/":
        if b == 0:
            return "Erreur : division par zéro"
        return a / b
    return "Opérateur inconnu"`,
    explanation:
      'Tester b == 0 avant de diviser évite une erreur ZeroDivisionError.',
    tests: [
      {
        id: 't15-ops',
        label: 'Addition, soustraction, multiplication et division exactes',
        hint: 'Teste chaque opérateur "+", "-", "*", "/".',
        assertionScript: `fn = ns.get('calculer')
assert callable(fn), "Définis la fonction calculer(a, b, op)"
assert fn(12, 4, "+") == 16
assert fn(12, 4, "-") == 8
assert fn(12, 4, "*") == 48
assert fn(12, 4, "/") == 3.0`,
      },
      {
        id: 't15-zero',
        label: 'Protège contre la division par zéro sans planter',
        hint: 'Si op == "/" et b == 0, retourne un message d’erreur (str).',
        assertionScript: `fn = ns.get('calculer')
res = fn(10, 0, "/")
assert isinstance(res, str) and "zéro" in res.lower() or "zero" in res.lower() or "erreur" in res.lower()`,
      },
    ],
  },
  {
    id: 'py-ex-16',
    number: 16,
    level: 'avance',
    title: 'Développer un jeu de devinettes',
    durationMin: 20,
    description: 'Crée la logique de comparaison d’un jeu « Plus grand / Plus petit / Bravo ! ».',
    instructions: [
      'Définis verifier_devinette(secret, essai) qui retourne :',
      '• "Trop petit" si essai < secret',
      '• "Trop grand" si essai > secret',
      '• "Bravo !" si essai == secret',
    ],
    starterCode: `def verifier_devinette(secret, essai):
    # Retourne "Trop petit", "Trop grand" ou "Bravo !"
    pass

print(verifier_devinette(42, 30))
print(verifier_devinette(42, 42))`,
    expectedOutputExample: `Trop petit
Bravo !`,
    solutionCode: `def verifier_devinette(secret, essai):
    if essai < secret:
        return "Trop petit"
    elif essai > secret:
        return "Trop grand"
    else:
        return "Bravo !"

print(verifier_devinette(42, 30))
print(verifier_devinette(42, 42))`,
    explanation:
      'Cette fonction peut ensuite être appelée dans une boucle while tant que le joueur n’a pas trouvé.',
    tests: [
      {
        id: 't16-fn',
        label: 'Retourne "Trop petit", "Trop grand" et "Bravo !" selon les essais',
        hint: 'Compare essai avec secret (<, >, ==).',
        assertionScript: `fn = ns.get('verifier_devinette')
assert callable(fn), "Définis la fonction verifier_devinette(secret, essai)"
assert fn(42, 10) == "Trop petit"
assert fn(42, 99) == "Trop grand"
assert fn(42, 42) == "Bravo !"`,
      },
    ],
  },
  {
    id: 'py-ex-17',
    number: 17,
    level: 'avance',
    title: 'Créer un programme de gestion des notes',
    durationMin: 22,
    description: 'Analyse complète d’une liste de notes : moyenne, meilleure note, plus basse note et nombre d’admis.',
    instructions: [
      'Définis analyser_notes(notes) qui retourne un dictionnaire contenant les clés :',
      '"moyenne" (float arrondi à 2 décimales), "max", "min", et "admis" (nombre de notes >= 10).',
    ],
    starterCode: `def analyser_notes(notes):
    # Retourne {"moyenne": ..., "max": ..., "min": ..., "admis": ...}
    pass

print(analyser_notes([12, 8, 16, 10, 14]))`,
    expectedOutputExample: "{'moyenne': 12.0, 'max': 16, 'min': 8, 'admis': 4}",
    solutionCode: `def analyser_notes(notes):
    admis = 0
    for n in notes:
        if n >= 10:
            admis += 1
    return {
        "moyenne": round(sum(notes) / len(notes), 2),
        "max": max(notes),
        "min": min(notes),
        "admis": admis,
    }

print(analyser_notes([12, 8, 16, 10, 14]))`,
    explanation:
      'Rassembler plusieurs statistiques dans un dictionnaire facilite la lecture et la réutilisation.',
    tests: [
      {
        id: 't17-dict',
        label: 'Retourne un dictionnaire valide avec moyenne, max, min et admis',
        hint: 'Vérifie exactement les noms des 4 clés : "moyenne", "max", "min", "admis".',
        assertionScript: `fn = ns.get('analyser_notes')
assert callable(fn), "Définis la fonction analyser_notes(notes)"
r1 = fn([12, 8, 16, 10, 14])
assert isinstance(r1, dict)
assert r1.get('moyenne') == 12.0 and r1.get('max') == 16 and r1.get('min') == 8 and r1.get('admis') == 4
r2 = fn([5, 15, 10])
assert r2.get('moyenne') == 10.0 and r2.get('max') == 15 and r2.get('min') == 5 and r2.get('admis') == 2`,
      },
    ],
  },
  {
    id: 'py-ex-18',
    number: 18,
    level: 'avance',
    title: 'Réaliser un mini-projet complet',
    durationMin: 25,
    description: 'Mini-projet : génère automatiquement le bulletin formaté d’un élève.',
    instructions: [
      'Définis generer_bulletin(nom, notes) qui retourne une phrase formatée contenant :',
      'le nom en majuscules, la moyenne arrondie à 2 décimales et "Admis" si moyenne >= 10 sinon "Non admis".',
      'Exemple : generer_bulletin("Salma", [14, 16]) -> "SALMA - Moyenne : 15.0/20 - Admis".',
    ],
    starterCode: `def generer_bulletin(nom, notes):
    # Calcule moyenne, statut et retourne la phrase complète
    pass

print(generer_bulletin("Salma", [14, 16]))`,
    expectedOutputExample: 'SALMA - Moyenne : 15.0/20 - Admis',
    solutionCode: `def generer_bulletin(nom, notes):
    moy = round(sum(notes) / len(notes), 2)
    statut = "Admis" if moy >= 10 else "Non admis"
    return f"{nom.upper()} - Moyenne : {moy}/20 - {statut}"

print(generer_bulletin("Salma", [14, 16]))`,
    explanation:
      'Ce mini-projet réunit chaînes (.upper()), listes (sum/len), conditions et f-strings !',
    tests: [
      {
        id: 't18-fn',
        label: 'Produit la fiche exacte pour élève admis et élève non admis',
        hint: 'Utilise nom.upper(), calcule la moyenne et distingue Admis / Non admis.',
        assertionScript: `fn = ns.get('generer_bulletin')
assert callable(fn), "Définis la fonction generer_bulletin(nom, notes)"
res1 = str(fn("Salma", [14, 16]))
assert "SALMA" in res1 and "15" in res1 and "Admis" in res1 and "Non admis" not in res1
res2 = str(fn("Adam", [7, 9]))
assert "ADAM" in res2 and "8" in res2 and "Non admis" in res2`,
      },
    ],
  },
];

export const PYTHON_CHALLENGES: PythonChallenge[] = [
  {
    id: 'py-chal-1',
    number: 1,
    difficulty: 'Facile',
    title: 'Défi 1 : Afficher les nombres de 1 à 100',
    durationMin: 10,
    objectives: [
      'Utiliser une boucle for et range() avec les bonnes bornes.',
      'Afficher tous les entiers de 1 jusqu’à 100 inclus, un par ligne.',
    ],
    description:
      'Écris un programme qui affiche tous les nombres entiers de 1 à 100 inclus dans la console.',
    starterCode: `# Affiche tous les nombres de 1 à 100
for i in range(...):
    print(i)`,
    expectedOutputExample: `1
2
3
...
100`,
    solutionCode: `for i in range(1, 101):
    print(i)`,
    explanation:
      'En Python, range(1, 101) commence à 1 et s’arrête juste avant 101, donc affiche exactement 1 à 100.',
    tests: [
      {
        id: 'c1-100',
        label: 'Affiche exactement les 100 entiers de 1 à 100 dans l’ordre',
        hint: 'Utilise range(1, 101) pour inclure le nombre 100.',
        assertionScript: `vals = [int(ln.strip()) for ln in lines if ln.strip()]
assert vals == list(range(1, 101)), f"Attendu 1 à 100 (100 lignes), obtenu {len(vals)} élément(s) commençant par {vals[:3]} et finissant par {vals[-3:]}"`,
      },
    ],
  },
  {
    id: 'py-chal-2',
    number: 2,
    difficulty: 'Facile',
    title: 'Défi 2 : Trouver le plus grand de 8 nombres prédéfinis',
    durationMin: 12,
    objectives: [
      'Manipuler une liste de 8 nombres.',
      'Trouver et afficher la plus grande valeur.',
    ],
    description:
      'À partir de la liste nombres = [18, 42, 7, 95, 23, 64, 11, 88], trouve et affiche le plus grand nombre.',
    starterCode: `nombres = [18, 42, 7, 95, 23, 64, 11, 88]
# Trouve et affiche le plus grand nombre (plus_grand)`,
    expectedOutputExample: 'Le plus grand nombre est : 95',
    solutionCode: `nombres = [18, 42, 7, 95, 23, 64, 11, 88]
plus_grand = nombres[0]
for n in nombres:
    if n > plus_grand:
        plus_grand = n
print("Le plus grand nombre est :", plus_grand)`,
    explanation:
      'En initialisant plus_grand au premier élément puis en comparant chaque élément, on trouve 95 (ou directement max(nombres)).',
    tests: [
      {
        id: 'c2-list',
        label: 'Conserve la liste nombres de 8 éléments et trouve 95',
        hint: 'Garde la liste nombres donnée et affiche le résultat 95.',
        assertionScript: `assert isinstance(ns.get('nombres'), list) and len(ns['nombres']) == 8, "Conserve la liste nombres de 8 nombres"
assert "95" in stdout, "La console doit afficher le maximum 95"`,
      },
    ],
  },
  {
    id: 'py-chal-3',
    number: 3,
    difficulty: 'Intermédiaire',
    title: "Défi 3 : Calculer la moyenne d'une classe",
    durationMin: 15,
    objectives: [
      'Parcourir une liste de notes ou utiliser sum() / len().',
      'Retourner une moyenne précise et l’afficher.',
    ],
    description:
      'Définis une fonction moyenne_classe(notes) qui calcule et retourne la moyenne de n’importe quelle liste de notes, puis affiche la moyenne de [14, 16, 12, 18, 15].',
    starterCode: `def moyenne_classe(notes):
    # Retourne la moyenne des notes de la classe
    pass

notes_classe = [14, 16, 12, 18, 15]
print("Moyenne :", moyenne_classe(notes_classe))`,
    expectedOutputExample: 'Moyenne : 15.0',
    solutionCode: `def moyenne_classe(notes):
    total = 0
    for note in notes:
        total += note
    return total / len(notes)

notes_classe = [14, 16, 12, 18, 15]
print("Moyenne :", moyenne_classe(notes_classe))`,
    explanation:
      'On additionne toutes les notes puis on divise par len(notes) pour fonctionner avec n’importe quelle taille de classe.',
    tests: [
      {
        id: 'c3-fn',
        label: 'moyenne_classe fonctionne pour des classes de tailles différentes',
        hint: 'Utilise len(notes) au lieu de diviser par un nombre fixe comme 5.',
        assertionScript: `fn = ns.get('moyenne_classe')
assert callable(fn), "Définis la fonction moyenne_classe(notes)"
assert abs(fn([14, 16, 12, 18, 15]) - 15.0) < 1e-6
assert abs(fn([10, 20]) - 15.0) < 1e-6
assert abs(fn([12, 14, 16]) - 14.0) < 1e-6`,
      },
      {
        id: 'c3-out',
        label: 'Affiche la moyenne 15.0 dans la console',
        hint: 'Appelle print(moyenne_classe(notes_classe)).',
        assertionScript: `assert "15" in stdout`,
      },
    ],
  },
  {
    id: 'py-chal-4',
    number: 4,
    difficulty: 'Intermédiaire',
    title: 'Défi 4 : Créer une table de multiplication',
    durationMin: 15,
    objectives: [
      'Combiner une saisie input() avec une boucle for.',
      'Afficher les 10 résultats de 1 à 10.',
    ],
    description:
      'Demande un entier avec int(input("Nombre : ")) puis affiche sa table de multiplication de 1 à 10.',
    starterCode: `n = int(input("Nombre : "))
# Affiche la table de n de 1 à 10`,
    expectedOutputExample: `Nombre : 8
8 x 1 = 8
8 x 2 = 16
...
8 x 10 = 80`,
    solutionCode: `n = int(input("Nombre : "))
for i in range(1, 11):
    print(f"{n} x {i} = {n * i}")`,
    explanation:
      'int(input(...)) lit le nombre choisi par l’utilisateur, puis range(1, 11) génère les 10 lignes.',
    tests: [
      {
        id: 'c4-8',
        label: 'Teste avec la saisie 8 : produit 8, 16, 24, ..., 80',
        hint: 'Lit le nombre avec int(input(...)) puis boucle de 1 à 10.',
        stdinLines: ['8'],
        assertionScript: `for m in range(1, 11):
    assert str(8 * m) in stdout, f"Le produit 8 x {m} = {8 * m} doit apparaître"`,
      },
      {
        id: 'c4-9',
        label: 'Teste avec la saisie 9 : produit 9, 18, 27, ..., 90',
        hint: 'Ton programme ne doit pas coder 8 en dur : il doit utiliser la valeur saisie via input().',
        stdinLines: ['9'],
        assertionScript: `for m in range(1, 11):
    assert str(9 * m) in stdout, f"Le produit 9 x {m} = {9 * m} doit apparaître"`,
      },
    ],
  },
  {
    id: 'py-chal-5',
    number: 5,
    difficulty: 'Avancé',
    title: 'Défi 5 : Créer une calculatrice',
    durationMin: 20,
    objectives: [
      'Lire deux nombres et un opérateur (+, -, *, /) avec input().',
      'Calculer le résultat exact et gérer la division par zéro.',
    ],
    description:
      'Écris une calculatrice interactive lisant 3 entrées via input() dans cet ordre : 1) premier nombre (float), 2) opérateur (+, -, *, /), 3) deuxième nombre (float), puis affichant le résultat.',
    starterCode: `a = float(input("Premier nombre : "))
op = input("Opérateur (+, -, *, /) : ").strip()
b = float(input("Deuxième nombre : "))

# Effectue le calcul selon op et affiche le résultat`,
    expectedOutputExample: `Premier nombre : 12
Opérateur (+, -, *, /) : *
Deuxième nombre : 5
Résultat : 60.0`,
    solutionCode: `a = float(input("Premier nombre : "))
op = input("Opérateur (+, -, *, /) : ").strip()
b = float(input("Deuxième nombre : "))

if op == "+":
    print("Résultat :", a + b)
elif op == "-":
    print("Résultat :", a - b)
elif op == "*":
    print("Résultat :", a * b)
elif op == "/":
    if b == 0:
        print("Erreur : division par zéro impossible")
    else:
        print("Résultat :", a / b)
else:
    print("Opérateur invalide")`,
    explanation:
      'Les 3 input() récupèrent les opérandes et l’opérateur, puis if/elif exécute l’opération demandée.',
    tests: [
      {
        id: 'c5-add',
        label: 'Addition interactive (14 + 6 = 20)',
        hint: 'Lis d’abord a, puis op, puis b via input().',
        stdinLines: ['14', '+', '6'],
        assertionScript: `assert "20" in stdout, f"Attendu 20 pour 14 + 6, obtenu : {stdout}"`,
      },
      {
        id: 'c5-mul',
        label: 'Multiplication interactive (7 * 8 = 56)',
        hint: 'Vérifie la branche op == "*".',
        stdinLines: ['7', '*', '8'],
        assertionScript: `assert "56" in stdout, f"Attendu 56 pour 7 * 8, obtenu : {stdout}"`,
      },
      {
        id: 'c5-div0',
        label: 'Gère la division par zéro sans erreur Python',
        hint: 'Vérifie b == 0 avant de calculer a / b.',
        stdinLines: ['10', '/', '0'],
        assertionScript: `low = stdout.lower()
assert "zéro" in low or "zero" in low or "erreur" in low or "impossible" in low, "Affiche un message d'erreur si b == 0"`,
      },
    ],
  },
  {
    id: 'py-chal-6',
    number: 6,
    difficulty: 'Avancé',
    title: 'Défi 6 : Développer un jeu de devinettes',
    durationMin: 25,
    objectives: [
      'Utiliser une boucle while pour répéter les tentatives du joueur.',
      'Guider le joueur avec « Plus grand » ou « Plus petit » jusqu’à la victoire.',
    ],
    description:
      'Écris une fonction jouer_devinette(secret) qui utilise input() dans une boucle while pour demander des essais jusqu’à ce que le joueur trouve secret : affiche "Plus grand" si essai < secret, "Plus petit" si essai > secret, et "Bravo" puis arrête la boucle quand essai == secret.',
    starterCode: `def jouer_devinette(secret):
    trouve = False
    while not trouve:
        essai = int(input("Devine le nombre : "))
        # Compare essai et secret et affiche Plus grand / Plus petit / Bravo

# Décommente pour tester en direct :
# import random
# jouer_devinette(random.randint(1, 20))`,
    expectedOutputExample: `Devine le nombre : 10
Plus grand
Devine le nombre : 15
Bravo ! Tu as trouvé !`,
    solutionCode: `def jouer_devinette(secret):
    while True:
        essai = int(input("Devine le nombre : "))
        if essai < secret:
            print("Plus grand")
        elif essai > secret:
            print("Plus petit")
        else:
            print("Bravo ! Tu as trouvé !")
            break`,
    explanation:
      'La boucle while True combinée à break s’arrête exactement quand le joueur devine le nombre secret.',
    tests: [
      {
        id: 'c6-game',
        label: 'Guide le joueur avec Plus grand / Plus petit puis termine avec Bravo sur la bonne valeur',
        hint: 'Définis jouer_devinette(secret), lis int(input(...)) en boucle et sors avec break quand essai == secret.',
        stdinLines: ['5', '20', '12'],
        assertionScript: `fn = ns.get('jouer_devinette')
assert callable(fn), "Définis la fonction jouer_devinette(secret)"
fn(12)
low = get_stdout().lower()
assert "grand" in low, "Affiche 'Plus grand' quand essai (5) < secret (12)"
assert "petit" in low, "Affiche 'Plus petit' quand essai (20) > secret (12)"
assert "bravo" in low, "Affiche 'Bravo' quand essai (12) == secret (12)"`,
      },
    ],
  },
];
