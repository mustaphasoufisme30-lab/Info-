import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS, type AppLang } from '../utils/i18n';

interface LanguageSwitcherProps {
  compact?: boolean;
  variant?: 'default' | 'mockup';
}

const MOCKUP_ORDER: AppLang[] = ['fr', 'en', 'ar'];

export function LanguageSwitcher({
  compact = false,
  variant = 'default',
}: LanguageSwitcherProps) {
  const { lang, setLang } = useLanguage();

  if (variant === 'mockup') {
    const orderedOptions = MOCKUP_ORDER.map((code) =>
      LANGUAGE_OPTIONS.find((opt) => opt.code === code)
    ).filter((opt): opt is (typeof LANGUAGE_OPTIONS)[number] => Boolean(opt));

    return (
      <div
        dir="ltr"
        role="group"
        aria-label="Sélecteur de langue / Language / اللغة"
        data-testid="language-switcher"
        className="inline-flex items-center gap-0.5 sm:gap-1.5 rounded-full border border-slate-200/90 bg-slate-50/95 p-0.5 sm:p-1 shrink-0"
      >
        {orderedOptions.map((opt) => {
          const active = lang === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              aria-pressed={active}
              aria-label={`${opt.label} - ${opt.nativeName}`}
              data-lang={opt.code}
              onClick={() => setLang(opt.code)}
              className={`inline-flex items-center justify-center gap-0.5 sm:gap-1.5 rounded-full font-extrabold text-[10.5px] sm:text-[13px] px-1.5 sm:px-3.5 py-1 sm:py-1.5 min-h-[32px] sm:min-h-[36px] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                active
                  ? 'bg-[#0B73E6] text-white shadow-[0_4px_12px_rgba(11,115,230,0.3)]'
                  : 'bg-white text-slate-800 border border-slate-200/90 hover:border-blue-300 hover:text-blue-700'
              }`}
            >
              <span aria-hidden="true" className="text-[11px] sm:text-base leading-none">
                {opt.flag}
              </span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      dir="ltr"
      role="group"
      aria-label="Sélecteur de langue / Language / اللغة"
      data-testid="language-switcher"
      className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 shrink-0"
    >
      {LANGUAGE_OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            aria-pressed={active}
            aria-label={`${opt.label} - ${opt.nativeName}`}
            data-lang={opt.code}
            onClick={() => setLang(opt.code)}
            className={`inline-flex items-center gap-1 rounded-lg font-bold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              compact
                ? 'px-1.5 py-1 text-[11px]'
                : 'px-2 py-1 text-[11px] sm:text-xs'
            } ${
              active
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-950 hover:bg-white/80'
            }`}
          >
            <span
              aria-hidden="true"
              className={`leading-none ${compact ? 'hidden sm:inline' : 'inline'}`}
            >
              {opt.flag}
            </span>
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
