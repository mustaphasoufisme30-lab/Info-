import type { LessonIllustrationTopic } from '../utils/robotixLogic';

interface LessonIllustrationProps {
  topic: LessonIllustrationTopic;
  className?: string;
}

export function LessonIllustration({ topic, className = '' }: LessonIllustrationProps) {
  return (
    <div
      aria-hidden="true"
      className={`relative flex items-center justify-center rounded-2xl bg-gradient-to-br from-[#EAF3FF] via-[#F4F8FF] to-[#DFECFF] border border-blue-100/80 p-3 overflow-hidden select-none ${className}`}
    >
      {/* Ambient soft decorative bubbles */}
      <span className="absolute -top-3 -start-3 w-14 h-14 rounded-full bg-blue-300/20 blur-[1px]" />
      <span className="absolute -bottom-4 -end-3 w-16 h-16 rounded-full bg-sky-300/25 blur-[1px]" />

      {topic === 'formatting' && (
        <svg viewBox="0 0 140 140" className="w-full h-full max-w-[116px] max-h-[116px] relative z-10 drop-shadow-sm">
          {/* Background paper shadow */}
          <rect x="26" y="16" width="74" height="94" rx="12" transform="rotate(-6 63 63)" fill="#93C5FD" opacity="0.45" />
          {/* Main white document */}
          <rect x="30" y="18" width="76" height="94" rx="12" fill="#FFFFFF" stroke="#DBEAFE" strokeWidth="2.5" />
          {/* Top accent header inside page */}
          <rect x="42" y="28" width="52" height="32" rx="8" fill="#EFF6FF" />
          <text
            x="68"
            y="52"
            textAnchor="middle"
            fill="#1D4ED8"
            fontSize="24"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            Aa
          </text>
          {/* Text formatting lines */}
          <rect x="42" y="68" width="48" height="6" rx="3" fill="#60A5FA" />
          <rect x="42" y="79" width="38" height="6" rx="3" fill="#CBD5E1" />
          <rect x="42" y="90" width="44" height="6" rx="3" fill="#CBD5E1" />

          {/* Diagonal paintbrush */}
          <g transform="translate(86, 36) rotate(32)">
            <rect x="4" y="0" width="9" height="38" rx="4.5" fill="#F97316" />
            <rect x="3" y="34" width="11" height="7" rx="2" fill="#E2E8F0" />
            <path d="M3 41 C3 48, 8 54, 10 56 C12 52, 14 47, 14 41 Z" fill="#2563EB" />
          </g>

          {/* Yellow painter palette */}
          <g transform="translate(76, 86)">
            <path
              d="M24 2 C10 2 0 11 0 22 C0 31 8 38 18 38 C23 38 25 35 24 31 C23 28 25 26 29 26 C37 26 44 21 44 13 C44 6 35 2 24 2 Z"
              fill="#FDE047"
              stroke="#F59E0B"
              strokeWidth="2"
            />
            <circle cx="11" cy="14" r="3.5" fill="#EF4444" />
            <circle cx="21" cy="10" r="3.5" fill="#2563EB" />
            <circle cx="32" cy="13" r="3.5" fill="#10B981" />
            <circle cx="13" cy="25" r="3.5" fill="#8B5CF6" />
            <circle cx="33" cy="21" r="2.6" fill="#FFFFFF" />
          </g>

          {/* Sparkles */}
          <circle cx="20" cy="30" r="3.5" fill="#60A5FA" opacity="0.6" />
          <circle cx="116" cy="24" r="2.5" fill="#38BDF8" opacity="0.8" />
        </svg>
      )}

      {topic === 'hardware' && (
        <svg viewBox="0 0 140 140" className="w-full h-full max-w-[116px] max-h-[116px] relative z-10 drop-shadow-sm">
          {/* Monitor */}
          <rect x="20" y="20" width="84" height="58" rx="10" fill="#1E3A8A" />
          <rect x="26" y="26" width="72" height="44" rx="6" fill="url(#hwScreen)" />
          <defs>
            <linearGradient id="hwScreen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
          </defs>
          {/* Screen UI shapes */}
          <rect x="34" y="34" width="30" height="8" rx="4" fill="#FFFFFF" opacity="0.9" />
          <rect x="34" y="47" width="48" height="5" rx="2.5" fill="#DBEAFE" opacity="0.8" />
          <rect x="34" y="56" width="36" height="5" rx="2.5" fill="#DBEAFE" opacity="0.65" />
          {/* Stand */}
          <rect x="54" y="78" width="16" height="12" rx="2" fill="#94A3B8" />
          <rect x="42" y="88" width="40" height="7" rx="3.5" fill="#64748B" />
          {/* Keyboard */}
          <rect x="18" y="101" width="76" height="20" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="25" y="106" width="10" height="4" rx="1.5" fill="#93C5FD" />
          <rect x="38" y="106" width="10" height="4" rx="1.5" fill="#93C5FD" />
          <rect x="51" y="106" width="10" height="4" rx="1.5" fill="#93C5FD" />
          <rect x="64" y="106" width="22" height="4" rx="1.5" fill="#60A5FA" />
          <rect x="32" y="113" width="42" height="4" rx="2" fill="#CBD5E1" />
          {/* Mouse */}
          <rect x="102" y="92" width="22" height="30" rx="11" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2.5" />
          <line x1="113" y1="92" x2="113" y2="105" stroke="#93C5FD" strokeWidth="2" />
          <rect x="111" y="97" width="4" height="7" rx="2" fill="#F97316" />
        </svg>
      )}

      {topic === 'spreadsheet' && (
        <svg viewBox="0 0 140 140" className="w-full h-full max-w-[116px] max-h-[116px] relative z-10 drop-shadow-sm">
          <rect x="20" y="22" width="88" height="90" rx="12" fill="#FFFFFF" stroke="#D1FAE5" strokeWidth="2.5" />
          <rect x="20" y="22" width="88" height="22" rx="12" fill="#10B981" />
          <rect x="20" y="34" width="88" height="10" fill="#10B981" />
          <text x="34" y="37" fill="#FFFFFF" fontSize="11" fontWeight="800" fontFamily="monospace">
            fx =SUM()
          </text>
          {/* Grid rows */}
          <rect x="28" y="52" width="22" height="12" rx="3" fill="#ECFDF5" stroke="#A7F3D0" strokeWidth="1.2" />
          <rect x="53" y="52" width="22" height="12" rx="3" fill="#ECFDF5" stroke="#A7F3D0" strokeWidth="1.2" />
          <rect x="78" y="52" width="22" height="12" rx="3" fill="#D1FAE5" stroke="#6EE7B7" strokeWidth="1.2" />
          <rect x="28" y="68" width="22" height="12" rx="3" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.2" />
          <rect x="53" y="68" width="22" height="12" rx="3" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.2" />
          <rect x="78" y="68" width="22" height="12" rx="3" fill="#DBEAFE" stroke="#93C5FD" strokeWidth="1.2" />
          <rect x="28" y="84" width="22" height="12" rx="3" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.2" />
          <rect x="53" y="84" width="22" height="12" rx="3" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.2" />
          <rect x="78" y="84" width="22" height="12" rx="3" fill="#FEF3C7" stroke="#FCD34D" strokeWidth="1.2" />
          {/* Floating mini chart badge */}
          <rect x="84" y="82" width="40" height="38" rx="10" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="2" />
          <rect x="92" y="102" width="6" height="11" rx="2" fill="#3B82F6" />
          <rect x="101" y="95" width="6" height="18" rx="2" fill="#10B981" />
          <rect x="110" y="89" width="6" height="24" rx="2" fill="#F59E0B" />
        </svg>
      )}

      {topic === 'algorithm' && (
        <svg viewBox="0 0 140 140" className="w-full h-full max-w-[116px] max-h-[116px] relative z-10 drop-shadow-sm">
          {/* Block 1 */}
          <rect x="22" y="20" width="76" height="24" rx="8" fill="#2563EB" />
          <circle cx="35" cy="32" r="4" fill="#93C5FD" />
          <rect x="44" y="29" width="40" height="6" rx="3" fill="#FFFFFF" />
          {/* Block 2 */}
          <rect x="34" y="52" width="84" height="24" rx="8" fill="#F59E0B" />
          <circle cx="47" cy="64" r="4" fill="#FEF08A" />
          <rect x="56" y="61" width="46" height="6" rx="3" fill="#FFFFFF" />
          {/* Block 3 */}
          <rect x="26" y="84" width="78" height="24" rx="8" fill="#10B981" />
          <circle cx="39" cy="96" r="4" fill="#A7F3D0" />
          <rect x="48" y="93" width="42" height="6" rx="3" fill="#FFFFFF" />
          {/* Connector dot */}
          <circle cx="106" cy="108" r="14" fill="#8B5CF6" />
          <path d="M101 108 L105 112 L113 103" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      )}

      {topic === 'internet' && (
        <svg viewBox="0 0 140 140" className="w-full h-full max-w-[116px] max-h-[116px] relative z-10 drop-shadow-sm">
          <circle cx="68" cy="68" r="42" fill="#2563EB" />
          <ellipse cx="68" cy="68" rx="20" ry="42" fill="none" stroke="#93C5FD" strokeWidth="2.5" />
          <line x1="26" y1="68" x2="110" y2="68" stroke="#93C5FD" strokeWidth="2.5" />
          <path d="M34 47 Q68 56 102 47" fill="none" stroke="#93C5FD" strokeWidth="2" />
          <path d="M34 89 Q68 80 102 89" fill="none" stroke="#93C5FD" strokeWidth="2" />
          {/* Connected node pills */}
          <circle cx="24" cy="36" r="9" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="114" cy="40" r="9" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.5" />
          {/* Shield checkmark */}
          <path
            d="M104 76 L122 83 V98 C122 108 114 115 104 119 C94 115 86 108 86 98 V83 Z"
            fill="#10B981"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
          <path d="M97 98 L102 103 L112 92" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      )}

      {topic === 'presentation' && (
        <svg viewBox="0 0 140 140" className="w-full h-full max-w-[116px] max-h-[116px] relative z-10 drop-shadow-sm">
          <rect x="20" y="24" width="96" height="68" rx="12" fill="#FFFFFF" stroke="#FED7AA" strokeWidth="2.5" />
          <rect x="20" y="24" width="96" height="16" rx="12" fill="#F97316" />
          <rect x="20" y="34" width="96" height="6" fill="#F97316" />
          <rect x="32" y="50" width="38" height="7" rx="3.5" fill="#1E3A8A" />
          <rect x="32" y="62" width="30" height="5" rx="2.5" fill="#CBD5E1" />
          <rect x="32" y="71" width="34" height="5" rx="2.5" fill="#CBD5E1" />
          <circle cx="92" cy="64" r="15" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="2.5" />
          <polygon points="88,57 100,64 88,71" fill="#2563EB" />
          <line x1="68" y1="92" x2="68" y2="112" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
          <line x1="46" y1="114" x2="90" y2="114" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )}

      {topic === 'general' && (
        <svg viewBox="0 0 140 140" className="w-full h-full max-w-[116px] max-h-[116px] relative z-10 drop-shadow-sm">
          {/* Open illustrated book */}
          <path d="M22 40 Q46 32 70 42 L70 106 Q46 96 22 104 Z" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2.5" />
          <path d="M118 40 Q94 32 70 42 L70 106 Q94 96 118 104 Z" fill="#F8FAFC" stroke="#93C5FD" strokeWidth="2.5" />
          <rect x="32" y="55" width="26" height="5" rx="2.5" fill="#2563EB" />
          <rect x="32" y="66" width="24" height="5" rx="2.5" fill="#CBD5E1" />
          <rect x="32" y="77" width="20" height="5" rx="2.5" fill="#CBD5E1" />
          <rect x="82" y="55" width="26" height="5" rx="2.5" fill="#10B981" />
          <rect x="82" y="66" width="22" height="5" rx="2.5" fill="#CBD5E1" />
          <rect x="82" y="77" width="24" height="5" rx="2.5" fill="#CBD5E1" />
          {/* Floating badge */}
          <circle cx="96" cy="30" r="14" fill="#FDE047" stroke="#F59E0B" strokeWidth="2" />
          <text x="96" y="35" textAnchor="middle" fill="#92400E" fontSize="13" fontWeight="800" fontFamily="monospace">
            &lt;/&gt;
          </text>
        </svg>
      )}
    </div>
  );
}
