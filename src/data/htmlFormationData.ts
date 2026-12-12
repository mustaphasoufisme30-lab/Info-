import type {
  HtmlChallenge,
  HtmlPracticeExercise,
  WebChapter,
} from '../utils/formationLogic';

export const SAMPLE_INLINE_IMAGE_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='180' viewBox='0 0 320 180'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%231d4ed8'/%3E%3Cstop offset='100%25' stop-color='%230284c7'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='320' height='180' rx='18' fill='url(%23g)'/%3E%3Crect x='24' y='26' width='272' height='128' rx='12' fill='rgba(255,255,255,0.16)' stroke='rgba(255,255,255,0.35)'/%3E%3Ccircle cx='88' cy='90' r='30' fill='%23fef08a'/%3E%3Cpath d='M138 118l28-36 24 26 22-28 40 38z' fill='%23bbf7d0'/%3E%3Ctext x='160' y='152' text-anchor='middle' font-family='sans-serif' font-size='14' font-weight='bold' fill='%23ffffff'%3EInformatique Coll%C3%A8ge%3C/text%3E%3C/svg%3E";

export const INITIAL_HTML_CODE = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Ma première page</title>
</head>
<body>
  <h1>Bienvenue sur mon site Web</h1>
  <p>Je viens de créer ma première page HTML !</p>
  <h2>Mes loisirs</h2>
  <ul>
    <li>Informatique</li>
    <li>Programmation</li>
    <li>Internet</li>
  </ul>
</body>
</html>`;

export const HTML_COURSE_OBJECTIVES: string[] = [
  'Comprendre la structure complète d’une page Web HTML5 (DOCTYPE, head, body) et le rôle des balises.',
  'Rédiger des pages structurées avec titres, paragraphes, mise en forme du texte, listes, liens et images.',
  'Construire des tableaux de données (lignes, en-têtes, fusions) et des formulaires interactifs complets.',
  'Organiser un vrai mini-site professionnel avec les balises sémantiques HTML5 (header, nav, main, footer).',
  'Pratiquer directement dans le navigateur avec le simulateur HTML temps réel, les 13 exercices guidés et 5 défis.',
];

export const HTML_CHAPTERS: WebChapter[] = [
  {
    id: 'web-ch-1',
    number: 1,
    title: 'Introduction au HTML',
    durationMin: 12,
    topics: [
      "Qu'est-ce que HTML ?",
      'À quoi sert HTML ?',
      "Structure d'une page Web",
      'Fonctionnement des balises',
      'Différence entre HTML, CSS et JavaScript',
    ],
    summary:
      'Découvre ce qu’est le langage HTML, comment fonctionnent les balises et comment HTML, CSS et JavaScript collaborent pour afficher un site Web.',
    explanation: [
      'HTML signifie HyperText Markup Language (langage de balisage hypertexte). Ce n’est pas un langage de calcul compliqué, mais un langage qui décrit la structure et le contenu d’une page Web (titres, paragraphes, images, liens, tableaux).',
      'HTML utilise des balises écrites entre chevrons < et >. La plupart fonctionnent par paire : une balise ouvrante comme <p> et une balise fermante avec un slash </p>. Le texte placé entre les deux est interprété par le navigateur.',
      'Sur le Web, trois langages travaillent ensemble : HTML construit le squelette (le contenu), CSS gère l’habillage visuel (couleurs, polices, mise en page), et JavaScript ajoute l’interactivité dynamique (clics, calculs, animations).',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Découverte du Web</title>
</head>
<body>
  <h1>Le trio du Web</h1>
  <p><strong>HTML</strong> crée la structure de la page.</p>
  <p style="color:#1d4ed8;"><strong>CSS</strong> ajoute les couleurs et la mise en page.</p>
  <p><em>JavaScript</em> rend les boutons interactifs.</p>
</body>
</html>`,
    previewSummary: 'Un titre principal bleu/noir suivi de trois paragraphes présentant HTML, CSS et JavaScript.',
    illustrationTitle: 'Anatomie d’une balise et trio du Web',
    illustrationElements: [
      { tag: '<balise>Contenu</balise>', role: 'Balise ouvrante + contenu + balise fermante' },
      { tag: 'HTML', role: 'Structure et texte de la page (le squelette)' },
      { tag: 'CSS', role: 'Couleurs, polices et placement (le style)' },
      { tag: 'JavaScript', role: 'Actions et interactivité (le cerveau)' },
    ],
    expectedResult:
      'Le navigateur n’affiche jamais les symboles <p> ou <h1> à l’écran : il les transforme en grand titre et en paragraphes bien espacés.',
    tip: 'Pense toujours à fermer chaque balise dans l’ordre inverse de son ouverture : <p><strong>Texte</strong></p>.',
    mistakeToAvoid: 'Oublier la barre oblique / dans la balise fermante (écrire <p> au lieu de </p>).',
    correctedExercises: [
      {
        title: 'Exercice 1 : Identifier HTML, CSS et balises',
        instructions:
          'Crée une petite page contenant un titre <h1> présentant ton langage préféré et deux paragraphes expliquant la différence entre HTML et CSS.',
        starterCode: `<h1>...</h1>\n<p>...</p>`,
        solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Découvrir le HTML</h1>
  <p>HTML sert à organiser le texte, les images et les liens d'une page Web.</p>
  <p>CSS sert à décorer la page avec des couleurs et des polices.</p>
</body>
</html>`,
        expectedResult: 'Un grand titre suivi de deux paragraphes clairs sans afficher les balises.',
      },
    ],
    quiz: [
      {
        id: 'web-1-q1',
        question: 'Que signifie le sigle HTML ?',
        options: [
          'HyperText Markup Language',
          'High Tech Modern Layout',
          'Home Tool Management Link',
          'Hyperlink Transfer Machine Logic',
        ],
        correctIndex: 0,
        explanation: 'HTML veut dire HyperText Markup Language : un langage de balisage pour structurer le Web.',
      },
      {
        id: 'web-1-q2',
        question: 'Quel est le rôle principal du langage HTML par rapport au CSS et au JavaScript ?',
        options: [
          'Dessiner uniquement des animations 3D',
          'Construire la structure et le contenu de la page',
          'Remplacer le navigateur Chrome ou Firefox',
          'Gérer le mot de passe du routeur Wi-Fi',
        ],
        correctIndex: 1,
        explanation: 'HTML définit la structure et le contenu, CSS définit le style et JavaScript gère l’interactivité.',
      },
      {
        id: 'web-1-q3',
        question: 'Comment reconnaît-on une balise fermante en HTML ?',
        options: [
          'Elle commence par un point-virgule ;',
          'Elle contient un slash après le chevron ouvrant, ex : </p>',
          'Elle est écrite obligatoirement en majuscules',
          'Elle se termine par un point d’interrogation ?',
        ],
        correctIndex: 1,
        explanation: 'Une balise fermante s’écrit toujours avec </nom>, par exemple </p> ou </h1>.',
      },
    ],
  },
  {
    id: 'web-ch-2',
    number: 2,
    title: 'Structure d’un document HTML',
    durationMin: 14,
    topics: ['DOCTYPE', 'html', 'head', 'title', 'body', 'Création de la première page HTML'],
    summary:
      'Apprends le squelette officiel d’une page HTML5 valide : DOCTYPE, html, head, title et body.',
    explanation: [
      'Tout fichier Web commence par <!DOCTYPE html>. Cette déclaration indique au navigateur qu’il doit lire la page selon les règles modernes de HTML5.',
      'La balise racine <html>...</html> englobe toute la page. Elle contient exactement deux grandes parties : <head> (l’en-tête invisible) et <body> (le corps visible).',
      'Dans <head>, on place les réglages techniques : <meta charset="UTF-8"> pour bien afficher les accents français (é, à, ç) et <title>...</title> pour le titre de l’onglet du navigateur. Dans <body>, on met tout ce que l’utilisateur voit à l’écran.',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Ma première page</title>
</head>
<body>
  <h1>Bienvenue dans mon collège</h1>
  <p>Tout ce qui est dans &lt;body&gt; s'affiche dans la fenêtre.</p>
</body>
</html>`,
    previewSummary: 'Le navigateur règle les accents en UTF-8, nomme l’onglet "Ma première page" et affiche le titre et le paragraphe.',
    illustrationTitle: 'Les 5 zones obligatoires d’un fichier .html',
    illustrationElements: [
      { tag: '<!DOCTYPE html>', role: 'Annonce HTML5 au navigateur' },
      { tag: '<html lang="fr">', role: 'Conteneur racine en français' },
      { tag: '<head>', role: 'Métadonnées invisibles (charset, title)' },
      { tag: '<title>', role: 'Nom affiché dans l’onglet du navigateur' },
      { tag: '<body>', role: 'Contenu visible de la page Web' },
    ],
    expectedResult:
      'Une page proprement encodée avec accents corrects et un titre d’onglet clair.',
    tip: 'Enregistre toujours ton fichier avec l’extension .html (par exemple index.html) en encodage UTF-8.',
    mistakeToAvoid: 'Écrire des paragraphes <p> ou des titres <h1> à l’intérieur de <head> au lieu de <body>.',
    correctedExercises: [
      {
        title: 'Exercice 1 : Construire un squelette complet',
        instructions:
          'Rédige la structure complète d’une page HTML5 dont l’onglet s’appelle "Mon Portfolio" et qui affiche un titre "Bonjour !" dans le corps.',
        starterCode: `<!DOCTYPE html>\n<html>\n  ...\n</html>`,
        solutionCode: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Mon Portfolio</title>
</head>
<body>
  <h1>Bonjour !</h1>
  <p>Voici la structure complète de ma page HTML5.</p>
</body>
</html>`,
        expectedResult: 'Titre d’onglet "Mon Portfolio" et message "Bonjour !" visible dans la page.',
      },
    ],
    quiz: [
      {
        id: 'web-2-q1',
        question: 'À quoi sert la balise <title> placée dans <head> ?',
        options: [
          'Afficher un énorme titre rouge en haut du texte',
          'Définir le texte affiché dans l’onglet du navigateur',
          'Insérer un fichier vidéo',
          'Créer un retour à la ligne',
        ],
        correctIndex: 1,
        explanation: '<title> définit le titre de l’onglet du navigateur et le nom affiché dans les favoris.',
      },
      {
        id: 'web-2-q2',
        question: 'Où doit-on écrire les textes, images et tableaux visibles par le visiteur ?',
        options: ['Dans <head>', 'Avant <!DOCTYPE html>', 'Dans <body>', 'Dans <meta>'],
        correctIndex: 2,
        explanation: 'La balise <body> contient l’ensemble du contenu visible à l’écran.',
      },
      {
        id: 'web-2-q3',
        question: 'Quelle balise permet d’afficher correctement les accents français (é, è, à) ?',
        options: [
          '<meta charset="UTF-8">',
          '<accent lang="true">',
          '<title>UTF-8</title>',
          '<hr>',
        ],
        correctIndex: 0,
        explanation: '<meta charset="UTF-8"> active l’encodage universel qui supporte les accents et caractères spéciaux.',
      },
    ],
  },
  {
    id: 'web-ch-3',
    number: 3,
    title: 'Les titres et les paragraphes',
    durationMin: 12,
    topics: ['h1 à h6', 'p', 'br', 'hr'],
    summary:
      'Organise tes textes comme dans un livre grâce aux 6 niveaux de titres (h1 à h6), aux paragraphes (p), aux sauts de ligne (br) et aux séparateurs (hr).',
    explanation: [
      'HTML propose 6 niveaux de titres : <h1> (le plus important, pour le titre principal de la page) jusqu’à <h6> (le plus petit sous-titre). Respecter cet ordre aide les lecteurs et les moteurs de recherche.',
      'La balise <p>...</p> crée un paragraphe avec une marge automatique au-dessus et en dessous. Même si tu appuies 5 fois sur Entrée dans ton code, le navigateur ignore les retours à la ligne ordinaires.',
      'Pour forcer un retour à la ligne simple à l’intérieur d’un paragraphe (comme une adresse postale ou un poème), utilise <br>. Pour tracer une ligne horizontale de séparation entre deux parties, utilise <hr>. Ces deux balises sont orphelines (pas de balise fermante).',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Journal du Collège</h1>
  <h2>Édition de Printemps</h2>
  <h3>Rubrique Sciences</h3>
  <p>Voici le premier paragraphe d'actualités.<br>Cette phrase passe juste à la ligne suivante.</p>
  <hr>
  <h4>Note de la rédaction</h4>
  <p>Les clubs ouvrent chaque mercredi après-midi.</p>
</body>
</html>`,
    previewSummary: 'Titres décroissants h1 à h4, un retour à la ligne <br> et une barre horizontale <hr>.',
    illustrationTitle: 'Hiérarchie typographique HTML',
    illustrationElements: [
      { tag: '<h1> ... <h6>', role: '6 niveaux de titres (h1 = titre principal)' },
      { tag: '<p>...</p>', role: 'Paragraphe de texte espacé automatiquement' },
      { tag: '<br>', role: 'Saut de ligne simple (balise orpheline)' },
      { tag: '<hr>', role: 'Ligne horizontale de séparation' },
    ],
    expectedResult:
      'Une hiérarchie nette où h1 domine h2 et h3, séparée proprement par un trait horizontal.',
    tip: 'Utilise un seul <h1> par page pour le grand titre, puis <h2> pour les chapitres et <h3> pour les sous-parties.',
    mistakeToAvoid: 'Choisir <h4> au lieu de <h2> uniquement pour avoir une taille plus petite : garde l’ordre logique h1 -> h2 -> h3.',
    correctedExercises: [
      {
        title: 'Exercice 1 : Fiche d’adresse avec sauts de ligne',
        instructions:
          'Affiche un titre <h1> "Mon Collège", un trait <hr>, un titre <h2> "Adresse" et un paragraphe utilisant <br> sur 3 lignes.',
        starterCode: `<h1>Mon Collège</h1>`,
        solutionCode: `<h1>Mon Collège</h1>
<hr>
<h2>Adresse</h2>
<p>Collège Al Amal<br>Rue de la Science<br>Fès, Maroc</p>`,
        expectedResult: 'Titre, ligne horizontale, sous-titre et adresse affichée sur 3 lignes serrées.',
      },
    ],
    quiz: [
      {
        id: 'web-3-q1',
        question: 'Quelle balise représente le titre le plus important de la page ?',
        options: ['<h6>', '<h1>', '<p>', '<title>'],
        correctIndex: 1,
        explanation: '<h1> est le niveau de titre le plus élevé dans le corps de la page.',
      },
      {
        id: 'web-3-q2',
        question: 'Quelle balise insère un simple retour à la ligne sans ouvrir un nouveau paragraphe ?',
        options: ['<hr>', '<nl>', '<br>', '<break>'],
        correctIndex: 2,
        explanation: '<br> (Break) force un retour à la ligne à l’intérieur d’un bloc.',
      },
      {
        id: 'web-3-q3',
        question: 'Que dessine la balise <hr> ?',
        options: [
          'Un tableau à deux colonnes',
          'Une ligne horizontale de séparation',
          'Un lien hypertexte rouge',
          'Une image centrée',
        ],
        correctIndex: 1,
        explanation: '<hr> (Horizontal Rule) trace une ligne horizontale séparant deux sections.',
      },
    ],
  },
  {
    id: 'web-ch-4',
    number: 4,
    title: 'Mise en forme du texte',
    durationMin: 12,
    topics: ['strong', 'em', 'mark', 'small', 'sup', 'sub'],
    summary:
      'Mets en valeur les mots importants, les formules mathématiques ou chimiques et les remarques avec les balises sémantiques de texte.',
    explanation: [
      'Pour indiquer qu’un mot est très important, on utilise <strong>...</strong> (affiché en gras). Pour insister sur un mot avec emphase, on utilise <em>...</em> (affiché en italique).',
      'La balise <mark>...</mark> surligne le texte en jaune comme un stabilo. La balise <small>...</small> réduit la taille pour une mention légale ou une note discrète.',
      'Pour les sciences et les maths, <sup>...</sup> place un texte en exposant (ex : 10² ou 1er) et <sub>...</sub> le place en indice (ex : H₂O ou CO₂).',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Fiche de Sciences &amp; Français</h1>
  <p>Attention : le mot <strong>important</strong> est en gras et <em>l'emphase</em> est en italique.</p>
  <p>Pense à <mark>réviser ce chapitre</mark> avant le contrôle.</p>
  <p>Formule de l'eau : H<sub>2</sub>O · Aire du carré : c<sup>2</sup></p>
  <p><small>Note : document rédigé en classe d'informatique.</small></p>
</body>
</html>`,
    previewSummary: 'Mots en gras, italique, surligné jaune, indice H₂O, exposant c² et petite note.',
    illustrationTitle: 'Les 6 balises d’enrichissement du texte',
    illustrationElements: [
      { tag: '<strong>', role: 'Texte très important (gras)' },
      { tag: '<em>', role: 'Mot mis en relief (italique)' },
      { tag: '<mark>', role: 'Texte surligné en jaune' },
      { tag: '<small>', role: 'Mention secondaire plus petite' },
      { tag: '<sup> / <sub>', role: 'Exposant (x²) et indice (H₂O)' },
    ],
    expectedResult:
      'Chaque formule scientifique et mot clé ressort clairement sans CSS complexe.',
    tip: 'Préfère <strong> et <em> aux anciennes balises <b> et <i> car elles donnent aussi du sens aux lecteurs d’écran.',
    mistakeToAvoid: 'Confondre <sup> (en haut : m²) et <sub> (en bas : CO₂).',
    correctedExercises: [
      {
        title: 'Exercice 1 : Équation et surlignage',
        instructions:
          'Écris une phrase contenant la formule CO₂ avec <sub>, le carré 5² avec <sup>, et un mot surligné avec <mark>.',
        starterCode: `<p>La formule du dioxyde de carbone est ...</p>`,
        solutionCode: `<p>La formule du dioxyde de carbone est <strong>CO<sub>2</sub></strong>.</p>
<p><mark>À retenir</mark> : 5<sup>2</sup> est égal à 25.</p>`,
        expectedResult: 'CO₂ avec 2 en bas, 5² avec 2 en haut et "À retenir" surligné en jaune.',
      },
    ],
    quiz: [
      {
        id: 'web-4-q1',
        question: 'Quelle balise permet d’écrire le 2 de H₂O en bas ?',
        options: ['<sup>2</sup>', '<sub>2</sub>', '<small>2</small>', '<mark>2</mark>'],
        correctIndex: 1,
        explanation: '<sub> (subscript) place le caractère en indice en dessous de la ligne.',
      },
      {
        id: 'web-4-q2',
        question: 'Quel effet visuel produit la balise <mark> sur un mot ?',
        options: [
          'Elle le barre d’un trait noir',
          'Elle le place en exposant',
          'Elle le surligne (fond jaune par défaut)',
          'Elle le transforme en lien',
        ],
        correctIndex: 2,
        explanation: '<mark> met un mot en évidence avec un fond de surlignage.',
      },
      {
        id: 'web-4-q3',
        question: 'Laquelle de ces balises indique une importance forte et s’affiche en gras ?',
        options: ['<em>', '<strong>', '<small>', '<br>'],
        correctIndex: 1,
        explanation: '<strong> indique une importance forte (gras). <em> met en italique.',
      },
    ],
  },
  {
    id: 'web-ch-5',
    number: 5,
    title: 'Les liens hypertextes',
    durationMin: 14,
    topics: ['a', 'href', 'target', 'liens internes et externes'],
    summary:
      'Relie tes pages entre elles ou vers des sites externes et crée des raccourcis internes grâce à la balise <a> et ses attributs href et target.',
    explanation: [
      'Un lien hypertexte se crée avec la balise <a> (Anchor). L’attribut href="adresse" indique la destination du lien, et le texte placé entre <a> et </a> est le texte cliquable visible par l’utilisateur.',
      'Pour ouvrir un lien vers un autre site Web (lien externe), utilise une adresse complète commençant par https://, et ajoute target="_blank" si tu veux que le site s’ouvre dans un nouvel onglet.',
      'Pour naviguer sur une autre page de ton propre site, indique simplement le nom du fichier (ex : href="contact.html"). Pour sauter directement vers une section de la même page, utilise une ancre interne href="#bas" reliée à un élément qui possède id="bas".',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1 id="haut">Mes liens utiles</h1>
  <p>
    <a href="#ressources">Aller à la section Ressources (lien interne)</a>
  </p>
  <p>
    <a href="https://developer.mozilla.org/fr/" target="_blank" rel="noopener noreferrer">
      Consulter la documentation Web (nouvel onglet)
    </a>
  </p>
  <hr>
  <h2 id="ressources">Section Ressources</h2>
  <p>Tu as sauté directement ici grâce à l'attribut id="ressources" !</p>
  <p><a href="#haut">Revenir en haut</a></p>
</body>
</html>`,
    previewSummary: 'Deux liens internes (#ressources et #haut) ainsi qu’un lien externe s’ouvrant dans un nouvel onglet.',
    illustrationTitle: 'Anatomie d’un lien hypertexte <a>',
    illustrationElements: [
      { tag: 'href="https://..."', role: 'Lien externe vers un autre site Web' },
      { tag: 'href="page2.html"', role: 'Lien interne vers une autre page du projet' },
      { tag: 'href="#section"', role: 'Ancre vers un id="section" sur la même page' },
      { tag: 'target="_blank"', role: 'Ouvre le lien dans un nouvel onglet' },
    ],
    expectedResult:
      'Des liens bleus soulignés : un clic sur #ressources descend vers la section, et le lien externe ouvre MDN.',
    tip: 'Donne toujours un texte descriptif à tes liens ("Voir le cours HTML") plutôt que "Clique ici".',
    mistakeToAvoid: 'Oublier https:// sur un lien externe ou oublier le # devant un lien vers un id interne.',
    correctedExercises: [
      {
        title: 'Exercice 1 : Lien externe + ancre interne',
        instructions:
          'Crée un lien vers https://www.wikipedia.org qui s’ouvre dans un nouvel onglet, et un lien interne #contact vers un titre <h2 id="contact">.',
        starterCode: `<a href="...">Wikipédia</a>`,
        solutionCode: `<p><a href="https://www.wikipedia.org" target="_blank">Ouvrir Wikipédia</a></p>
<p><a href="#contact">Aller au contact</a></p>
<h2 id="contact">Contact</h2>`,
        expectedResult: 'Deux liens fonctionnels : nouvel onglet pour Wikipédia et saut vers Contact.',
      },
    ],
    quiz: [
      {
        id: 'web-5-q1',
        question: 'Quel attribut de la balise <a> indique l’adresse de destination du lien ?',
        options: ['src', 'href', 'link', 'url'],
        correctIndex: 1,
        explanation: 'L’attribut href (Hypertext Reference) indique où mène le lien.',
      },
      {
        id: 'web-5-q2',
        question: 'Quel attribut permet d’ouvrir un lien dans un nouvel onglet ?',
        options: ['open="new"', 'tab="outside"', 'target="_blank"', 'href="_new"'],
        correctIndex: 2,
        explanation: 'target="_blank" demande au navigateur d’ouvrir la page dans un nouvel onglet.',
      },
      {
        id: 'web-5-q3',
        question: 'Comment pointer vers un titre qui possède l’attribut id="chapitre2" sur la même page ?',
        options: ['href="chapitre2"', 'href="#chapitre2"', 'href="@chapitre2"', 'src="#chapitre2"'],
        correctIndex: 1,
        explanation: 'Un lien ancre interne commence toujours par le symbole # suivi de la valeur de l’id.',
      },
    ],
  },
  {
    id: 'web-ch-6',
    number: 6,
    title: 'Les images',
    durationMin: 13,
    topics: ['img', 'src', 'alt', 'width', 'height'],
    summary:
      'Insère des illustrations dans tes pages avec <img>, sécurise l’accessibilité grâce à alt et ajuste les dimensions avec width et height.',
    explanation: [
      'La balise <img> est une balise orpheline (elle ne se ferme pas par </img>). Elle a besoin de deux attributs essentiels : src pour l’adresse ou le chemin du fichier image, et alt pour une description textuelle.',
      'L’attribut alt est indispensable : si l’image ne charge pas, ce texte s’affiche à sa place ; de plus, les outils de lecture pour personnes malvoyantes lisent cette description à voix haute.',
      'Tu peux contrôler la taille de l’image avec width (largeur en pixels) et height (hauteur). Astuce : si tu précises seulement width="240", la hauteur s’ajuste automatiquement pour ne pas déformer l’image.',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Galerie du Club Informatique</h1>
  <img
    src="${SAMPLE_INLINE_IMAGE_URI}"
    alt="Illustration du cours Informatique Collège"
    width="280"
    height="158"
  >
  <p>L'image ci-dessus respecte un ratio 16:9 grâce aux attributs width et height.</p>
</body>
</html>`,
    previewSummary: 'Une carte visuelle bleue nette (280×158) accompagnée de son texte descriptif.',
    illustrationTitle: 'Les 4 attributs clés de <img>',
    illustrationElements: [
      { tag: 'src="..."', role: 'Chemin local ou URL de l’image' },
      { tag: 'alt="..."', role: 'Texte alternatif obligatoire (accessibilité)' },
      { tag: 'width="280"', role: 'Largeur affichée en pixels' },
      { tag: 'height="158"', role: 'Hauteur affichée en pixels' },
    ],
    expectedResult:
      'L’image apparaît nettement à la dimension demandée et reste compréhensible grâce à alt.',
    tip: 'Range toujours tes images dans un dossier images/ à côté de ta page HTML (ex : src="images/logo.png").',
    mistakeToAvoid: 'Oublier l’attribut alt ou forcer des dimensions width/height qui écrasent le visage ou le logo.',
    correctedExercises: [
      {
        title: 'Exercice 1 : Insérer une image dimensionnée',
        instructions:
          'Insère une balise <img> avec src, un texte alt descriptif et une largeur width="220".',
        starterCode: `<img src="..." alt="...">`,
        solutionCode: `<img src="${SAMPLE_INLINE_IMAGE_URI}" alt="Bannière informatique" width="220">`,
        expectedResult: 'Image affichée proprement à 220 pixels de large.',
      },
    ],
    quiz: [
      {
        id: 'web-6-q1',
        question: 'Quel attribut indique le chemin ou l’adresse du fichier image ?',
        options: ['href', 'src', 'link', 'img'],
        correctIndex: 1,
        explanation: 'src (Source) contient le chemin ou l’URL de l’image à afficher.',
      },
      {
        id: 'web-6-q2',
        question: 'À quoi sert l’attribut alt dans une balise <img> ?',
        options: [
          'Changer la couleur de l’image en noir et blanc',
          'Donner une description textuelle si l’image ne s’affiche pas et pour l’accessibilité',
          'Rendre l’image cliquable vers Google',
          'Augmenter la vitesse d’Internet',
        ],
        correctIndex: 1,
        explanation: 'alt décrit l’image pour les lecteurs d’écran et remplace l’image en cas d’erreur de chargement.',
      },
      {
        id: 'web-6-q3',
        question: 'La balise <img> possède-t-elle une balise fermante </img> ?',
        options: [
          'Oui, obligatoirement',
          'Non, c’est une balise orpheline (vide)',
          'Uniquement pour les images PNG',
          'Seulement si on ajoute height',
        ],
        correctIndex: 1,
        explanation: '<img> est une balise vide (orpheline) en HTML : elle ne contient pas de texte interne.',
      },
    ],
  },
  {
    id: 'web-ch-7',
    number: 7,
    title: 'Les listes',
    durationMin: 13,
    topics: ['ul', 'ol', 'li', 'listes imbriquées'],
    summary:
      'Présente des inventaires à puces (ul), des étapes numérotées (ol) et des sous-listes imbriquées avec la balise <li>.',
    explanation: [
      'Une liste non ordonnée (à puces) commence par <ul> (Unordered List). Chaque élément de la liste s’écrit à l’intérieur d’une balise <li> (List Item). C’est idéal pour des ingrédients, du matériel ou des liens de menu.',
      'Une liste ordonnée (numérotée 1, 2, 3...) utilise <ol> (Ordered List) avec des éléments <li>. On l’utilise quand l’ordre compte : recette, classement ou étapes à suivre.',
      'Pour créer une sous-liste (liste imbriquée), place un nouveau <ul> ou <ol> à l’intérieur même d’un <li> parent, juste avant de fermer ce <li>.',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Programme de révision</h1>
  <h2>Matières (liste à puces imbriquée)</h2>
  <ul>
    <li>Informatique
      <ul>
        <li>Balises HTML</li>
        <li>Tableaux et formulaires</li>
      </ul>
    </li>
    <li>Mathématiques</li>
  </ul>
  <h2>Étapes pour créer une page (liste numérotée)</h2>
  <ol>
    <li>Ouvrir l'éditeur de code</li>
    <li>Écrire les balises HTML</li>
    <li>Tester dans le navigateur</li>
  </ol>
</body>
</html>`,
    previewSummary: 'Liste à puces avec sous-puces décalées sous "Informatique", suivie d’une liste 1, 2, 3.',
    illustrationTitle: 'Comparaison <ul>, <ol> et imbrication',
    illustrationElements: [
      { tag: '<ul>...</ul>', role: 'Liste à puces (ordre libre)' },
      { tag: '<ol>...</ol>', role: 'Liste numérotée 1, 2, 3... (ordre précis)' },
      { tag: '<li>...</li>', role: 'Chaque ligne / élément de la liste' },
      { tag: '<li>...<ul><li>...</li></ul></li>', role: 'Sous-liste imbriquée à l’intérieur d’un <li>' },
    ],
    expectedResult:
      'Les puces s’alignent automatiquement et les sous-éléments apparaissent en retrait avec des puces creuses.',
    tip: 'Seuls des éléments <li> doivent se trouver directement dans <ul> ou <ol> : place toujours la sous-liste à l’intérieur d’un <li>.',
    mistakeToAvoid: 'Oublier de fermer les <li> ou placer un <ul> directement dans un autre <ul> sans <li> autour.',
    correctedExercises: [
      {
        title: 'Exercice 1 : Menu imbriqué',
        instructions:
          'Crée une liste <ul> avec 2 catégories principales et une sous-liste imbriquée de 2 éléments sous la première.',
        starterCode: `<ul>\n  <li>...\n    <ul>...</ul>\n  </li>\n</ul>`,
        solutionCode: `<ul>
  <li>Matériel
    <ul>
      <li>Clavier</li>
      <li>Souris</li>
    </ul>
  </li>
  <li>Logiciels</li>
</ul>`,
        expectedResult: 'Liste à puces à deux niveaux bien indentés.',
      },
    ],
    quiz: [
      {
        id: 'web-7-q1',
        question: 'Quelle balise crée une liste numérotée (1, 2, 3...) ?',
        options: ['<ul>', '<ol>', '<li>', '<dl>'],
        correctIndex: 1,
        explanation: '<ol> signifie Ordered List (liste ordonnée avec numéros).',
      },
      {
        id: 'web-7-q2',
        question: 'Quelle balise doit entourer chaque élément d’une liste <ul> ou <ol> ?',
        options: ['<item>', '<p>', '<li>', '<row>'],
        correctIndex: 2,
        explanation: '<li> (List Item) définit chaque élément d’une liste.',
      },
      {
        id: 'web-7-q3',
        question: 'Où place-t-on une sous-liste imbriquée dans une liste HTML valide ?',
        options: [
          'En dehors de <ul>',
          'À l’intérieur de l’élément <li> parent',
          'Dans la balise <head>',
          'Avant le premier <li> sans balise autour',
        ],
        correctIndex: 1,
        explanation: 'Une sous-liste s’imbrique toujours à l’intérieur du <li> auquel elle appartient.',
      },
    ],
  },
  {
    id: 'web-ch-8',
    number: 8,
    title: 'Les tableaux',
    durationMin: 16,
    topics: ['table', 'tr', 'th', 'td', 'colspan', 'rowspan'],
    summary:
      'Construis des tableaux structurés (emploi du temps, notes, tarifs) avec table, tr, th, td et maîtrise la fusion de cellules colspan et rowspan.',
    explanation: [
      'Un tableau HTML est délimité par <table>...</table>. À l’intérieur, on construit le tableau ligne par ligne avec <tr> (Table Row).',
      'Dans chaque ligne <tr>, les cellules d’en-tête (titres de colonnes en gras) utilisent <th> (Table Header) et les cellules de données normales utilisent <td> (Table Data).',
      'Pour fusionner plusieurs colonnes horizontalement dans une même cellule, ajoute colspan="2" (ou 3...). Pour fusionner plusieurs lignes verticalement, ajoute rowspan="2". Pense alors à retirer les cellules absorbées sur les lignes suivantes !',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Emploi du temps - Club Web</h1>
  <table>
    <tr>
      <th>Jour</th>
      <th colspan="2">Ateliers (Matin &amp; Après-midi)</th>
    </tr>
    <tr>
      <td rowspan="2"><strong>Mercredi</strong></td>
      <td>HTML Bases</td>
      <td>Simulateur</td>
    </tr>
    <tr>
      <td>Tableaux</td>
      <td>Défis</td>
    </tr>
  </table>
</body>
</html>`,
    previewSummary: 'Un tableau encadré combinant colspan="2" sur l’en-tête et rowspan="2" sur la colonne Mercredi.',
    illustrationTitle: 'Structure ligne par ligne d’un tableau HTML',
    illustrationElements: [
      { tag: '<table>...</table>', role: 'Conteneur du tableau complet' },
      { tag: '<tr>...</tr>', role: 'Une ligne du tableau' },
      { tag: '<th>...</th>', role: 'Cellule d’en-tête (titre de colonne/ligne)' },
      { tag: '<td>...</td>', role: 'Cellule de donnée simple' },
      { tag: 'colspan / rowspan', role: 'Fusion horizontale (colonnes) ou verticale (lignes)' },
    ],
    expectedResult:
      'Toutes les bordures restent alignées sans case décalée grâce au bon décompte des fusions.',
    tip: 'Compte toujours le nombre total de colonnes par ligne : avec colspan="2", une cellule compte pour 2 !',
    mistakeToAvoid: 'Utiliser rowspan="2" tout en laissant encore la cellule sur la ligne du dessous, ce qui décale le tableau.',
    correctedExercises: [
      {
        title: 'Exercice 1 : Tableau de notes avec moyenne fusionnée',
        instructions:
          'Crée un tableau avec 3 colonnes (Élève, Matière, Note), 2 lignes de données et une dernière ligne dont la première cellule utilise colspan="2".',
        starterCode: `<table>\n  <tr><th>Élève</th><th>Matière</th><th>Note</th></tr>\n</table>`,
        solutionCode: `<table>
  <tr>
    <th>Élève</th>
    <th>Matière</th>
    <th>Note</th>
  </tr>
  <tr>
    <td>Aya</td>
    <td>Informatique</td>
    <td>18/20</td>
  </tr>
  <tr>
    <td colspan="2"><strong>Moyenne classe</strong></td>
    <td><strong>18/20</strong></td>
  </tr>
</table>`,
        expectedResult: 'Tableau propre à 3 colonnes avec pied fusionné sur 2 colonnes.',
      },
    ],
    quiz: [
      {
        id: 'web-8-q1',
        question: 'Quelle balise représente une ligne complète dans un tableau HTML ?',
        options: ['<td>', '<th>', '<tr>', '<tl>'],
        correctIndex: 2,
        explanation: '<tr> signifie Table Row (ligne de tableau).',
      },
      {
        id: 'web-8-q2',
        question: 'Quel attribut permet de fusionner une cellule sur 3 colonnes horizontalement ?',
        options: ['rowspan="3"', 'colspan="3"', 'merge="3"', 'span="3"'],
        correctIndex: 1,
        explanation: 'colspan="3" étend la cellule sur 3 colonnes.',
      },
      {
        id: 'web-8-q3',
        question: 'Quelle différence existe-t-il entre <th> et <td> ?',
        options: [
          '<th> crée une ligne et <td> crée un tableau',
          '<th> définit une cellule d’en-tête (titre) tandis que <td> contient une donnée normale',
          '<td> ne peut contenir que des chiffres',
          'Il n’y a aucune différence',
        ],
        correctIndex: 1,
        explanation: '<th> identifie un en-tête (souvent affiché en gras et centré) et <td> une donnée.',
      },
    ],
  },
  {
    id: 'web-ch-9',
    number: 9,
    title: 'Les formulaires',
    durationMin: 16,
    topics: ['form', 'input', 'label', 'textarea', 'select', 'option', 'button', 'types de champs'],
    summary:
      'Collecte des informations utilisateur (nom, email, mot de passe, niveau, message) avec des champs accessibles et bien étiquetés.',
    explanation: [
      'Un formulaire commence par <form>...</form>. Pour rendre chaque champ clair et cliquable, associe toujours une balise <label for="idChamp"> à l’élément <input id="idChamp">.',
      'La balise <input> change complètement d’apparence selon son attribut type : type="text" (texte court), type="email" (vérifie le @), type="password" (masque les caractères), type="number", type="date", type="radio" (un seul choix) ou type="checkbox" (plusieurs choix).',
      'Pour un long message sur plusieurs lignes, utilise <textarea>. Pour une liste déroulante de choix, utilise <select> rempli de plusieurs <option>. Enfin, termine par <button type="submit">Envoyer</button>.',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Inscription Club Informatique</h1>
  <form>
    <p>
      <label for="prenom">Prénom :</label><br>
      <input id="prenom" type="text" placeholder="Ex : Youssef" required>
    </p>
    <p>
      <label for="email">Email :</label><br>
      <input id="email" type="email" placeholder="eleve@college.ma" required>
    </p>
    <p>
      <label for="classe">Classe :</label><br>
      <select id="classe">
        <option value="1apic">1APIC</option>
        <option value="2apic">2APIC</option>
        <option value="3apic">3APIC</option>
      </select>
    </p>
    <p>
      <label for="msg">Motivation :</label><br>
      <textarea id="msg" rows="3" placeholder="Pourquoi veux-tu rejoindre le club ?"></textarea>
    </p>
    <button type="submit">Envoyer mon inscription</button>
  </form>
</body>
</html>`,
    previewSummary: 'Un formulaire propre avec libellés, champ texte, email, menu déroulant, zone de texte et bouton.',
    illustrationTitle: 'Boîte à outils des formulaires HTML',
    illustrationElements: [
      { tag: '<label for="...">', role: 'Étiquette liée au champ par son id' },
      { tag: '<input type="text|email|password|...">', role: 'Champ de saisie spécialisé' },
      { tag: '<select><option>...</option></select>', role: 'Liste déroulante de choix' },
      { tag: '<textarea>', role: 'Zone de texte multi-lignes' },
      { tag: '<button type="submit">', role: 'Bouton de validation du formulaire' },
    ],
    expectedResult:
      'Cliquer sur un label place immédiatement le curseur dans le champ correspondant.',
    tip: 'Utilise type="email" pour les adresses e-mail : le navigateur vérifie automatiquement la présence du symbole @.',
    mistakeToAvoid: 'Oublier le <label> ou utiliser des id différents entre for="..." et id="...".',
    correctedExercises: [
      {
        title: 'Exercice 1 : Mini formulaire de contact',
        instructions:
          'Crée un formulaire contenant un champ nom (text), un champ email, un menu déroulant <select> avec 2 options et un <button>.',
        starterCode: `<form>\n  <label for="nom">Nom :</label>\n  <input id="nom" type="text">\n</form>`,
        solutionCode: `<form>
  <p><label for="nom">Nom :</label> <input id="nom" type="text" required></p>
  <p><label for="mail">Email :</label> <input id="mail" type="email" required></p>
  <p>
    <label for="sujet">Sujet :</label>
    <select id="sujet">
      <option value="aide">Question de cours</option>
      <option value="projet">Projet Web</option>
    </select>
  </p>
  <button type="submit">Envoyer</button>
</form>`,
        expectedResult: 'Formulaire complet avec validation native sur les champs requis.',
      },
    ],
    quiz: [
      {
        id: 'web-9-q1',
        question: 'Quel type de <input> masque les caractères saisis par des points ?',
        options: ['type="hidden"', 'type="secret"', 'type="password"', 'type="text"'],
        correctIndex: 2,
        explanation: 'type="password" masque automatiquement la saisie à l’écran.',
      },
      {
        id: 'web-9-q2',
        question: 'Quelles balises forment une liste déroulante ?',
        options: [
          '<list> et <item>',
          '<select> et <option>',
          '<form> et <choice>',
          '<dropdown> et <li>',
        ],
        correctIndex: 1,
        explanation: '<select> contient des balises <option> représentant chaque choix possible.',
      },
      {
        id: 'web-9-q3',
        question: 'À quoi sert l’attribut for="..." sur une balise <label> ?',
        options: [
          'À lier l’étiquette à l’attribut id du champ correspondant',
          'À créer une boucle JavaScript',
          'À envoyer le formulaire vers une autre page',
          'À changer la police du formulaire',
        ],
        correctIndex: 0,
        explanation: 'Lorsque for="email" correspond à id="email", cliquer sur le libellé active le champ.',
      },
    ],
  },
  {
    id: 'web-ch-10',
    number: 10,
    title: 'Les éléments sémantiques HTML5',
    durationMin: 14,
    topics: ['header', 'nav', 'main', 'section', 'article', 'aside', 'footer'],
    summary:
      'Remplace les boîtes génériques par les grandes balises sémantiques HTML5 pour donner un sens clair à chaque zone de ta page.',
    explanation: [
      'Avant HTML5, on mettait tout dans des balises neutres <div>. Aujourd’hui, HTML5 fournit des balises sémantiques dont le nom décrit exactement le rôle de chaque bloc.',
      '<header> contient l’en-tête du site (logo, titre), <nav> regroupe les liens du menu de navigation, et <main> encadre le contenu principal unique de la page.',
      'À l’intérieur du contenu, <section> regroupe un thème précis, <article> désigne un contenu autonome (un billet de blog ou une fiche), <aside> sert pour une colonne latérale d’infos bonus, et <footer> ferme le bas de page (droits d’auteur, contact).',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<body>
  <header style="background:#1e3a8a;color:#fff;padding:12px;">
    <h1>Mon Journal Collège</h1>
    <nav>
      <a href="#actu" style="color:#bfdbfe;">Actualités</a> |
      <a href="#club" style="color:#bfdbfe;">Club Info</a>
    </nav>
  </header>

  <main>
    <section id="actu">
      <h2>À la une</h2>
      <article>
        <h3>Atelier HTML5 réussi !</h3>
        <p>Les élèves ont conçu leur première maquette sémantique.</p>
      </article>
    </section>
    <aside id="club">
      <p><strong>Info pratique :</strong> salle ouverte mardi et jeudi.</p>
    </aside>
  </main>

  <footer>
    <p><small>© 2026 Informatique Collège</small></p>
  </footer>
</body>
</html>`,
    previewSummary: 'Une page structurée en 4 étages lisibles : en-tête + menu, contenu principal + encart aside, pied de page.',
    illustrationTitle: 'Architecture sémantique d’une page HTML5',
    illustrationElements: [
      { tag: '<header> + <nav>', role: 'Bandeau supérieur et menu principal' },
      { tag: '<main>', role: 'Zone centrale unique du contenu' },
      { tag: '<section> / <article>', role: 'Thème de page et contenu autonome' },
      { tag: '<aside>', role: 'Encart complémentaire ou barre latérale' },
      { tag: '<footer>', role: 'Pied de page (copyright, liens utiles)' },
    ],
    expectedResult:
      'Le code devient immédiatement lisible pour les développeurs, Google et les lecteurs d’écran.',
    tip: 'Une page ne doit contenir qu’un seul élément <main> visible.',
    mistakeToAvoid: 'Mettre le menu principal tout en bas sans balise <nav> ou multiplier les <main> dans une même page.',
    correctedExercises: [
      {
        title: 'Exercice 1 : Découper une page d’actualité',
        instructions:
          'Organise une page avec <header>, <nav>, <main> contenant une <section> et un <article>, puis un <footer>.',
        starterCode: `<header>...</header>\n<main>...</main>\n<footer>...</footer>`,
        solutionCode: `<header>
  <h1>Site du Collège</h1>
  <nav><a href="#news">Nouveautés</a></nav>
</header>
<main>
  <section id="news">
    <article>
      <h2>Sortie pédagogique</h2>
      <p>Visite du centre numérique prévue vendredi matin.</p>
    </article>
  </section>
</main>
<footer>
  <p>Collège Al Amal - 2026</p>
</footer>`,
        expectedResult: 'Structure HTML5 propre avec toutes les zones sémantiques principales.',
      },
    ],
    quiz: [
      {
        id: 'web-10-q1',
        question: 'Quelle balise HTML5 est prévue pour contenir le menu de navigation principal ?',
        options: ['<menu-bar>', '<nav>', '<aside>', '<footer>'],
        correctIndex: 1,
        explanation: '<nav> identifie une zone de liens de navigation.',
      },
      {
        id: 'web-10-q2',
        question: 'Quelle balise doit encadrer le contenu central unique d’une page ?',
        options: ['<main>', '<center>', '<body>', '<head>'],
        correctIndex: 0,
        explanation: '<main> englobe le contenu principal spécifique à la page.',
      },
      {
        id: 'web-10-q3',
        question: 'À quoi sert la balise <footer> ?',
        options: [
          'Afficher l’onglet du navigateur',
          'Placer le pied de page (mentions, contact, copyright)',
          'Insérer une liste numérotée',
          'Ajouter un style CSS externe',
        ],
        correctIndex: 1,
        explanation: '<footer> représente le pied de page d’un document ou d’une section.',
      },
    ],
  },
  {
    id: 'web-ch-11',
    number: 11,
    title: 'Les médias',
    durationMin: 14,
    topics: ['audio', 'video', 'iframe'],
    summary:
      'Intègre des fichiers audio, des vidéos avec lecteur natif et des contenus externes sécurisés grâce aux balises audio, video et iframe.',
    explanation: [
      'HTML5 permet d’intégrer du son et de la vidéo directement sans plugin externe. Avec <audio controls> et <video controls width="320">, le navigateur affiche automatiquement les boutons Lecture, Pause et Volume.',
      'À l’intérieur d’un lecteur <audio> ou <video>, on place une balise <source src="fichier.mp4" type="video/mp4"> et un court message de secours si le navigateur est trop ancien.',
      'La balise <iframe> permet d’afficher une autre page Web ou une carte interactive dans un cadre rectangulaire sur ta page. Par sécurité, donne-lui toujours un attribut title décrivant son contenu.',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Espace Multimédia</h1>
  <h2>Lecteur Audio</h2>
  <audio controls>
    <source src="extrait-cours.mp3" type="audio/mpeg">
    Votre navigateur ne supporte pas la lecture audio.
  </audio>

  <h2>Lecteur Vidéo</h2>
  <video controls width="320" poster="${SAMPLE_INLINE_IMAGE_URI}">
    <source src="presentation.mp4" type="video/mp4">
    Votre navigateur ne supporte pas la vidéo HTML5.
  </video>

  <h2>Cadre intégré (iframe)</h2>
  <iframe title="Exemple de cadre HTML" srcdoc="<p style='font-family:sans-serif;color:#1e3a8a;'>Aperçu intégré dans un iframe !</p>" width="320" height="80"></iframe>
</body>
</html>`,
    previewSummary: 'Un lecteur audio, un lecteur vidéo avec image poster et un cadre iframe autonome.',
    illustrationTitle: 'Les 3 balises multimédias HTML5',
    illustrationElements: [
      { tag: '<audio controls>', role: 'Lecteur sonore avec barre de contrôle' },
      { tag: '<video controls width="...">', role: 'Lecteur vidéo natif + attribut poster' },
      { tag: '<source src="..." type="...">', role: 'Indique le fichier média et son format' },
      { tag: '<iframe title="..." src="...">', role: 'Fenêtre embarquée vers un contenu tiers' },
    ],
    expectedResult:
      'Les contrôles de lecture apparaissent directement dans le navigateur avec une interface adaptée.',
    tip: 'N’oublie jamais l’attribut controls sur <audio> et <video>, sinon le lecteur reste invisible sans bouton Lecture !',
    mistakeToAvoid: 'Oublier controls ou omettre l’attribut title="..." sur un <iframe>.',
    correctedExercises: [
      {
        title: 'Exercice 1 : Ajouter un lecteur vidéo avec poster',
        instructions:
          'Écris une balise <video> possédant controls, width="300", une balise <source> et un texte alternatif.',
        starterCode: `<video ...>\n  <source src="..." type="video/mp4">\n</video>`,
        solutionCode: `<video controls width="300" poster="${SAMPLE_INLINE_IMAGE_URI}">
  <source src="tutoriel-html.mp4" type="video/mp4">
  Vidéo non prise en charge.
</video>`,
        expectedResult: 'Lecteur vidéo visible avec image de couverture et boutons de contrôle.',
      },
    ],
    quiz: [
      {
        id: 'web-11-q1',
        question: 'Quel attribut permet d’afficher les boutons Lecture, Pause et Volume sur <audio> et <video> ?',
        options: ['buttons', 'play', 'controls', 'ui'],
        correctIndex: 2,
        explanation: 'L’attribut booléen controls affiche la barre de commande native du navigateur.',
      },
      {
        id: 'web-11-q2',
        question: 'À quoi sert la balise <iframe> ?',
        options: [
          'À dessiner une bordure pointillée autour d’un titre',
          'À intégrer une autre page Web ou ressource dans un cadre sur la page',
          'À créer un formulaire d’inscription',
          'À déclarer le DOCTYPE',
        ],
        correctIndex: 1,
        explanation: '<iframe> (Inline Frame) embarque une fenêtre HTML dans une page.',
      },
      {
        id: 'web-11-q3',
        question: 'Quelle balise indique le fichier exact à lire dans <video> ?',
        options: ['<file>', '<media>', '<source>', '<track-only>'],
        correctIndex: 2,
        explanation: '<source src="..." type="..."> fournit le chemin et le type MIME du média.',
      },
    ],
  },
  {
    id: 'web-ch-12',
    number: 12,
    title: 'Les attributs HTML',
    durationMin: 13,
    topics: ['id', 'class', 'style', 'title', 'attributs globaux'],
    summary:
      'Personnalise et identifie n’importe quelle balise HTML grâce aux attributs universels : id, class, style, title et lang.',
    explanation: [
      'Les attributs globaux peuvent être placés sur presque toutes les balises HTML (titres, paragraphes, sections, liens...). Ils s’écrivent toujours dans la balise ouvrante sous la forme nom="valeur".',
      'id="nomUnique" donne un identifiant unique à un élément (pour les ancres #nomUnique ou JavaScript). class="etiquette" permet de regrouper plusieurs éléments qui partageront le même style CSS.',
      'style="color: blue;" applique un style CSS rapide directement sur un élément, tandis que title="Info bulle" affiche une petite infobulle quand la souris reste posée dessus.',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1 id="titre-principal" style="color:#1d4ed8;">Les attributs globaux</h1>
  <p class="encadre" title="Passe la souris ici pour voir l'infobulle !" style="background:#eff6ff;padding:10px;border-left:4px solid #2563eb;">
    Ce paragraphe utilise <strong>id</strong>, <strong>class</strong>, <strong>title</strong> et <strong>style</strong>.
  </p>
  <p class="encadre" style="color:#047857;">
    Deux éléments peuvent partager la même <code>class</code>, mais chaque <code>id</code> doit rester unique !
  </p>
</body>
</html>`,
    previewSummary: 'Titre bleu stylé, paragraphe encadré avec infobulle au survol et deuxième paragraphe vert.',
    illustrationTitle: 'Différence entre id, class, style et title',
    illustrationElements: [
      { tag: 'id="intro"', role: 'Identifiant UNIQUE sur toute la page' },
      { tag: 'class="carte"', role: 'Nom de groupe réutilisable sur plusieurs balises' },
      { tag: 'style="color:red;"', role: 'Règle CSS appliquée directement à cette balise' },
      { tag: 'title="Aide..."', role: 'Infobulle affichée au survol de la souris' },
    ],
    expectedResult:
      'Le texte change de couleur et affiche une infobulle au passage de la souris.',
    tip: 'N’utilise jamais deux fois le même id dans une même page ; pour répéter un style, utilise class !',
    mistakeToAvoid: 'Oublier les guillemets autour d’une valeur contenant des espaces ou des deux-points.',
    correctedExercises: [
      {
        title: 'Exercice 1 : Utiliser id, class, style et title',
        instructions:
          'Crée un titre avec un id="haut" et style bleu, puis deux paragraphes partageant class="note" dont un avec une infobulle title.',
        starterCode: `<h1 id="...">Titre</h1>`,
        solutionCode: `<h1 id="haut" style="color:#1d4ed8;">Ma fiche HTML</h1>
<p class="note" title="Astuce importante">Survole cette phrase pour voir l'infobulle.</p>
<p class="note" style="color:#0f766e;">Deuxième remarque avec la même classe.</p>`,
        expectedResult: 'Titre bleu, infobulle au survol et second paragraphe vert.',
      },
    ],
    quiz: [
      {
        id: 'web-12-q1',
        question: 'Quel attribut doit avoir une valeur strictement unique dans toute la page ?',
        options: ['class', 'style', 'id', 'title'],
        correctIndex: 2,
        explanation: 'Un id identifie un élément unique, alors que class peut être partagé par plusieurs éléments.',
      },
      {
        id: 'web-12-q2',
        question: 'Quel attribut fait apparaître une infobulle lorsque la souris survole un élément ?',
        options: ['alt', 'title', 'hover', 'tooltip'],
        correctIndex: 1,
        explanation: 'L’attribut global title affiche une infobulle au survol.',
      },
      {
        id: 'web-12-q3',
        question: 'Comment changer la couleur du texte d’un seul paragraphe avec l’attribut style ?',
        options: [
          '<p style="color: blue;">Texte</p>',
          '<p color="blue">Texte</p>',
          '<p class="color:blue">Texte</p>',
          '<p id="blue">Texte</p>',
        ],
        correctIndex: 0,
        explanation: 'L’attribut style attend des propriétés CSS valides comme color: blue;.',
      },
    ],
  },
  {
    id: 'web-ch-13',
    number: 13,
    title: 'Les exercices pratiques',
    durationMin: 20,
    topics: [
      'Créer une page personnelle',
      "Créer une page de présentation d'école",
      'Créer un tableau de notes d’élèves',
      'Créer un formulaire d’inscription',
      'Créer un petit site de plusieurs pages',
    ],
    summary:
      'Mets en pratique toutes les notions des chapitres 1 à 12 sur 5 projets concrets complets, prêts à être testés dans le simulateur HTML.',
    explanation: [
      'Ce dernier chapitre rassemble les 5 projets synthèses de ta formation HTML : page personnelle, page de présentation du collège, tableau des notes, formulaire complet et mini-site multi-sections/pages relié par des liens.',
      'Chaque projet combine structure sémantique (<header>, <nav>, <main>, <footer>), hiérarchie de titres, listes, tableaux, médias et attributs globaux.',
      'Clique sur « Tester dans le simulateur » ou « Pratiquer HTML » pour modifier chaque code en direct et valider tes créations avec la correction automatique.',
    ],
    codeExample: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Mini-Site Collège Al Amal</title>
</head>
<body>
  <header>
    <h1>Collège Al Amal · Portail Élèves</h1>
    <nav>
      <a href="#presentation">Présentation</a> |
      <a href="#notes">Notes</a> |
      <a href="#inscription">Inscription</a>
    </nav>
  </header>

  <main>
    <section id="presentation">
      <h2>Notre École</h2>
      <p>Bienvenue sur notre <strong>mini-site scolaire</strong> conçu en HTML5.</p>
    </section>

    <section id="notes">
      <h2>Tableau de Notes</h2>
      <table>
        <tr><th>Élève</th><th>HTML</th></tr>
        <tr><td>Youssef</td><td>19/20</td></tr>
        <tr><td>Salma</td><td>18/20</td></tr>
      </table>
    </section>

    <section id="inscription">
      <h2>Rejoindre le Club Web</h2>
      <form>
        <label for="nom">Nom :</label>
        <input id="nom" type="text" required>
        <button type="submit">Valider</button>
      </form>
    </section>
  </main>

  <footer>
    <p><small>© 2026 Club Informatique</small></p>
  </footer>
</body>
</html>`,
    previewSummary: 'Un mini-site complet avec navigation par ancres, présentation, tableau de notes et formulaire.',
    illustrationTitle: 'Les 5 projets synthèses de fin de parcours',
    illustrationElements: [
      { tag: 'Projet 1', role: 'Page personnelle (titres, bio, loisirs)' },
      { tag: 'Projet 2', role: 'Présentation du collège (header, image, liste)' },
      { tag: 'Projet 3', role: 'Tableau de notes (th, td, colspan)' },
      { tag: 'Projet 4', role: 'Formulaire d’inscription complet' },
      { tag: 'Projet 5', role: 'Mini-site multi-pages / ancres nav' },
    ],
    expectedResult:
      'Un site complet navigable en un clic entre présentation, notes et inscription.',
    tip: 'Relie chaque lien du menu <nav> soit à un fichier séparé (notes.html) soit à un id="#notes" dans le simulateur.',
    mistakeToAvoid: 'Oublier de tester chaque lien du menu et chaque label de formulaire avant de publier.',
    correctedExercises: [
      {
        title: 'Projet guidé 1 : Page personnelle complète',
        instructions:
          'Réalise ta page personnelle avec nom en <h1>, paragraphe de présentation, liste <ul> de 3 passions et image illustrée.',
        starterCode: `<!DOCTYPE html>\n<html lang="fr">\n<body>\n  ...\n</body>\n</html>`,
        solutionCode: `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><title>Ma page perso</title></head>
<body>
  <header><h1>Aya Benali · Élève 2APIC</h1></header>
  <main>
    <p>Passionnée par l'<strong>informatique</strong> et la création de sites Web.</p>
    <img src="${SAMPLE_INLINE_IMAGE_URI}" alt="Illustration Web" width="240">
    <h2>Mes passions</h2>
    <ul><li>HTML5</li><li>Robotique</li><li>Lecture</li></ul>
  </main>
</body>
</html>`,
        expectedResult: 'Page personnelle structurée, illustrée et lisible.',
      },
      {
        title: 'Projet guidé 2 : Mini-site du collège avec tableau et formulaire',
        instructions:
          'Combine un menu <nav> avec des ancres vers un tableau de notes et un formulaire d’inscription.',
        starterCode: `<header><nav>...</nav></header>`,
        solutionCode: `<header>
  <h1>Collège Numérique</h1>
  <nav><a href="#classement">Notes</a> | <a href="#club">Club</a></nav>
</header>
<main>
  <section id="classement">
    <h2>Notes du trimestre</h2>
    <table>
      <tr><th>Élève</th><th>Note</th></tr>
      <tr><td>Hiba</td><td>19/20</td></tr>
    </table>
  </section>
  <section id="club">
    <h2>Inscription</h2>
    <form>
      <label for="eleve">Nom :</label>
      <input id="eleve" type="text" required>
      <button type="submit">S'inscrire</button>
    </form>
  </section>
</main>`,
        expectedResult: 'Mini-site interactif réunissant navigation, tableau et formulaire.',
      },
    ],
    quiz: [
      {
        id: 'web-13-q1',
        question: 'Pour construire un mini-site organisé, quel duo de balises forme la barre de menu en haut de page ?',
        options: [
          '<header> et <nav>',
          '<table> et <tr>',
          '<form> et <input>',
          '<img> et <br>',
        ],
        correctIndex: 0,
        explanation: '<header> accueille le bandeau de titre et <nav> contient les liens du menu.',
      },
      {
        id: 'web-13-q2',
        question: 'Dans un tableau de notes d’élèves, quelle balise utilise-t-on pour les colonnes "Nom" et "Moyenne" sur la première ligne ?',
        options: ['<td>', '<th>', '<title>', '<label>'],
        correctIndex: 1,
        explanation: '<th> marque les cellules d’en-tête de colonnes.',
      },
      {
        id: 'web-13-q3',
        question: 'Quel attribut permet à un lien <a href="#inscription"> de scroller automatiquement vers une section ?',
        options: ['class="inscription"', 'name="inscription"', 'id="inscription"', 'style="inscription"'],
        correctIndex: 2,
        explanation: 'L’ancre #inscription cible directement la section qui porte id="inscription".',
      },
    ],
  },
];

export const HTML_PRACTICE_EXERCISES: HtmlPracticeExercise[] = [
  // NIVEAU 1 — DÉBUTANT (5 exercices)
  {
    id: 'prac-n1-title',
    number: 1,
    level: 'debutant',
    title: 'Créer un titre',
    durationMin: 4,
    description:
      'Écris une page contenant un grand titre principal <h1> et un sous-titre <h2> pour présenter ton club informatique.',
    instructions: [
      'Ajoute une balise <h1> avec un titre clair (au moins 4 caractères).',
      'Ajoute une balise <h2> juste en dessous.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <!-- Écris ton titre h1 et ton sous-titre h2 ici -->
  
</body>
</html>`,
    expectedVisualNote: 'Un grand titre principal suivi d’un sous-titre plus discret.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Bienvenue au Club Informatique</h1>
  <h2>Apprendre le HTML pas à pas</h2>
</body>
</html>`,
    explanation: '<h1> définit le titre le plus important et <h2> le sous-titre de niveau 2.',
    rules: [
      {
        id: 'r1-h1',
        kind: 'tagCount',
        tag: 'h1',
        min: 1,
        label: 'Contient au moins un titre <h1> fermé par </h1>',
        hint: 'Ajoute <h1>Ton titre</h1> dans le <body>.',
      },
      {
        id: 'r1-h1-text',
        kind: 'tagText',
        tag: 'h1',
        minLength: 4,
        label: 'Le titre <h1> contient un vrai texte (4 caractères minimum)',
        hint: 'Écris un vrai titre à l’intérieur de <h1>...</h1>.',
      },
      {
        id: 'r1-h2',
        kind: 'tagCount',
        tag: 'h2',
        min: 1,
        label: 'Contient un sous-titre <h2> fermé par </h2>',
        hint: 'Ajoute <h2>Sous-titre</h2> sous ton titre principal.',
      },
    ],
  },
  {
    id: 'prac-n1-paragraph',
    number: 2,
    level: 'debutant',
    title: 'Ajouter un paragraphe',
    durationMin: 4,
    description:
      'Rédige un titre et deux paragraphes <p> contenant un mot important mis en gras avec <strong>.',
    instructions: [
      'Ajoute un titre <h1>.',
      'Ajoute au moins 2 paragraphes <p> avec du texte.',
      'Mets au moins un mot en valeur avec <strong>.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Ma présentation</h1>
  <!-- Ajoute 2 paragraphes <p> et un mot en <strong> -->
  
</body>
</html>`,
    expectedVisualNote: 'Deux paragraphes espacés avec un mot clé mis en gras.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Ma présentation</h1>
  <p>Je m'appelle Youssef et j'étudie au collège en <strong>2APIC</strong>.</p>
  <p>J'aime découvrir comment fonctionnent les sites Web.</p>
</body>
</html>`,
    explanation: 'La balise <p> sépare les blocs de texte et <strong> met en avant un terme important.',
    rules: [
      {
        id: 'r2-h1',
        kind: 'tagCount',
        tag: 'h1',
        min: 1,
        label: 'Contient un titre <h1>',
        hint: 'Garde ou ajoute une balise <h1>.',
      },
      {
        id: 'r2-p',
        kind: 'tagCount',
        tag: 'p',
        min: 2,
        label: 'Contient au moins 2 paragraphes <p>',
        hint: 'Crée deux balises <p>...</p> distinctes.',
      },
      {
        id: 'r2-strong',
        kind: 'tagCount',
        tag: 'strong',
        min: 1,
        label: 'Utilise la balise <strong> pour mettre un mot en gras',
        hint: 'Entoure un mot important par <strong>...</strong>.',
      },
    ],
  },
  {
    id: 'prac-n1-color',
    number: 3,
    level: 'debutant',
    title: 'Changer la couleur du texte',
    durationMin: 5,
    description:
      'Utilise l’attribut style="color: ..." pour colorer un titre et un paragraphe.',
    instructions: [
      'Applique style="color: ..." sur un titre <h1>.',
      'Applique style="color: ..." sur un paragraphe <p>.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Mon titre coloré</h1>
  <p>Ce paragraphe doit aussi changer de couleur.</p>
</body>
</html>`,
    expectedVisualNote: 'Le titre et le paragraphe changent de couleur dans la fenêtre d’aperçu.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1 style="color: #1d4ed8;">Mon titre coloré</h1>
  <p style="color: #059669;">Ce paragraphe s'affiche maintenant en vert émeraude.</p>
</body>
</html>`,
    explanation: 'L’attribut style="color: ..." modifie la couleur du texte d’une balise HTML.',
    rules: [
      {
        id: 'r3-h1-color',
        kind: 'attrPresent',
        tag: 'h1',
        attr: 'style',
        valuePattern: /color\s*:/i,
        label: '<h1> possède un attribut style avec color:',
        hint: 'Ajoute style="color: blue;" (ou un code #...) sur la balise <h1>.',
      },
      {
        id: 'r3-p-color',
        kind: 'attrPresent',
        tag: 'p',
        attr: 'style',
        valuePattern: /color\s*:/i,
        label: '<p> possède un attribut style avec color:',
        hint: 'Ajoute style="color: green;" (ou un code #...) sur la balise <p>.',
      },
    ],
  },
  {
    id: 'prac-n1-list',
    number: 4,
    level: 'debutant',
    title: 'Créer une liste',
    durationMin: 5,
    description:
      'Construis une liste à puces <ul> contenant au moins 3 éléments <li>.',
    instructions: [
      'Ajoute un titre <h2> "Mes matières préférées".',
      'Crée une liste <ul> contenant au moins 3 balises <li>.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h2>Mes matières préférées</h2>
  <!-- Écris ta liste <ul> avec 3 éléments <li> -->
  
</body>
</html>`,
    expectedVisualNote: 'Trois puces alignées verticalement sous le sous-titre.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h2>Mes matières préférées</h2>
  <ul>
    <li>Informatique</li>
    <li>Mathématiques</li>
    <li>Physique</li>
  </ul>
</body>
</html>`,
    explanation: 'Chaque élément d’une liste <ul> doit être placé dans sa propre balise <li>.',
    rules: [
      {
        id: 'r4-ul',
        kind: 'tagCount',
        tag: 'ul',
        min: 1,
        label: 'Contient une liste <ul>',
        hint: 'Ouvre <ul> et ferme </ul>.',
      },
      {
        id: 'r4-hierarchy',
        kind: 'pairedHierarchy',
        parent: 'ul',
        child: 'li',
        minChildren: 3,
        label: 'La liste <ul> contient au moins 3 éléments <li> fermés',
        hint: 'Place 3 balises <li>...</li> à l’intérieur de <ul>...</ul>.',
      },
    ],
  },
  {
    id: 'prac-n1-image',
    number: 5,
    level: 'debutant',
    title: 'Insérer une image',
    durationMin: 5,
    description:
      'Affiche une image avec <img> en renseignant src, une description alt et une largeur width.',
    instructions: [
      'Ajoute une balise <img> avec l’attribut src="..." non vide.',
      'Ajoute un attribut alt="..." décrivant l’image.',
      'Fixe une largeur avec width="..." (ex : width="260").',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Illustration du cours</h1>
  <!-- Complète la balise img ci-dessous -->
  <img src="${SAMPLE_INLINE_IMAGE_URI}" alt="" >
</body>
</html>`,
    expectedVisualNote: 'L’image bleue s’affiche nettement à la largeur choisie.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Illustration du cours</h1>
  <img src="${SAMPLE_INLINE_IMAGE_URI}" alt="Bannière Informatique Collège" width="260">
</body>
</html>`,
    explanation: 'Une balise <img> bien écrite possède toujours src et alt, ainsi que width pour gérer sa taille.',
    rules: [
      {
        id: 'r5-src',
        kind: 'attrPresent',
        tag: 'img',
        attr: 'src',
        label: '<img> possède une source src non vide',
        hint: 'Assure-toi que src="..." contient l’adresse de l’image.',
      },
      {
        id: 'r5-alt',
        kind: 'attrPresent',
        tag: 'img',
        attr: 'alt',
        valuePattern: /\S{3,}/,
        label: '<img> possède une description alt lisible',
        hint: 'Remplis alt="..." avec une description d’au moins 3 lettres.',
      },
      {
        id: 'r5-width',
        kind: 'attrPresent',
        tag: 'img',
        attr: 'width',
        valuePattern: /\d+/,
        label: '<img> définit une largeur width',
        hint: 'Ajoute width="260" dans la balise <img>.',
      },
    ],
  },

  // NIVEAU 2 — INTERMÉDIAIRE (4 exercices)
  {
    id: 'prac-n2-table',
    number: 6,
    level: 'intermediaire',
    title: 'Créer un tableau',
    durationMin: 8,
    description:
      'Crée un tableau <table> de 3 lignes : 1 ligne d’en-tête avec au moins 2 <th> et 2 lignes de données avec <td>.',
    instructions: [
      'Utilise <table> pour encadrer le tableau.',
      'Crée au moins 3 lignes <tr>.',
      'Utilise au moins 2 en-têtes <th> sur la première ligne et au moins 4 cellules <td> au total.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Planning du Club</h1>
  <table>
    <!-- Ajoute les lignes tr, en-têtes th et données td -->
    
  </table>
</body>
</html>`,
    expectedVisualNote: 'Tableau structuré avec ligne d’en-tête grisée et lignes de données alignées.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Planning du Club</h1>
  <table>
    <tr>
      <th>Jour</th>
      <th>Activité</th>
    </tr>
    <tr>
      <td>Mardi</td>
      <td>HTML Bases</td>
    </tr>
    <tr>
      <td>Jeudi</td>
      <td>Simulateur Web</td>
    </tr>
  </table>
</body>
</html>`,
    explanation: 'Chaque ligne <tr> contient des <th> pour les titres et des <td> pour les valeurs.',
    rules: [
      {
        id: 'r6-table',
        kind: 'tagCount',
        tag: 'table',
        min: 1,
        label: 'Contient une balise <table>',
        hint: 'Place ton tableau entre <table> et </table>.',
      },
      {
        id: 'r6-tr',
        kind: 'pairedHierarchy',
        parent: 'table',
        child: 'tr',
        minChildren: 3,
        label: 'Le tableau possède au moins 3 lignes <tr>',
        hint: 'Crée 1 ligne d’en-tête + 2 lignes de données.',
      },
      {
        id: 'r6-th',
        kind: 'tagCount',
        tag: 'th',
        min: 2,
        label: 'Contient au moins 2 cellules d’en-tête <th>',
        hint: 'Mets <th>Colonne 1</th><th>Colonne 2</th> dans le premier <tr>.',
      },
      {
        id: 'r6-td',
        kind: 'tagCount',
        tag: 'td',
        min: 4,
        label: 'Contient au moins 4 cellules de données <td>',
        hint: 'Remplis tes 2 lignes de données avec des <td>.',
      },
    ],
  },
  {
    id: 'prac-n2-links',
    number: 7,
    level: 'intermediaire',
    title: 'Créer des liens',
    durationMin: 7,
    description:
      'Ajoute au moins 2 liens <a> : un lien externe en https:// avec target="_blank" et une ancre interne #bas.',
    instructions: [
      'Crée un lien externe vers https://... ouvrant un nouvel onglet (target="_blank").',
      'Crée un lien interne href="#bas" relié à un élément portant id="bas".',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Navigation par liens</h1>
  <!-- Ajoute tes 2 liens ici -->
  
  <h2 id="bas">Bas de page</h2>
</body>
</html>`,
    expectedVisualNote: 'Deux liens cliquables : un externe (nouvel onglet) et un saut interne.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Navigation par liens</h1>
  <p><a href="https://www.wikipedia.org" target="_blank">Explorer Wikipédia</a></p>
  <p><a href="#bas">Descendre en bas de page</a></p>
  <hr>
  <h2 id="bas">Bas de page</h2>
  <p>Tu as bien atteint la section cible !</p>
</body>
</html>`,
    explanation: 'target="_blank" ouvre un nouvel onglet et href="#id" déplace la vue vers l’élément correspondant.',
    rules: [
      {
        id: 'r7-ext',
        kind: 'attrPresent',
        tag: 'a',
        attr: 'href',
        valuePattern: /^https?:\/\//i,
        label: 'Contient un lien externe commençant par https://',
        hint: 'Ajoute <a href="https://..." target="_blank">...</a>.',
      },
      {
        id: 'r7-blank',
        kind: 'attrPresent',
        tag: 'a',
        attr: 'target',
        valuePattern: /^_blank$/i,
        label: 'Le lien externe s’ouvre dans un nouvel onglet (target="_blank")',
        hint: 'Ajoute target="_blank" sur ton lien externe.',
      },
      {
        id: 'r7-anchor',
        kind: 'anchorLinks',
        minMatches: 1,
        label: 'Contient une ancre interne #id reliée à un élément existant',
        hint: 'Ajoute <a href="#bas">...</a> pointant vers id="bas".',
      },
    ],
  },
  {
    id: 'prac-n2-form',
    number: 8,
    level: 'intermediaire',
    title: 'Créer un formulaire',
    durationMin: 9,
    description:
      'Construis un formulaire <form> avec au moins 2 étiquettes <label>, 2 champs <input> (dont un type="email") et un bouton de validation.',
    instructions: [
      'Encadre tes champs dans <form>...</form>.',
      'Ajoute au moins 2 <label> et 2 <input>.',
      'Inclus un champ <input type="email"> et un <button>.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Formulaire élève</h1>
  <form>
    <!-- Ajoute label, input text, input email et button -->
    
  </form>
</body>
</html>`,
    expectedVisualNote: 'Formulaire lisible avec champs texte/email alignés et bouton d’envoi.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Formulaire élève</h1>
  <form>
    <p>
      <label for="nom">Nom complet :</label><br>
      <input id="nom" type="text" required>
    </p>
    <p>
      <label for="email">Adresse email :</label><br>
      <input id="email" type="email" required>
    </p>
    <button type="submit">Envoyer</button>
  </form>
</body>
</html>`,
    explanation: 'Un formulaire accessible relie chaque <label> à son <input> et choisit le bon type de saisie.',
    rules: [
      {
        id: 'r8-form',
        kind: 'tagCount',
        tag: 'form',
        min: 1,
        label: 'Contient une balise <form>',
        hint: 'Place les champs à l’intérieur de <form>...</form>.',
      },
      {
        id: 'r8-labels',
        kind: 'tagCount',
        tag: 'label',
        min: 2,
        label: 'Contient au moins 2 étiquettes <label>',
        hint: 'Ajoute une balise <label> pour chaque champ.',
      },
      {
        id: 'r8-inputs',
        kind: 'tagCount',
        tag: 'input',
        min: 2,
        label: 'Contient au moins 2 champs <input>',
        hint: 'Ajoute au moins deux balises <input>.',
      },
      {
        id: 'r8-email',
        kind: 'attrPresent',
        tag: 'input',
        attr: 'type',
        valuePattern: /^email$/i,
        label: 'Inclut un champ <input type="email">',
        hint: 'Donne type="email" à ton champ d’adresse e-mail.',
      },
      {
        id: 'r8-btn',
        kind: 'tagCount',
        tag: 'button',
        min: 1,
        label: 'Contient un bouton <button>',
        hint: 'Ajoute <button type="submit">Envoyer</button>.',
      },
    ],
  },
  {
    id: 'prac-n2-sections',
    number: 9,
    level: 'intermediaire',
    title: 'Créer une page avec plusieurs sections',
    durationMin: 10,
    description:
      'Organise une page avec les balises sémantiques <header>, <main> contenant 2 <section> distinctes et un <footer>.',
    instructions: [
      'Ajoute un bandeau <header>.',
      'Ajoute une zone <main> contenant au moins 2 balises <section>.',
      'Termine par un pied de page <footer>.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <!-- Structure sémantique : header, main (2 sections), footer -->
  
</body>
</html>`,
    expectedVisualNote: 'Page découpée proprement en en-tête, deux thématiques principales et pied de page.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <header>
    <h1>Portail Numérique</h1>
  </header>
  <main>
    <section>
      <h2>Section 1 : Leçons HTML</h2>
      <p>Découvre toutes les balises essentielles.</p>
    </section>
    <section>
      <h2>Section 2 : Exercices</h2>
      <p>Entraîne-toi directement dans le navigateur.</p>
    </section>
  </main>
  <footer>
    <p><small>© 2026 Informatique Collège</small></p>
  </footer>
</body>
</html>`,
    explanation: 'Les balises sémantiques HTML5 remplacent les blocs anonymes et clarifient le plan du document.',
    rules: [
      {
        id: 'r9-header',
        kind: 'tagCount',
        tag: 'header',
        min: 1,
        label: 'Contient un en-tête <header>',
        hint: 'Ajoute <header>...</header> en haut de ton body.',
      },
      {
        id: 'r9-main',
        kind: 'tagCount',
        tag: 'main',
        min: 1,
        label: 'Contient une zone principale <main>',
        hint: 'Regroupe les sections dans <main>...</main>.',
      },
      {
        id: 'r9-sections',
        kind: 'pairedHierarchy',
        parent: 'main',
        child: 'section',
        minChildren: 2,
        label: 'Contient au moins 2 balises <section> dans <main>',
        hint: 'Place au moins deux <section>...</section> à l’intérieur de <main>.',
      },
      {
        id: 'r9-footer',
        kind: 'tagCount',
        tag: 'footer',
        min: 1,
        label: 'Contient un pied de page <footer>',
        hint: 'Termine la page par <footer>...</footer>.',
      },
    ],
  },

  // NIVEAU 3 — AVANCÉ (4 exercices)
  {
    id: 'prac-n3-presentation',
    number: 10,
    level: 'avance',
    title: 'Page complète de présentation',
    durationMin: 12,
    description:
      'Construis une page complète de présentation personnelle incluant DOCTYPE, titre d’onglet, header, image avec alt, liste et footer.',
    instructions: [
      'Commence par <!DOCTYPE html> et renseigne <title>.',
      'Ajoute <header> avec un <h1>, puis un <main> avec un paragraphe, une <img> (src + alt) et une liste <ul> d’au moins 3 points.',
      'Ajoute un <footer> en bas de page.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Ma présentation</title>
</head>
<body>
  <!-- Construis ta page de présentation complète ici -->
  
</body>
</html>`,
    expectedVisualNote: 'Fiche complète de présentation illustrée et structurée en HTML5.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Présentation de Salma</title>
</head>
<body>
  <header>
    <h1>Salma El Idrissi</h1>
    <p>Élève passionnée de sciences et de développement Web</p>
  </header>
  <main>
    <img src="${SAMPLE_INLINE_IMAGE_URI}" alt="Photo de présentation" width="260">
    <h2>Mes compétences en cours</h2>
    <ul>
      <li>Structure HTML5</li>
      <li>Tableaux et formulaires</li>
      <li>Mise en forme du texte</li>
    </ul>
  </main>
  <footer>
    <p><small>Portfolio scolaire · 2026</small></p>
  </footer>
</body>
</html>`,
    explanation: 'Tu combines ici structure officielle HTML5, accessibilité des images et hiérarchie sémantique.',
    rules: [
      {
        id: 'r10-doc',
        kind: 'doctype',
        label: 'Déclare <!DOCTYPE html>',
        hint: 'Garde <!DOCTYPE html> tout en haut du fichier.',
      },
      {
        id: 'r10-title',
        kind: 'tagText',
        tag: 'title',
        minLength: 3,
        label: 'Définit un <title> non vide',
        hint: 'Écris un titre d’onglet dans <title>...</title>.',
      },
      {
        id: 'r10-header',
        kind: 'tagCount',
        tag: 'header',
        min: 1,
        label: 'Contient un <header>',
        hint: 'Ajoute <header>...</header>.',
      },
      {
        id: 'r10-img',
        kind: 'attrPresent',
        tag: 'img',
        attr: 'alt',
        valuePattern: /\S{3,}/,
        label: 'Contient une image <img> avec attribut alt',
        hint: 'Ajoute une balise <img> avec src et alt.',
      },
      {
        id: 'r10-list',
        kind: 'pairedHierarchy',
        parent: 'ul',
        child: 'li',
        minChildren: 3,
        label: 'Contient une liste <ul> avec 3 éléments <li>',
        hint: 'Ajoute <ul> et 3 <li>.',
      },
      {
        id: 'r10-footer',
        kind: 'tagCount',
        tag: 'footer',
        min: 1,
        label: 'Contient un <footer>',
        hint: 'Ajoute <footer>...</footer>.',
      },
    ],
  },
  {
    id: 'prac-n3-school',
    number: 11,
    level: 'avance',
    title: 'Site d’école',
    durationMin: 14,
    description:
      'Conçois la page officielle d’un collège : bandeau + navigation, section présentation avec image, tableau des horaires/filières et pied de page.',
    instructions: [
      'Ajoute <header> contenant un <nav> avec au moins 2 liens.',
      'Ajoute une section avec une <img> (src + alt).',
      'Ajoute un tableau <table> avec au moins 2 lignes <tr> et 2 <th>.',
      'Ajoute un <footer>.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Site du Collège</title>
</head>
<body>
  <!-- Header + nav, présentation avec image, tableau, footer -->
  
</body>
</html>`,
    expectedVisualNote: 'Portail scolaire complet associant menu, image, tableau et mentions.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Collège Al Amal</title>
</head>
<body>
  <header>
    <h1>Collège Al Amal</h1>
    <nav>
      <a href="#ecole">Présentation</a> |
      <a href="#horaires">Horaires</a>
    </nav>
  </header>
  <main>
    <section id="ecole">
      <h2>Notre établissement</h2>
      <p>Un collège connecté tourné vers les sciences et le numérique.</p>
      <img src="${SAMPLE_INLINE_IMAGE_URI}" alt="Salle informatique du collège" width="260">
    </section>
    <section id="horaires">
      <h2>Horaires de la salle informatique</h2>
      <table>
        <tr><th>Niveau</th><th>Créneau</th></tr>
        <tr><td>1APIC</td><td>Mardi 10h - 12h</td></tr>
        <tr><td>2APIC</td><td>Jeudi 14h - 16h</td></tr>
      </table>
    </section>
  </main>
  <footer>
    <p><small>Collège Al Amal · Contact : contact@college.ma</small></p>
  </footer>
</body>
</html>`,
    explanation: 'Un vrai site d’école combine navigation, présentation visuelle et données tabulaires.',
    rules: [
      {
        id: 'r11-nav',
        kind: 'pairedHierarchy',
        parent: 'nav',
        child: 'a',
        minChildren: 2,
        label: 'Menu <nav> contenant au moins 2 liens <a>',
        hint: 'Place au moins deux liens <a href="..."> dans <nav>...</nav>.',
      },
      {
        id: 'r11-img',
        kind: 'attrPresent',
        tag: 'img',
        attr: 'src',
        label: 'Contient une image <img> avec src',
        hint: 'Ajoute une <img> dans la présentation.',
      },
      {
        id: 'r11-table',
        kind: 'pairedHierarchy',
        parent: 'table',
        child: 'tr',
        minChildren: 2,
        label: 'Contient un <table> avec au moins 2 lignes <tr>',
        hint: 'Ajoute un tableau <table> avec en-tête et données.',
      },
      {
        id: 'r11-th',
        kind: 'tagCount',
        tag: 'th',
        min: 2,
        label: 'Le tableau contient au moins 2 en-têtes <th>',
        hint: 'Ajoute <th>...</th> sur la première ligne du tableau.',
      },
      {
        id: 'r11-footer',
        kind: 'tagCount',
        tag: 'footer',
        min: 1,
        label: 'Contient un <footer>',
        hint: 'Ajoute un pied de page <footer>.',
      },
    ],
  },
  {
    id: 'prac-n3-multisite',
    number: 12,
    level: 'avance',
    title: 'Site multipages avec navigation',
    durationMin: 15,
    description:
      'Simule un site multipages à 3 vues (Accueil, Cours, Contact) dans le simulateur grâce à un menu <nav> relié par ancres #id vers 3 sections distinctes.',
    instructions: [
      'Crée une barre <nav> avec au moins 3 liens (#accueil, #cours, #contact).',
      'Crée 3 balises <section> ayant chacune un attribut id correspondant aux liens.',
      'Ajoute un lien interne de retour ou navigation fluide.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <header>
    <h1>Mon Site Multipages</h1>
    <nav>
      <a href="#accueil">Accueil</a> |
      <a href="#cours">Cours</a> |
      <a href="#contact">Contact</a>
    </nav>
  </header>
  <main>
    <!-- Ajoute les 3 sections avec les id correspondants -->
    
  </main>
</body>
</html>`,
    expectedVisualNote: 'Cliquer sur Accueil, Cours ou Contact fait naviguer directement vers la page/section choisie.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <header>
    <h1>Mon Site Multipages</h1>
    <nav>
      <a href="#accueil">Accueil</a> |
      <a href="#cours">Cours</a> |
      <a href="#contact">Contact</a>
    </nav>
  </header>
  <main>
    <section id="accueil">
      <h2>Page d'accueil</h2>
      <p>Bienvenue sur mon site Web HTML5 multipages !</p>
    </section>
    <section id="cours">
      <h2>Page des cours</h2>
      <ul>
        <li>Chapitre 1 : Balises de base</li>
        <li>Chapitre 2 : Liens et ancres</li>
      </ul>
    </section>
    <section id="contact">
      <h2>Page Contact</h2>
      <p>Écris-moi à : eleve@college.ma</p>
    </section>
  </main>
  <footer>
    <p><a href="#accueil">Retour à l'accueil</a></p>
  </footer>
</body>
</html>`,
    explanation: 'Les ancres #id reliées dans <nav> permettent de naviguer entre plusieurs vues à l’intérieur du simulateur sécurisé.',
    rules: [
      {
        id: 'r12-nav',
        kind: 'pairedHierarchy',
        parent: 'nav',
        child: 'a',
        minChildren: 3,
        label: 'Menu <nav> contenant au moins 3 liens <a>',
        hint: 'Ajoute 3 liens dans <nav>.',
      },
      {
        id: 'r12-sections',
        kind: 'tagCount',
        tag: 'section',
        min: 3,
        label: 'Contient au moins 3 balises <section>',
        hint: 'Crée 3 sections : Accueil, Cours et Contact.',
      },
      {
        id: 'r12-anchors',
        kind: 'anchorLinks',
        minMatches: 3,
        label: 'Les 3 liens #ancre pointent vers 3 attributs id valides',
        hint: 'Vérifie que chaque href="#nom" correspond exactement à id="nom" sur une section.',
      },
    ],
  },
  {
    id: 'prac-n3-propage',
    number: 13,
    level: 'avance',
    title: 'Mini page web professionnelle',
    durationMin: 18,
    description:
      'Réalise une page professionnelle complète combinant architecture sémantique HTML5, style CSS inline élégant, tableau comparatif et formulaire de contact.',
    instructions: [
      'Déclare <!DOCTYPE html> et <header> + <nav>.',
      'Ajoute au moins 2 styles CSS (attribut style) pour soigner la présentation.',
      'Intègre un tableau <table> (avec <th> et <td>) ET un formulaire <form> (avec <label>, <input>, <button>).',
      'Termine par un <footer>.',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Studio Web Collège</title>
</head>
<body>
  <!-- Construis ta mini page web professionnelle ici -->
  
</body>
</html>`,
    expectedVisualNote: 'Une véritable page vitrine professionnelle avec bandeau coloré, offres en tableau et prise de contact.',
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Studio Web Collège</title>
</head>
<body>
  <header style="background:#0f2c67;color:#ffffff;padding:16px;border-radius:10px;">
    <h1>Studio Web Collège</h1>
    <nav>
      <a href="#services" style="color:#bfdbfe;">Services</a> |
      <a href="#contact" style="color:#bfdbfe;">Contact</a>
    </nav>
  </header>
  <main>
    <section id="services">
      <h2>Nos ateliers numériques</h2>
      <table>
        <tr><th>Atelier</th><th>Durée</th><th>Niveau</th></tr>
        <tr><td>HTML5 Essentiel</td><td>4h</td><td>Débutant</td></tr>
        <tr><td>Formulaires &amp; Tableaux</td><td>3h</td><td>Intermédiaire</td></tr>
      </table>
    </section>
    <section id="contact">
      <h2>Demander une inscription</h2>
      <form>
        <p><label for="nom">Nom :</label> <input id="nom" type="text" required></p>
        <p><label for="mail">Email :</label> <input id="mail" type="email" required></p>
        <button type="submit">Envoyer la demande</button>
      </form>
    </section>
  </main>
  <footer style="margin-top:16px;color:#475569;">
    <p><small>© 2026 Studio Web Collège</small></p>
  </footer>
</body>
</html>`,
    explanation: 'Tu maîtrises désormais l’ensemble des briques HTML5 pour créer une page claire, structurée et interactive.',
    rules: [
      {
        id: 'r13-doc',
        kind: 'doctype',
        label: 'Déclare <!DOCTYPE html>',
        hint: 'Commence le document par <!DOCTYPE html>.',
      },
      {
        id: 'r13-header',
        kind: 'tagCount',
        tag: 'header',
        min: 1,
        label: 'Contient un en-tête <header>',
        hint: 'Ajoute un <header> en haut de page.',
      },
      {
        id: 'r13-table',
        kind: 'tagCount',
        tag: 'table',
        min: 1,
        label: 'Contient un tableau <table>',
        hint: 'Ajoute un tableau récapitulatif.',
      },
      {
        id: 'r13-form',
        kind: 'tagCount',
        tag: 'form',
        min: 1,
        label: 'Contient un formulaire <form> avec <button>',
        hint: 'Ajoute un formulaire <form> terminé par <button>.',
      },
      {
        id: 'r13-btn',
        kind: 'tagCount',
        tag: 'button',
        min: 1,
        label: 'Le formulaire contient un bouton <button>',
        hint: 'Ajoute <button type="submit">Envoyer</button>.',
      },
      {
        id: 'r13-footer',
        kind: 'tagCount',
        tag: 'footer',
        min: 1,
        label: 'Contient un pied de page <footer>',
        hint: 'Ajoute un <footer> en bas.',
      },
    ],
  },
];

export const HTML_CHALLENGES: HtmlChallenge[] = [
  {
    id: 'defi-1',
    number: 1,
    difficulty: 'Facile',
    title: 'Défi 1 : Un titre et 3 paragraphes',
    durationMin: 6,
    objectives: [
      'Déclarer un titre principal <h1> pertinent.',
      'Rédiger exactement ou au moins 3 paragraphes <p> complets.',
      'Mettre au moins un terme important en valeur avec <strong> ou <mark>.',
    ],
    description:
      'Crée une page de présentation rapide sur le thème "Pourquoi j’aime l’informatique" avec 1 titre principal et 3 paragraphes construits.',
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <!-- Défi 1 : 1 titre h1 + 3 paragraphes p -->
  
</body>
</html>`,
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Pourquoi j'aime l'informatique</h1>
  <p>L'informatique nous permet de <strong>créer nos propres projets</strong> dès le collège.</p>
  <p>Avec le langage HTML, je comprends comment sont fabriqués les sites Web que je visite chaque jour.</p>
  <p><mark>Prochain objectif</mark> : maîtriser les tableaux et les formulaires !</p>
</body>
</html>`,
    explanation: 'Trois paragraphes distincts structurent la lecture par idée claire.',
    rules: [
      {
        id: 'd1-h1',
        kind: 'tagCount',
        tag: 'h1',
        min: 1,
        label: 'Contient un titre <h1>',
        hint: 'Ajoute un titre principal <h1>...</h1>.',
      },
      {
        id: 'd1-p',
        kind: 'tagCount',
        tag: 'p',
        min: 3,
        label: 'Contient au moins 3 paragraphes <p>',
        hint: 'Écris 3 balises <p>...</p> séparées.',
      },
      {
        id: 'd1-ptext',
        kind: 'tagText',
        tag: 'p',
        minLength: 10,
        label: 'Les paragraphes contiennent de vraies phrases',
        hint: 'Rédige au moins une phrase complète dans tes paragraphes.',
      },
    ],
  },
  {
    id: 'defi-2',
    number: 2,
    difficulty: 'Facile',
    title: 'Défi 2 : Une image et un lien',
    durationMin: 7,
    objectives: [
      'Afficher une image <img> avec attributs src et alt.',
      'Créer un lien hypertexte <a> valide vers une adresse Web (https://...).',
      'Ouvrir le lien dans un nouvel onglet (target="_blank").',
    ],
    description:
      'Construis une mini fiche ressource illustrée composée d’un titre, d’une image accessible et d’un lien externe.',
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Ressource Web</h1>
  <!-- Ajoute une image <img> (avec src et alt) et un lien <a> vers https://... -->
  
</body>
</html>`,
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Ressource Web</h1>
  <img src="${SAMPLE_INLINE_IMAGE_URI}" alt="Aperçu ressource informatique" width="260">
  <p>
    <a href="https://developer.mozilla.org/fr/" target="_blank">
      Découvrir la documentation MDN
    </a>
  </p>
</body>
</html>`,
    explanation: 'Associer une image accessible (alt) et un lien externe ouvrant un nouvel onglet rend la ressource immédiate et sûre.',
    rules: [
      {
        id: 'd2-src',
        kind: 'attrPresent',
        tag: 'img',
        attr: 'src',
        label: 'Contient une <img> avec attribut src',
        hint: 'Ajoute une balise <img src="..." alt="...">.',
      },
      {
        id: 'd2-alt',
        kind: 'attrPresent',
        tag: 'img',
        attr: 'alt',
        valuePattern: /\S{3,}/,
        label: 'L’image possède un attribut alt descriptif',
        hint: 'Renseigne alt="..." avec une vraie description.',
      },
      {
        id: 'd2-link',
        kind: 'attrPresent',
        tag: 'a',
        attr: 'href',
        valuePattern: /^https?:\/\//i,
        label: 'Contient un lien <a> commençant par https://',
        hint: 'Ajoute <a href="https://..." target="_blank">...</a>.',
      },
      {
        id: 'd2-target',
        kind: 'attrPresent',
        tag: 'a',
        attr: 'target',
        valuePattern: /^_blank$/i,
        label: 'Le lien utilise target="_blank"',
        hint: 'Ajoute target="_blank" sur ton lien externe.',
      },
    ],
  },
  {
    id: 'defi-3',
    number: 3,
    difficulty: 'Intermédiaire',
    title: 'Défi 3 : Un tableau de notes',
    durationMin: 10,
    objectives: [
      'Construire un tableau <table> avec 3 colonnes : Élève, Matière et Note.',
      'Utiliser <th> pour les en-têtes de colonnes.',
      'Ajouter au moins 3 lignes de notes d’élèves avec <td>.',
    ],
    description:
      'Réalise le relevé de notes du trimestre pour 3 élèves du collège dans un tableau HTML proprement structuré.',
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Relevé de notes - Informatique</h1>
  <table>
    <!-- 1 ligne d'en-tête (3 th) + 3 lignes de notes (td) -->
    
  </table>
</body>
</html>`,
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Relevé de notes - Informatique</h1>
  <table>
    <tr>
      <th>Élève</th>
      <th>Matière</th>
      <th>Note</th>
    </tr>
    <tr>
      <td>Aya</td>
      <td>HTML5</td>
      <td>19/20</td>
    </tr>
    <tr>
      <td>Youssef</td>
      <td>HTML5</td>
      <td>17/20</td>
    </tr>
    <tr>
      <td>Hiba</td>
      <td>HTML5</td>
      <td>18/20</td>
    </tr>
  </table>
</body>
</html>`,
    explanation: 'Un tableau de notes complet possède une ligne d’en-tête <th> et une ligne <tr> par élève.',
    rules: [
      {
        id: 'd3-tr',
        kind: 'pairedHierarchy',
        parent: 'table',
        child: 'tr',
        minChildren: 4,
        label: 'Tableau <table> avec au moins 4 lignes (1 en-tête + 3 élèves)',
        hint: 'Ajoute 1 ligne d’en-tête et 3 lignes de notes.',
      },
      {
        id: 'd3-th',
        kind: 'tagCount',
        tag: 'th',
        min: 3,
        label: 'Contient au moins 3 en-têtes <th> (Élève, Matière, Note)',
        hint: 'Utilise <th> pour tes 3 titres de colonnes.',
      },
      {
        id: 'd3-td',
        kind: 'tagCount',
        tag: 'td',
        min: 9,
        label: 'Contient au moins 9 cellules <td> (3 élèves × 3 colonnes)',
        hint: 'Remplis les 3 colonnes pour chacun des 3 élèves.',
      },
    ],
  },
  {
    id: 'defi-4',
    number: 4,
    difficulty: 'Intermédiaire',
    title: 'Défi 4 : Un formulaire d’inscription',
    durationMin: 12,
    objectives: [
      'Utiliser <form> avec au moins 3 champs bien étiquetés par <label>.',
      'Inclure un champ texte, un champ email et une liste déroulante <select> avec des <option>.',
      'Terminer par un bouton <button type="submit">.',
    ],
    description:
      'Crée le formulaire d’inscription au Concours de Création Web du collège (Nom, Email, Niveau scolaire + bouton).',
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Inscription Concours Web</h1>
  <form>
    <!-- Champs Nom, Email, Niveau (<select>) et bouton Envoyer -->
    
  </form>
</body>
</html>`,
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<body>
  <h1>Inscription Concours Web</h1>
  <form>
    <p>
      <label for="nom">Nom et Prénom :</label><br>
      <input id="nom" type="text" required>
    </p>
    <p>
      <label for="email">Email élève :</label><br>
      <input id="email" type="email" required>
    </p>
    <p>
      <label for="niveau">Niveau scolaire :</label><br>
      <select id="niveau">
        <option value="1apic">1APIC</option>
        <option value="2apic">2APIC</option>
        <option value="3apic">3APIC</option>
      </select>
    </p>
    <button type="submit">Valider mon inscription</button>
  </form>
</body>
</html>`,
    explanation: 'L’association <label>, <input type="email">, <select> et <button> constitue un formulaire complet.',
    rules: [
      {
        id: 'd4-form',
        kind: 'tagCount',
        tag: 'form',
        min: 1,
        label: 'Contient un <form>',
        hint: 'Encadre les champs avec <form>...</form>.',
      },
      {
        id: 'd4-labels',
        kind: 'tagCount',
        tag: 'label',
        min: 3,
        label: 'Contient au moins 3 balises <label>',
        hint: 'Ajoute un <label> pour Nom, Email et Niveau.',
      },
      {
        id: 'd4-email',
        kind: 'attrPresent',
        tag: 'input',
        attr: 'type',
        valuePattern: /^email$/i,
        label: 'Contient un <input type="email">',
        hint: 'Ajoute <input type="email">.',
      },
      {
        id: 'd4-select',
        kind: 'pairedHierarchy',
        parent: 'select',
        child: 'option',
        minChildren: 2,
        label: 'Contient un menu <select> avec au moins 2 <option>',
        hint: 'Ajoute <select> avec au moins deux choix <option>.',
      },
      {
        id: 'd4-btn',
        kind: 'tagCount',
        tag: 'button',
        min: 1,
        label: 'Contient un bouton <button>',
        hint: 'Ajoute <button type="submit">Valider</button>.',
      },
    ],
  },
  {
    id: 'defi-5',
    number: 5,
    difficulty: 'Avancé',
    title: 'Défi 5 : Reproduire une page modèle',
    durationMin: 16,
    objectives: [
      'Reproduire fidèlement le modèle visuel affiché ci-contre en HTML5.',
      'Inclure un <header> bleu/sombre avec <nav> (2 ancres), un <main> avec 2 sections, une liste <ul> de 3 points, une image et un <footer>.',
      'Soigner le titre et la lisibilité de l’ensemble.',
    ],
    description:
      'Observe attentivement le modèle visuel affiché ci-dessous et écris le code HTML5 permettant de reproduire exactement sa structure.',
    visualModelTitle: 'Modèle visuel à reproduire : "Portail Sciences & Web"',
    visualModelItems: [
      '1. En-tête <header> : Grand titre "Portail Sciences & Web" + menu <nav> avec 2 liens (#programme et #equipe).',
      '2. Zone <main> : Section "Programme" (<section id="programme">) contenant une image <img> + une liste à puces <ul> de 3 thèmes.',
      '3. Section "Équipe" (<section id="equipe">) contenant un paragraphe descriptif avec un mot en <strong>.',
      '4. Pied de page <footer> : Mention "© 2026 Collège Numérique".',
    ],
    starterCode: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Portail Sciences &amp; Web</title>
</head>
<body>
  <!-- Reproduis les 4 blocs du modèle visuel ci-dessous -->
  
</body>
</html>`,
    solutionCode: `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Portail Sciences &amp; Web</title>
</head>
<body>
  <header style="background:#0f2c67;color:#ffffff;padding:14px;border-radius:10px;">
    <h1>Portail Sciences &amp; Web</h1>
    <nav>
      <a href="#programme" style="color:#bfdbfe;">Programme</a> |
      <a href="#equipe" style="color:#bfdbfe;">Équipe</a>
    </nav>
  </header>
  <main>
    <section id="programme">
      <h2>Programme de l'année</h2>
      <img src="${SAMPLE_INLINE_IMAGE_URI}" alt="Illustration Sciences et Web" width="240">
      <ul>
        <li>Découverte du HTML5</li>
        <li>Mise en page sémantique</li>
        <li>Projets Web du collège</li>
      </ul>
    </section>
    <section id="equipe">
      <h2>Notre équipe</h2>
      <p>Encadrée par <strong>le club informatique du collège</strong> pour progresser ensemble.</p>
    </section>
  </main>
  <footer>
    <p><small>© 2026 Collège Numérique</small></p>
  </footer>
</body>
</html>`,
    explanation: 'Tu as reproduit fidèlement une architecture complète à partir d’un cahier des charges visuel !',
    rules: [
      {
        id: 'd5-header',
        kind: 'tagCount',
        tag: 'header',
        min: 1,
        label: 'Contient l’en-tête <header> avec un <h1>',
        hint: 'Ajoute <header><h1>Portail Sciences & Web</h1>...</header>.',
      },
      {
        id: 'd5-nav',
        kind: 'pairedHierarchy',
        parent: 'nav',
        child: 'a',
        minChildren: 2,
        label: 'Contient un menu <nav> avec 2 liens ancres',
        hint: 'Ajoute <nav> avec <a href="#programme"> et <a href="#equipe">.',
      },
      {
        id: 'd5-anchors',
        kind: 'anchorLinks',
        minMatches: 2,
        label: 'Les 2 liens du menu ciblent les sections id="programme" et id="equipe"',
        hint: 'Relie tes deux liens #id aux attributs id des deux sections.',
      },
      {
        id: 'd5-img',
        kind: 'attrPresent',
        tag: 'img',
        attr: 'src',
        label: 'Contient une image <img> illustrant la section programme',
        hint: 'Ajoute une balise <img src="..." alt="..."> dans la première section.',
      },
      {
        id: 'd5-ul',
        kind: 'pairedHierarchy',
        parent: 'ul',
        child: 'li',
        minChildren: 3,
        label: 'Contient la liste <ul> à 3 points',
        hint: 'Ajoute <ul> avec 3 <li>.',
      },
      {
        id: 'd5-footer',
        kind: 'tagCount',
        tag: 'footer',
        min: 1,
        label: 'Contient le pied de page <footer>',
        hint: 'Termine par <footer>...</footer>.',
      },
    ],
  },
];
