import type { ActiveTab } from '../types';
import type { AppLang } from './i18n';

export type SeoRouteKey =
  | 'landing'
  | 'contact'
  | 'jeux'
  | 'formation-word'
  | 'formation-excel'
  | 'formation-web'
  | 'formation-python'
  | 'private-student'
  | 'private-parent'
  | 'private-prof'
  | 'private-preview';

export interface PageSeoConfig {
  routeKey: SeoRouteKey;
  title: string;
  description: string;
  keywords: string;
  robots: 'index, follow';
  canonicalPath: string;
  canonicalUrl: string;
  ogType: 'website' | 'article';
  ogImageUrl: string;
  ogImageAlt: string;
  ogLocale: string;
  siteName: string;
}

export interface ResolveSeoRouteInput {
  activeTab: ActiveTab;
  hasActiveStudent: boolean;
  hasActiveParent: boolean;
  isProfMode: boolean;
  isAutostartPreview: boolean;
}

const DEFAULT_PUBLIC_ORIGIN = 'https://info-college.vercel.app';

export function normalizeSiteOrigin(rawOrigin?: string | null): string {
  const trimmed = (rawOrigin ?? '').trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === 'null' || !/^https?:\/\//i.test(trimmed)) {
    return DEFAULT_PUBLIC_ORIGIN;
  }
  return trimmed;
}

export function resolveSeoRouteKey(input: ResolveSeoRouteInput): SeoRouteKey {
  if (input.isAutostartPreview) {
    return 'private-preview';
  }

  if (input.activeTab === 'contact') return 'contact';
  if (
    input.activeTab === 'jeux' ||
    input.activeTab === 'game1' ||
    input.activeTab === 'game2' ||
    input.activeTab === 'game3' ||
    input.activeTab === 'game4'
  ) {
    return 'jeux';
  }
  if (input.activeTab === 'formation-word') return 'formation-word';
  if (input.activeTab === 'formation-excel') return 'formation-excel';
  if (input.activeTab === 'formation-web') return 'formation-web';
  if (input.activeTab === 'formation-python') return 'formation-python';

  if (input.hasActiveParent && !input.isProfMode) {
    return 'private-parent';
  }
  if (input.isProfMode || input.activeTab === 'prof') {
    return 'private-prof';
  }
  if (input.hasActiveStudent) {
    return 'private-student';
  }
  return 'landing';
}

function getOgLocale(lang: AppLang): string {
  if (lang === 'ar') return 'ar_MA';
  if (lang === 'en') return 'en_US';
  return 'fr_MA';
}

const KEYWORDS_BY_ROUTE: Record<SeoRouteKey, string> = {
  landing:
    "informatique collège, cours informatique collège, formation informatique pour élèves, formation informatique en ligne, ressources pédagogiques numériques, intelligence artificielle éducative, apprendre l'informatique pour débutants",
  contact:
    'contact informatique collège, support élève, code école, Prof Mahfoud Mustapha, aide cours Word Excel',
  jeux:
    'jeux informatiques collège, défis Word Excel HTML Python, quiz logique informatique, entraînement élève',
  'formation-word':
    'cours Microsoft Word, formation Word collège, exercices informatiques corrigés, traitement de texte élèves, formation informatique en ligne',
  'formation-excel':
    'cours Microsoft Excel, formation Excel collège, formules Excel SI RECHERCHEV, exercices informatiques corrigés, tableur pour débutants',
  'formation-web':
    "apprendre HTML et CSS, création de sites web collège, cours HTML5 débutant, simulateur HTML en ligne, apprendre l'informatique pour débutants",
  'formation-python':
    'apprendre la programmation Python, cours Python débutants collège, exercices Python corrigés, console Python en ligne, formation informatique pour élèves',
  'private-student': 'espace élève, informatique collège, leçons et exercices',
  'private-parent': 'espace parent, suivi scolaire informatique collège',
  'private-prof': 'espace professeur, gestion informatique collège',
  'private-preview': 'informatique collège',
};

export function buildPageSeoConfig(
  routeKey: SeoRouteKey,
  lang: AppLang,
  rawOrigin?: string | null
): PageSeoConfig {
  const origin = normalizeSiteOrigin(rawOrigin);
  const ogLocale = getOgLocale(lang);
  const siteName = 'Informatique Collège';

  if (routeKey === 'contact') {
    const title =
      lang === 'ar'
        ? 'تواصل معنا والدعم — منصة المعلوميات للإعدادي'
        : lang === 'en'
          ? 'Contact Teacher & Support — Informatique Collège'
          : 'Contact & Support — Informatique Collège';
    const description =
      lang === 'ar'
        ? 'تواصل مع أستاذ المعلوميات للحصول على رمز المدرسة أو لطرح أسئلتك حول دروس Word و Excel عبر المنصة.'
        : lang === 'en'
          ? 'Contact the computer science teacher for your School Code or questions about Microsoft Word and Excel courses.'
          : "Contactez le professeur d'informatique pour obtenir votre Code École ou poser une question sur les cours Word et Excel.";
    return {
      routeKey,
      title,
      description,
      keywords: KEYWORDS_BY_ROUTE[routeKey],
      robots: 'index, follow',
      canonicalPath: '/contact',
      canonicalUrl: `${origin}/contact`,
      ogType: 'website',
      ogImageUrl: `${origin}/assets/aistudio/infra-informatique_ed9d3827.jpg`,
      ogImageAlt: 'Contacter le professeur de la plateforme Informatique Collège',
      ogLocale,
      siteName,
    };
  }

  if (routeKey === 'jeux') {
    const title =
      lang === 'ar'
        ? 'ألعاب وتحديات المعلوميات — منصة المعلوميات للإعدادي'
        : lang === 'en'
          ? 'Computer Science Games & Challenges — Informatique Collège'
          : 'Jeux et défis informatiques — Informatique Collège';
    const description =
      lang === 'ar'
        ? 'تدرّب عبر تحديات تفاعلية في Word و Excel و HTML و Python والمنطق مع ربط تلقائي بحسابك ونقاط XP الرسمية.'
        : lang === 'en'
          ? 'Practice with interactive Word, Excel, HTML, Python, and logic challenges linked to your official student XP account.'
          : 'Entraînez-vous avec des défis interactifs Word, Excel, HTML, Python et logique liés automatiquement à votre compte élève et vos XP officiels.';
    return {
      routeKey,
      title,
      description,
      keywords: KEYWORDS_BY_ROUTE[routeKey],
      robots: 'index, follow',
      canonicalPath: '/jeux',
      canonicalUrl: `${origin}/jeux`,
      ogType: 'website',
      ogImageUrl: `${origin}/assets/aistudio/infra-informatique_ed9d3827.jpg`,
      ogImageAlt: 'Jeux et défis informatiques sur Informatique Collège',
      ogLocale,
      siteName,
    };
  }

  if (routeKey === 'formation-word') {
    const title =
      lang === 'ar'
        ? 'دورة Microsoft Word للإعدادي — 20 درساً وتمارين مصححة'
        : lang === 'en'
          ? 'Microsoft Word Course — 20 Interactive Lessons & Exercises'
          : 'Cours Microsoft Word Collège — 20 Leçons & Exercices';
    const description =
      lang === 'ar'
        ? 'تعلم برنامج Microsoft Word من الصفر للتلاميذ: تنسيق النصوص، الجداول، الصور، إعداد الصفحة والتصدير بصيغة PDF مع تمارين مصححة واختبارات تفاعلية.'
        : lang === 'en'
          ? 'Learn Microsoft Word step by step for middle school students: formatting, tables, images, page setup, PDF export, guided exercises, and quizzes.'
          : 'Apprenez Microsoft Word pas à pas au collège : interface, mise en forme, tableaux, images, export PDF, 20 leçons et exercices informatiques corrigés.';
    return {
      routeKey,
      title,
      description,
      keywords: KEYWORDS_BY_ROUTE[routeKey],
      robots: 'index, follow',
      canonicalPath: '/formation/word',
      canonicalUrl: `${origin}/formation/word`,
      ogType: 'article',
      ogImageUrl: `${origin}/src/assets/images/banner_word_course_1797006897222.jpg`,
      ogImageAlt: 'Illustration de la formation Microsoft Word pour élèves du collège',
      ogLocale,
      siteName,
    };
  }

  if (routeKey === 'formation-excel') {
    const title =
      lang === 'ar'
        ? 'دورة Microsoft Excel للإعدادي — الصيغ والدوال مع تمارين'
        : lang === 'en'
          ? 'Microsoft Excel Course — Formulas, Functions & Exercises'
          : 'Cours Microsoft Excel Collège — Formules & Exercices';
    const description =
      lang === 'ar'
        ? 'أتقن برنامج Microsoft Excel للمستوى الإعدادي: الجداول، الدوال الحسابية، SI و RECHERCHEV و SOMME.SI مع تمارين تطبيقية مصححة واختبارات.'
        : lang === 'en'
          ? 'Master Microsoft Excel for middle school: spreadsheets, formulas, IF, VLOOKUP, SUMIF, COUNTIF, corrected practice exercises, and interactive quizzes.'
          : 'Maîtrisez Microsoft Excel au collège : tableaux, formules, fonctions SI, RECHERCHEV, SOMME.SI, NB.SI et exercices informatiques corrigés en ligne.';
    return {
      routeKey,
      title,
      description,
      keywords: KEYWORDS_BY_ROUTE[routeKey],
      robots: 'index, follow',
      canonicalPath: '/formation/excel',
      canonicalUrl: `${origin}/formation/excel`,
      ogType: 'article',
      ogImageUrl: `${origin}/src/assets/images/banner_excel_course_1797006897326.jpg`,
      ogImageAlt: 'Illustration de la formation Microsoft Excel pour élèves du collège',
      ogLocale,
      siteName,
    };
  }

  if (routeKey === 'formation-web') {
    const title =
      lang === 'ar'
        ? 'تعلم HTML و CSS للإعدادي — إنشاء مواقع الويب من الصفر'
        : lang === 'en'
          ? 'Learn HTML & CSS — Web Creation Course & Live Simulator'
          : 'Apprendre HTML et CSS — Création de Sites Web Collège';
    const description =
      lang === 'ar'
        ? 'دورة إنشاء مواقع الويب بلغة HTML5 و CSS للتلاميذ: هيكلة الصفحات، الوسوم، الجداول، الاستمارات، محرر تفاعلي مباشر وتحديات تطبيقية مصححة.'
        : lang === 'en'
          ? 'Learn HTML5 and web design from scratch: page structure, links, images, tables, forms, live HTML simulator, guided practice, and coding challenges.'
          : 'Formation HTML et CSS pour débutants au collège : structure web, balises, tableaux, formulaires, simulateur en direct, exercices et défis corrigés.';
    return {
      routeKey,
      title,
      description,
      keywords: KEYWORDS_BY_ROUTE[routeKey],
      robots: 'index, follow',
      canonicalPath: '/formation/web',
      canonicalUrl: `${origin}/formation/web`,
      ogType: 'article',
      ogImageUrl: `${origin}/src/assets/images/banner_html_course_1797080784633.jpg`,
      ogImageAlt: 'Illustration de la formation HTML et création de sites Web au collège',
      ogLocale,
      siteName,
    };
  }

  if (routeKey === 'formation-python') {
    const title =
      lang === 'ar'
        ? 'تعلم برمجة Python للمبتدئين — دروس ووحدة تحكم تفاعلية'
        : lang === 'en'
          ? 'Learn Python Programming — Beginner Course & Live Console'
          : 'Apprendre Python Débutant — Cours & Console Interactive';
    const description =
      lang === 'ar'
        ? 'تعلم لغة البرمجة Python خطوة بخطوة للتلاميذ: المتغيرات، الشروط، الحلقات، القوائم والدوال مع وحدة تحكم Python حقيقية وتمارين مصححة.'
        : lang === 'en'
          ? 'Learn Python programming from scratch for students: variables, conditions, loops, lists, functions, live browser console, exercises, and challenges.'
          : 'Apprendre la programmation Python pour débutants : variables, conditions, boucles, listes, fonctions, console interactive et exercices corrigés.';
    return {
      routeKey,
      title,
      description,
      keywords: KEYWORDS_BY_ROUTE[routeKey],
      robots: 'index, follow',
      canonicalPath: '/formation/python',
      canonicalUrl: `${origin}/formation/python`,
      ogType: 'article',
      ogImageUrl: `${origin}/src/assets/images/banner_python_course_1797084478258.jpg`,
      ogImageAlt: 'Illustration de la formation programmation Python pour débutants',
      ogLocale,
      siteName,
    };
  }

  if (
    routeKey === 'private-student' ||
    routeKey === 'private-parent' ||
    routeKey === 'private-prof' ||
    routeKey === 'private-preview'
  ) {
    const spaceLabel =
      routeKey === 'private-parent'
        ? 'Espace Parent'
        : routeKey === 'private-prof'
          ? 'Espace Professeur'
          : 'Espace Élève';
    return {
      routeKey,
      title: `${spaceLabel} — Informatique Collège`,
      description:
        'Espace personnel sécurisé de la plateforme Informatique Collège pour le suivi des leçons, exercices et progrès scolaires.',
      keywords: KEYWORDS_BY_ROUTE[routeKey],
      robots: 'index, follow',
      canonicalPath: '/',
      canonicalUrl: `${origin}/`,
      ogType: 'website',
      ogImageUrl: `${origin}/assets/aistudio/infra-informatique_ed9d3827.jpg`,
      ogImageAlt: 'Plateforme éducative Informatique Collège',
      ogLocale,
      siteName,
    };
  }

  // Public Landing ('landing')
  const title =
    lang === 'ar'
      ? 'المعلوميات للإعدادي — دروس Word و Excel و HTML و Python'
      : lang === 'en'
        ? 'Informatique Collège — Word, Excel, HTML & Python Courses'
        : 'Informatique Collège — Cours Word, Excel, HTML & Python';
  const description =
    lang === 'ar'
      ? 'منصة تعليمية للمعلوميات بالسلك الإعدادي: دروس Microsoft Word و Excel و HTML و CSS و Python مع تمارين مصححة، اختبارات تفاعلية ومساعد ذكاء اصطناعي تعليمي.'
      : lang === 'en'
        ? 'Online computer science platform for middle school students: Microsoft Word, Excel, HTML, CSS, and Python courses with corrected exercises and AI tutor.'
        : "Cours informatique collège en ligne : Microsoft Word, Excel, HTML, CSS et Python avec exercices corrigés, quiz et assistant IA éducatif pour élèves.";

  return {
    routeKey: 'landing',
    title,
    description,
    keywords: KEYWORDS_BY_ROUTE.landing,
    robots: 'index, follow',
    canonicalPath: '/',
    canonicalUrl: `${origin}/`,
    ogType: 'website',
    ogImageUrl: `${origin}/assets/aistudio/infra-informatique_ed9d3827.jpg`,
    ogImageAlt: 'Élèves travaillant dans une salle informatique du collège',
    ogLocale,
    siteName,
  };
}

export function buildJsonLdSchemas(
  routeKey: SeoRouteKey,
  lang: AppLang,
  rawOrigin?: string | null
): Record<string, unknown>[] {
  const origin = normalizeSiteOrigin(rawOrigin);
  const config = buildPageSeoConfig(routeKey, lang, origin);

  const orgId = `${origin}/#organization`;
  const organization: Record<string, unknown> = {
    '@type': 'EducationalOrganization',
    '@id': orgId,
    name: 'Informatique Collège',
    url: `${origin}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${origin}/logo-ecole.png`,
    },
    description: config.description,
    founder: {
      '@type': 'Person',
      name: 'Prof. MAHFOUD Mustapha',
    },
  };

  const website: Record<string, unknown> = {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    name: 'Informatique Collège',
    url: `${origin}/`,
    inLanguage: ['fr', 'ar', 'en'],
    publisher: { '@id': orgId },
  };

  const graph: Record<string, unknown>[] = [organization, website];

  if (
    routeKey === 'formation-word' ||
    routeKey === 'formation-excel' ||
    routeKey === 'formation-web' ||
    routeKey === 'formation-python'
  ) {
    const trackNames: Record<
      'formation-word' | 'formation-excel' | 'formation-web' | 'formation-python',
      string
    > = {
      'formation-word': 'Formation Microsoft Word',
      'formation-excel': 'Formation Microsoft Excel',
      'formation-web': 'Formation HTML et Création de sites Web',
      'formation-python': 'Formation Programmation Python pour débutants',
    };
    const trackName = trackNames[routeKey];

    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Accueil',
          item: `${origin}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: trackName,
          item: config.canonicalUrl,
        },
      ],
    });

    graph.push({
      '@type': 'Course',
      name: trackName,
      description: config.description,
      url: config.canonicalUrl,
      image: config.ogImageUrl,
      inLanguage: lang,
      educationalLevel: 'Collège (1APIC, 2APIC, 3APIC)',
      isAccessibleForFree: true,
      provider: { '@id': orgId },
      instructor: {
        '@type': 'Person',
        name: 'Prof. MAHFOUD Mustapha',
      },
    });
  }

  if (routeKey === 'contact') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Accueil',
          item: `${origin}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Contact',
          item: config.canonicalUrl,
        },
      ],
    });

    graph.push({
      '@type': 'ContactPage',
      name: config.title,
      description: config.description,
      url: config.canonicalUrl,
      inLanguage: lang,
      isPartOf: { '@id': `${origin}/#website` },
      about: { '@id': orgId },
    });
  }

  return graph;
}

function upsertMetaTag(
  selectorAttr: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${selectorAttr}="${attrValue}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(selectorAttr, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertLinkTag(rel: string, href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', rel);
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyDocumentSeo(
  config: PageSeoConfig,
  schemas: Record<string, unknown>[],
  googleSiteVerificationToken?: string | null
): void {
  if (typeof document === 'undefined') return;

  document.title = config.title;
  upsertMetaTag('name', 'description', config.description);
  upsertMetaTag('name', 'keywords', config.keywords);
  upsertMetaTag('name', 'robots', config.robots);

  const cleanVerification = (googleSiteVerificationToken ?? '').trim();
  if (cleanVerification) {
    upsertMetaTag('name', 'google-site-verification', cleanVerification);
  }

  upsertLinkTag('canonical', config.canonicalUrl);

  upsertMetaTag('property', 'og:title', config.title);
  upsertMetaTag('property', 'og:description', config.description);
  upsertMetaTag('property', 'og:type', config.ogType);
  upsertMetaTag('property', 'og:url', config.canonicalUrl);
  upsertMetaTag('property', 'og:image', config.ogImageUrl);
  upsertMetaTag('property', 'og:image:alt', config.ogImageAlt);
  upsertMetaTag('property', 'og:site_name', config.siteName);
  upsertMetaTag('property', 'og:locale', config.ogLocale);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', config.title);
  upsertMetaTag('name', 'twitter:description', config.description);
  upsertMetaTag('name', 'twitter:image', config.ogImageUrl);

  let ldScript = document.head.querySelector<HTMLScriptElement>(
    'script#seo-structured-data[type="application/ld+json"]'
  );
  if (!ldScript) {
    ldScript = document.createElement('script');
    ldScript.id = 'seo-structured-data';
    ldScript.type = 'application/ld+json';
    document.head.appendChild(ldScript);
  }
  ldScript.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': schemas,
  });
}
