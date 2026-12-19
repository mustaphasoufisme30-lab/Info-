import type { NiveauClasse } from '../types';

export type Game2Phase = 'menu' | 'playing' | 'summary';

export type Game2ChallengeKind = 'semantic' | 'layout' | 'box_model' | 'responsive_card';

export interface Game2RuleCheck {
  id: string;
  label: string;
  kind:
    | 'has_tag'
    | 'forbid_tag'
    | 'has_attr'
    | 'css_prop'
    | 'css_any_value'
    | 'clean_nesting';
  /** Tag name for has_tag/forbid_tag/has_attr, or CSS property for css_prop */
  target: string;
  /** Expected value(s) normalized lowercase for css_prop / has_attr */
  expected?: string[];
  /** Optional selector context hint displayed in diff panel */
  selectorHint?: string;
  /** Explanation shown when mismatched */
  hint: string;
}

export interface Game2BuilderChip {
  id: string;
  label: string;
  snippet: string;
  group: 'html' | 'css';
}

export interface Game2Challenge {
  id: string;
  level: NiveauClasse;
  order: number;
  kind: Game2ChallengeKind;
  kindLabel: string;
  title: string;
  objective: string;
  charBudget: number;
  moveBudget: number;
  starterHtml: string;
  starterCss: string;
  targetHtml: string;
  targetCss: string;
  checks: Game2RuleCheck[];
  builderChips: Game2BuilderChip[];
  hintText: string;
}

export interface Game2MismatchItem {
  id: string;
  label: string;
  passed: boolean;
  expectedText: string;
  actualText: string;
  hint: string;
  category: 'dom' | 'css' | 'clean';
}

export interface Game2EvaluationResult {
  matchPercent: number;
  passedAll: boolean;
  charCount: number;
  charBudget: number;
  withinCharBudget: boolean;
  cleanMarkupBonus: boolean;
  cleanIssues: string[];
  mismatches: Game2MismatchItem[];
  passedCount: number;
  totalChecks: number;
}

export interface AutocompleteSuggestion {
  label: string;
  insertText: string;
  kind: 'tag' | 'attr' | 'css_prop' | 'css_val';
  detail: string;
}

const AUTOCOMPLETE_DICTIONARY: AutocompleteSuggestion[] = [
  { label: '<header>', insertText: '<header></header>', kind: 'tag', detail: 'En-tête sémantique' },
  { label: '<nav>', insertText: '<nav></nav>', kind: 'tag', detail: 'Barre de navigation' },
  { label: '<main>', insertText: '<main></main>', kind: 'tag', detail: 'Contenu principal' },
  { label: '<article>', insertText: '<article></article>', kind: 'tag', detail: 'Carte / contenu autonome' },
  { label: '<section>', insertText: '<section></section>', kind: 'tag', detail: 'Section de page' },
  { label: '<footer>', insertText: '<footer></footer>', kind: 'tag', detail: 'Pied de page' },
  { label: '<h1>', insertText: '<h1></h1>', kind: 'tag', detail: 'Titre principal' },
  { label: '<h2>', insertText: '<h2></h2>', kind: 'tag', detail: 'Sous-titre' },
  { label: '<p>', insertText: '<p></p>', kind: 'tag', detail: 'Paragraphe' },
  { label: '<figure>', insertText: '<figure></figure>', kind: 'tag', detail: 'Conteneur image/média' },
  { label: '<button>', insertText: '<button></button>', kind: 'tag', detail: 'Bouton d’action' },
  { label: 'alt=""', insertText: 'alt="Description"', kind: 'attr', detail: 'Texte alternatif image' },
  { label: 'display: flex;', insertText: 'display: flex;', kind: 'css_prop', detail: 'Active Flexbox' },
  { label: 'display: grid;', insertText: 'display: grid;', kind: 'css_prop', detail: 'Active CSS Grid' },
  { label: 'justify-content: space-between;', insertText: 'justify-content: space-between;', kind: 'css_val', detail: 'Répartit aux extrémités' },
  { label: 'justify-content: center;', insertText: 'justify-content: center;', kind: 'css_val', detail: 'Centre horizontalement' },
  { label: 'align-items: center;', insertText: 'align-items: center;', kind: 'css_val', detail: 'Centre verticalement' },
  { label: 'flex-direction: column;', insertText: 'flex-direction: column;', kind: 'css_val', detail: 'Empile en colonne' },
  { label: 'grid-template-columns: repeat(2, 1fr);', insertText: 'grid-template-columns: repeat(2, 1fr);', kind: 'css_val', detail: '2 colonnes égales' },
  { label: 'grid-template-columns: repeat(3, 1fr);', insertText: 'grid-template-columns: repeat(3, 1fr);', kind: 'css_val', detail: '3 colonnes égales' },
  { label: 'gap: 12px;', insertText: 'gap: 12px;', kind: 'css_prop', detail: 'Espace entre éléments' },
  { label: 'padding: 16px;', insertText: 'padding: 16px;', kind: 'css_prop', detail: 'Marge interne' },
  { label: 'margin: 0 auto;', insertText: 'margin: 0 auto;', kind: 'css_prop', detail: 'Centrage horizontal bloc' },
  { label: 'border-radius: 12px;', insertText: 'border-radius: 12px;', kind: 'css_prop', detail: 'Coins arrondis' },
  { label: 'box-sizing: border-box;', insertText: 'box-sizing: border-box;', kind: 'css_prop', detail: 'Inclut padding/border' },
  { label: 'max-width: 320px;', insertText: 'max-width: 320px;', kind: 'css_prop', detail: 'Largeur responsive max' },
  { label: 'flex-wrap: wrap;', insertText: 'flex-wrap: wrap;', kind: 'css_prop', detail: 'Retour à la ligne auto' },
  { label: 'font-weight: 700;', insertText: 'font-weight: 700;', kind: 'css_prop', detail: 'Texte en gras' },
  { label: 'text-align: center;', insertText: 'text-align: center;', kind: 'css_prop', detail: 'Texte centré' },
];

export const GAME2_CHALLENGES: Game2Challenge[] = [
  /* ===================== 1APIC ===================== */
  {
    id: 'html-1a-semantic',
    level: '1APIC',
    order: 1,
    kind: 'semantic',
    kindLabel: 'Sémantique HTML',
    title: 'Réparer l’en-tête et le titre',
    objective: 'Remplace les balises génériques/obsolètes par <header>, <h1> et <main> pour structurer la carte proprement.',
    charBudget: 410,
    moveBudget: 12,
    starterHtml: `<div class="top">\n  <font>Club Informatique</font>\n</div>\n<div class="body">\n  <p>Bienvenue en 1APIC !</p>\n</div>`,
    starterCss: `.top { background: #1E40AF; color: #fff; padding: 12px; border-radius: 10px 10px 0 0; }\n.body { background: #fff; padding: 14px; border: 1px solid #cbd5e1; border-radius: 0 0 10px 10px; }\n`,
    targetHtml: `<header class="top">\n  <h1>Club Informatique</h1>\n</header>\n<main class="body">\n  <p>Bienvenue en 1APIC !</p>\n</main>`,
    targetCss: `.top { background: #1E40AF; color: #fff; padding: 12px; border-radius: 10px 10px 0 0; }\n.top h1 { margin: 0; font-size: 18px; }\n.body { background: #fff; padding: 14px; border: 1px solid #cbd5e1; border-radius: 0 0 10px 10px; }\n.body p { margin: 0; color: #334155; }`,
    checks: [
      { id: 'c1', label: 'Balise <header>', kind: 'has_tag', target: 'header', hint: 'Utilise <header> à la place de <div class="top">.' },
      { id: 'c2', label: 'Balise <h1>', kind: 'has_tag', target: 'h1', hint: 'Remplace <font> par le titre principal <h1>.' },
      { id: 'c3', label: 'Balise <main>', kind: 'has_tag', target: 'main', hint: 'Entoure le contenu principal avec <main>.' },
      { id: 'c4', label: 'Sans <font>', kind: 'forbid_tag', target: 'font', hint: 'Supprime la balise obsolète <font>.' },
    ],
    builderChips: [
      { id: 'b1', label: '<header>', snippet: '<header class="top">', group: 'html' },
      { id: 'b2', label: '<h1>', snippet: '<h1>Club Informatique</h1>', group: 'html' },
      { id: 'b3', label: '<main>', snippet: '<main class="body">', group: 'html' },
    ],
    hintText: 'En HTML5, remplace <div class="top"> par <header>, <font> par <h1> et <div class="body"> par <main>.',
  },
  {
    id: 'html-1a-flex',
    level: '1APIC',
    order: 2,
    kind: 'layout',
    kindLabel: 'Alignement Flexbox',
    title: 'Aligner la barre de menu',
    objective: 'Active Flexbox sur .bar pour placer le logo à gauche et le bouton à droite, centrés verticalement.',
    charBudget: 360,
    moveBudget: 12,
    starterHtml: `<header class="bar">\n  <strong>Robotix</strong>\n  <button>Jouer</button>\n</header>`,
    starterCss: `.bar {\n  background: #0F172A;\n  color: #fff;\n  padding: 12px 16px;\n  border-radius: 10px;\n}\nbutton { background: #10B981; color: #fff; border: 0; padding: 6px 12px; border-radius: 6px; }`,
    targetHtml: `<header class="bar">\n  <strong>Robotix</strong>\n  <button>Jouer</button>\n</header>`,
    targetCss: `.bar {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  background: #0F172A;\n  color: #fff;\n  padding: 12px 16px;\n  border-radius: 10px;\n}\nbutton { background: #10B981; color: #fff; border: 0; padding: 6px 12px; border-radius: 6px; }`,
    checks: [
      { id: 'c1', label: 'display: flex', kind: 'css_prop', target: 'display', expected: ['flex'], selectorHint: '.bar', hint: 'Ajoute display: flex; sur .bar.' },
      { id: 'c2', label: 'justify-content: space-between', kind: 'css_prop', target: 'justify-content', expected: ['space-between'], selectorHint: '.bar', hint: 'Sépare le logo et le bouton avec justify-content: space-between;.' },
      { id: 'c3', label: 'align-items: center', kind: 'css_prop', target: 'align-items', expected: ['center'], selectorHint: '.bar', hint: 'Centre verticalement avec align-items: center;.' },
    ],
    builderChips: [
      { id: 'b1', label: 'display: flex;', snippet: 'display: flex;', group: 'css' },
      { id: 'b2', label: 'justify-content: space-between;', snippet: 'justify-content: space-between;', group: 'css' },
      { id: 'b3', label: 'align-items: center;', snippet: 'align-items: center;', group: 'css' },
    ],
    hintText: 'Ajoute display: flex;, justify-content: space-between; et align-items: center; dans le bloc .bar.',
  },
  {
    id: 'html-1a-box',
    level: '1APIC',
    order: 3,
    kind: 'box_model',
    kindLabel: 'Box-Model',
    title: 'Caler les marges d’une fiche',
    objective: 'Reproduis le padding de 16px, le border-radius de 12px et le centrage du texte sur .card.',
    charBudget: 340,
    moveBudget: 10,
    starterHtml: `<article class="card">\n  <h2>Astuce Web</h2>\n  <p>Espace interne & coins doux.</p>\n</article>`,
    starterCss: `.card {\n  background: #FFF7ED;\n  border: 2px solid #F97316;\n  padding: 2px;\n  border-radius: 0;\n}\nh2 { margin: 0 0 6px; color: #9A3412; font-size: 17px; }\np { margin: 0; color: #431407; font-size: 13px; }`,
    targetHtml: `<article class="card">\n  <h2>Astuce Web</h2>\n  <p>Espace interne & coins doux.</p>\n</article>`,
    targetCss: `.card {\n  background: #FFF7ED;\n  border: 2px solid #F97316;\n  padding: 16px;\n  border-radius: 12px;\n  text-align: center;\n}\nh2 { margin: 0 0 6px; color: #9A3412; font-size: 17px; }\np { margin: 0; color: #431407; font-size: 13px; }`,
    checks: [
      { id: 'c1', label: 'padding: 16px', kind: 'css_prop', target: 'padding', expected: ['16px'], hint: 'Passe padding à 16px.' },
      { id: 'c2', label: 'border-radius: 12px', kind: 'css_prop', target: 'border-radius', expected: ['12px'], hint: 'Arrondis la carte avec border-radius: 12px;.' },
      { id: 'c3', label: 'text-align: center', kind: 'css_prop', target: 'text-align', expected: ['center'], hint: 'Centre le contenu avec text-align: center;.' },
    ],
    builderChips: [
      { id: 'b1', label: 'padding: 16px;', snippet: 'padding: 16px;', group: 'css' },
      { id: 'b2', label: 'border-radius: 12px;', snippet: 'border-radius: 12px;', group: 'css' },
      { id: 'b3', label: 'text-align: center;', snippet: 'text-align: center;', group: 'css' },
    ],
    hintText: 'Remplace padding: 2px par 16px, border-radius: 0 par 12px et ajoute text-align: center;.',
  },
  {
    id: 'html-1a-card',
    level: '1APIC',
    order: 4,
    kind: 'responsive_card',
    kindLabel: 'Carte responsive',
    title: 'Carte profil compacte (Code-Golf)',
    objective: 'Utilise <article>, active max-width: 280px et margin: 0 auto avec un espacement propre en restant sous le budget de caractères.',
    charBudget: 355,
    moveBudget: 12,
    starterHtml: `<div class="profil">\n  <h2>Amina · 1APIC</h2>\n  <p>Passionnée de HTML5</p>\n</div>`,
    starterCss: `.profil {\n  background: #EFF6FF;\n  border: 1px solid #93C5FD;\n  padding: 14px;\n}\nh2 { margin: 0 0 4px; font-size: 16px; color: #1E3A8A; }\np { margin: 0; font-size: 13px; color: #1D4ED8; }`,
    targetHtml: `<article class="profil">\n  <h2>Amina · 1APIC</h2>\n  <p>Passionnée de HTML5</p>\n</article>`,
    targetCss: `.profil {\n  max-width: 280px;\n  margin: 0 auto;\n  background: #EFF6FF;\n  border: 1px solid #93C5FD;\n  border-radius: 12px;\n  padding: 14px;\n}\nh2 { margin: 0 0 4px; font-size: 16px; color: #1E3A8A; }\np { margin: 0; font-size: 13px; color: #1D4ED8; }`,
    checks: [
      { id: 'c1', label: 'Balise <article>', kind: 'has_tag', target: 'article', hint: 'Utilise <article class="profil">.' },
      { id: 'c2', label: 'max-width: 280px', kind: 'css_prop', target: 'max-width', expected: ['280px'], hint: 'Limite la largeur à 280px pour le mobile.' },
      { id: 'c3', label: 'margin: 0 auto', kind: 'css_prop', target: 'margin', expected: ['0 auto', '0px auto'], hint: 'Centre la carte avec margin: 0 auto;.' },
      { id: 'c4', label: 'border-radius: 12px', kind: 'css_prop', target: 'border-radius', expected: ['12px'], hint: 'Ajoute border-radius: 12px;.' },
    ],
    builderChips: [
      { id: 'b1', label: '<article>', snippet: '<article class="profil">', group: 'html' },
      { id: 'b2', label: 'max-width: 280px;', snippet: 'max-width: 280px;', group: 'css' },
      { id: 'b3', label: 'margin: 0 auto;', snippet: 'margin: 0 auto;', group: 'css' },
      { id: 'b4', label: 'border-radius: 12px;', snippet: 'border-radius: 12px;', group: 'css' },
    ],
    hintText: 'Remplace div par article puis ajoute max-width: 280px;, margin: 0 auto; et border-radius: 12px;.',
  },

  /* ===================== 2APIC ===================== */
  {
    id: 'html-2a-semantic',
    level: '2APIC',
    order: 1,
    kind: 'semantic',
    kindLabel: 'Sémantique HTML',
    title: 'Navigation accessible & pied de page',
    objective: 'Structure une mini-page avec <nav>, <main>, <footer> et ajoute l’attribut alt sur l’image.',
    charBudget: 660,
    moveBudget: 14,
    starterHtml: `<div class="nav">Accueil · Cours</div>\n<div class="box">\n  <img src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36'><rect width='36' height='36' rx='8' fill='%232563EB'/></svg>">\n  <p>Atelier CSS</p>\n</div>\n<div class="foot">© Collège</div>`,
    starterCss: `.nav { background: #1E293B; color: #fff; padding: 8px 12px; font-size: 13px; border-radius: 8px 8px 0 0; }\n.box { display: flex; gap: 10px; align-items: center; padding: 14px; background: #fff; border: 1px solid #cbd5e1; }\n.foot { background: #F1F5F9; padding: 6px 12px; font-size: 12px; color: #475569; border-radius: 0 0 8px 8px; }`,
    targetHtml: `<nav class="nav">Accueil · Cours</nav>\n<main class="box">\n  <img alt="Icône CSS" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36'><rect width='36' height='36' rx='8' fill='%232563EB'/></svg>">\n  <p>Atelier CSS</p>\n</main>\n<footer class="foot">© Collège</footer>`,
    targetCss: `.nav { background: #1E293B; color: #fff; padding: 8px 12px; font-size: 13px; border-radius: 8px 8px 0 0; }\n.box { display: flex; gap: 10px; align-items: center; padding: 14px; background: #fff; border: 1px solid #cbd5e1; }\n.foot { background: #F1F5F9; padding: 6px 12px; font-size: 12px; color: #475569; border-radius: 0 0 8px 8px; }`,
    checks: [
      { id: 'c1', label: 'Balise <nav>', kind: 'has_tag', target: 'nav', hint: 'Utilise <nav> pour les liens de navigation.' },
      { id: 'c2', label: 'Balise <main>', kind: 'has_tag', target: 'main', hint: 'Utilise <main> pour le bloc central.' },
      { id: 'c3', label: 'Balise <footer>', kind: 'has_tag', target: 'footer', hint: 'Utilise <footer> pour le copyright.' },
      { id: 'c4', label: 'Attribut alt sur <img>', kind: 'has_attr', target: 'alt', hint: 'Ajoute alt="Icône CSS" sur <img> pour l’accessibilité.' },
    ],
    builderChips: [
      { id: 'b1', label: '<nav>', snippet: '<nav class="nav">', group: 'html' },
      { id: 'b2', label: '<footer>', snippet: '<footer class="foot">', group: 'html' },
      { id: 'b3', label: 'alt="..."', snippet: 'alt="Icône CSS"', group: 'html' },
    ],
    hintText: 'Remplace les trois <div> par <nav>, <main> et <footer>, puis ajoute alt="Icône" sur <img>.',
  },
  {
    id: 'html-2a-grid',
    level: '2APIC',
    order: 2,
    kind: 'layout',
    kindLabel: 'CSS Grid',
    title: 'Grille de 2 colonnes équilibrée',
    objective: 'Transforme .grid en grille CSS de 2 colonnes égales avec un gap de 12px.',
    charBudget: 330,
    moveBudget: 12,
    starterHtml: `<section class="grid">\n  <article>HTML5</article>\n  <article>CSS3</article>\n</section>`,
    starterCss: `.grid {\n  padding: 6px;\n}\narticle {\n  background: #DBEAFE;\n  color: #1E3A8A;\n  padding: 16px;\n  border-radius: 10px;\n  text-align: center;\n  font-weight: 700;\n}`,
    targetHtml: `<section class="grid">\n  <article>HTML5</article>\n  <article>CSS3</article>\n</section>`,
    targetCss: `.grid {\n  display: grid;\n  grid-template-columns: repeat(2, 1fr);\n  gap: 12px;\n  padding: 6px;\n}\narticle {\n  background: #DBEAFE;\n  color: #1E3A8A;\n  padding: 16px;\n  border-radius: 10px;\n  text-align: center;\n  font-weight: 700;\n}`,
    checks: [
      { id: 'c1', label: 'display: grid', kind: 'css_prop', target: 'display', expected: ['grid'], hint: 'Active CSS Grid avec display: grid;.' },
      { id: 'c2', label: 'grid-template-columns', kind: 'css_prop', target: 'grid-template-columns', expected: ['repeat(2, 1fr)', '1fr 1fr'], hint: 'Définis 2 colonnes égales (repeat(2, 1fr) ou 1fr 1fr).' },
      { id: 'c3', label: 'gap: 12px', kind: 'css_prop', target: 'gap', expected: ['12px'], hint: 'Espace les colonnes avec gap: 12px;.' },
    ],
    builderChips: [
      { id: 'b1', label: 'display: grid;', snippet: 'display: grid;', group: 'css' },
      { id: 'b2', label: 'repeat(2, 1fr)', snippet: 'grid-template-columns: repeat(2, 1fr);', group: 'css' },
      { id: 'b3', label: 'gap: 12px;', snippet: 'gap: 12px;', group: 'css' },
    ],
    hintText: 'Dans .grid, ajoute display: grid;, grid-template-columns: repeat(2, 1fr); et gap: 12px;.',
  },
  {
    id: 'html-2a-box',
    level: '2APIC',
    order: 3,
    kind: 'box_model',
    kindLabel: 'Box-Model',
    title: 'Maîtriser box-sizing & espacements',
    objective: 'Applique box-sizing: border-box, padding: 20px, gap: 10px et border-radius: 14px sur le bloc .panel.',
    charBudget: 360,
    moveBudget: 12,
    starterHtml: `<section class="panel">\n  <h2>Météo Labo</h2>\n  <p>Température idéale : 22 °C</p>\n</section>`,
    starterCss: `.panel {\n  width: 100%;\n  background: #ECFDF5;\n  border: 2px solid #10B981;\n  padding: 4px;\n}\nh2 { margin: 0 0 6px; color: #065F46; font-size: 16px; }\np { margin: 0; color: #047857; font-size: 13px; }`,
    targetHtml: `<section class="panel">\n  <h2>Météo Labo</h2>\n  <p>Température idéale : 22 °C</p>\n</section>`,
    targetCss: `.panel {\n  width: 100%;\n  box-sizing: border-box;\n  background: #ECFDF5;\n  border: 2px solid #10B981;\n  padding: 20px;\n  border-radius: 14px;\n}\nh2 { margin: 0 0 6px; color: #065F46; font-size: 16px; }\np { margin: 0; color: #047857; font-size: 13px; }`,
    checks: [
      { id: 'c1', label: 'box-sizing: border-box', kind: 'css_prop', target: 'box-sizing', expected: ['border-box'], hint: 'Ajoute box-sizing: border-box; pour éviter tout débordement.' },
      { id: 'c2', label: 'padding: 20px', kind: 'css_prop', target: 'padding', expected: ['20px'], hint: 'Aère le bloc avec padding: 20px;.' },
      { id: 'c3', label: 'border-radius: 14px', kind: 'css_prop', target: 'border-radius', expected: ['14px'], hint: 'Utilise border-radius: 14px;.' },
    ],
    builderChips: [
      { id: 'b1', label: 'box-sizing: border-box;', snippet: 'box-sizing: border-box;', group: 'css' },
      { id: 'b2', label: 'padding: 20px;', snippet: 'padding: 20px;', group: 'css' },
      { id: 'b3', label: 'border-radius: 14px;', snippet: 'border-radius: 14px;', group: 'css' },
    ],
    hintText: 'Ajoute box-sizing: border-box;, remplace padding par 20px et ajoute border-radius: 14px;.',
  },
  {
    id: 'html-2a-card',
    level: '2APIC',
    order: 4,
    kind: 'responsive_card',
    kindLabel: 'Carte responsive',
    title: 'Barre de tags flexible (Code-Golf)',
    objective: 'Aligne les 3 cartes en Flexbox avec flex-wrap: wrap, gap: 10px et centrage horizontal.',
    charBudget: 340,
    moveBudget: 12,
    starterHtml: `<section class="chips">\n  <article>HTML</article>\n  <article>CSS</article>\n  <article>Grid</article>\n</section>`,
    starterCss: `.chips {\n  padding: 10px;\n}\narticle { background: #F3E8FF; color: #6B21A8; padding: 8px 16px; border-radius: 10px; font-weight: 700; }`,
    targetHtml: `<section class="chips">\n  <article>HTML</article>\n  <article>CSS</article>\n  <article>Grid</article>\n</section>`,
    targetCss: `.chips {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: center;\n  gap: 10px;\n  padding: 10px;\n}\narticle { background: #F3E8FF; color: #6B21A8; padding: 8px 16px; border-radius: 10px; font-weight: 700; }`,
    checks: [
      { id: 'c1', label: 'display: flex', kind: 'css_prop', target: 'display', expected: ['flex'], hint: 'Ajoute display: flex; sur .chips.' },
      { id: 'c2', label: 'flex-wrap: wrap', kind: 'css_prop', target: 'flex-wrap', expected: ['wrap'], hint: 'Autorise le passage à la ligne avec flex-wrap: wrap;.' },
      { id: 'c3', label: 'justify-content: center', kind: 'css_prop', target: 'justify-content', expected: ['center'], hint: 'Centre la ligne avec justify-content: center;.' },
      { id: 'c4', label: 'gap: 10px', kind: 'css_prop', target: 'gap', expected: ['10px'], hint: 'Espace les éléments avec gap: 10px;.' },
    ],
    builderChips: [
      { id: 'b1', label: 'display: flex;', snippet: 'display: flex;', group: 'css' },
      { id: 'b2', label: 'flex-wrap: wrap;', snippet: 'flex-wrap: wrap;', group: 'css' },
      { id: 'b3', label: 'justify-content: center;', snippet: 'justify-content: center;', group: 'css' },
      { id: 'b4', label: 'gap: 10px;', snippet: 'gap: 10px;', group: 'css' },
    ],
    hintText: 'Ajoute display: flex;, flex-wrap: wrap;, justify-content: center; et gap: 10px; dans .chips.',
  },

  /* ===================== 3APIC ===================== */
  {
    id: 'html-3a-semantic',
    level: '3APIC',
    order: 1,
    kind: 'semantic',
    kindLabel: 'Sémantique HTML',
    title: 'Audit complet d’une carte d’article',
    objective: 'Élimine <center> et <font>, utilise <article>, <header>, <h2> et <figure>, puis valide une imbrication propre.',
    charBudget: 470,
    moveBudget: 14,
    starterHtml: `<div class="post">\n  <center><font>Article Web</font></center>\n  <div class="pic">🖼️</div>\n  <p>Structure propre et accessible.</p>\n</div>`,
    starterCss: `.post { background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 14px; }\nheader { font-weight: 800; color: #0F172A; margin-bottom: 6px; }\nfigure { margin: 8px 0; text-align: center; background: #F1F5F9; padding: 10px; border-radius: 8px; }`,
    targetHtml: `<article class="post">\n  <header><h2>Article Web</h2></header>\n  <figure>🖼️</figure>\n  <p>Structure propre et accessible.</p>\n</article>`,
    targetCss: `.post { background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 14px; }\nheader h2 { margin: 0 0 6px; font-size: 16px; color: #0F172A; }\nfigure { margin: 8px 0; text-align: center; background: #F1F5F9; padding: 10px; border-radius: 8px; }\np { margin: 0; font-size: 13px; color: #334155; }`,
    checks: [
      { id: 'c1', label: 'Balise <article>', kind: 'has_tag', target: 'article', hint: 'Encapsule le post dans <article>.' },
      { id: 'c2', label: 'Balise <header>', kind: 'has_tag', target: 'header', hint: 'Place le titre dans <header>.' },
      { id: 'c3', label: 'Balise <figure>', kind: 'has_tag', target: 'figure', hint: 'Remplace <div class="pic"> par <figure>.' },
      { id: 'c4', label: 'Sans <center>', kind: 'forbid_tag', target: 'center', hint: 'Supprime <center> (obsolète en HTML5).' },
      { id: 'c5', label: 'Sans <font>', kind: 'forbid_tag', target: 'font', hint: 'Supprime <font> (obsolète en HTML5).' },
    ],
    builderChips: [
      { id: 'b1', label: '<article>', snippet: '<article class="post">', group: 'html' },
      { id: 'b2', label: '<header><h2>', snippet: '<header><h2>Article Web</h2></header>', group: 'html' },
      { id: 'b3', label: '<figure>', snippet: '<figure>🖼️</figure>', group: 'html' },
    ],
    hintText: 'Remplace div.post par article, center/font par header + h2 et div.pic par figure.',
  },
  {
    id: 'html-3a-grid',
    level: '3APIC',
    order: 2,
    kind: 'layout',
    kindLabel: 'CSS Grid',
    title: 'Tableau de bord 3 colonnes',
    objective: 'Reconstruis une grille responsive de 3 colonnes égales avec gap: 10px et box-sizing: border-box.',
    charBudget: 375,
    moveBudget: 12,
    starterHtml: `<section class="kpi">\n  <article>CPU</article>\n  <article>RAM</article>\n  <article>SSD</article>\n</section>`,
    starterCss: `.kpi {\n  padding: 6px;\n}\narticle { background: #0F172A; color: #38BDF8; padding: 14px 8px; border-radius: 10px; text-align: center; font-weight: 700; }`,
    targetHtml: `<section class="kpi">\n  <article>CPU</article>\n  <article>RAM</article>\n  <article>SSD</article>\n</section>`,
    targetCss: `.kpi {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 10px;\n  box-sizing: border-box;\n  padding: 6px;\n}\narticle { background: #0F172A; color: #38BDF8; padding: 14px 8px; border-radius: 10px; text-align: center; font-weight: 700; }`,
    checks: [
      { id: 'c1', label: 'display: grid', kind: 'css_prop', target: 'display', expected: ['grid'], hint: 'Ajoute display: grid; sur .kpi.' },
      { id: 'c2', label: '3 colonnes égales', kind: 'css_prop', target: 'grid-template-columns', expected: ['repeat(3, 1fr)', '1fr 1fr 1fr'], hint: 'Utilise grid-template-columns: repeat(3, 1fr);.' },
      { id: 'c3', label: 'gap: 10px', kind: 'css_prop', target: 'gap', expected: ['10px'], hint: 'Sépare les cartes avec gap: 10px;.' },
      { id: 'c4', label: 'box-sizing: border-box', kind: 'css_prop', target: 'box-sizing', expected: ['border-box'], hint: 'Ajoute box-sizing: border-box;.' },
    ],
    builderChips: [
      { id: 'b1', label: 'display: grid;', snippet: 'display: grid;', group: 'css' },
      { id: 'b2', label: 'repeat(3, 1fr)', snippet: 'grid-template-columns: repeat(3, 1fr);', group: 'css' },
      { id: 'b3', label: 'gap: 10px;', snippet: 'gap: 10px;', group: 'css' },
      { id: 'b4', label: 'box-sizing: border-box;', snippet: 'box-sizing: border-box;', group: 'css' },
    ],
    hintText: 'Ajoute display: grid;, grid-template-columns: repeat(3, 1fr);, gap: 10px; et box-sizing: border-box;.',
  },
  {
    id: 'html-3a-box',
    level: '3APIC',
    order: 3,
    kind: 'box_model',
    kindLabel: 'Box-Model',
    title: 'Carte KPI verticale centrée',
    objective: 'Utilise Flexbox en colonne avec flex-direction: column, align-items: center, padding: 18px et border-radius: 16px.',
    charBudget: 360,
    moveBudget: 12,
    starterHtml: `<article class="stat">\n  <strong>98%</strong>\n  <span>Score Web</span>\n</article>`,
    starterCss: `.stat {\n  background: #FFFBEB;\n  border: 2px solid #F59E0B;\n  padding: 4px;\n}\nstrong { font-size: 26px; color: #92400E; }\nspan { font-size: 12px; color: #B45309; }`,
    targetHtml: `<article class="stat">\n  <strong>98%</strong>\n  <span>Score Web</span>\n</article>`,
    targetCss: `.stat {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 4px;\n  background: #FFFBEB;\n  border: 2px solid #F59E0B;\n  padding: 18px;\n  border-radius: 16px;\n}\nstrong { font-size: 26px; color: #92400E; }\nspan { font-size: 12px; color: #B45309; }`,
    checks: [
      { id: 'c1', label: 'display: flex', kind: 'css_prop', target: 'display', expected: ['flex'], hint: 'Ajoute display: flex;.' },
      { id: 'c2', label: 'flex-direction: column', kind: 'css_prop', target: 'flex-direction', expected: ['column'], hint: 'Empile verticalement avec flex-direction: column;.' },
      { id: 'c3', label: 'align-items: center', kind: 'css_prop', target: 'align-items', expected: ['center'], hint: 'Centre les textes avec align-items: center;.' },
      { id: 'c4', label: 'padding: 18px', kind: 'css_prop', target: 'padding', expected: ['18px'], hint: 'Passe padding à 18px.' },
      { id: 'c5', label: 'border-radius: 16px', kind: 'css_prop', target: 'border-radius', expected: ['16px'], hint: 'Ajoute border-radius: 16px;.' },
    ],
    builderChips: [
      { id: 'b1', label: 'display: flex;', snippet: 'display: flex;', group: 'css' },
      { id: 'b2', label: 'flex-direction: column;', snippet: 'flex-direction: column;', group: 'css' },
      { id: 'b3', label: 'align-items: center;', snippet: 'align-items: center;', group: 'css' },
      { id: 'b4', label: 'padding: 18px;', snippet: 'padding: 18px;', group: 'css' },
      { id: 'b5', label: 'border-radius: 16px;', snippet: 'border-radius: 16px;', group: 'css' },
    ],
    hintText: 'Empile en colonne (flex + column + align-items: center) puis règle padding: 18px et border-radius: 16px.',
  },
  {
    id: 'html-3a-card',
    level: '3APIC',
    order: 4,
    kind: 'responsive_card',
    kindLabel: 'Carte responsive',
    title: 'Défi final Code-Golf responsive',
    objective: 'Reproduis une carte <article> centrée, max-width: 320px, box-sizing: border-box, padding: 16px et border-radius: 12px.',
    charBudget: 365,
    moveBudget: 14,
    starterHtml: `<div class="hero">\n  <h2>Défi Pro</h2>\n  <p>Markup propre & minimal.</p>\n</div>`,
    starterCss: `.hero {\n  background: #0F172A;\n  color: #F8FAFC;\n}\nh2 { margin: 0 0 6px; font-size: 18px; color: #34D399; }\np { margin: 0; font-size: 13px; color: #CBD5E1; }`,
    targetHtml: `<article class="hero">\n  <h2>Défi Pro</h2>\n  <p>Markup propre & minimal.</p>\n</article>`,
    targetCss: `.hero {\n  max-width: 320px;\n  margin: 0 auto;\n  box-sizing: border-box;\n  background: #0F172A;\n  color: #F8FAFC;\n  padding: 16px;\n  border-radius: 12px;\n}\nh2 { margin: 0 0 6px; font-size: 18px; color: #34D399; }\np { margin: 0; font-size: 13px; color: #CBD5E1; }`,
    checks: [
      { id: 'c1', label: 'Balise <article>', kind: 'has_tag', target: 'article', hint: 'Utilise la balise sémantique <article>.' },
      { id: 'c2', label: 'max-width: 320px', kind: 'css_prop', target: 'max-width', expected: ['320px'], hint: 'Ajoute max-width: 320px;.' },
      { id: 'c3', label: 'margin: 0 auto', kind: 'css_prop', target: 'margin', expected: ['0 auto', '0px auto'], hint: 'Centre la carte avec margin: 0 auto;.' },
      { id: 'c4', label: 'box-sizing: border-box', kind: 'css_prop', target: 'box-sizing', expected: ['border-box'], hint: 'Ajoute box-sizing: border-box;.' },
      { id: 'c5', label: 'padding: 16px', kind: 'css_prop', target: 'padding', expected: ['16px'], hint: 'Ajoute padding: 16px;.' },
      { id: 'c6', label: 'border-radius: 12px', kind: 'css_prop', target: 'border-radius', expected: ['12px'], hint: 'Ajoute border-radius: 12px;.' },
    ],
    builderChips: [
      { id: 'b1', label: '<article>', snippet: '<article class="hero">', group: 'html' },
      { id: 'b2', label: 'max-width: 320px;', snippet: 'max-width: 320px;', group: 'css' },
      { id: 'b3', label: 'margin: 0 auto;', snippet: 'margin: 0 auto;', group: 'css' },
      { id: 'b4', label: 'box-sizing: border-box;', snippet: 'box-sizing: border-box;', group: 'css' },
      { id: 'b5', label: 'padding: 16px;', snippet: 'padding: 16px;', group: 'css' },
      { id: 'b6', label: 'border-radius: 12px;', snippet: 'border-radius: 12px;', group: 'css' },
    ],
    hintText: 'Passe en <article> et ajoute max-width: 320px;, margin: 0 auto;, box-sizing: border-box;, padding: 16px; et border-radius: 12px;.',
  },
];

export function getChallengesForLevel(level: NiveauClasse): Game2Challenge[] {
  return GAME2_CHALLENGES.filter((c) => c.level === level).sort((a, b) => a.order - b.order);
}

/**
 * Strips script tags, event handlers, and javascript: URIs before feeding sandboxed iframe srcDoc.
 */
export function sanitizePreviewHtml(rawHtml: string): string {
  return rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<script[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');
}

export function sanitizePreviewCss(rawCss: string): string {
  return rawCss
    .replace(/<\/style>/gi, '')
    .replace(/@import\b[^;]*;/gi, '')
    .replace(/expression\s*\(/gi, '');
}

export function buildPreviewSrcDoc(html: string, css: string, showGhostGrid: boolean): string {
  const safeHtml = sanitizePreviewHtml(html);
  const safeCss = sanitizePreviewCss(css);
  const gridOverlayCss = showGhostGrid
    ? `background-image: linear-gradient(to right, rgba(59,130,246,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.14) 1px, transparent 1px); background-size: 16px 16px;`
    : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8" />
<style>
  html, body { margin: 0; padding: 14px; font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background-color: #ffffff; box-sizing: border-box; min-height: 100%; ${gridOverlayCss} }
  * { box-sizing: inherit; }
  ${safeCss}
</style>
</head>
<body>${safeHtml}</body>
</html>`;
}

function normalizeCssValue(val: string): string {
  return val.trim().toLowerCase().replace(/\s+/g, ' ').replace(/;+$/, '');
}

export function parseCssDeclarations(rawCss: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const cleaned = rawCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const regex = /([a-z-]+)\s*:\s*([^;{}]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(cleaned)) !== null) {
    const prop = m[1].trim().toLowerCase();
    const val = normalizeCssValue(m[2]);
    if (!map.has(prop)) {
      map.set(prop, []);
    }
    map.get(prop)!.push(val);
  }
  return map;
}

const VOID_TAGS = new Set(['img', 'br', 'hr', 'input', 'meta', 'link']);

export function analyzeHtmlCleanliness(rawHtml: string): string[] {
  const issues: string[] = [];
  if (/<font\b/i.test(rawHtml)) issues.push('Balise obsolète <font>');
  if (/<center\b/i.test(rawHtml)) issues.push('Balise obsolète <center>');

  // Strip quoted attribute values so inline data:image/svg+xml URIs never confuse the tag stack
  const stripped = rawHtml.replace(/=\s*(?:"[^"]*"|'[^']*')/g, '=""');
  if (/<[A-Z][a-zA-Z0-9]*[\s>]/.test(stripped)) issues.push('Majuscule dans un nom de balise');

  const tagRegex = /<\/?([a-z][a-z0-9-]*)\b[^>]*>/gi;
  const stack: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(stripped)) !== null) {
    const full = match[0];
    const name = match[1].toLowerCase();
    if (VOID_TAGS.has(name) || full.endsWith('/>')) continue;
    if (full.startsWith('</')) {
      const top = stack.pop();
      if (top !== name) {
        issues.push(`Fermeture inattendue </${name}>`);
        break;
      }
    } else {
      stack.push(name);
    }
  }
  if (stack.length > 0 && issues.every((i) => !i.startsWith('Fermeture'))) {
    issues.push(`Balise non fermée <${stack[stack.length - 1]}>`);
  }
  return issues;
}

export function evaluateGame2Submission(input: {
  challenge: Game2Challenge;
  html: string;
  css: string;
}): Game2EvaluationResult {
  const { challenge, html, css } = input;
  const cssMap = parseCssDeclarations(css);
  const mismatches: Game2MismatchItem[] = [];

  for (const check of challenge.checks) {
    let passed = false;
    let expectedText = '';
    let actualText = '';
    let category: 'dom' | 'css' | 'clean' = 'dom';

    if (check.kind === 'has_tag') {
      const re = new RegExp(`<${check.target}\\b`, 'i');
      passed = re.test(html);
      expectedText = `<${check.target}> présent`;
      actualText = passed ? 'Présent' : 'Absent';
      category = 'dom';
    } else if (check.kind === 'forbid_tag') {
      const re = new RegExp(`<${check.target}\\b`, 'i');
      passed = !re.test(html);
      expectedText = `<${check.target}> supprimé`;
      actualText = passed ? 'Supprimé' : 'Encore présent';
      category = 'clean';
    } else if (check.kind === 'has_attr') {
      const re = new RegExp(`\\b${check.target}\\s*=\\s*("[^"]+"|'[^']+')`, 'i');
      passed = re.test(html);
      expectedText = `attribut ${check.target}="..."`;
      actualText = passed ? 'Défini' : 'Manquant';
      category = 'dom';
    } else if (check.kind === 'css_prop') {
      const prop = check.target.toLowerCase();
      const found = cssMap.get(prop) ?? [];
      const expected = (check.expected ?? []).map(normalizeCssValue);
      passed =
        expected.length === 0
          ? found.length > 0
          : found.some((v) => expected.includes(v));
      expectedText = `${prop}: ${expected.join(' ou ')}`;
      actualText = found.length > 0 ? `${prop}: ${found[found.length - 1]}` : 'Non défini';
      category = 'css';
    }

    mismatches.push({
      id: check.id,
      label: check.label,
      passed,
      expectedText,
      actualText,
      hint: check.hint,
      category,
    });
  }

  const passedCount = mismatches.filter((m) => m.passed).length;
  const totalChecks = mismatches.length || 1;
  const matchPercent = Math.round((passedCount / totalChecks) * 100);
  const passedAll = passedCount === totalChecks;

  const charCount = (html.trim() + css.trim()).replace(/\s+/g, ' ').length;
  const withinCharBudget = charCount <= challenge.charBudget;
  const cleanIssues = analyzeHtmlCleanliness(html);
  const cleanMarkupBonus = passedAll && withinCharBudget && cleanIssues.length === 0;

  return {
    matchPercent,
    passedAll,
    charCount,
    charBudget: challenge.charBudget,
    withinCharBudget,
    cleanMarkupBonus,
    cleanIssues,
    mismatches,
    passedCount,
    totalChecks,
  };
}

export function getAutocompleteSuggestions(
  text: string,
  mode: 'html' | 'css',
  limit = 6
): AutocompleteSuggestion[] {
  const tokenMatch = text.slice(-24).match(/([<a-zA-Z-]+)$/);
  const query = (tokenMatch ? tokenMatch[1] : '').toLowerCase();

  const filtered = AUTOCOMPLETE_DICTIONARY.filter((item) => {
    const modeMatch =
      mode === 'html'
        ? item.kind === 'tag' || item.kind === 'attr'
        : item.kind === 'css_prop' || item.kind === 'css_val';
    if (!modeMatch) return false;
    if (!query) return true;
    return item.label.toLowerCase().includes(query);
  });

  return filtered.slice(0, limit);
}

export function computeGame2FinalScore(input: {
  challengeResults: Array<{ matchPercent: number; cleanMarkupBonus: boolean }>;
  totalChallenges: number;
}): {
  score: number;
  percent: number;
  stars: 1 | 2 | 3;
  cleanBonusCount: number;
} {
  if (input.totalChallenges <= 0) {
    return { score: 0, percent: 0, stars: 1, cleanBonusCount: 0 };
  }
  const sum = input.challengeResults.reduce((acc, r) => acc + r.matchPercent, 0);
  const basePct = Math.round(sum / input.totalChallenges);
  const cleanBonusCount = input.challengeResults.filter((r) => r.cleanMarkupBonus).length;
  const percent = Math.max(0, Math.min(100, basePct));
  const stars: 1 | 2 | 3 =
    percent >= 90 && cleanBonusCount >= Math.ceil(input.totalChallenges / 2)
      ? 3
      : percent >= 70
      ? 2
      : 1;

  return {
    score: percent,
    percent,
    stars,
    cleanBonusCount,
  };
}
