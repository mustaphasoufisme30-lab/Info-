import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  HelpCircle,
  Mail,
  MessageCircle,
  School as SchoolIcon,
  Send,
  Terminal,
  User,
} from 'lucide-react';
import type { FormationTrack, School, Student } from '../types';
import { useLanguage } from '../context/LanguageContext';
import {
  buildContactWhatsAppUrl,
  buildDirectTeacherWhatsAppUrl,
  formatProfWhatsAppDisplay,
  generateContactReferenceId,
  loadContactHistory,
  saveContactSubmission,
  validateContactForm,
  type ContactRole,
  type ContactSubmissionRecord,
  type ContactValidationErrors,
} from '../utils/contactLogic';
import { getFormationPath } from '../utils/formationLogic';

interface ContactViewProps {
  student?: Student | null;
  school?: School | null;
  onOpenFormation: (track: FormationTrack) => void;
  onBackHome: () => void;
}

export function ContactView({
  student = null,
  school = null,
  onOpenFormation,
  onBackHome,
}: ContactViewProps) {
  const { lang, t } = useLanguage();

  const schoolName = school?.nomEcole?.trim() || t.landingFooterSchoolFallback;

  const [name, setName] = useState(() =>
    student ? `${student.prenom} ${student.nom}`.replace(/\s+/g, ' ').trim() : ''
  );
  const [contactInfo, setContactInfo] = useState('');
  const [role, setRole] = useState<ContactRole>(() => (student ? 'student' : 'visitor'));
  const [classLevel, setClassLevel] = useState<string>(() => student?.classe ?? '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<ContactValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmission, setLastSubmission] = useState<ContactSubmissionRecord | null>(null);
  const [history, setHistory] = useState<ContactSubmissionRecord[]>(() => loadContactHistory());
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  const roleOptions: { id: ContactRole; label: string }[] = [
    { id: 'student', label: t.contactRoleStudent },
    { id: 'parent', label: t.contactRoleParent },
    { id: 'teacher', label: t.contactRoleTeacher },
    { id: 'visitor', label: t.contactRoleVisitor },
  ];

  const faqItems = [
    { q: t.contactFaq1Q, a: t.contactFaq1A },
    { q: t.contactFaq2Q, a: t.contactFaq2A },
    { q: t.contactFaq3Q, a: t.contactFaq3A },
  ];

  const formationLinks: {
    id: FormationTrack;
    label: string;
    iconBg: string;
    Icon: typeof FileText;
  }[] = [
    { id: 'word', label: t.navFormationWord, iconBg: 'bg-[#185ABD]', Icon: FileText },
    { id: 'excel', label: t.navFormationExcel, iconBg: 'bg-[#107C41]', Icon: FileSpreadsheet },
    { id: 'web', label: t.navFormationWeb, iconBg: 'bg-[#1E3A8A]', Icon: Globe },
    {
      id: 'python',
      label: t.navFormationPython,
      iconBg: 'bg-gradient-to-br from-[#306998] to-[#1E3A8A] text-[#FFD43B]',
      Icon: Terminal,
    },
  ];

  const directWhatsAppUrl = buildDirectTeacherWhatsAppUrl(lang, schoolName);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const check = validateContactForm(
      { name, contactInfo, role, classLevel, subject, message },
      lang
    );

    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      let referenceId = generateContactReferenceId();
      let createdAt = new Date().toISOString();
      let whatsappUrl = buildContactWhatsAppUrl(check.sanitized, schoolName);

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...check.sanitized,
            lang,
            schoolName,
          }),
        });
        const data = (await res.json().catch(() => null)) as
          | {
              ok?: boolean;
              referenceId?: string;
              receivedAt?: string;
              whatsappUrl?: string;
              error?: string;
              errors?: ContactValidationErrors;
            }
          | null;

        if (!res.ok) {
          if (data?.errors) {
            setErrors(data.errors);
          }
          setSubmitError(data?.error || 'Impossible de valider la demande.');
          setSubmitting(false);
          return;
        }

        if (data?.referenceId) referenceId = data.referenceId;
        if (data?.receivedAt) createdAt = data.receivedAt;
        if (data?.whatsappUrl) whatsappUrl = data.whatsappUrl;
      } catch {
        // Fallback smoothly to client-generated reference + direct WhatsApp link if offline
      }

      const record: ContactSubmissionRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        referenceId,
        name: check.sanitized.name,
        role: check.sanitized.role,
        subject: check.sanitized.subject,
        message: check.sanitized.message,
        createdAt,
        whatsappUrl,
      };

      const nextHistory = saveContactSubmission(record);
      setHistory(nextHistory);
      setLastSubmission(record);
      setSubject('');
      setMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSuccess = () => {
    setLastSubmission(null);
    setSubmitError(null);
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-card-enter">
      {/* Breadcrumb + Back link */}
      <nav
        aria-label="Fil d'Ariane"
        className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
      >
        <ol className="flex items-center gap-2 text-slate-500 font-semibold">
          <li>
            <a
              href="/"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onBackHome();
                }
              }}
              className="hover:text-[#0B73E6] hover:underline transition-colors"
            >
              {t.navAccueil}
            </a>
          </li>
          <li aria-hidden="true" className="text-slate-300">
            /
          </li>
          <li aria-current="page" className="text-[#113577] font-bold">
            {t.navContact}
          </li>
        </ol>

        <a
          href="/"
          data-testid="contact-back-home"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onBackHome();
            }
          }}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-blue-100 text-xs sm:text-sm font-bold text-[#113577] hover:text-[#0B73E6] hover:border-blue-300 transition-colors inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
          <span>{t.contactBackHomeBtn}</span>
        </a>
      </nav>

      {/* Hero Header Banner */}
      <section
        aria-labelledby="contact-page-heading"
        className="relative overflow-hidden rounded-[26px] sm:rounded-[30px] bg-gradient-to-r from-[#0173EC] via-[#138DF9] to-[#2BB0FF] shadow-[0_18px_40px_rgba(11,115,230,0.22)] p-6 sm:p-9 text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -end-16 w-64 h-64 rounded-full bg-white/15 blur-2xl"
        />
        <div className="relative z-10 max-w-3xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-sky-100 mb-2">
            {t.contactBadge}
          </p>
          <h1
            id="contact-page-heading"
            className="font-display text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight"
          >
            {t.contactPageTitle}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-white/95 font-medium leading-relaxed">
            {t.contactPageSubtitle}
          </p>
        </div>
      </section>

      {/* Main 2-Column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Left Column: Interactive Contact Form + Local Sent History */}
        <div className="lg:col-span-7 space-y-5">
          <section
            aria-labelledby="contact-form-heading"
            className="bg-white rounded-[24px] border border-blue-100/90 shadow-[0_10px_30px_rgba(15,44,103,0.06)] p-5 sm:p-7"
          >
            <div className="flex items-start gap-3 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 text-[#0B73E6] flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="contact-form-heading"
                  className="font-display text-xl sm:text-2xl font-extrabold text-[#112A5C]"
                >
                  {t.contactFormTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t.contactFormSubtitle}</p>
              </div>
            </div>

            {lastSubmission ? (
              <div
                role="status"
                data-testid="contact-success-panel"
                className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base sm:text-lg font-extrabold text-emerald-950">
                      {t.contactSuccessTitle}
                    </h3>
                    <p className="text-xs sm:text-sm text-emerald-900 mt-1 leading-relaxed">
                      {t.contactSuccessBody}
                    </p>
                    <p className="mt-2 text-xs font-bold text-emerald-800">
                      {t.contactSuccessRefLabel}{' '}
                      <span className="font-mono tabular-nums">{lastSubmission.referenceId}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={lastSubmission.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="contact-success-whatsapp-link"
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0D8A65] hover:bg-[#0A7555] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.contactSuccessWhatsAppCta}</span>
                    <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    data-testid="contact-new-message-btn"
                    onClick={handleResetSuccess}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors"
                  >
                    {t.contactNewMessageBtn}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-800"
                  >
                    {submitError}
                  </div>
                )}

                {/* Role Selector */}
                <div>
                  <span className="block text-xs sm:text-sm font-bold text-slate-700 mb-2">
                    {t.contactRoleLabel}
                  </span>
                  <div
                    role="radiogroup"
                    aria-label={t.contactRoleLabel}
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                  >
                    {roleOptions.map((opt) => {
                      const active = role === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={`contact-role-${opt.id}`}
                          onClick={() => setRole(opt.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-colors text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                            active
                              ? 'border-[#0B73E6] bg-blue-50 text-[#0B73E6]'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Name + Email/Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="contact-name-input"
                      className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5"
                    >
                      {t.contactNameLabel}
                    </label>
                    <input
                      id="contact-name-input"
                      data-testid="contact-name-input"
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                      }}
                      placeholder={t.contactNamePlaceholder}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? 'contact-name-error' : undefined}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        errors.name ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                      }`}
                    />
                    {errors.name && (
                      <p
                        id="contact-name-error"
                        role="alert"
                        className="mt-1 text-xs font-semibold text-rose-600"
                      >
                        {errors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-info-input"
                      className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5"
                    >
                      {t.contactInfoLabel}
                    </label>
                    <input
                      id="contact-info-input"
                      data-testid="contact-info-input"
                      type="text"
                      value={contactInfo}
                      onChange={(e) => {
                        setContactInfo(e.target.value);
                        if (errors.contactInfo) {
                          setErrors((prev) => ({ ...prev, contactInfo: undefined }));
                        }
                      }}
                      placeholder={t.contactInfoPlaceholder}
                      aria-invalid={Boolean(errors.contactInfo)}
                      aria-describedby={errors.contactInfo ? 'contact-info-error' : undefined}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        errors.contactInfo ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                      }`}
                    />
                    {errors.contactInfo && (
                      <p
                        id="contact-info-error"
                        role="alert"
                        className="mt-1 text-xs font-semibold text-rose-600"
                      >
                        {errors.contactInfo}
                      </p>
                    )}
                  </div>
                </div>

                {/* Grade level + Subject */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div>
                    <label
                      htmlFor="contact-class-select"
                      className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5"
                    >
                      {t.contactClassLabel}
                    </label>
                    <select
                      id="contact-class-select"
                      data-testid="contact-class-select"
                      value={classLevel}
                      onChange={(e) => setClassLevel(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">{t.contactClassOptional}</option>
                      <option value="1APIC">1APIC</option>
                      <option value="2APIC">2APIC</option>
                      <option value="3APIC">3APIC</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="contact-subject-input"
                      className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5"
                    >
                      {t.contactSubjectLabel}
                    </label>
                    <input
                      id="contact-subject-input"
                      data-testid="contact-subject-input"
                      type="text"
                      value={subject}
                      onChange={(e) => {
                        setSubject(e.target.value);
                        if (errors.subject) setErrors((prev) => ({ ...prev, subject: undefined }));
                      }}
                      placeholder={t.contactSubjectPlaceholder}
                      aria-invalid={Boolean(errors.subject)}
                      aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        errors.subject ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                      }`}
                    />
                    {errors.subject && (
                      <p
                        id="contact-subject-error"
                        role="alert"
                        className="mt-1 text-xs font-semibold text-rose-600"
                      >
                        {errors.subject}
                      </p>
                    )}
                  </div>
                </div>

                {/* Message */}
                <div>
                  <label
                    htmlFor="contact-message-input"
                    className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5"
                  >
                    {t.contactMessageLabel}
                  </label>
                  <textarea
                    id="contact-message-input"
                    data-testid="contact-message-input"
                    rows={4}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                    }}
                    placeholder={t.contactMessagePlaceholder}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? 'contact-message-error' : undefined}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y min-h-[112px] ${
                      errors.message ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {errors.message && (
                    <p
                      id="contact-message-error"
                      role="alert"
                      className="mt-1 text-xs font-semibold text-rose-600"
                    >
                      {errors.message}
                    </p>
                  )}
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    data-testid="contact-submit-btn"
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#0A84FA] to-[#005DD6] hover:from-[#0674E3] hover:to-[#004EB8] disabled:opacity-60 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-[0_8px_18px_rgba(0,93,214,0.22)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{submitting ? t.contactSubmittingBtn : t.contactSubmitBtn}</span>
                  </button>

                  <a
                    href={directWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] px-4 py-3 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-900 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>{t.contactWhatsAppFormBtn}</span>
                  </a>
                </div>
              </form>
            )}
          </section>

          {/* Local submission history (persisted across reloads) */}
          {history.length > 0 && (
            <section
              aria-labelledby="contact-history-heading"
              data-testid="contact-history-section"
              className="bg-white rounded-[24px] border border-blue-100/80 shadow-[0_6px_22px_rgba(15,44,103,0.04)] p-5 sm:p-6 space-y-3"
            >
              <h2
                id="contact-history-heading"
                className="font-display text-base sm:text-lg font-extrabold text-[#112A5C]"
              >
                {t.contactHistoryTitle}
              </h2>
              <ul className="divide-y divide-slate-100">
                {history.slice(0, 4).map((item) => (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{item.subject}</p>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{item.message}</p>
                      <p className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                        {item.referenceId}
                      </p>
                    </div>
                    <a
                      href={item.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-lg border border-emerald-200 text-xs font-bold text-emerald-800 hover:bg-emerald-50 inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Right Column: Direct Channels + FAQ + Public Formations */}
        <div className="lg:col-span-5 space-y-5">
          {/* Direct Teacher & School Info Card */}
          <section
            aria-labelledby="contact-direct-heading"
            className="bg-white rounded-[24px] border border-blue-100/90 shadow-[0_10px_30px_rgba(15,44,103,0.06)] p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2
                id="contact-direct-heading"
                className="font-display text-lg sm:text-xl font-extrabold text-[#112A5C]"
              >
                {t.contactDirectCardTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t.contactDirectCardSub}</p>
            </div>

            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-3 first:pt-0 flex items-start gap-3">
                <User className="w-4 h-4 text-[#0B73E6] shrink-0 mt-1" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-semibold text-slate-500">
                    {t.contactProfRoleLabel}
                  </dt>
                  <dd className="font-extrabold text-slate-900 mt-0.5">Prof. MAHFOUD Mustapha</dd>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <SchoolIcon className="w-4 h-4 text-[#0B73E6] shrink-0 mt-1" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-semibold text-slate-500">{t.contactSchoolLabel}</dt>
                  <dd className="font-bold text-slate-900 mt-0.5">{schoolName}</dd>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <GraduationCap
                  className="w-4 h-4 text-[#0B73E6] shrink-0 mt-1"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-xs font-semibold text-slate-500">{t.contactLevelsLabel}</dt>
                  <dd className="font-bold text-slate-900 mt-0.5 tabular-nums">
                    1APIC · 2APIC · 3APIC
                  </dd>
                </div>
              </div>

              <div className="py-3 last:pb-0 flex items-start gap-3">
                <MessageCircle
                  className="w-4 h-4 text-emerald-600 shrink-0 mt-1"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-xs font-semibold text-slate-500">WhatsApp</dt>
                  <dd className="font-bold text-slate-900 mt-0.5 tabular-nums" dir="ltr">
                    {formatProfWhatsAppDisplay()}
                  </dd>
                </div>
              </div>
            </dl>

            <a
              href={directWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="contact-direct-whatsapp"
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D8A65] hover:bg-[#0A7555] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.contactDirectWhatsAppBtn}</span>
            </a>
          </section>

          {/* Quick FAQ Accordion */}
          <section
            aria-labelledby="contact-faq-heading"
            className="bg-white rounded-[24px] border border-blue-100/90 shadow-[0_10px_30px_rgba(15,44,103,0.06)] p-5 sm:p-6 space-y-3"
          >
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#0B73E6] shrink-0" aria-hidden="true" />
              <h2
                id="contact-faq-heading"
                className="font-display text-lg font-extrabold text-[#112A5C]"
              >
                {t.contactQuickFaqTitle}
              </h2>
            </div>

            <div className="divide-y divide-slate-100">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="py-2.5 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      className="w-full min-h-[44px] py-1.5 text-start flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-slate-900 hover:text-[#0B73E6] transition-colors"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-1 pb-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Public Courses Quick Links */}
          <section
            aria-labelledby="contact-formations-heading"
            className="bg-white rounded-[24px] border border-blue-100/90 shadow-[0_10px_30px_rgba(15,44,103,0.06)] p-5 sm:p-6 space-y-3"
          >
            <h2
              id="contact-formations-heading"
              className="font-display text-base sm:text-lg font-extrabold text-[#112A5C]"
            >
              {t.contactFormationsTitle}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {formationLinks.map((item) => {
                const Icon = item.Icon;
                return (
                  <a
                    key={item.id}
                    href={getFormationPath(item.id)}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        onOpenFormation(item.id);
                      }
                    }}
                    className="min-h-[44px] p-2.5 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/50 transition-colors flex items-center justify-between gap-3 group"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 ${item.iconBg}`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-slate-800 group-hover:text-[#0B73E6] truncate">
                        {item.label}
                      </span>
                    </span>
                    <ArrowRight
                      className="w-4 h-4 text-slate-400 group-hover:text-[#0B73E6] shrink-0 rtl:rotate-180"
                      aria-hidden="true"
                    />
                  </a>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
