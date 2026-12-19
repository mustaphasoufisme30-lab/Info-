import { useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  HardDrive,
  MemoryStick,
  Monitor,
  Power,
  Thermometer,
  Zap,
} from 'lucide-react';
import type { NiveauClasse } from '../types';
import {
  HARDWARE_PARTS,
  HARDWARE_SLOTS,
  evaluateHardwareSlotAttempt,
  getHardwareOrderHint,
  type HardwarePartId,
  type SlotAttemptEvaluation,
} from '../utils/game1Logic';
import { playSlotSuccessFx, playSparkErrorFx } from '../utils/game1Audio';

interface Game1HardwareBenchProps {
  level: NiveauClasse;
  muted: boolean;
  temperatureC: number;
  stability: number;
  installedParts: HardwarePartId[];
  onInstallPart: (partId: HardwarePartId, tempDelta: number, stabilityDelta: number) => void;
  onMistake: (evalRes: SlotAttemptEvaluation) => void;
  onProceedToNetwork: () => void;
}

const PART_ICONS: Record<HardwarePartId, typeof Cpu> = {
  cpu: Cpu,
  ram: MemoryStick,
  ssd: HardDrive,
  gpu: Monitor,
  psu: Power,
};

export function Game1HardwareBench({
  level,
  muted,
  temperatureC,
  stability,
  installedParts,
  onInstallPart,
  onMistake,
  onProceedToNetwork,
}: Game1HardwareBenchProps) {
  const [selectedPartId, setSelectedPartId] = useState<HardwarePartId | null>(null);
  const [draggedPartId, setDraggedPartId] = useState<HardwarePartId | null>(null);
  const [hoverSlotId, setHoverSlotId] = useState<HardwarePartId | null>(null);
  const [feedback, setFeedback] = useState<SlotAttemptEvaluation | null>(null);
  const [sparkSlotId, setSparkSlotId] = useState<HardwarePartId | null>(null);

  const allInstalled = installedParts.length === HARDWARE_PARTS.length;
  const totalWatts = HARDWARE_PARTS.filter((p) => installedParts.includes(p.id)).reduce(
    (sum, p) => sum + p.powerWatts,
    0
  );
  const psuReady = installedParts.includes('psu');

  const triggerSlotAttempt = (partId: HardwarePartId, slotId: HardwarePartId) => {
    const res = evaluateHardwareSlotAttempt({
      partId,
      slotId,
      installedParts,
      level,
    });
    setFeedback(res);

    if (res.ok) {
      playSlotSuccessFx(muted);
      setSelectedPartId(null);
      setDraggedPartId(null);
      onInstallPart(partId, res.tempDelta, res.stabilityDelta);
    } else if (res.spark) {
      playSparkErrorFx(muted);
      setSparkSlotId(slotId);
      onMistake(res);
      window.setTimeout(() => {
        setSparkSlotId((cur) => (cur === slotId ? null : cur));
      }, 650);
    }
  };

  const handleDragStart = (partId: HardwarePartId, e: DragEvent<HTMLButtonElement>) => {
    setDraggedPartId(partId);
    setSelectedPartId(partId);
    e.dataTransfer.setData('text/plain', partId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnSlot = (slotId: HardwarePartId, e: DragEvent<SVGGElement>) => {
    e.preventDefault();
    setHoverSlotId(null);
    const transferred = e.dataTransfer.getData('text/plain') as HardwarePartId;
    const partId = draggedPartId || transferred || selectedPartId;
    if (partId) {
      triggerSlotAttempt(partId, slotId);
    }
    setDraggedPartId(null);
  };

  const handleTapSlot = (slotId: HardwarePartId) => {
    if (!selectedPartId) {
      if (installedParts.includes(slotId)) {
        const part = HARDWARE_PARTS.find((p) => p.id === slotId);
        if (part) {
          setFeedback({
            ok: true,
            partId: slotId,
            slotId,
            spark: false,
            title: `${part.name} en place`,
            diagnostic: part.installFact,
            tempDelta: 0,
            stabilityDelta: 0,
          });
        }
      } else {
        setFeedback({
          ok: false,
          partId: slotId,
          slotId,
          spark: false,
          title: 'Choisis d’abord un composant',
          diagnostic: 'Sélectionne une pièce dans le plateau ci-dessous (ou glisse-la) puis touche un emplacement.',
          tempDelta: 0,
          stabilityDelta: 0,
        });
      }
      return;
    }
    triggerSlotAttempt(selectedPartId, slotId);
  };

  return (
    <div className="space-y-5" data-testid="game1-phase-hardware">
      {/* Phase intro & live telemetry strip (clean unboxed text) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#112A5C]">
            Phase A · Atelier d&apos;assemblage 2.5D
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">{getHardwareOrderHint(level)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-bold tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <Thermometer
              className={`w-4 h-4 ${temperatureC >= 70 ? 'text-rose-600' : 'text-sky-600'}`}
              aria-hidden="true"
            />
            <span className={temperatureC >= 70 ? 'text-rose-700' : ''}>{temperatureC} °C</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <Zap
              className={`w-4 h-4 ${psuReady ? 'text-emerald-600' : 'text-amber-500'}`}
              aria-hidden="true"
            />
            <span>
              {totalWatts} W {psuReady ? '(PSU OK)' : '(PSU requis)'}
            </span>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="text-[#112A5C]">
            {installedParts.length} / {HARDWARE_PARTS.length} installés
          </span>
        </div>
      </div>

      {/* 2.5D Isometric Motherboard Bench */}
      <div
        className={`relative rounded-3xl overflow-hidden border border-slate-200 bg-gradient-to-br from-[#0B2336] via-[#103047] to-[#0D3C45] p-3 sm:p-5 transition-transform duration-150 ${
          sparkSlotId ? 'translate-x-[3px]' : ''
        }`}
      >
        <svg
          viewBox="0 0 820 440"
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Carte mère isométrique 2.5D avec 5 emplacements matériels : CPU, RAM, SSD, GPU et PSU"
        >
          <defs>
            <linearGradient id="pcbTop" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#12514E" />
              <stop offset="55%" stopColor="#0E3F42" />
              <stop offset="100%" stopColor="#0B2E35" />
            </linearGradient>
            <linearGradient id="pcbSideL" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#09292A" />
              <stop offset="100%" stopColor="#05171A" />
            </linearGradient>
            <linearGradient id="pcbSideR" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0D393A" />
              <stop offset="100%" stopColor="#061D21" />
            </linearGradient>
            <linearGradient id="gpuBody" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6D28D9" />
              <stop offset="100%" stopColor="#3B0764" />
            </linearGradient>
            <linearGradient id="psuBody" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle isometric grid backdrop */}
          <g opacity="0.14" stroke="#7DD3FC" strokeWidth="1">
            <path d="M0 120 L820 380 M0 200 L680 440 M120 0 L820 220 M280 0 L820 170" />
            <path d="M0 320 L820 60 M140 440 L820 220 M0 240 L740 0 M0 160 L500 0" />
          </g>

          {/* 2.5D Shadow beneath motherboard */}
          <polygon points="90,248 410,60 730,248 410,432" fill="#020B12" opacity="0.55" />

          {/* Motherboard beveled thickness sides */}
          <polygon points="90,222 410,408 410,428 90,242" fill="url(#pcbSideL)" />
          <polygon points="410,408 730,222 730,242 410,428" fill="url(#pcbSideR)" />

          {/* Main PCB Isometric Top Face */}
          <polygon
            points="90,222 410,36 730,222 410,408"
            fill="url(#pcbTop)"
            stroke="#2DD4BF"
            strokeOpacity="0.45"
            strokeWidth="2"
          />

          {/* Decorative copper PCB traces */}
          <g fill="none" stroke={psuReady ? '#34D399' : '#2DD4BF'} strokeOpacity={psuReady ? 0.55 : 0.25} strokeWidth="2.2">
            <path d="M235,205 L340,185" />
            <path d="M425,185 L475,200" />
            <path d="M365,200 L330,235" />
            <path d="M390,205 L395,258" />
            <path d="M510,210 L585,250 L495,305" />
            <path d="M265,260 L300,280" />
          </g>

          {/* VRM heatsink decoration (top-left of PCB) */}
          <g opacity="0.9">
            <polygon points="275,132 340,94 366,110 301,148" fill="#334155" stroke="#64748B" strokeWidth="1" />
            <polygon points="275,132 301,148 301,164 275,148" fill="#1E293B" />
            <polygon points="301,148 366,110 366,126 301,164" fill="#475569" />
          </g>

          {/* CMOS Battery decoration */}
          <g transform="translate(565, 255)">
            <ellipse cx="0" cy="4" rx="18" ry="11" fill="#475569" />
            <ellipse cx="0" cy="0" rx="18" ry="11" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="1.5" />
            <text x="0" y="3" textAnchor="middle" fill="#1E293B" fontSize="8" fontWeight="700">
              CMOS
            </text>
          </g>

          {/* Interactive 5 isometric motherboard slots */}
          {HARDWARE_SLOTS.map((slot) => {
            const isInstalled = installedParts.includes(slot.id);
            const isHover = hoverSlotId === slot.id;
            const isSpark = sparkSlotId === slot.id;
            const part = HARDWARE_PARTS.find((p) => p.id === slot.id)!;
            const showTargetHint = Boolean(selectedPartId) && !isInstalled;

            return (
              <g
                key={slot.id}
                data-testid={`game1-slot-${slot.id}`}
                data-installed={isInstalled ? 'true' : 'false'}
                className="cursor-pointer"
                onClick={() => handleTapSlot(slot.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setHoverSlotId(slot.id);
                }}
                onDragLeave={() => setHoverSlotId((cur) => (cur === slot.id ? null : cur))}
                onDrop={(e) => handleDropOnSlot(slot.id, e)}
              >
                {/* Base Socket Polygon */}
                <polygon
                  points={slot.polygon}
                  fill={
                    isSpark
                      ? '#7F1D1D'
                      : isInstalled
                      ? '#064E3B'
                      : isHover
                      ? '#1D4ED8'
                      : '#0A252C'
                  }
                  fillOpacity={isInstalled ? 0.8 : 0.92}
                  stroke={
                    isSpark
                      ? '#EF4444'
                      : isInstalled
                      ? '#34D399'
                      : isHover
                      ? '#93C5FD'
                      : showTargetHint
                      ? '#FDE047'
                      : '#5EEAD4'
                  }
                  strokeWidth={isSpark || isHover ? 3 : 2}
                  strokeDasharray={isInstalled ? undefined : '6 4'}
                />

                {/* 2.5D Extruded Component Artwork when Installed */}
                {isInstalled && slot.id === 'cpu' && (
                  <g>
                    <polygon points="350,162 390,138 430,162 390,186" fill="#3B82F6" stroke="#BFDBFE" strokeWidth="1.5" />
                    <polygon points="350,162 390,186 390,200 350,176" fill="#1D4ED8" />
                    <polygon points="390,186 430,162 430,176 390,200" fill="#2563EB" />
                    <ellipse cx="390" cy="162" rx="18" ry="11" fill="#0F172A" stroke="#93C5FD" strokeWidth="1.2" />
                    <g transform="translate(390,162)">
                      <g className="animate-[spin_2.2s_linear_infinite]">
                        <line x1="-12" y1="0" x2="12" y2="0" stroke="#60A5FA" strokeWidth="2.5" strokeLinecap="round" />
                        <line x1="0" y1="-7" x2="0" y2="7" stroke="#60A5FA" strokeWidth="2.5" strokeLinecap="round" />
                      </g>
                    </g>
                  </g>
                )}

                {isInstalled && slot.id === 'ram' && (
                  <g>
                    <polygon points="452,190 508,156 520,163 464,197" fill="#10B981" stroke="#A7F3D0" strokeWidth="1" />
                    <polygon points="464,197 520,163 520,182 464,216" fill="#059669" />
                    <polygon points="476,204 532,170 544,177 488,211" fill="#10B981" stroke="#A7F3D0" strokeWidth="1" />
                    <polygon points="488,211 544,177 544,196 488,230" fill="#047857" />
                  </g>
                )}

                {isInstalled && slot.id === 'ssd' && (
                  <g>
                    <polygon points="282,244 354,200 378,215 306,259" fill="#0F766E" stroke="#5EEAD4" strokeWidth="1.5" />
                    <polygon points="282,244 306,259 306,267 282,252" fill="#115E59" />
                    <polygon points="306,259 378,215 378,223 306,267" fill="#14B8A6" />
                    <text x="330" y="233" textAnchor="middle" fill="#CCFBF1" fontSize="9" fontWeight="800">
                      NVMe M.2
                    </text>
                  </g>
                )}

                {isInstalled && slot.id === 'gpu' && (
                  <g>
                    <polygon points="315,288 462,200 504,225 357,313" fill="url(#gpuBody)" stroke="#C4B5FD" strokeWidth="1.5" />
                    <polygon points="315,288 357,313 357,334 315,309" fill="#4C1D95" />
                    <polygon points="357,313 504,225 504,246 357,334" fill="#5B21B6" />
                    <ellipse cx="385" cy="268" rx="14" ry="8" fill="#1E1B4B" stroke="#A78BFA" strokeWidth="1.5" />
                    <ellipse cx="436" cy="238" rx="14" ry="8" fill="#1E1B4B" stroke="#A78BFA" strokeWidth="1.5" />
                  </g>
                )}

                {isInstalled && slot.id === 'psu' && (
                  <g>
                    <polygon points="158,176 218,140 272,172 212,208" fill="url(#psuBody)" stroke="#FDE68A" strokeWidth="1.5" />
                    <polygon points="158,176 212,208 212,238 158,206" fill="#92400E" />
                    <polygon points="212,208 272,172 272,202 212,238" fill="#B45309" />
                    <text x="215" y="178" textAnchor="middle" fill="#FFFBEB" fontSize="10" fontWeight="800">
                      ATX OK
                    </text>
                  </g>
                )}

                {/* Electric Spark Burst on Wrong Slot Attempt */}
                {isSpark && (
                  <g transform={`translate(${slot.cx}, ${slot.cy})`} filter="url(#softGlow)" pointerEvents="none">
                    <path
                      d="M-38,-22 L-10,-8 L-28,24 L0,4 L24,30 L12,0 L42,-16 L10,-10 L2,-38 L-8,-12 Z"
                      fill="#FACC15"
                      stroke="#EF4444"
                      strokeWidth="2.5"
                    />
                    <circle cx="0" cy="0" r="10" fill="#FEF9C3" />
                  </g>
                )}
              </g>
            );
          })}

          {/* Top overlay layer for slot labels so neighboring socket borders never cover text */}
          <g pointerEvents="none">
            {HARDWARE_SLOTS.map((slot) => {
              const isInstalled = installedParts.includes(slot.id);
              const part = HARDWARE_PARTS.find((p) => p.id === slot.id)!;
              return (
                <g
                  key={`label-${slot.id}`}
                  transform={`translate(${slot.cx}, ${slot.cy + (isInstalled ? -36 : 4)})`}
                >
                  <rect
                    x="-62"
                    y="-12"
                    width="124"
                    height="24"
                    rx="7"
                    fill={isInstalled ? '#065F46' : '#0F172A'}
                    fillOpacity="0.94"
                    stroke={isInstalled ? '#34D399' : '#38BDF8'}
                    strokeOpacity="0.75"
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y="3.5"
                    textAnchor="middle"
                    fill={isInstalled ? '#D1FAE5' : '#F1F5F9'}
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    {isInstalled ? `${part.shortName} ✓` : slot.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Diagnostic tooltip / feedback bar */}
      {feedback && (
        <div
          role="status"
          data-testid="game1-hardware-feedback"
          className={`rounded-2xl border px-4 py-3.5 flex items-start gap-3 text-sm ${
            feedback.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : feedback.spark
              ? 'bg-rose-50 border-rose-200 text-rose-950'
              : 'bg-sky-50 border-sky-200 text-sky-950'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                feedback.spark ? 'text-rose-600' : 'text-sky-600'
              }`}
              aria-hidden="true"
            />
          )}
          <div className="min-w-0 space-y-0.5">
            <p className="font-extrabold">{feedback.title}</p>
            <p className="text-xs sm:text-sm leading-relaxed opacity-90">{feedback.diagnostic}</p>
          </div>
        </div>
      )}

      {/* Anti-static Parts Tray (Drag-and-Drop OR Tap-to-Slot) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs sm:text-sm font-bold text-[#112A5C]">
            Plateau des composants · glisse ou touche une pièce
          </p>
          {selectedPartId && (
            <button
              type="button"
              onClick={() => setSelectedPartId(null)}
              className="text-xs font-bold text-slate-600 hover:text-slate-900 underline"
            >
              Annuler la sélection
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {HARDWARE_PARTS.map((part) => {
            const Icon = PART_ICONS[part.id];
            const isInstalled = installedParts.includes(part.id);
            const isSelected = selectedPartId === part.id;
            return (
              <button
                key={part.id}
                type="button"
                draggable={!isInstalled}
                disabled={isInstalled}
                data-testid={`game1-part-${part.id}`}
                aria-pressed={isSelected}
                onDragStart={(e) => handleDragStart(part.id, e)}
                onDragEnd={() => setDraggedPartId(null)}
                onClick={() => setSelectedPartId((cur) => (cur === part.id ? null : part.id))}
                className={`text-start rounded-2xl border p-3.5 transition-all duration-150 flex flex-col gap-2 min-h-[104px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isInstalled
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 opacity-75 cursor-default'
                    : isSelected
                    ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-400/40 -translate-y-0.5 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-xs cursor-grab active:cursor-grabbing'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="w-8 h-8 rounded-xl text-white flex items-center justify-center shrink-0"
                    style={{ backgroundColor: isInstalled ? '#10B981' : part.accentColor }}
                  >
                    {isInstalled ? (
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                    {isInstalled ? 'OK' : part.shortName}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900 leading-tight">
                    {part.name}
                  </p>
                  <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                    {part.specByLevel[level]}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Advance to Phase B CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
        <p className="text-xs text-slate-600">
          Stabilité système : <strong className="tabular-nums">{stability}%</strong> ·{' '}
          {allInstalled
            ? 'Tous les composants sont assemblés ! Prêt pour le réseau.'
            : `Installe encore ${HARDWARE_PARTS.length - installedParts.length} composant(s).`}
        </p>
        <button
          type="button"
          disabled={!allInstalled}
          data-testid="game1-go-phase-b"
          onClick={onProceedToNetwork}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-extrabold transition-all whitespace-nowrap ${
            allInstalled
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span>Passer à la Phase B : Réseau &amp; OS</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
