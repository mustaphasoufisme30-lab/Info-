import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LANG,
  LANG_STORAGE_KEY,
  LANGUAGE_OPTIONS,
  TRANSLATIONS,
  formatLevelForLang,
  formatTargetGroupForLang,
  getSavedLanguage,
  getTranslatedLessonResume,
  getTranslatedLessonTitle,
  getTranslatedQuestion,
  isRtlLanguage,
  isValidLang,
  saveLanguage,
  translateDynamicText,
  translateRobotixLevelName,
  type AppLang,
} from './i18n';
import type { ExerciseQuestion, Lesson } from '../types';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('default language is French (fr) with LTR direction and 3 language options with flags', () => {
  assert.equal(DEFAULT_LANG, 'fr');
  assert.equal(isRtlLanguage('ar'), true);
  assert.equal(isRtlLanguage('fr'), false);
  assert.equal(isRtlLanguage('en'), false);

  assert.deepEqual(
    LANGUAGE_OPTIONS.map((o) => o.code),
    ['ar', 'fr', 'en']
  );
  assert.deepEqual(
    LANGUAGE_OPTIONS.map((o) => o.label),
    ['AR', 'FR', 'EN']
  );
  assert.deepEqual(
    LANGUAGE_OPTIONS.map((o) => o.flag),
    ['🇲🇦', '🇫🇷', '🇬🇧']
  );
});

test('language persistence defaults to French and preserves saved FR/EN/AR choice', () => {
  const emptyStore = createMemoryStorage();
  assert.equal(getSavedLanguage(emptyStore), 'fr');

  const invalidStore = createMemoryStorage({ [LANG_STORAGE_KEY]: 'es' });
  assert.equal(getSavedLanguage(invalidStore), 'fr');
  assert.equal(isValidLang('ar'), true);
  assert.equal(isValidLang('fr'), true);
  assert.equal(isValidLang('en'), true);
  assert.equal(isValidLang('de'), false);

  saveLanguage('fr', emptyStore);
  assert.equal(getSavedLanguage(emptyStore), 'fr');

  saveLanguage('en', emptyStore);
  assert.equal(getSavedLanguage(emptyStore), 'en');

  saveLanguage('ar', emptyStore);
  assert.equal(getSavedLanguage(emptyStore), 'ar');
});

test('TRANSLATIONS has complete non-empty UI strings for AR, FR, and EN and keeps Prof Mahfoud Mustapha footer', () => {
  const langs: AppLang[] = ['ar', 'fr', 'en'];
  const keys = Object.keys(TRANSLATIONS.fr) as (keyof typeof TRANSLATIONS.fr)[];

  for (const lang of langs) {
    for (const key of keys) {
      const value = TRANSLATIONS[lang][key];
      if (typeof value === 'string') {
        assert.ok(value.trim().length > 0, `TRANSLATIONS.${lang}.${String(key)} must be non-empty`);
      } else {
        assert.equal(typeof value, 'function', `TRANSLATIONS.${lang}.${String(key)} must be a function`);
      }
    }
    assert.ok(
      TRANSLATIONS[lang].footerCopyright.includes('Prof Mahfoud Mustapha'),
      `${lang} footer must preserve Prof Mahfoud Mustapha`
    );
    for (const key of keys) {
      const val = TRANSLATIONS[lang][key];
      if (typeof val === 'string') {
        assert.doesNotMatch(
          val,
          /\b(CP|CE1|CE2|CM1|CM2|6ème|6eme|Primaire|Primary|Grade [1-6])\b|ابتدائي|الابتدائي/i,
          `TRANSLATIONS.${lang}.${String(key)} must not contain legacy primary level labels`
        );
      }
    }
  }
  assert.equal(
    `${TRANSLATIONS.fr.landingHeroPrefix} ${TRANSLATIONS.fr.landingHeroTitleFirst} ${TRANSLATIONS.fr.landingHeroTitleHighlight}`,
    'Bienvenue sur Informatique Collège'
  );
  assert.equal(TRANSLATIONS.fr.landingFooterProf, 'Prof: MAHFOUD Mustapha');
  assert.equal(TRANSLATIONS.en.landingFooterProf, 'Prof: MAHFOUD Mustapha');
  assert.equal(TRANSLATIONS.ar.landingFooterProf, 'Prof: MAHFOUD Mustapha');
  assert.equal(TRANSLATIONS.fr.landingStudentTitle, 'Espace Élève');
  assert.equal(TRANSLATIONS.fr.landingParentTitle, 'Espace Parent');
  assert.equal(TRANSLATIONS.fr.landingProfTitle, 'Espace Professeur');
  assert.equal(TRANSLATIONS.fr.landingAiTitle, 'Assistant IA éducatif');
});

test('lesson titles and summaries stay untranslated in AR and FR, while EN translates La souris', () => {
  const lesson: Lesson = {
    id: 'lesson-mouse',
    codeEcole: 'ROBOTIX-2026',
    classe: '1APIC',
    niveau: '1APIC',
    groupe: 'Tous',
    titre: 'La souris',
    contenu: '',
    resume:
      'Bonjour les enfants ! Aujourd’hui, nous découvrons la souris de l’ordinateur. La souris est un outil très utile pour utiliser un ordinateur.',
    resumePDF_URL: '',
    resumeFileName: '',
    resumeFileType: '',
    statut: 'publie',
  };

  assert.equal(getTranslatedLessonTitle(lesson, 'fr'), 'La souris');
  assert.equal(getTranslatedLessonTitle(lesson, 'ar'), 'La souris');
  assert.equal(getTranslatedLessonTitle(lesson, 'en'), 'The Mouse');

  assert.equal(getTranslatedLessonResume(lesson, 'fr'), lesson.resume);
  assert.equal(getTranslatedLessonResume(lesson, 'ar'), lesson.resume);

  const enResume = getTranslatedLessonResume(lesson, 'en');
  assert.ok(enResume.includes('Hello kids'), `Expected English greeting in: ${enResume}`);
  assert.ok(enResume.toLowerCase().includes('mouse'), `Expected English mouse translation in: ${enResume}`);

  assert.equal(translateDynamicText('Le clavier', 'en'), 'The Keyboard');
});

test('getTranslatedQuestion keeps exercises and evaluations untranslated in AR/FR and translates display labels in EN', () => {
  const q: ExerciseQuestion = {
    id: 'q1',
    question: 'À quoi sert la souris ?',
    type: 'QCM',
    choix: ['Le clic gauche', 'Le clic droit', 'La molette'],
    bonneReponse: 'Le clic gauche',
    explication: 'Le bouton gauche sert pour choisir et ouvrir.',
    points: 20,
  };

  const arQ = getTranslatedQuestion(q, 'ar');
  assert.equal(arQ.question, q.question);
  assert.deepEqual(
    arQ.choix.map((c) => c.raw),
    ['Le clic gauche', 'Le clic droit', 'La molette']
  );
  assert.deepEqual(
    arQ.choix.map((c) => c.label),
    ['Le clic gauche', 'Le clic droit', 'La molette']
  );
  assert.equal(arQ.bonneReponseLabel, q.bonneReponse);
  assert.equal(arQ.explication, q.explication);

  const enQ = getTranslatedQuestion(q, 'en');
  assert.equal(enQ.question, 'What is the mouse used for?');
  assert.deepEqual(
    enQ.choix.map((c) => c.raw),
    ['Le clic gauche', 'Le clic droit', 'La molette']
  );
  assert.equal(enQ.choix[0].label, 'The left button');
});

test('level, target group, and ROBOTIX badge names localize cleanly across AR, FR, and EN', () => {
  assert.equal(formatLevelForLang('1APIC', 'fr'), '1APIC');
  assert.equal(formatLevelForLang('2APIC', 'fr'), '2APIC');
  assert.equal(formatLevelForLang('3APIC', 'fr'), '3APIC');

  assert.equal(formatLevelForLang('1APIC', 'en'), '1APIC');
  assert.equal(formatLevelForLang('2APIC', 'en'), '2APIC');
  assert.equal(formatLevelForLang('3APIC', 'en'), '3APIC');

  assert.equal(formatLevelForLang('1APIC', 'ar'), '1APIC');
  assert.equal(formatLevelForLang('2APIC', 'ar'), '2APIC');
  assert.equal(formatLevelForLang('3APIC', 'ar'), '3APIC');

  assert.ok(TRANSLATIONS.ar.idWelcomeBadge.includes('Informatique collège'));
  assert.ok(TRANSLATIONS.fr.idWelcomeBadge.includes('Informatique collège'));
  assert.ok(TRANSLATIONS.en.idWelcomeBadge.includes('Informatique collège'));
  assert.ok(TRANSLATIONS.ar.homeWelcomeGuest.includes('Informatique collège'));
  assert.ok(TRANSLATIONS.fr.homeWelcomeGuest.includes('Informatique collège'));
  assert.ok(TRANSLATIONS.en.homeWelcomeGuest.includes('Informatique collège'));
  assert.ok(TRANSLATIONS.ar.idFeatureLevels.includes('1APIC'));
  assert.ok(TRANSLATIONS.ar.idFeatureLevels.includes('2APIC'));
  assert.ok(TRANSLATIONS.ar.idFeatureLevels.includes('3APIC'));
  assert.doesNotMatch(TRANSLATIONS.ar.idTopSubtitle, /الأولى|الثانية|الثالثة/);
  assert.doesNotMatch(TRANSLATIONS.ar.idFeatureLevels, /الأولى|الثانية|الثالثة/);
  assert.doesNotMatch(TRANSLATIONS.ar.idClassRequiredError, /الأولى|الثانية|الثالثة/);

  assert.equal(formatTargetGroupForLang('Tous', 'ar'), 'جميع الأفواج');
  assert.equal(formatTargetGroupForLang('Tous', 'en'), 'All groups');
  assert.equal(formatTargetGroupForLang('A', 'ar'), 'الفوج A');
  assert.equal(formatTargetGroupForLang('A', 'en'), 'Group A');

  assert.equal(translateRobotixLevelName('Apprenti', 'ar'), 'مبتدئ');
  assert.equal(translateRobotixLevelName('Apprenti', 'en'), 'Apprentice');
  assert.equal(translateRobotixLevelName('Explorateur', 'ar'), 'مستكشف');
  assert.equal(translateRobotixLevelName('Super Explorateur', 'en'), 'Super Explorer');
  assert.equal(translateRobotixLevelName('Maître Informaticien', 'ar'), 'أستاذ المعلوميات');
  assert.equal(translateRobotixLevelName('Maître Informaticien', 'en'), 'Master Informatician');
});

test('all UI translations omit robotique, robotix, robotics, and روبوتيك', () => {
  const forbidden = /robotique|robotix|robotics|روبوتيك/i;
  for (const lang of ['ar', 'fr', 'en'] as const) {
    for (const [key, val] of Object.entries(TRANSLATIONS[lang])) {
      if (typeof val === 'string') {
        assert.doesNotMatch(val, forbidden, `TRANSLATIONS.${lang}.${key} should not contain forbidden terms`);
      }
    }
  }
});
