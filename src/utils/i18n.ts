import type { ExerciseQuestion, Lesson, NiveauClasse, TargetGroupe } from '../types';

export type AppLang = 'ar' | 'fr' | 'en';

export const DEFAULT_LANG: AppLang = 'fr';
export const LANG_STORAGE_KEY = 'robotix_lang';

export const LANGUAGE_OPTIONS: { code: AppLang; label: string; flag: string; nativeName: string }[] = [
  { code: 'ar', label: 'AR', flag: '🇲🇦', nativeName: 'العربية' },
  { code: 'fr', label: 'FR', flag: '🇫🇷', nativeName: 'Français' },
  { code: 'en', label: 'EN', flag: '🇬🇧', nativeName: 'English' },
];

export function isValidLang(value: unknown): value is AppLang {
  return value === 'ar' || value === 'fr' || value === 'en';
}

export function isRtlLanguage(lang: AppLang): boolean {
  return lang === 'ar';
}

export function getSavedLanguage(storage?: Pick<Storage, 'getItem'> | null): AppLang {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const saved = store?.getItem(LANG_STORAGE_KEY);
    if (isValidLang(saved)) return saved;
  } catch {
    // Fallback to default language if storage is restricted
  }
  return DEFAULT_LANG;
}

export function saveLanguage(lang: AppLang, storage?: Pick<Storage, 'setItem'> | null): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export interface UiTranslations {
  // Navigation
  navAccueil: string;
  navLecons: string;
  navAteliers: string;
  navProfil: string;
  navProfilMobile: string;
  navFormation: string;
  navFormationWord: string;
  navFormationWordSub: string;
  navFormationExcel: string;
  navFormationExcelSub: string;
  navFormationWeb: string;
  navFormationWebSub: string;
  navFormationPython: string;
  navFormationPythonSub: string;
  navOnlineSoftware: string;
  navOnlineSoftwareMobile: string;
  navWordOnline: string;
  navWordSubtitle: string;
  navExcelOnline: string;
  navExcelSubtitle: string;
  navContact: string;
  logout: string;
  notificationsLabel: string;
  notificationsEmpty: string;
  notificationsMarkAllRead: string;
  modeProf: string;
  espaceProf: string;
  espaceParent: string;
  loadingSchool: string;
  footerSchoolFallback: string;
  footerCopyright: string;
  brandSlogan: string;

  // Identification
  idTopSubtitle: string;
  idWelcomeBadge: string;
  idHeroTitle: string;
  idHeroBodyPrefix: string;
  idHeroBodyCode: string;
  idHeroBodySuffix: string;
  idFeatureLevels: string;
  idFeatureBadges: string;
  idFeatureAteliers: string;
  idFormTitle: string;
  idFormSubtitle: string;
  idTabRegister: string;
  idTabLogin: string;
  idChooseLangLabel: string;
  idSchoolCodeLabel: string;
  idFirstNameLabel: string;
  idLastNameLabel: string;
  idLastNameFrLabel: string;
  idFirstNameFrLabel: string;
  idFrenchNameHint: string;
  idFrenchNameRequiredError: string;
  idLastNameArLabel: string;
  idFirstNameArLabel: string;
  idClassLabel: string;
  idClassPlaceholder: string;
  idClassRequiredError: string;
  idGroupLabel: string;
  idAvatarLabel: string;
  idGirl: string;
  idBoy: string;
  idSubmitBtn: string;
  idSubmittingBtn: string;
  idQuickLoginTitle: string;
  idQuickLoginSubtitle: string;
  idQuickLoginLastName: string;
  idQuickLoginBtn: string;
  idQuickLoginChecking: string;
  idParentBoxTitle: string;
  idParentBoxSubtitle: string;
  idParentBoxBtn: string;
  idPendingSent: string;
  idPendingTitle: string;
  idPendingWait: string;
  idPendingReset: string;

  // Home
  homeDefaultSchool: string;
  homeWelcomeGuest: string;
  homeWelcomeStudent: (prenom: string, emoji: string) => string;
  homeSubtitle: string;
  homeBtnLessons: string;
  homeBtnAteliers: string;
  homeCurrentLevel: string;
  homeRobotixPoints: string;
  homePointsToNext: (pts: number) => string;
  homeMaxLevel: string;
  homeMyBadges: string;
  homeSeeCollection: string;
  homeLatestLessons: string;
  homeStudentLessons: (classe: string, groupe: string) => string;
  homeSeeAll: string;
  homeNoLessons: string;
  homeNoLessonsSub: string;
  homeLessonMeta: string;
  homeProjectOfWeek: string;
  homeGallery: string;
  homeLikes: string;
  homeFirstProject: string;
  homeFirstProjectSub: string;
  homeGoAteliers: string;

  // Lessons list & detail
  lessonsPageTitle: string;
  lessonsPageSubProf: string;
  lessonsPageSubStudent: (classe: string, groupe: string) => string;
  lessonsAddRecherche: string;
  lessonsCreateLesson: string;
  lessonsViewByClass: string;
  lessonsGroupFilter: string;
  lessonsAllClasses: string;
  lessonsAllGroups: string;
  lessonsSearchPlaceholderProf: string;
  lessonsSearchPlaceholderStudent: (classe: string) => string;
  lessonsRecherchesTitle: string;
  lessonsViewBtn: string;
  lessonsEditBtn: string;
  lessonsDeleteBtn: string;
  lessonsBackToLessons: string;
  lessonsDeleteThisLesson: string;
  lessonsShowBtn: string;
  lessonsHideBtn: string;
  lessonsHiddenBadge: string;
  lessonsPublished: string;
  lessonsDraft: string;
  lessonsTabResume: string;
  lessonsTabExercise: string;
  lessonsTabEvaluation: string;
  lessonsTabRecherche: string;
  lessonsSeeRecherche: string;
  lessonsEmptyTitle: string;
  lessonsEmptySearch: string;
  lessonsEmptySubProf: string;
  lessonsEmptySubStudent: string;
  lessonsNumberLabel: (n: number) => string;
  lessonsReadyExercise: string;
  lessonsReadyEval: string;
  lessonsReadyRecherche: string;
  lessonsBannerTitle: string;
  lessonsBannerSubtitle: string;
  lessonsStatTotal: string;
  lessonsStatCompleted: string;
  lessonsStatPublishedProf: string;
  lessonsStatProgress: string;
  lessonsStatRemaining: string;
  lessonsSearchInputPlaceholder: string;
  lessonsFiltersBtn: string;
  lessonsFilterAllLevels: string;
  lessonsFilterAllYears: string;
  lessonsFilterAllGroups: string;
  lessonsFilterStatusAll: string;
  lessonsFilterStatusPublished: string;
  lessonsFilterStatusDraft: string;
  lessonsMyLearningTitle: string;
  lessonsAvailableCount: (n: number) => string;
  lessonsCardNumber: (n: number) => string;
  lessonsProgressLabel: string;
  lessonsReadinessLabel: string;
  lessonsCtaStart: string;
  lessonsCtaContinue: string;
  lessonsCtaReview: string;
  lessonsBadgePublished: string;
  lessonsBadgeDraft: string;
  lessonsTabExercisesPlural: string;

  // Résumé
  resumeTitle: string;
  resumeSubtitle: (niveau: string, published: boolean) => string;
  resumeDownloadBtn: string;
  resumeDownloadingBtn: string;
  resumeEditBtn: string;
  resumeWriteBtn: string;
  resumeDeleteBtn: string;
  resumeEmptyTitle: string;
  resumeEmptySubProf: string;
  resumeEmptySubStudent: string;
  resumeOpenFileBtn: string;
  resumePdfTitle: string;
  resumePdfSubtitle: (lessonTitle: string, niveau: string) => string;
  resumePdfEmptyFallback: string;

  // Quiz / Exercises / Evaluation
  quizNotReadyEval: string;
  quizNotReadyEx: string;
  quizNotReadySub: string;
  quizEvalHeader: string;
  quizExHeader: string;
  quizVerifiedCount: (checked: number, total: number) => string;
  quizDownloadPdf: string;
  quizDownloadEvalPdf: string;
  quizLiveScore: string;
  quizPointsScale: (pts: number) => string;
  quizAnswerPlaceholder: string;
  quizCheckAnswer: string;
  quizCorrectMsg: (pts: number) => string;
  quizWrongMsg: (expected: string) => string;
  quizFinishSeeResult: string;
  quizFinishCalculate: string;
  quizYourGrade: (score: number) => string;
  quizSummaryLine: (correct: number, total: number, xp: number) => string;
  quizAddedToProfile: string;
  quizAlreadyDoneEval: string;
  quizAlreadyDoneEx: string;
  quizDoneOn: (date: string) => string;

  // Recherche
  rechercheNoneTitle: string;
  rechercheNoneProf: string;
  rechercheNoneStudent: string;
  rechercheLoadingVideo: (provider: string) => string;
  rechercheBlockedMsg: string;
  rechercheOpenExternal: string;

  // Profile / Parent
  profileNotConnected: string;
  profileOpenIdentification: string;
  parentSpaceBadge: string;
  parentNotFound: string;
  parentBackHome: string;

  // Prof Validated Students Filter
  profValidatedStudentsTitle: string;
  profSearchStudentPlaceholder: string;
  profAllClasses: string;
  profAllGroups: string;
  profClearFilterBtn: string;
  profNoStudentsYet: string;
  profNoStudentFound: string;
  profValidatedCount: (count: number) => string;
  profFoundCount: (count: number) => string;

  // Student Exercise File Upload (Word, Image, PDF)
  exSubmitSectionTitle: string;
  exSubmitSectionSub: string;
  exSubmitBtn: string;
  exSendingBtn: string;
  exFileNatureLabel: string;
  exNatureWord: string;
  exNatureImage: string;
  exNaturePdf: string;
  exChooseFileBtn: string;
  exNoFileChosen: string;
  exOptionalNoteLabel: string;
  exOptionalNotePlaceholder: string;
  exSentListTitle: string;
  exProfReceivedTitle: string;
  exDownloadFileBtn: string;
  exEmptyStudentWarning: string;
  exSuccessMsg: string;

  // Premium LMS Landing Page
  landingBrandTop: string;
  landingBrandHighlight: string;
  landingNavSoftware: string;
  landingNavMenuLabel: string;
  landingHeroPrefix: string;
  landingHeroTitleFirst: string;
  landingHeroTitleHighlight: string;
  landingHeroSubtitle: string;
  landingHeroCta: string;
  landingStudentTitle: string;
  landingStudentDesc: string;
  landingStudentCta: string;
  landingParentTitle: string;
  landingParentDesc: string;
  landingParentCta: string;
  landingProfTitle: string;
  landingProfDesc: string;
  landingProfCta: string;
  landingAiTitle: string;
  landingAiDesc: string;
  landingAiCta: string;
  landingFooterSchoolFallback: string;
  landingFooterProf: string;
  landingFooterYear: string;

  // Educational AI Assistant Modal
  chatbotTitle: string;
  chatbotSubtitle: string;
  chatbotWelcome: string;
  chatbotSuggestionsLabel: string;
  chatbotPlaceholder: string;
  chatbotSend: string;
  chatbotThinking: string;
  chatbotReset: string;
  chatbotClose: string;

  // Contact Page (/contact)
  contactBadge: string;
  contactPageTitle: string;
  contactPageSubtitle: string;
  contactFormTitle: string;
  contactFormSubtitle: string;
  contactNameLabel: string;
  contactNamePlaceholder: string;
  contactInfoLabel: string;
  contactInfoPlaceholder: string;
  contactRoleLabel: string;
  contactRoleStudent: string;
  contactRoleParent: string;
  contactRoleTeacher: string;
  contactRoleVisitor: string;
  contactClassLabel: string;
  contactClassOptional: string;
  contactSubjectLabel: string;
  contactSubjectPlaceholder: string;
  contactMessageLabel: string;
  contactMessagePlaceholder: string;
  contactSubmitBtn: string;
  contactSubmittingBtn: string;
  contactWhatsAppFormBtn: string;
  contactSuccessTitle: string;
  contactSuccessBody: string;
  contactSuccessRefLabel: string;
  contactSuccessWhatsAppCta: string;
  contactNewMessageBtn: string;
  contactDirectCardTitle: string;
  contactDirectCardSub: string;
  contactDirectWhatsAppBtn: string;
  contactProfRoleLabel: string;
  contactSchoolLabel: string;
  contactLevelsLabel: string;
  contactQuickFaqTitle: string;
  contactFaq1Q: string;
  contactFaq1A: string;
  contactFaq2Q: string;
  contactFaq2A: string;
  contactFaq3Q: string;
  contactFaq3A: string;
  contactFormationsTitle: string;
  contactHistoryTitle: string;
  contactBackHomeBtn: string;
}

export const TRANSLATIONS: Record<AppLang, UiTranslations> = {
  ar: {
    navAccueil: 'الرئيسية',
    navLecons: 'الدروس',
    navAteliers: 'الورشات',
    navProfil: 'ملفي',
    navProfilMobile: 'ملفي',
    navFormation: 'التكوين',
    navFormationWord: 'Microsoft Word',
    navFormationWordSub: '20 درساً تفاعلياً من الألف إلى الياء',
    navFormationExcel: 'Microsoft Excel',
    navFormationExcelSub: '9 فصول مع الدوال والتمارين',
    navFormationWeb: 'إنشاء مواقع الويب',
    navFormationWebSub: '13 فصلاً HTML ومحرر تفاعلي',
    navFormationPython: 'Python',
    navFormationPythonSub: '14 فصلاً ومحرر بايثون مباشر',
    navOnlineSoftware: 'برامج عبر الإنترنت',
    navOnlineSoftwareMobile: 'برامج',
    navWordOnline: 'Word عبر الإنترنت',
    navWordSubtitle: 'فتح Google Docs',
    navExcelOnline: 'Excel عبر الإنترنت',
    navExcelSubtitle: 'فتح Google Sheets',
    navContact: 'تواصل معنا',
    logout: 'خروج',
    notificationsLabel: 'الإشعارات',
    notificationsEmpty: 'لا توجد إشعارات جديدة حالياً',
    notificationsMarkAllRead: 'تحديد الكل كمقروء',
    modeProf: 'فضاء الأستاذ',
    espaceProf: 'فضاء الأستاذ',
    espaceParent: 'فضاء الولي',
    loadingSchool: 'جاري الاتصال المباشر بمدرستك…',
    footerSchoolFallback: 'الإعدادية بالمغرب',
    footerCopyright: 'المعلوميات · Prof Mahfoud Mustapha · Copyright@Mahfoud2026',
    brandSlogan: 'تعلّم • تدرّب • انجح',

    idTopSubtitle: '🇲🇦 المعلوميات · 1APIC · 2APIC · 3APIC',
    idWelcomeBadge: '👋 مرحباً بك في Informatique collège !',
    idHeroTitle: 'هل أنت مستعد للعمل على منصتك؟ 🚀',
    idHeroBodyPrefix: 'قبل اكتشاف دروسك والاختبارات وورشات الإبداع، سجل دخولك بواسطة ',
    idHeroBodyCode: 'رمز المدرسة',
    idHeroBodySuffix: ' الذي أعطاك إياه أستاذك.',
    idFeatureLevels: '📚 1APIC · 2APIC · 3APIC',
    idFeatureBadges: '🏅 الشارات والنقاط',
    idFeatureAteliers: '🔧 معرض الورشات',
    idFormTitle: '🔑 تسجيل التلميذ',
    idFormSubtitle: 'املأ بطاقتك للانضمام إلى مدرستك.',
    idTabRegister: 'تسجيل',
    idTabLogin: 'دخول',
    idChooseLangLabel: '🌍 اختر لغتك أولاً',
    idSchoolCodeLabel: '🔐 رمز المدرسة السري',
    idFirstNameLabel: '🙂 الاسم الشخصي',
    idLastNameLabel: '📛 الاسم العائلي',
    idLastNameFrLabel: 'Nom en français *',
    idFirstNameFrLabel: 'Prénom en français *',
    idFrenchNameHint: 'حروف فرنسية فقط — تتحول تلقائياً إلى أحرف كبيرة (MAJUSCULE)',
    idFrenchNameRequiredError: 'اكتب اسمك العائلي والشخصي بالفرنسية، هذا إجباري',
    idLastNameArLabel: '📛 الاسم العائلي بالعربية',
    idFirstNameArLabel: '🙂 الاسم الشخصي بالعربية',
    idClassLabel: '🎒 القسم / المستوى',
    idClassPlaceholder: '-- اختر القسم --',
    idClassRequiredError: 'يرجى اختيار القسم (1APIC، 2APIC أو 3APIC)',
    idGroupLabel: '👥 الفوج',
    idAvatarLabel: '🎭 اختر صورتك الرمزية',
    idGirl: 'بنت',
    idBoy: 'ولد',
    idSubmitBtn: 'إرسال طلب الدخول',
    idSubmittingBtn: 'جاري الإرسال…',
    idQuickLoginTitle: 'تسجيل الدخول السريع',
    idQuickLoginSubtitle: 'هل أنت مسجل ومقبول مسبقاً؟ أدخل اسمك العائلي والشخصي للدخول مباشرة إلى فضائك.',
    idQuickLoginLastName: '📛 الاسم العائلي',
    idQuickLoginBtn: 'دخول',
    idQuickLoginChecking: 'جاري التحقق…',
    idParentBoxTitle: '👨‍👩‍👧 هل أنت ولي أمر؟',
    idParentBoxSubtitle: 'تابع تقدم ومشاريع طفلك باستخدام رمز المدرسة ورمز التلميذ.',
    idParentBoxBtn: 'الدخول إلى فضاء الولي',
    idPendingSent: 'تم إرسال الطلب بنجاح',
    idPendingTitle: 'تم إرسال الطلب! اطلب من أستاذك الموافقة 🎉',
    idPendingWait: 'في انتظار موافقة الأستاذ مباشرة…',
    idPendingReset: 'تعديل معلوماتي أو تغيير التلميذ',

    homeDefaultSchool: '🇲🇦 إعدادية Informatique collège',
    homeWelcomeGuest: 'مرحباً بك في Informatique collège ! 🤖',
    homeWelcomeStudent: (prenom, emoji) => `مرحباً ${prenom} ${emoji} ! هل أنت مستعد لمهمة جديدة؟`,
    homeSubtitle: 'اكتشف أسرار المعلوميات، أنجز التحديات لتربح الميداليات 🥇 وشارك اختراعاتك في معرض الورشات!',
    homeBtnLessons: 'استكشاف دروسي',
    homeBtnAteliers: 'مشاهدة الورشات',
    homeCurrentLevel: 'مستواي الحالي',
    homeRobotixPoints: 'نقاطي',
    homePointsToNext: (pts) => `تبقى لك ${pts} نقطة للانتقال للمستوى التالي!`,
    homeMaxLevel: 'بلغت المستوى الأقصى 👑',
    homeMyBadges: 'شاراتي المكتسبة',
    homeSeeCollection: 'عرض مجموعتي',
    homeLatestLessons: '📚 أحدث الدروس',
    homeStudentLessons: (classe, groupe) => `📚 دروس ${classe} - ${groupe}`,
    homeSeeAll: 'عرض الكل ←',
    homeNoLessons: 'لا يوجد أي درس منشور حالياً',
    homeNoLessonsSub: 'أستاذك يحضر لك مغامرات جديدة في المعلوميات!',
    homeLessonMeta: 'ملخص، تمارين وتقويم',
    homeProjectOfWeek: 'مشروع الأسبوع',
    homeGallery: 'المعرض ←',
    homeLikes: 'إعجاب',
    homeFirstProject: 'كن أول من ينشر مشروعه!',
    homeFirstProjectSub: 'صوّر مشروعك الرقمي وشاركه في الورشات.',
    homeGoAteliers: 'الذهاب إلى الورشات',

    lessonsPageTitle: '📚 دروس المعلوميات',
    lessonsPageSubProf: 'إدارة الدروس والملخصات والتمارين لجميع الأقسام والأفواج.',
    lessonsPageSubStudent: (classe, groupe) => `الدروس المخصصة لقسمك ${classe} - ${groupe}`,
    lessonsAddRecherche: '➕ إضافة بحث',
    lessonsCreateLesson: 'إنشاء درس',
    lessonsViewByClass: '🏫 عرض حسب القسم:',
    lessonsGroupFilter: 'الفوج:',
    lessonsAllClasses: 'الكل',
    lessonsAllGroups: 'جميع الأفواج',
    lessonsSearchPlaceholderProf: 'ابحث عن درس بالعنوان أو المحتوى…',
    lessonsSearchPlaceholderStudent: (classe) => `ابحث في دروسي لمستوى ${classe}…`,
    lessonsRecherchesTitle: '🔍 أبحاث الدروس',
    lessonsViewBtn: '▶ مشاهدة',
    lessonsEditBtn: '✏️ تعديل',
    lessonsDeleteBtn: '🗑️ حذف',
    lessonsBackToLessons: 'العودة إلى الدروس',
    lessonsDeleteThisLesson: 'حذف هذا الدرس',
    lessonsShowBtn: '👁️ إظهار',
    lessonsHideBtn: '🙈 إخفاء',
    lessonsHiddenBadge: '🙈 مخفي',
    lessonsPublished: 'منشور ✅',
    lessonsDraft: 'مسودة ✏️',
    lessonsTabResume: 'الملخص',
    lessonsTabExercise: 'تمارين',
    lessonsTabEvaluation: 'التقويم',
    lessonsTabRecherche: 'البحث',
    lessonsSeeRecherche: '🔍 مشاهدة البحث',
    lessonsEmptyTitle: 'لا توجد دروس متاحة حالياً',
    lessonsEmptySearch: 'لم يتم العثور على أي درس لهذا البحث',
    lessonsEmptySubProf: 'اضغط على « إنشاء درس » لإضافة درس جديد.',
    lessonsEmptySubStudent: 'سيضيف أستاذك دروساً جديدة لقسمك قريباً!',
    lessonsNumberLabel: (n) => `الدرس ${n}`,
    lessonsReadyExercise: '🧩 تمرين جاهز',
    lessonsReadyEval: '🎯 تقويم جاهز',
    lessonsReadyRecherche: '🔍 بحث جاهز',
    lessonsBannerTitle: 'دروس المعلوميات',
    lessonsBannerSubtitle: 'استكشف، تعلّم وتقدّم خطوة بخطوة!',
    lessonsStatTotal: 'الدروس',
    lessonsStatCompleted: 'المكتملة',
    lessonsStatPublishedProf: 'المنشورة',
    lessonsStatProgress: 'التقدم',
    lessonsStatRemaining: 'المتبقية',
    lessonsSearchInputPlaceholder: 'ابحث عن درس...',
    lessonsFiltersBtn: 'تصفية',
    lessonsFilterAllLevels: 'جميع المستويات',
    lessonsFilterAllYears: 'جميع السنوات',
    lessonsFilterAllGroups: 'جميع الأفواج',
    lessonsFilterStatusAll: 'الكل',
    lessonsFilterStatusPublished: 'المنشورة',
    lessonsFilterStatusDraft: 'المسودات',
    lessonsMyLearningTitle: 'تعلّماتي',
    lessonsAvailableCount: (n) => `${n} ${n === 1 ? 'درس متاح' : 'دروس متاحة'}`,
    lessonsCardNumber: (n) => `الدرس ${String(n).padStart(2, '0')}`,
    lessonsProgressLabel: 'التقدم :',
    lessonsReadinessLabel: 'المحتوى الجاهز :',
    lessonsCtaStart: 'ابدأ الدرس',
    lessonsCtaContinue: 'مواصلة الدرس',
    lessonsCtaReview: 'مراجعة الدرس',
    lessonsBadgePublished: 'منشور',
    lessonsBadgeDraft: 'مسودة',
    lessonsTabExercisesPlural: 'التمارين',

    resumeTitle: '📖 ملخص الدرس',
    resumeSubtitle: (niveau, published) =>
      `المستوى ${niveau} - ${published ? 'نسخة منشورة' : 'مسودة'}`,
    resumeDownloadBtn: 'تحميل PDF',
    resumeDownloadingBtn: 'جاري التحضير…',
    resumeEditBtn: 'تعديل الملخص',
    resumeWriteBtn: 'كتابة الملخص',
    resumeDeleteBtn: 'حذف الملخص',
    resumeEmptyTitle: 'الأستاذ لا يزال يحضر ملخص هذا الدرس!',
    resumeEmptySubProf: 'استعمل الأدوات أسفله ثم اضغط على « نشر الملخص ».',
    resumeEmptySubStudent: 'عُد قريباً لاكتشاف كل أسرار هذا الدرس.',
    resumeOpenFileBtn: 'فتح / تحميل الملف',
    resumePdfTitle: 'ملخص الدرس',
    resumePdfSubtitle: (lessonTitle, niveau) =>
      lessonTitle ? `${lessonTitle}  -  المستوى ${niveau} - نسخة منشورة` : `المستوى ${niveau} - نسخة منشورة`,
    resumePdfEmptyFallback: 'الملخص غير متوفر حالياً.',

    quizNotReadyEval: 'الأستاذ لا يزال يحضر التقويم',
    quizNotReadyEx: 'الأستاذ لا يزال يحضر التمرين',
    quizNotReadySub: 'بمجرد أن يضغط أستاذك على نشر، سيظهر المحتوى هنا تلقائياً!',
    quizEvalHeader: '🎯 تقويم منقط على 20',
    quizExHeader: '🧩 تمرين تفاعلي',
    quizVerifiedCount: (checked, total) => `${checked}/${total} إجابات تم التحقق منها`,
    quizDownloadPdf: 'تحميل PDF',
    quizDownloadEvalPdf: 'تحميل تقويمي بصيغة PDF',
    quizLiveScore: 'النقطة المباشرة',
    quizPointsScale: (pts) => `السلم: ${pts} نقط`,
    quizAnswerPlaceholder: 'اكتب إجابتك هنا…',
    quizCheckAnswer: 'التحقق من إجابتي',
    quizCorrectMsg: (pts) => `أحسنت! إجابة صحيحة +${pts} نقطة 🎉`,
    quizWrongMsg: (expected) => `عفواً! الإجابة الصحيحة هي: « ${expected} »`,
    quizFinishSeeResult: 'عرض نتيجتي وشارتي!',
    quizFinishCalculate: 'إنهاء وحساب نقطتي /20',
    quizYourGrade: (score) => `نقطتك: ${score} / 20`,
    quizSummaryLine: (correct, total, xp) =>
      `${correct} إجابة صحيحة من أصل ${total} · +${xp} نقطة`,
    quizAddedToProfile: 'تمت إضافتها إلى ملفك!',
    quizAlreadyDoneEval: 'تم إنجاز هذا التقويم مسبقاً',
    quizAlreadyDoneEx: 'تم إنجاز هذا التمرين مسبقاً',
    quizDoneOn: (date) => `أُنجز بتاريخ ${date} · النتيجة محفوظة في ملفك!`,

    rechercheNoneTitle: 'لم يتم إضافة أي بحث لهذا الدرس',
    rechercheNoneProf: 'أضف رابط Google Drive أو YouTube أو موقع تعليمي لتلاميذك.',
    rechercheNoneStudent: 'لم يضف أستاذك بحثاً لهذا الدرس بعد.',
    rechercheLoadingVideo: (provider) => `جاري تحميل الفيديو (${provider})…`,
    rechercheBlockedMsg: 'لا يمكن عرض هذا الموقع هنا. اضغط لفتح البحث:',
    rechercheOpenExternal: '🔗 فتح البحث',

    profileNotConnected: 'ملف التلميذ غير متصل',
    profileOpenIdentification: 'فتح صفحة تسجيل التلميذ',
    parentSpaceBadge: '👨‍👩‍👧 فضاء الولي',
    parentNotFound: 'حساب الطفل غير موجود',
    parentBackHome: 'العودة إلى الرئيسية',

    profValidatedStudentsTitle: '👨‍🎓 التلاميذ المقبولون',
    profSearchStudentPlaceholder: 'البحث عن تلميذ...',
    profAllClasses: 'الكل',
    profAllGroups: 'جميع الأفواج',
    profClearFilterBtn: 'مسح',
    profNoStudentsYet: 'لا يوجد أي تلميذ حالياً',
    profNoStudentFound: 'لا يوجد أي تلميذ',
    profValidatedCount: (n) => `${n} تلميذ مقبول`,
    profFoundCount: (n) => `${n} تلميذ موجود`,

    exSubmitSectionTitle: '📤 إرسال التمرين',
    exSubmitSectionSub: 'اختر نوع الملف (Word أو صورة أو PDF) ثم أرسل عملك إلى أستاذك.',
    exSubmitBtn: 'إرسال تمرينك',
    exSendingBtn: 'جاري الإرسال…',
    exFileNatureLabel: 'نوع الملف',
    exNatureWord: 'Word',
    exNatureImage: 'صورة (Image)',
    exNaturePdf: 'PDF',
    exChooseFileBtn: 'اختر ملفاً',
    exNoFileChosen: 'لم يتم اختيار أي ملف بعد',
    exOptionalNoteLabel: 'ملاحظة للأستاذ (اختياري)',
    exOptionalNotePlaceholder: 'مثال: إليك حلي للتمرين…',
    exSentListTitle: 'ملفاتي المرسلة لهذا الدرس',
    exProfReceivedTitle: '📥 التمارين المستلمة من التلاميذ',
    exDownloadFileBtn: 'تحميل',
    exEmptyStudentWarning: 'سجل الدخول بحسابك كتلميذ لإرسال تمرينك.',
    exSuccessMsg: '✅ تم إرسال تمرينك بنجاح إلى أستاذك!',

    landingBrandTop: 'المعلوميات',
    landingBrandHighlight: 'الإعدادي',
    landingNavSoftware: 'برامج عبر الإنترنت',
    landingNavMenuLabel: 'القائمة',
    landingHeroPrefix: 'مرحباً بكم في',
    landingHeroTitleFirst: 'المعلوميات',
    landingHeroTitleHighlight: 'الإعدادي',
    landingHeroSubtitle: 'تعلّم، تدرّب وتقدّم حسب وتيرتك',
    landingHeroCta: 'اكتشف التكوينات',
    landingStudentTitle: 'فضاء التلميذ',
    landingStudentDesc: 'اطلع على دروسك وتمارينك وتقويماتك وتابع مستوى تقدمك.',
    landingStudentCta: 'الدخول إلى فضائي',
    landingParentTitle: 'فضاء الولي',
    landingParentDesc: 'تابع نتائج طفلك وأنشطته وتقدمه الدراسي.',
    landingParentCta: 'الدخول إلى فضاء الولي',
    landingProfTitle: 'فضاء الأستاذ',
    landingProfDesc: 'أدر دروسك وتمارينك وتلاميذك ونتائجهم.',
    landingProfCta: 'دخول الأستاذ',
    landingAiTitle: 'المساعد الذكي التعليمي',
    landingAiDesc: 'اطرح أسئلتك واحصل على مساعدة ذكية لفهم دروسك وتجاوز صعوباتك.',
    landingAiCta: 'تحدث مع المساعد',
    landingFooterSchoolFallback: 'مدرسة جلال الأمل',
    landingFooterProf: 'Prof: MAHFOUD Mustapha',
    landingFooterYear: '© 2026',

    chatbotTitle: 'المساعد الذكي التعليمي',
    chatbotSubtitle: 'مساعد ذكي لمساعدتك في المعلوميات و Word و Excel و HTML و Python',
    chatbotWelcome: 'مرحباً! أنا مساعدك الذكي في المعلوميات. اسألني أي سؤال عن دروسك وسأشرح لك خطوة بخطوة.',
    chatbotSuggestionsLabel: 'أسئلة مقترحة:',
    chatbotPlaceholder: 'اكتب سؤالك هنا…',
    chatbotSend: 'إرسال',
    chatbotThinking: 'جاري التفكير…',
    chatbotReset: 'محادثة جديدة',
    chatbotClose: 'إغلاق',

    contactBadge: 'الدعم والتواصل المباشر',
    contactPageTitle: 'التواصل مع أستاذ المعلوميات والدعم التربوي',
    contactPageSubtitle:
      'هل تحتاج إلى رمز المدرسة أو رمز التلميذ السري، أو لديك سؤال حول دروس Word و Excel و HTML و Python؟ أرسل رسالتك هنا أو تواصل مباشرة عبر واتساب.',
    contactFormTitle: 'إرسال رسالة',
    contactFormSubtitle: 'املأ الاستمارة أدناه وسنجهز رسالتك للإرسال الفوري والمباشر.',
    contactNameLabel: 'الاسم الكامل *',
    contactNamePlaceholder: 'مثال: سلمى بناني',
    contactInfoLabel: 'البريد الإلكتروني أو رقم الهاتف *',
    contactInfoPlaceholder: 'مثال: 0612345678 أو email@exemple.com',
    contactRoleLabel: 'الصفة *',
    contactRoleStudent: 'تلميذ(ة)',
    contactRoleParent: 'ولي أمر',
    contactRoleTeacher: 'أستاذ / مدرسة',
    contactRoleVisitor: 'زائر',
    contactClassLabel: 'المستوى الدراسي (اختياري)',
    contactClassOptional: '-- بدون تحديد --',
    contactSubjectLabel: 'موضوع الرسالة *',
    contactSubjectPlaceholder: 'مثال: طلب رمز المدرسة، سؤال حول درس Python…',
    contactMessageLabel: 'نص الرسالة *',
    contactMessagePlaceholder: 'اكتب سؤالك أو طلبك بوضوح هنا…',
    contactSubmitBtn: 'إرسال الرسالة',
    contactSubmittingBtn: 'جاري الإرسال…',
    contactWhatsAppFormBtn: 'إرسال عبر واتساب',
    contactSuccessTitle: 'تم تسجيل رسالتك بنجاح',
    contactSuccessBody: 'يمكنك متابعة الإرسال الفوري مباشرة عبر واتساب للأستاذ من خلال الزر أسفله.',
    contactSuccessRefLabel: 'رقم المرجع:',
    contactSuccessWhatsAppCta: 'فتح المحادثة في واتساب',
    contactNewMessageBtn: 'إرسال رسالة أخرى',
    contactDirectCardTitle: 'التواصل المباشر',
    contactDirectCardSub: 'قنوات الاتصال الرسمية لمنصة Informatique Collège.',
    contactDirectWhatsAppBtn: 'مراسلة الأستاذ على واتساب',
    contactProfRoleLabel: 'أستاذ المعلوميات المشرف على المنصة',
    contactSchoolLabel: 'المؤسسة التعليمية',
    contactLevelsLabel: 'المستويات المدعومة',
    contactQuickFaqTitle: 'أسئلة متكررة',
    contactFaq1Q: 'كيف أحصل على رمز المدرسة أو رمز التلميذ؟',
    contactFaq1A: 'يُمنح رمز المدرسة السري من طرف أستاذ المعلوميات في القسم، وبعد قبول التسجيل يظهر رمز التلميذ السري في ملفه الشخصي لربط فضاء الولي.',
    contactFaq2Q: 'كيف يتتبع الآباء نتائج أبنائهم؟',
    contactFaq2A: 'من الصفحة الرئيسية، افتح «فضاء الولي» وأدخل رمز المدرسة متبوعاً برمز التلميذ السري للاطلاع على النقط والشارات والورشات.',
    contactFaq3Q: 'هل دورات Word و Excel و HTML و Python مجانية؟',
    contactFaq3A: 'نعم، جميع المسارات التفاعلية والمحاكيات التعليمية متاحة مجاناً للتلاميذ عبر الإنترنت بدون أي اشتراك.',
    contactFormationsTitle: 'وصول سريع للتكوينات المجانية',
    contactHistoryTitle: 'آخر الرسائل المرسلة من هذا الجهاز',
    contactBackHomeBtn: 'العودة إلى الرئيسية',
  },

  fr: {
    navAccueil: 'Accueil',
    navLecons: 'Leçons',
    navAteliers: 'Ateliers',
    navProfil: 'Mon Profil',
    navProfilMobile: 'Profil',
    navFormation: 'Formation',
    navFormationWord: 'Microsoft Word',
    navFormationWordSub: '20 leçons progressives de A à Z',
    navFormationExcel: 'Microsoft Excel',
    navFormationExcelSub: '9 chapitres, formules & quiz',
    navFormationWeb: 'Création de sites Web',
    navFormationWebSub: '13 chapitres HTML & simulateur interactif',
    navFormationPython: 'Python',
    navFormationPythonSub: '14 chapitres & simulateur Pyodide',
    navOnlineSoftware: 'Logiciels en ligne',
    navOnlineSoftwareMobile: 'Logiciels',
    navWordOnline: 'Word en ligne',
    navWordSubtitle: 'Ouvrir avec Google Docs',
    navExcelOnline: 'Excel en ligne',
    navExcelSubtitle: 'Ouvrir avec Google Sheets',
    navContact: 'Contact',
    logout: 'Déconnexion',
    notificationsLabel: 'Notifications',
    notificationsEmpty: 'Aucune notification pour le moment',
    notificationsMarkAllRead: 'Tout marquer comme lu',
    modeProf: 'Mode Prof',
    espaceProf: 'Espace Prof',
    espaceParent: 'espace parent',
    loadingSchool: 'Connexion en temps réel à ton école…',
    footerSchoolFallback: 'Collège au Maroc',
    footerCopyright: 'Informatique collège · Prof Mahfoud Mustapha · Copyright@Mahfoud2026',
    brandSlogan: 'Apprendre • Pratiquer • Réussir',

    idTopSubtitle: '🇲🇦 Informatique · 1APIC · 2APIC · 3APIC',
    idWelcomeBadge: '👋 Bienvenue sur Informatique collège !',
    idHeroTitle: 'Prêt à travailler sur votre plateforme ? 🚀',
    idHeroBodyPrefix: 'Avant de découvrir tes leçons, quiz et ateliers créatifs, identifie-toi avec le ',
    idHeroBodyCode: 'Code École',
    idHeroBodySuffix: ' donné par ton Professeur.',
    idFeatureLevels: '📚 1APIC · 2APIC · 3APIC',
    idFeatureBadges: '🏅 Badges & Points',
    idFeatureAteliers: "🔧 Galerie d'Ateliers",
    idFormTitle: '🔑 Identification Élève',
    idFormSubtitle: 'Remplis ta fiche pour rejoindre ton école.',
    idTabRegister: 'Inscrire',
    idTabLogin: 'Connexion',
    idChooseLangLabel: '🌍 Choisis d’abord ta langue',
    idSchoolCodeLabel: '🔐 Code École secret',
    idFirstNameLabel: '🙂 Prénom',
    idLastNameLabel: '📛 Nom de famille',
    idLastNameFrLabel: 'Nom en français *',
    idFirstNameFrLabel: 'Prénom en français *',
    idFrenchNameHint: 'Lettres uniquement — conversion automatique en MAJUSCULES',
    idFrenchNameRequiredError: "Écris ton nom et prénom en français, c'est obligatoire",
    idLastNameArLabel: '📛 Nom en arabe (facultatif)',
    idFirstNameArLabel: '🙂 Prénom en arabe (facultatif)',
    idClassLabel: '🎒 Classe',
    idClassPlaceholder: '-- Choisir ta classe --',
    idClassRequiredError: 'Choisis obligatoirement ta classe parmi 1APIC, 2APIC ou 3APIC.',
    idGroupLabel: '👥 Groupe',
    idAvatarLabel: '🎭 Choisis ton Avatar',
    idGirl: 'Fille',
    idBoy: 'Garçon',
    idSubmitBtn: "Envoyer ma demande d'accès",
    idSubmittingBtn: 'Envoi en cours…',
    idQuickLoginTitle: 'Connexion',
    idQuickLoginSubtitle: 'Tu es déjà inscrit et validé ? Entre ton Nom et ton Prénom pour accéder directement à ton espace élève.',
    idQuickLoginLastName: '📛 Nom',
    idQuickLoginBtn: 'Connecter',
    idQuickLoginChecking: 'Vérification…',
    idParentBoxTitle: '👨‍👩‍👧 Vous êtes Parent ?',
    idParentBoxSubtitle: 'Suivez les progrès et projets de votre enfant avec le Code École + Code Élève.',
    idParentBoxBtn: "Accéder à l'Espace Parent",
    idPendingSent: 'Demande envoyée avec succès',
    idPendingTitle: 'Demande envoyée ! Demande à ton Prof de valider 🎉',
    idPendingWait: 'En attente de validation en temps réel par le Professeur…',
    idPendingReset: "Modifier mes informations ou changer d'élève",

    homeDefaultSchool: '🇲🇦 Informatique collège',
    homeWelcomeGuest: 'Bienvenue sur Informatique collège ! 🤖',
    homeWelcomeStudent: (prenom, emoji) =>
      `Bonjour ${prenom} ${emoji} ! Prêt pour une nouvelle mission ?`,
    homeSubtitle:
      "Découvre les secrets de l'informatique, réussis tes défis pour gagner des médailles 🥇 et partage tes inventions dans la galerie des Ateliers !",
    homeBtnLessons: 'Explorer mes Leçons',
    homeBtnAteliers: 'Voir les Ateliers',
    homeCurrentLevel: 'Mon niveau actuel',
    homeRobotixPoints: 'Mes Points',
    homePointsToNext: (pts) => `Encore ${pts} pts pour monter !`,
    homeMaxLevel: 'Niveau maximum atteint 👑',
    homeMyBadges: 'Mes Badges gagnés',
    homeSeeCollection: 'Voir ma collection',
    homeLatestLessons: '📚 Dernières Leçons',
    homeStudentLessons: (classe, groupe) => `📚 Leçons de ${classe} - ${groupe}`,
    homeSeeAll: 'Tout voir →',
    homeNoLessons: 'Aucune leçon publiée pour le moment',
    homeNoLessonsSub: 'Ton Professeur prépare tes prochaines aventures informatiques !',
    homeLessonMeta: 'Résumé, Exercice & Évaluation',
    homeProjectOfWeek: 'Projet de la semaine',
    homeGallery: 'Galerie →',
    homeLikes: "J'aime",
    homeFirstProject: 'Sois le premier à publier ton projet !',
    homeFirstProjectSub: 'Prends en photo ton projet numérique et partage-le dans les Ateliers.',
    homeGoAteliers: 'Aller aux Ateliers',

    lessonsPageTitle: "📚 Leçons d'Informatique",
    lessonsPageSubProf: 'Gère les leçons et évaluations de toutes les classes et groupes en temps réel.',
    lessonsPageSubStudent: (classe, groupe) => `Tes leçons dédiées pour ${classe} - ${groupe}`,
    lessonsAddRecherche: '➕ Ajouter une Recherche',
    lessonsCreateLesson: 'Créer une leçon',
    lessonsViewByClass: '🏫 Voir par Classe :',
    lessonsGroupFilter: 'Groupe :',
    lessonsAllClasses: 'Tous',
    lessonsAllGroups: 'Tous les groupes',
    lessonsSearchPlaceholderProf: 'Rechercher une leçon par titre ou contenu…',
    lessonsSearchPlaceholderStudent: (classe) => `Rechercher dans mes leçons de ${classe}…`,
    lessonsRecherchesTitle: '🔍 Recherches des leçons',
    lessonsViewBtn: '▶ Voir',
    lessonsEditBtn: '✏️ Modifier',
    lessonsDeleteBtn: '🗑️ Supprimer',
    lessonsBackToLessons: 'Retour aux leçons',
    lessonsDeleteThisLesson: 'Supprimer cette leçon',
    lessonsShowBtn: '👁️ Afficher',
    lessonsHideBtn: '🙈 Masquer',
    lessonsHiddenBadge: '🙈 Masquée',
    lessonsPublished: 'Publiée ✅',
    lessonsDraft: 'Brouillon ✏️',
    lessonsTabResume: 'Résumé',
    lessonsTabExercise: 'Exercice',
    lessonsTabEvaluation: 'Évaluation',
    lessonsTabRecherche: 'Recherche',
    lessonsSeeRecherche: '🔍 Voir la Recherche',
    lessonsEmptyTitle: 'Aucune leçon disponible pour le moment',
    lessonsEmptySearch: 'Aucune leçon trouvée pour cette recherche',
    lessonsEmptySubProf: 'Clique sur « Créer une leçon » pour ajouter une nouvelle leçon en choisissant sa Classe et son Groupe.',
    lessonsEmptySubStudent: 'Ton Professeur ajoutera bientôt de nouvelles leçons pour ta classe !',
    lessonsNumberLabel: (n) => `Leçon ${n}`,
    lessonsReadyExercise: '🧩 Exercice prêt',
    lessonsReadyEval: '🎯 Évaluation prête',
    lessonsReadyRecherche: '🔍 Recherche prête',
    lessonsBannerTitle: "Leçons d'Informatique",
    lessonsBannerSubtitle: 'Explore, apprends et progresse pas à pas !',
    lessonsStatTotal: 'Leçons',
    lessonsStatCompleted: 'Terminées',
    lessonsStatPublishedProf: 'Publiées',
    lessonsStatProgress: 'Progression',
    lessonsStatRemaining: 'Restantes',
    lessonsSearchInputPlaceholder: 'Rechercher une leçon...',
    lessonsFiltersBtn: 'Filtres',
    lessonsFilterAllLevels: 'Tous les niveaux',
    lessonsFilterAllYears: 'Toutes les années',
    lessonsFilterAllGroups: 'Tous les groupes',
    lessonsFilterStatusAll: 'Toutes',
    lessonsFilterStatusPublished: 'Publiées',
    lessonsFilterStatusDraft: 'Brouillons',
    lessonsMyLearningTitle: 'Mes apprentissages',
    lessonsAvailableCount: (n) =>
      `${n} ${n > 1 ? 'leçons disponibles' : 'leçon disponible'}`,
    lessonsCardNumber: (n) => `Leçon ${String(n).padStart(2, '0')}`,
    lessonsProgressLabel: 'Progression :',
    lessonsReadinessLabel: 'Contenu prêt :',
    lessonsCtaStart: 'Commencer la leçon',
    lessonsCtaContinue: 'Continuer la leçon',
    lessonsCtaReview: 'Revoir la leçon',
    lessonsBadgePublished: 'Publiée',
    lessonsBadgeDraft: 'Brouillon',
    lessonsTabExercisesPlural: 'Exercices',

    resumeTitle: '📖 Résumé de la leçon',
    resumeSubtitle: (niveau, published) =>
      `Niveau ${niveau} - ${published ? 'Version publiée' : 'Version brouillon'}`,
    resumeDownloadBtn: 'Télécharger PDF',
    resumeDownloadingBtn: 'Préparation…',
    resumeEditBtn: 'Modifier le résumé',
    resumeWriteBtn: 'Rédiger le résumé',
    resumeDeleteBtn: 'Supprimer le résumé',
    resumeEmptyTitle: 'Le Prof prépare encore le résumé de cette leçon !',
    resumeEmptySubProf: 'Utilise les outils ci-dessous (import manuel ou génération IA) puis clique sur « Publier le Résumé ».',
    resumeEmptySubStudent: 'Reviens très vite pour découvrir tous les secrets de cette leçon.',
    resumeOpenFileBtn: 'Ouvrir / Télécharger le fichier',
    resumePdfTitle: 'Résumé de la leçon',
    resumePdfSubtitle: (lessonTitle, niveau) =>
      lessonTitle ? `${lessonTitle}  -  Niveau ${niveau} - Version publiée` : `Niveau ${niveau} - Version publiée`,
    resumePdfEmptyFallback: 'Résumé non renseigné.',

    quizNotReadyEval: "Le Prof prépare encore l'évaluation",
    quizNotReadyEx: "Le Prof prépare encore l'exercice",
    quizNotReadySub: 'Dès que ton Professeur cliquera sur Publier, le contenu apparaîtra ici automatiquement !',
    quizEvalHeader: '🎯 Évaluation notée sur 20',
    quizExHeader: '🧩 Exercice interactif',
    quizVerifiedCount: (checked, total) => `${checked}/${total} réponses vérifiées`,
    quizDownloadPdf: 'Télécharger en PDF',
    quizDownloadEvalPdf: 'Télécharger mon Évaluation en PDF',
    quizLiveScore: 'Score en direct',
    quizPointsScale: (pts) => `Barème : ${pts} pts`,
    quizAnswerPlaceholder: 'Écris ta réponse ici…',
    quizCheckAnswer: 'Vérifier ma réponse',
    quizCorrectMsg: (pts) => `Bravo ! +${pts} points 🎉`,
    quizWrongMsg: (expected) => `Oups ! La bonne réponse était : « ${expected} »`,
    quizFinishSeeResult: 'Voir mon résultat et mon Badge !',
    quizFinishCalculate: 'Terminer et calculer ma note /20',
    quizYourGrade: (score) => `Ta note : ${score} / 20`,
    quizSummaryLine: (correct, total, xp) =>
      `${correct} bonne(s) réponse(s) sur ${total} · +${xp} Points`,
    quizAddedToProfile: 'ajoutés à ton profil !',
    quizAlreadyDoneEval: 'Évaluation déjà terminée',
    quizAlreadyDoneEx: 'Exercice déjà terminé',
    quizDoneOn: (date) => `Terminé le ${date} · Résultat enregistré dans ton profil !`,

    rechercheNoneTitle: 'Aucune recherche ajoutée pour cette leçon',
    rechercheNoneProf: 'Ajoute un lien Google Drive, YouTube, Wikipedia ou tout autre site éducatif pour tes élèves.',
    rechercheNoneStudent: "Ton Professeur n'a pas encore ajouté de recherche pour cette leçon.",
    rechercheLoadingVideo: (provider) => `Chargement de la vidéo (${provider})…`,
    rechercheBlockedMsg: "Ce site ne peut pas s'afficher ici. Clique pour ouvrir la recherche :",
    rechercheOpenExternal: '🔗 Ouvrir la recherche',

    profileNotConnected: 'Profil Élève non connecté',
    profileOpenIdentification: 'Ouvrir la page Identification Élève',
    parentSpaceBadge: '👨‍👩‍👧 Espace Parent',
    parentNotFound: 'Compte enfant introuvable',
    parentBackHome: "Retour à l'accueil",

    profValidatedStudentsTitle: '👨‍🎓 Élèves validés',
    profSearchStudentPlaceholder: 'Rechercher un élève...',
    profAllClasses: 'Tous',
    profAllGroups: 'Tous les groupes',
    profClearFilterBtn: 'Effacer',
    profNoStudentsYet: 'Aucun élève pour le moment',
    profNoStudentFound: 'Aucun élève trouvé',
    profValidatedCount: (n) => `${n} ${n > 1 ? 'élèves validés' : 'élève validé'}`,
    profFoundCount: (n) => `${n} ${n > 1 ? 'élèves trouvés' : 'élève trouvé'}`,

    exSubmitSectionTitle: '📤 Envoyer votre exercice',
    exSubmitSectionSub: 'Choisis la nature du fichier (Word, Image ou PDF), sélectionne ton document et envoie-le à ton professeur.',
    exSubmitBtn: 'Envoyer votre exercice',
    exSendingBtn: 'Envoi en cours…',
    exFileNatureLabel: 'Nature de fichier',
    exNatureWord: 'Word',
    exNatureImage: 'Image',
    exNaturePdf: 'PDF',
    exChooseFileBtn: 'Choisir un fichier',
    exNoFileChosen: 'Aucun fichier sélectionné',
    exOptionalNoteLabel: 'Remarque pour le professeur (facultatif)',
    exOptionalNotePlaceholder: 'Ex : Voici mon travail pour cet exercice…',
    exSentListTitle: 'Mes exercices envoyés pour cette leçon',
    exProfReceivedTitle: '📥 Exercices reçus des élèves',
    exDownloadFileBtn: 'Télécharger',
    exEmptyStudentWarning: 'Connecte-toi avec ton compte élève validé pour envoyer votre exercice.',
    exSuccessMsg: '✅ Exercice envoyé avec succès à ton professeur !',

    landingBrandTop: 'Informatique',
    landingBrandHighlight: 'Collège',
    landingNavSoftware: 'Logiciel en ligne',
    landingNavMenuLabel: 'Menu',
    landingHeroPrefix: 'Bienvenue sur',
    landingHeroTitleFirst: 'Informatique',
    landingHeroTitleHighlight: 'Collège',
    landingHeroSubtitle: 'Apprendre, pratiquer et progresser à son rythme',
    landingHeroCta: 'Découvrir les formations',
    landingStudentTitle: 'Espace Élève',
    landingStudentDesc: 'Accédez à vos cours, exercices, évaluations et suivez votre progression.',
    landingStudentCta: 'Accéder à mon espace',
    landingParentTitle: 'Espace Parent',
    landingParentDesc: 'Suivez les résultats, les activités et la progression scolaire de votre enfant.',
    landingParentCta: "Accéder à l'espace parent",
    landingProfTitle: 'Espace Professeur',
    landingProfDesc: 'Gérez vos cours, vos exercices, vos élèves et leurs résultats.',
    landingProfCta: 'Connexion professeur',
    landingAiTitle: 'Assistant IA éducatif',
    landingAiDesc: 'Posez vos questions et obtenez une aide intelligente pour comprendre vos leçons et résoudre vos difficultés.',
    landingAiCta: "Discuter avec l'assistant",
    landingFooterSchoolFallback: 'École Jall Al Amal',
    landingFooterProf: 'Prof: MAHFOUD Mustapha',
    landingFooterYear: '© 2026',

    chatbotTitle: 'Assistant IA éducatif',
    chatbotSubtitle: 'Posez vos questions en informatique, Word, Excel, HTML ou Python',
    chatbotWelcome: "Bonjour ! Je suis ton assistant IA éducatif. Pose-moi une question sur ta leçon ou un exercice et je t'aide étape par étape.",
    chatbotSuggestionsLabel: 'Idées de questions :',
    chatbotPlaceholder: 'Pose ta question ici…',
    chatbotSend: 'Envoyer',
    chatbotThinking: 'Réflexion en cours…',
    chatbotReset: 'Nouvelle discussion',
    chatbotClose: 'Fermer',

    contactBadge: 'Support & Accompagnement',
    contactPageTitle: 'Contacter le Professeur & Support Informatique Collège',
    contactPageSubtitle:
      "Besoin de votre Code École, du Code Secret Parent ou d'aide sur les cours Word, Excel, HTML et Python ? Envoyez un message ou contactez directement le professeur sur WhatsApp.",
    contactFormTitle: 'Envoyer un message',
    contactFormSubtitle: 'Remplis ce formulaire pour préparer et transmettre ta demande directement.',
    contactNameLabel: 'Nom complet *',
    contactNamePlaceholder: 'Ex : Salma Bennani',
    contactInfoLabel: 'E-mail ou numéro de téléphone *',
    contactInfoPlaceholder: 'Ex : 0612345678 ou nom@exemple.com',
    contactRoleLabel: 'Vous êtes *',
    contactRoleStudent: 'Élève',
    contactRoleParent: 'Parent',
    contactRoleTeacher: 'Prof / École',
    contactRoleVisitor: 'Visiteur',
    contactClassLabel: 'Niveau scolaire (facultatif)',
    contactClassOptional: '-- Non précisé --',
    contactSubjectLabel: 'Sujet de la demande *',
    contactSubjectPlaceholder: 'Ex : Code École, accès Espace Parent, exercice Python…',
    contactMessageLabel: 'Votre message *',
    contactMessagePlaceholder: 'Décris clairement ta question ou ta demande…',
    contactSubmitBtn: 'Envoyer le message',
    contactSubmittingBtn: 'Envoi en cours…',
    contactWhatsAppFormBtn: 'Envoyer via WhatsApp',
    contactSuccessTitle: 'Message enregistré avec succès',
    contactSuccessBody: 'Tu peux aussi transmettre instantanément ce message sur le WhatsApp du professeur via le bouton ci-dessous.',
    contactSuccessRefLabel: 'Référence :',
    contactSuccessWhatsAppCta: 'Ouvrir dans WhatsApp',
    contactNewMessageBtn: 'Envoyer un autre message',
    contactDirectCardTitle: 'Coordonnées directes',
    contactDirectCardSub: 'Canal officiel de la plateforme pédagogique Informatique Collège.',
    contactDirectWhatsAppBtn: 'Écrire au Prof sur WhatsApp',
    contactProfRoleLabel: "Professeur d'Informatique · Responsable pédagogique",
    contactSchoolLabel: 'Établissement',
    contactLevelsLabel: 'Niveaux accompagnés',
    contactQuickFaqTitle: 'Questions fréquentes',
    contactFaq1Q: 'Comment obtenir mon Code École ou Code Élève ?',
    contactFaq1A: "Le Code École est communiqué en classe par le professeur. Une fois l'inscription élève validée, un Code Secret Parent unique apparaît dans son profil.",
    contactFaq2Q: "Comment accéder à l'Espace Parent ?",
    contactFaq2A: "Depuis la page d'accueil, cliquez sur « Accéder à l'espace parent » puis saisissez le Code École et le Code Secret de votre enfant.",
    contactFaq3Q: 'Les formations Word, Excel, HTML et Python sont-elles accessibles gratuitement ?',
    contactFaq3A: 'Oui, toutes les formations interactives et les simulateurs HTML/Python sont ouverts gratuitement à tous les élèves et visiteurs.',
    contactFormationsTitle: 'Accès rapide aux formations publiques',
    contactHistoryTitle: 'Messages envoyés depuis cet appareil',
    contactBackHomeBtn: "Retour à l'accueil",
  },

  en: {
    navAccueil: 'Home',
    navLecons: 'Lessons',
    navAteliers: 'Workshops',
    navProfil: 'My Profile',
    navProfilMobile: 'Profile',
    navFormation: 'Formation',
    navFormationWord: 'Microsoft Word',
    navFormationWordSub: '20 step-by-step Word lessons',
    navFormationExcel: 'Microsoft Excel',
    navFormationExcelSub: '9 chapters, formulas & quizzes',
    navFormationWeb: 'Web Creation (HTML)',
    navFormationWebSub: '13 HTML chapters & live simulator',
    navFormationPython: 'Python',
    navFormationPythonSub: '14 chapters & interactive Python lab',
    navOnlineSoftware: 'Online Software',
    navOnlineSoftwareMobile: 'Software',
    navWordOnline: 'Word Online',
    navWordSubtitle: 'Open with Google Docs',
    navExcelOnline: 'Excel Online',
    navExcelSubtitle: 'Open with Google Sheets',
    navContact: 'Contact',
    logout: 'Sign out',
    notificationsLabel: 'Notifications',
    notificationsEmpty: 'No notifications yet',
    notificationsMarkAllRead: 'Mark all as read',
    modeProf: 'Teacher Mode',
    espaceProf: 'Teacher Space',
    espaceParent: 'Parent Space',
    loadingSchool: 'Connecting to your school in real time…',
    footerSchoolFallback: 'Middle School in Morocco',
    footerCopyright: 'Computing · Prof Mahfoud Mustapha · Copyright@Mahfoud2026',
    brandSlogan: 'Learn • Practice • Succeed',

    idTopSubtitle: '🇲🇦 Computing · 1APIC · 2APIC · 3APIC',
    idWelcomeBadge: '👋 Welcome to Informatique collège!',
    idHeroTitle: 'Ready to work on your platform? 🚀',
    idHeroBodyPrefix: 'Before exploring your lessons, quizzes, and creative workshops, sign in with the ',
    idHeroBodyCode: 'School Code',
    idHeroBodySuffix: ' given by your Teacher.',
    idFeatureLevels: '📚 1APIC · 2APIC · 3APIC',
    idFeatureBadges: '🏅 Badges & Points',
    idFeatureAteliers: '🔧 Workshop Gallery',
    idFormTitle: '🔑 Student Registration',
    idFormSubtitle: 'Fill in your profile to join your school.',
    idTabRegister: 'Register',
    idTabLogin: 'Sign in',
    idChooseLangLabel: '🌍 Choose your language first',
    idSchoolCodeLabel: '🔐 Secret School Code',
    idFirstNameLabel: '🙂 First Name',
    idLastNameLabel: '📛 Last Name',
    idLastNameFrLabel: 'Nom en français *',
    idFirstNameFrLabel: 'Prénom en français *',
    idFrenchNameHint: 'Letters only — automatically converted to UPPERCASE',
    idFrenchNameRequiredError: 'Please write your last name and first name in French, it is required',
    idLastNameArLabel: '📛 Last name in Arabic (optional)',
    idFirstNameArLabel: '🙂 First name in Arabic (optional)',
    idClassLabel: '🎒 Class',
    idClassPlaceholder: '-- Select your class --',
    idClassRequiredError: 'Please select a valid class: 1APIC, 2APIC, or 3APIC.',
    idGroupLabel: '👥 Group',
    idAvatarLabel: '🎭 Choose your Avatar',
    idGirl: 'Girl',
    idBoy: 'Boy',
    idSubmitBtn: 'Send my access request',
    idSubmittingBtn: 'Sending…',
    idQuickLoginTitle: 'Sign In',
    idQuickLoginSubtitle: 'Already registered and approved? Enter your Last Name and First Name to enter directly.',
    idQuickLoginLastName: '📛 Last Name',
    idQuickLoginBtn: 'Sign In',
    idQuickLoginChecking: 'Checking…',
    idParentBoxTitle: '👨‍👩‍👧 Are you a Parent?',
    idParentBoxSubtitle: 'Track your child’s progress and projects using the School Code + Student Code.',
    idParentBoxBtn: 'Open Parent Space',
    idPendingSent: 'Request sent successfully',
    idPendingTitle: 'Request sent! Ask your Teacher to approve 🎉',
    idPendingWait: 'Waiting for real-time approval from your Teacher…',
    idPendingReset: 'Edit my info or switch student',

    homeDefaultSchool: '🇲🇦 Informatique collège',
    homeWelcomeGuest: 'Welcome to Informatique collège! 🤖',
    homeWelcomeStudent: (prenom, emoji) =>
      `Hello ${prenom} ${emoji}! Ready for a new mission?`,
    homeSubtitle:
      'Discover the secrets of computing, complete challenges to earn medals 🥇 and share your creations in the Workshops gallery!',
    homeBtnLessons: 'Explore my Lessons',
    homeBtnAteliers: 'View Workshops',
    homeCurrentLevel: 'My current level',
    homeRobotixPoints: 'My Points',
    homePointsToNext: (pts) => `${pts} more pts to level up!`,
    homeMaxLevel: 'Maximum level reached 👑',
    homeMyBadges: 'My Earned Badges',
    homeSeeCollection: 'View my collection',
    homeLatestLessons: '📚 Latest Lessons',
    homeStudentLessons: (classe, groupe) => `📚 Lessons for ${classe} - ${groupe}`,
    homeSeeAll: 'See all →',
    homeNoLessons: 'No published lessons yet',
    homeNoLessonsSub: 'Your Teacher is preparing your next computing adventures!',
    homeLessonMeta: 'Summary, Exercise & Quiz',
    homeProjectOfWeek: 'Project of the Week',
    homeGallery: 'Gallery →',
    homeLikes: 'Likes',
    homeFirstProject: 'Be the first to share your project!',
    homeFirstProjectSub: 'Take a photo of your digital project and share it in Workshops.',
    homeGoAteliers: 'Go to Workshops',

    lessonsPageTitle: '📚 Computing Lessons',
    lessonsPageSubProf: 'Manage lessons, summaries, and evaluations for all classes and groups.',
    lessonsPageSubStudent: (classe, groupe) => `Your lessons for ${classe} - ${groupe}`,
    lessonsAddRecherche: '➕ Add Research',
    lessonsCreateLesson: 'Create Lesson',
    lessonsViewByClass: '🏫 Filter by Class:',
    lessonsGroupFilter: 'Group:',
    lessonsAllClasses: 'All',
    lessonsAllGroups: 'All groups',
    lessonsSearchPlaceholderProf: 'Search a lesson by title or content…',
    lessonsSearchPlaceholderStudent: (classe) => `Search my ${classe} lessons…`,
    lessonsRecherchesTitle: '🔍 Lesson Research Links',
    lessonsViewBtn: '▶ View',
    lessonsEditBtn: '✏️ Edit',
    lessonsDeleteBtn: '🗑️ Delete',
    lessonsBackToLessons: 'Back to lessons',
    lessonsDeleteThisLesson: 'Delete this lesson',
    lessonsShowBtn: '👁️ Show',
    lessonsHideBtn: '🙈 Hide',
    lessonsHiddenBadge: '🙈 Hidden',
    lessonsPublished: 'Published ✅',
    lessonsDraft: 'Draft ✏️',
    lessonsTabResume: 'Summary',
    lessonsTabExercise: 'Exercise',
    lessonsTabEvaluation: 'Quiz',
    lessonsTabRecherche: 'Research',
    lessonsSeeRecherche: '🔍 View Research',
    lessonsEmptyTitle: 'No lessons available yet',
    lessonsEmptySearch: 'No lessons found for this search',
    lessonsEmptySubProf: 'Click "Create Lesson" to add a new lesson with its Class and Group.',
    lessonsEmptySubStudent: 'Your Teacher will add new lessons for your class soon!',
    lessonsNumberLabel: (n) => `Lesson ${n}`,
    lessonsReadyExercise: '🧩 Exercise ready',
    lessonsReadyEval: '🎯 Quiz ready',
    lessonsReadyRecherche: '🔍 Research ready',
    lessonsBannerTitle: 'Computing Lessons',
    lessonsBannerSubtitle: 'Explore, learn, and progress step by step!',
    lessonsStatTotal: 'Lessons',
    lessonsStatCompleted: 'Completed',
    lessonsStatPublishedProf: 'Published',
    lessonsStatProgress: 'Progress',
    lessonsStatRemaining: 'Remaining',
    lessonsSearchInputPlaceholder: 'Search a lesson...',
    lessonsFiltersBtn: 'Filters',
    lessonsFilterAllLevels: 'All levels',
    lessonsFilterAllYears: 'All years',
    lessonsFilterAllGroups: 'All groups',
    lessonsFilterStatusAll: 'All',
    lessonsFilterStatusPublished: 'Published',
    lessonsFilterStatusDraft: 'Drafts',
    lessonsMyLearningTitle: 'My Learning',
    lessonsAvailableCount: (n) =>
      `${n} ${n === 1 ? 'lesson available' : 'lessons available'}`,
    lessonsCardNumber: (n) => `Lesson ${String(n).padStart(2, '0')}`,
    lessonsProgressLabel: 'Progress:',
    lessonsReadinessLabel: 'Content ready:',
    lessonsCtaStart: 'Start lesson',
    lessonsCtaContinue: 'Continue lesson',
    lessonsCtaReview: 'Review lesson',
    lessonsBadgePublished: 'Published',
    lessonsBadgeDraft: 'Draft',
    lessonsTabExercisesPlural: 'Exercises',

    resumeTitle: '📖 Lesson Summary',
    resumeSubtitle: (niveau, published) =>
      `Level ${niveau} - ${published ? 'Published version' : 'Draft version'}`,
    resumeDownloadBtn: 'Download PDF',
    resumeDownloadingBtn: 'Preparing…',
    resumeEditBtn: 'Edit summary',
    resumeWriteBtn: 'Write summary',
    resumeDeleteBtn: 'Delete summary',
    resumeEmptyTitle: 'Your Teacher is still preparing this lesson summary!',
    resumeEmptySubProf: 'Use the tools below and click "Publish Summary".',
    resumeEmptySubStudent: 'Come back soon to discover all the secrets of this lesson.',
    resumeOpenFileBtn: 'Open / Download file',
    resumePdfTitle: 'Lesson Summary',
    resumePdfSubtitle: (lessonTitle, niveau) =>
      lessonTitle ? `${lessonTitle}  -  Level ${niveau} - Published version` : `Level ${niveau} - Published version`,
    resumePdfEmptyFallback: 'No summary available yet.',

    quizNotReadyEval: 'Your Teacher is still preparing this quiz',
    quizNotReadyEx: 'Your Teacher is still preparing this exercise',
    quizNotReadySub: 'As soon as your Teacher clicks Publish, it will appear here automatically!',
    quizEvalHeader: '🎯 Graded Quiz (/20)',
    quizExHeader: '🧩 Interactive Exercise',
    quizVerifiedCount: (checked, total) => `${checked}/${total} answers checked`,
    quizDownloadPdf: 'Download PDF',
    quizDownloadEvalPdf: 'Download my Quiz PDF',
    quizLiveScore: 'Live Score',
    quizPointsScale: (pts) => `Points: ${pts} pts`,
    quizAnswerPlaceholder: 'Type your answer here…',
    quizCheckAnswer: 'Check my answer',
    quizCorrectMsg: (pts) => `Well done! +${pts} points 🎉`,
    quizWrongMsg: (expected) => `Oops! The right answer was: "${expected}"`,
    quizFinishSeeResult: 'See my result and Badge!',
    quizFinishCalculate: 'Finish and calculate my score /20',
    quizYourGrade: (score) => `Your score: ${score} / 20`,
    quizSummaryLine: (correct, total, xp) =>
      `${correct} correct answer(s) out of ${total} · +${xp} Points`,
    quizAddedToProfile: 'added to your profile!',
    quizAlreadyDoneEval: 'Quiz already completed',
    quizAlreadyDoneEx: 'Exercise already completed',
    quizDoneOn: (date) => `Completed on ${date} · Saved to your profile!`,

    rechercheNoneTitle: 'No research added for this lesson',
    rechercheNoneProf: 'Add a Google Drive, YouTube, Wikipedia, or any educational link for your students.',
    rechercheNoneStudent: 'Your Teacher has not added research for this lesson yet.',
    rechercheLoadingVideo: (provider) => `Loading video (${provider})…`,
    rechercheBlockedMsg: 'This site cannot be displayed here. Click to open the research:',
    rechercheOpenExternal: '🔗 Open research',

    profileNotConnected: 'Student profile not signed in',
    profileOpenIdentification: 'Open Student Sign-In page',
    parentSpaceBadge: '👨‍👩‍👧 Parent Space',
    parentNotFound: 'Child account not found',
    parentBackHome: 'Back to Home',

    profValidatedStudentsTitle: '👨‍🎓 Validated Students',
    profSearchStudentPlaceholder: 'Search a student...',
    profAllClasses: 'All',
    profAllGroups: 'All groups',
    profClearFilterBtn: 'Clear',
    profNoStudentsYet: 'No students yet',
    profNoStudentFound: 'No student found',
    profValidatedCount: (n) => `${n} ${n === 1 ? 'validated student' : 'validated students'}`,
    profFoundCount: (n) => `${n} ${n === 1 ? 'student found' : 'students found'}`,

    exSubmitSectionTitle: '📤 Send your exercise',
    exSubmitSectionSub: 'Choose the file type (Word, Image, or PDF), pick your file, and send it to your teacher.',
    exSubmitBtn: 'Send your exercise',
    exSendingBtn: 'Sending…',
    exFileNatureLabel: 'File type',
    exNatureWord: 'Word',
    exNatureImage: 'Image',
    exNaturePdf: 'PDF',
    exChooseFileBtn: 'Choose a file',
    exNoFileChosen: 'No file selected',
    exOptionalNoteLabel: 'Note for your teacher (optional)',
    exOptionalNotePlaceholder: 'Example: Here is my work for this exercise…',
    exSentListTitle: 'My submitted files for this lesson',
    exProfReceivedTitle: '📥 Exercises received from students',
    exDownloadFileBtn: 'Download',
    exEmptyStudentWarning: 'Sign in with your approved student account to send your exercise.',
    exSuccessMsg: '✅ Your exercise was sent to your teacher!',

    landingBrandTop: 'Middle School',
    landingBrandHighlight: 'Computing',
    landingNavSoftware: 'Online Software',
    landingNavMenuLabel: 'Menu',
    landingHeroPrefix: 'Welcome to',
    landingHeroTitleFirst: 'Middle School',
    landingHeroTitleHighlight: 'Computing',
    landingHeroSubtitle: 'Learn, practice and progress at your own pace',
    landingHeroCta: 'Explore courses',
    landingStudentTitle: 'Student Space',
    landingStudentDesc: 'Access your lessons, exercises, quizzes and track your progress.',
    landingStudentCta: 'Access my space',
    landingParentTitle: 'Parent Space',
    landingParentDesc: 'Track your child’s results, activities and school progress.',
    landingParentCta: 'Access parent space',
    landingProfTitle: 'Teacher Space',
    landingProfDesc: 'Manage your lessons, exercises, students and their results.',
    landingProfCta: 'Teacher sign in',
    landingAiTitle: 'Educational AI Assistant',
    landingAiDesc: 'Ask your questions and get smart help to understand your lessons and solve difficulties.',
    landingAiCta: 'Chat with assistant',
    landingFooterSchoolFallback: 'Jall Al Amal School',
    landingFooterProf: 'Prof: MAHFOUD Mustapha',
    landingFooterYear: '© 2026',

    chatbotTitle: 'Educational AI Assistant',
    chatbotSubtitle: 'Ask questions about computing, Word, Excel, HTML, or Python',
    chatbotWelcome: 'Hello! I am your educational AI assistant. Ask me anything about your lessons or exercises and I will explain step by step.',
    chatbotSuggestionsLabel: 'Suggested questions:',
    chatbotPlaceholder: 'Type your question here…',
    chatbotSend: 'Send',
    chatbotThinking: 'Thinking…',
    chatbotReset: 'New chat',
    chatbotClose: 'Close',

    contactBadge: 'Support & Direct Help',
    contactPageTitle: 'Contact the Teacher & Support — Informatique Collège',
    contactPageSubtitle:
      'Need your School Code, Parent Secret Code, or help with Microsoft Word, Excel, HTML, and Python courses? Send your message or reach the teacher directly on WhatsApp.',
    contactFormTitle: 'Send a message',
    contactFormSubtitle: 'Complete the form below to submit your request and prepare a direct WhatsApp message.',
    contactNameLabel: 'Full name *',
    contactNamePlaceholder: 'Example: Salma Bennani',
    contactInfoLabel: 'Email or phone number *',
    contactInfoPlaceholder: 'Example: 0612345678 or name@example.com',
    contactRoleLabel: 'Your role *',
    contactRoleStudent: 'Student',
    contactRoleParent: 'Parent',
    contactRoleTeacher: 'Teacher / School',
    contactRoleVisitor: 'Visitor',
    contactClassLabel: 'Grade level (optional)',
    contactClassOptional: '-- Not specified --',
    contactSubjectLabel: 'Subject *',
    contactSubjectPlaceholder: 'Example: School code, Parent access, Python exercise…',
    contactMessageLabel: 'Your message *',
    contactMessagePlaceholder: 'Write your question or request clearly here…',
    contactSubmitBtn: 'Send message',
    contactSubmittingBtn: 'Sending…',
    contactWhatsAppFormBtn: 'Send via WhatsApp',
    contactSuccessTitle: 'Message recorded successfully',
    contactSuccessBody: 'You can also send this message directly to the teacher on WhatsApp using the button below.',
    contactSuccessRefLabel: 'Reference:',
    contactSuccessWhatsAppCta: 'Open in WhatsApp',
    contactNewMessageBtn: 'Send another message',
    contactDirectCardTitle: 'Direct Contact',
    contactDirectCardSub: 'Official support channel for Informatique Collège.',
    contactDirectWhatsAppBtn: 'Message Teacher on WhatsApp',
    contactProfRoleLabel: 'Computer Science Teacher & Platform Lead',
    contactSchoolLabel: 'School',
    contactLevelsLabel: 'Supported levels',
    contactQuickFaqTitle: 'Frequently Asked Questions',
    contactFaq1Q: 'How do I get my School Code or Student Code?',
    contactFaq1A: 'Your teacher shares the School Code in class. Once a student account is approved, a unique Parent Secret Code appears in their profile.',
    contactFaq2Q: 'How can parents track their child’s progress?',
    contactFaq2A: 'From the home page, open "Access parent space" and enter both the School Code and your child’s Secret Student Code.',
    contactFaq3Q: 'Are the Word, Excel, HTML, and Python courses free?',
    contactFaq3A: 'Yes, all interactive courses and live HTML/Python coding labs are freely accessible online for students and visitors.',
    contactFormationsTitle: 'Quick access to public courses',
    contactHistoryTitle: 'Recent messages sent from this device',
    contactBackHomeBtn: 'Back to Home',
  },
};

export function formatLevelForLang(classe: NiveauClasse, lang: AppLang): string {
  if (lang === 'ar') {
    const map: Record<NiveauClasse, string> = {
      '1APIC': '1APIC',
      '2APIC': '2APIC',
      '3APIC': '3APIC',
    };
    return map[classe] ?? classe;
  }
  if (lang === 'en') {
    const map: Record<NiveauClasse, string> = {
      '1APIC': '1APIC',
      '2APIC': '2APIC',
      '3APIC': '3APIC',
    };
    return map[classe] ?? classe;
  }
  const map: Record<NiveauClasse, string> = {
    '1APIC': '1APIC',
    '2APIC': '2APIC',
    '3APIC': '3APIC',
  };
  return map[classe] ?? classe;
}

export function formatTargetGroupForLang(groupe: TargetGroupe, lang: AppLang): string {
  if (lang === 'ar') {
    if (groupe === 'A') return 'الفوج A';
    if (groupe === 'B') return 'الفوج B';
    return 'جميع الأفواج';
  }
  if (lang === 'en') {
    if (groupe === 'A') return 'Group A';
    if (groupe === 'B') return 'Group B';
    return 'All groups';
  }
  if (groupe === 'A') return 'Groupe A';
  if (groupe === 'B') return 'Groupe B';
  return 'Tous les groupes';
}

export function translateRobotixLevelName(frenchName: string, lang: AppLang): string {
  if (lang === 'fr') return frenchName;
  const map: Record<string, { ar: string; en: string }> = {
    Apprenti: { ar: 'مبتدئ', en: 'Apprentice' },
    Explorateur: { ar: 'مستكشف', en: 'Explorer' },
    'Super Explorateur': { ar: 'بطل المعلوميات', en: 'Super Explorer' },
    'Maître Informaticien': { ar: 'أستاذ المعلوميات', en: 'Master Informatician' },
  };
  return map[frenchName]?.[lang] ?? frenchName;
}

/**
 * Dictionnaire pédagogique trilingue (FR -> AR / EN) pour traduire instantanément les titres,
 * textes de résumés, questions QCM et réponses des leçons d'informatique du collège.
 */
const EXACT_PHRASE_MAP: Record<string, { ar: string; en: string }> = {
  'la souris': { ar: 'الفأرة', en: 'The Mouse' },
  'le clavier': { ar: 'لوحة المفاتيح', en: 'The Keyboard' },
  "l'écran": { ar: 'الشاشة', en: 'The Screen' },
  'l’écran': { ar: 'الشاشة', en: 'The Screen' },
  "l'ordinateur": { ar: 'الحاسوب', en: 'The Computer' },
  'l’ordinateur': { ar: 'الحاسوب', en: 'The Computer' },
  "l'unité centrale": { ar: 'الوحدة المركزية', en: 'The System Unit' },
  "les éléments essentiels de l'ordinateur": {
    ar: 'العناصر الأساسية للحاسوب',
    en: 'Essential Parts of the Computer',
  },
  'les composants de l’ordinateur': {
    ar: 'مكونات الحاسوب',
    en: 'Components of the Computer',
  },
  'les boucles': { ar: 'الحلقات التكرارية', en: 'Loops' },
  'les robots': { ar: 'الروبوتات', en: 'Robots' },
  'vrai': { ar: 'صحيح', en: 'True' },
  'faux': { ar: 'خطأ', en: 'False' },
  'clic gauche': { ar: 'النقر بالزر الأيسر', en: 'Left click' },
  'le clic gauche': { ar: 'الزر الأيسر', en: 'The left button' },
  'clic droit': { ar: 'النقر بالزر الأيمن', en: 'Right click' },
  'le clic droit': { ar: 'الزر الأيمن', en: 'The right button' },
  'la molette': { ar: 'العجلة (الرووليت)', en: 'The scroll wheel' },
  'la roulette': { ar: 'العجلة (الرووليت)', en: 'The scroll wheel' },
  'bouton gauche': { ar: 'الزر الأيسر', en: 'Left button' },
  'bouton droit': { ar: 'الزر الأيمن', en: 'Right button' },
  'entrée': { ar: 'مفتاح الإدخال (Entrée)', en: 'Enter key' },
  'espace': { ar: 'مفتاح المسافة (Espace)', en: 'Spacebar' },
  'retour arrière': { ar: 'مفتاح المسح (Retour arrière)', en: 'Backspace' },
  'maj': { ar: 'مفتاح الحروف الكبيرة (Maj)', en: 'Shift' },
};

const SENTENCE_REPLACEMENTS: { pattern: RegExp; ar: string; en: string }[] = [
  // Leçon "La souris" (texte exact Firestore + variante pédagogique)
  {
    pattern: /Bonjour les enfants\s*!\s*Aujourd['’]hui,\s*nous d[ée]couvrons la souris de l['’]ordinateur/gi,
    ar: 'مرحباً يا أطفال! اليوم نكتشف فأرة الحاسوب',
    en: 'Hello kids! Today, we are discovering the computer mouse',
  },
  {
    pattern: /Elle a deux petits boutons\s*:\s*le clic gauche pour choisir et ouvrir les jeux,\s*et le clic droit pour afficher les options/gi,
    ar: 'لديها زران صغيران: الزر الأيسر للاختيار وفتح الألعاب، والزر الأيمن لإظهار الخيارات',
    en: 'It has two small buttons: the left click to choose and open games, and the right click to show options',
  },
  {
    pattern: /On la d[ée]place doucement avec sa main sur le tapis pour faire bouger la fl[èe]che sur l['’][ée]cran/gi,
    ar: 'نحركها بلطف بيدنا فوق لوحة الفأرة لتحريك السهم على الشاشة',
    en: 'We move it gently with our hand on the mouse pad to move the arrow on the screen',
  },
  {
    pattern: /Par exemple,\s*pour lancer ton jeu pr[ée]f[ée]r[ée],\s*tu poses ton doigt sur le bouton gauche et tu appuies un coup sec\s*!\s*C['’]est magique/gi,
    ar: 'مثلاً، لتشغيل لعبتك المفضلة، تضع إصبعك على الزر الأيسر وتضغط نقرة سريعة! إنه أمر سحري',
    en: 'For example, to launch your favorite game, place your finger on the left button and press once quickly! It is magic',
  },
  {
    pattern: /Et au milieu de la souris il y a la molette/gi,
    ar: 'وفي وسط الفأرة توجد العجلة (الرووليت)',
    en: 'And in the middle of the mouse there is the scroll wheel',
  },
  {
    pattern: /C['’]est un p[ée]riph[ée]rique d['’]entr[ée]e\.\s*Elle permet de d[ée]placer le curseur/gi,
    ar: 'هي جهاز إدخال. تسمح بتحريك المؤشر',
    en: 'It is an input device. It allows you to move the cursor',
  },
  // Leçon "Le clavier" & général informatique collège
  {
    pattern: /Bonjour les enfants\s*!\s*Aujourd['’]hui,\s*nous d[ée]couvrons le clavier de l['’]ordinateur/gi,
    ar: 'مرحباً يا أطفال! اليوم نكتشف لوحة مفاتيح الحاسوب',
    en: 'Hello kids! Today, we are discovering the computer keyboard',
  },
  {
    pattern: /Le clavier permet d['’][ée]crire des lettres,\s*des chiffres et des mots/gi,
    ar: 'تسمح لوحة المفاتيح بكتابة الحروف والأرقام والكلمات',
    en: 'The keyboard lets us type letters, numbers, and words',
  },
  {
    pattern: /Dans cette le[çc]on,\s*on d[ée]couvre/gi,
    ar: 'في هذا الدرس، نكتشف',
    en: 'In this lesson, we discover',
  },
  {
    pattern: /On apprend [àa]/gi,
    ar: 'نتعلم كيف',
    en: 'We learn how to',
  },
  {
    pattern: /[ÀA] la fin,\s*l['’][ée]l[èe]ve sait/gi,
    ar: 'في النهاية، يستطيع التلميذ',
    en: 'By the end, the student knows how to',
  },
  {
    pattern: /Quelle touche sert [àa] effacer un caract[èe]re\s*\?/gi,
    ar: 'أي مفتاح يُستعمل لمسح حرف؟',
    en: 'Which key is used to delete a character?',
  },
  {
    pattern: /[ÀA] quoi sert la souris\s*\?/gi,
    ar: 'فيما تُستعمل الفأرة؟',
    en: 'What is the mouse used for?',
  },
  {
    pattern: /[ÀA] quoi sert le clic gauche\s*\?/gi,
    ar: 'فيما يُستعمل الزر الأيسر للفأرة؟',
    en: 'What is the left click used for?',
  },
  {
    pattern: /[ÀA] quoi sert le clic droit\s*\?/gi,
    ar: 'فيما يُستعمل الزر الأيمن للفأرة؟',
    en: 'What is the right click used for?',
  },
  {
    pattern: /[ÀA] quoi sert la molette\s*\?/gi,
    ar: 'فيما تُستعمل عجلة الفأرة؟',
    en: 'What is the scroll wheel used for?',
  },
  {
    pattern: /Combien de boutons a la souris\s*\?/gi,
    ar: 'كم عدد الأزرار في الفأرة؟',
    en: 'How many buttons does a mouse have?',
  },
  {
    pattern: /pour choisir et ouvrir/gi,
    ar: 'للاختيار والفتح',
    en: 'to choose and open',
  },
  {
    pattern: /pour afficher les options/gi,
    ar: 'لإظهار الخيارات',
    en: 'to show options',
  },
  {
    pattern: /pour faire d[ée]filer la page/gi,
    ar: 'لتمرير الصفحة لأعلى وأسفل',
    en: 'to scroll the page',
  },
  {
    pattern: /la souris de l['’]ordinateur/gi,
    ar: 'فأرة الحاسوب',
    en: 'the computer mouse',
  },
  {
    pattern: /le clavier de l['’]ordinateur/gi,
    ar: 'لوحة مفاتيح الحاسوب',
    en: 'the computer keyboard',
  },
  {
    pattern: /p[ée]riph[ée]rique d['’]entr[ée]e/gi,
    ar: 'جهاز إدخال',
    en: 'input device',
  },
  {
    pattern: /p[ée]riph[ée]rique de sortie/gi,
    ar: 'جهاز إخراج',
    en: 'output device',
  },
  {
    pattern: /\bla souris\b/gi,
    ar: 'الفأرة',
    en: 'the mouse',
  },
  {
    pattern: /\ble clavier\b/gi,
    ar: 'لوحة المفاتيح',
    en: 'the keyboard',
  },
  {
    pattern: /\bl['’][ée]cran\b/gi,
    ar: 'الشاشة',
    en: 'the screen',
  },
  {
    pattern: /\bl['’]ordinateur\b/gi,
    ar: 'الحاسوب',
    en: 'the computer',
  },
  {
    pattern: /\bla molette\b/gi,
    ar: 'العجلة',
    en: 'the scroll wheel',
  },
  {
    pattern: /\ble clic gauche\b/gi,
    ar: 'النقر بالزر الأيسر',
    en: 'the left click',
  },
  {
    pattern: /\ble clic droit\b/gi,
    ar: 'النقر بالزر الأيمن',
    en: 'the right click',
  },
  {
    pattern: /\ble bouton gauche\b/gi,
    ar: 'الزر الأيسر',
    en: 'the left button',
  },
  {
    pattern: /\ble bouton droit\b/gi,
    ar: 'الزر الأيمن',
    en: 'the right button',
  },
  {
    pattern: /\ble curseur\b/gi,
    ar: 'المؤشر',
    en: 'the cursor',
  },
];

export function translateDynamicText(text: string, lang: AppLang): string {
  const raw = text ?? '';
  if (!raw.trim() || lang === 'fr') return raw;

  const trimmedLower = raw.trim().toLowerCase();
  const exact = EXACT_PHRASE_MAP[trimmedLower];
  if (exact) {
    return exact[lang];
  }

  let output = raw;
  for (const rule of SENTENCE_REPLACEMENTS) {
    output = output.replace(rule.pattern, rule[lang]);
  }
  return output;
}

export function hasArabicChars(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text ?? '');
}

export function getTranslatedLessonTitle(lesson: Lesson, lang: AppLang): string {
  if (lang === 'ar' || lang === 'fr') return lesson.titre;
  return translateDynamicText(lesson.titre, lang);
}

export function getTranslatedLessonResume(lesson: Lesson, lang: AppLang): string {
  if (lang === 'ar' || lang === 'fr') return lesson.resume;
  return translateDynamicText(lesson.resume, lang);
}

export function getTranslatedQuestion(question: ExerciseQuestion, lang: AppLang): {
  question: string;
  choix: { raw: string; label: string }[];
  bonneReponseLabel: string;
  explication: string;
} {
  if (lang === 'ar' || lang === 'fr') {
    return {
      question: question.question,
      choix: question.choix.map((raw) => ({ raw, label: raw })),
      bonneReponseLabel: question.bonneReponse,
      explication: question.explication,
    };
  }
  return {
    question: translateDynamicText(question.question, lang),
    choix: question.choix.map((raw) => ({
      raw,
      label: translateDynamicText(raw, lang),
    })),
    bonneReponseLabel: translateDynamicText(question.bonneReponse, lang),
    explication: translateDynamicText(question.explication, lang),
  };
}
