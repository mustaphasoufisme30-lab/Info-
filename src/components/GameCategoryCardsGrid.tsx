import { Lock, Play, Star } from 'lucide-react';
import type { GameCategoryId } from '../utils/gamesSessionLogic';
import {
  GAME_CARDS_CONFIG,
  TOTAL_GAME_MAX_XP,
  type GameCardConfig,
  type GameCategoryOverridesMap,
  type GameCategoryStatusesMap,
  type StudentGameXpProgressSummary,
} from '../utils/gamesCardsConfig';
import type { GameCategoryUnlockStatus } from '../utils/gamesUnlockLogic';

import imgCultureBlue from '../assets/images/card_culture_blue_1797690250893.jpg';
import imgHtmlCssGreen from '../assets/images/card_htmlcss_green_1797690251192.jpg';
import imgScratchOrange from '../assets/images/card_scratch_orange_1797690251087.jpg';
import imgPythonPurple from '../assets/images/card_python_purple_1797690251365.jpg';
import imgExcelTeal from '../assets/images/card_excel_teal_1797690252166.jpg';
import imgRobotiqueViolet from '../assets/images/card_robotique_violet_1797690251726.jpg';
import imgCyberGreen from '../assets/images/card_cyber_green_1797690251932.jpg';
import imgLogiqueBlue from '../assets/images/card_logique_blue_1797690251883.jpg';

const CARD_ILLUSTRATIONS: Record<GameCategoryId, { src: string; alt: string }> = {
  culture: {
    src: imgCultureBlue,
    alt: 'Ordinateur, clavier, souris et globe Internet sur fond bleu',
  },
  html_css: {
    src: imgHtmlCssGreen,
    alt: 'Ordinateur avec code HTML et icônes HTML5 et CSS3 sur fond vert',
  },
  scratch: {
    src: imgScratchOrange,
    alt: 'Personnage Scratch et blocs de programmation sur fond orange',
  },
  python: {
    src: imgPythonPurple,
    alt: 'Logo Python et éditeur de code sur fond violet',
  },
  excel: {
    src: imgExcelTeal,
    alt: 'Feuille de calcul Excel avec graphiques sur fond turquoise',
  },
  robotique: {
    src: imgRobotiqueViolet,
    alt: 'Robot éducatif animé sur fond violet',
  },
  cybersecurite: {
    src: imgCyberGreen,
    alt: 'Bouclier, cadenas et ordinateur sécurisé sur fond vert',
  },
  logique: {
    src: imgLogiqueBlue,
    alt: 'Organigramme, ampoule et éléments de logique sur fond bleu',
  },
};

interface GameCategoryCardsGridProps {
  statuses: GameCategoryStatusesMap;
  selectedCategory: GameCategoryId;
  hasStudent: boolean;
  gameXpProgress: StudentGameXpProgressSummary;
  thresholds?: Record<GameCategoryId, number>;
  unlockById?: Partial<Record<GameCategoryId, GameCategoryUnlockStatus>>;
  teacherOverrides?: GameCategoryOverridesMap;
  officialXp?: number;
  onOpenCategory: (card: GameCardConfig) => void;
  onAttemptLocked: (card: GameCardConfig) => void;
}

export function GameCategoryCardsGrid({
  statuses,
  selectedCategory,
  hasStudent,
  gameXpProgress,
  thresholds,
  unlockById,
  teacherOverrides,
  officialXp = 0,
  onOpenCategory,
  onAttemptLocked,
}: GameCategoryCardsGridProps) {
  const effectiveTotalMaxXp = gameXpProgress.totalMaxXp || TOTAL_GAME_MAX_XP;

  return (
    <div className="space-y-5">
      {/* Total gameXp summary bar (synced live with teacher thresholds) */}
      <div
        data-testid="games-total-xp-banner"
        className="max-w-[1160px] mx-auto rounded-2xl bg-gradient-to-r from-[#0B73E6]/8 via-white to-emerald-500/8 border border-blue-200/80 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-300 text-amber-600 flex items-center justify-center shrink-0">
            <Star className="w-5 h-5 fill-amber-400 text-amber-500" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-extrabold text-[#112A5C]">
              Total XP Jeux &amp; Défis :{' '}
              <span className="text-blue-700 tabular-nums">
                {gameXpProgress.totalEarnedXp} / {effectiveTotalMaxXp.toLocaleString('fr-FR')} XP
              </span>
            </p>
            <p className="text-[11px] sm:text-xs text-slate-600">
              {hasStudent
                ? `Ton total officiel : ${officialXp} XP · Les catégories se débloquent automatiquement dès que le seuil XP est atteint.`
                : `Seuils de 40 XP à ${Math.max(...GAME_CARDS_CONFIG.map((c) => thresholds?.[c.id] ?? c.maxXp)).toLocaleString('fr-FR')} XP · Connecte-toi pour débloquer automatiquement tes jeux.`}
            </p>
          </div>
        </div>

        <div className="w-full sm:w-48 space-y-1 shrink-0">
          <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-500 to-blue-600 transition-all duration-300"
              style={{ width: `${gameXpProgress.overallPercent}%` }}
            />
          </div>
          <p className="text-[11px] font-bold text-slate-600 text-end tabular-nums">
            {gameXpProgress.overallPercent}% complété
          </p>
        </div>
      </div>

      {/* Exact CSS Grid: 2 columns desktop/tablet, 1 column mobile, centered max-width 1160px */}
      <div
        data-testid="games-categories-grid"
        className="max-w-[1160px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 px-0 scroll-mt-28"
      >
        {GAME_CARDS_CONFIG.map((card) => {
          const isOpen = statuses[card.id] === 'open';
          const isSelected = isOpen && selectedCategory === card.id;
          const catProgress = gameXpProgress.byCategory[card.id];
          const cardMaxXp = thresholds?.[card.id] ?? catProgress.maxXp ?? card.maxXp;
          const unlockInfo = unlockById?.[card.id];
          const illustration = CARD_ILLUSTRATIONS[card.id];
          const theme = card.theme;

          const barPercent = isOpen
            ? catProgress.percent
            : hasStudent && unlockInfo
            ? unlockInfo.progressPercent
            : 0;

          return (
            <article
              key={card.id}
              data-testid={`games-cat-${card.order}-${card.id}`}
              data-status={isOpen ? 'open' : 'locked'}
              data-unlocked={isOpen ? 'true' : 'false'}
              data-max-xp={cardMaxXp}
              onClick={() => (isOpen ? onOpenCategory(card) : onAttemptLocked(card))}
              role="group"
              aria-label={`${card.order}. ${card.title} — Jusqu'à ${cardMaxXp} XP — ${
                isOpen ? 'Débloquée' : 'Verrouillé'
              }`}
              className={`group relative rounded-3xl border-2 overflow-hidden flex flex-col justify-between transition-all duration-200 cursor-pointer ${
                isOpen
                  ? `${theme.cardGradientClass} ${theme.cardBorderClass} ${
                      isSelected ? 'ring-2 ring-blue-500/35' : ''
                    } ${theme.cardShadowClass} hover:-translate-y-1 active:translate-y-0`
                  : 'bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200/80 border-slate-300 shadow-sm opacity-90'
              }`}
            >
              {/* Header: numbered circle in top-left + bold title + live max XP pill */}
              <div className="p-4 sm:p-5 pb-3 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-display text-lg font-extrabold shrink-0 ${
                        isOpen
                          ? theme.circleBgClass
                          : 'bg-slate-400 text-white'
                      }`}
                    >
                      {card.order}
                    </span>
                    <div className="min-w-0">
                      <h3
                        className={`font-display text-[17px] lg:text-xl font-extrabold leading-tight ${
                          isOpen ? theme.titleTextClass : 'text-slate-700'
                        }`}
                      >
                        {card.title}
                      </h3>
                    </div>
                  </div>

                  <span
                    data-testid={`games-xp-badge-${card.id}`}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-extrabold whitespace-nowrap shrink-0 tabular-nums ${
                      isOpen
                        ? theme.xpPillClass
                        : 'bg-white/80 border-slate-300 text-slate-600'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" aria-hidden="true" />
                    <span>Jusqu&apos;à {cardMaxXp} XP</span>
                  </span>
                </div>

                {/* Center description */}
                <p
                  className={`text-sm leading-relaxed min-h-[2.6rem] ${
                    isOpen ? 'text-slate-700' : 'text-slate-600'
                  }`}
                >
                  {card.description}
                </p>

                {/* Representative 16:9 illustration */}
                <div className="relative rounded-2xl overflow-hidden border border-white/70 shadow-xs bg-white/60">
                  <img
                    src={illustration.src}
                    alt={illustration.alt}
                    loading="lazy"
                    decoding="async"
                    className={`w-full h-[168px] sm:h-[184px] object-cover block transition-transform duration-300 ${
                      isOpen
                        ? 'group-hover:scale-[1.03]'
                        : 'grayscale-[65%] opacity-75'
                    }`}
                  />
                  {!isOpen && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-slate-900/10 flex items-center justify-center pointer-events-none"
                    >
                      <span className="w-11 h-11 rounded-full bg-slate-800/75 text-white flex items-center justify-center shadow-md backdrop-blur-[2px]">
                        <Lock className="w-5 h-5" />
                      </span>
                    </div>
                  )}
                </div>

                {/* Per-category XP progress (game XP when open; official XP threshold progress when locked) */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold tabular-nums">
                    {isOpen ? (
                      <>
                        <span className="text-slate-700">
                          {catProgress.earnedXp} / {cardMaxXp} XP obtenus
                        </span>
                        <span className="text-slate-600">
                          {teacherOverrides?.[card.id] === 'open'
                            ? 'Ouverte par le prof'
                            : `${catProgress.remainingXp} XP restants`}
                        </span>
                      </>
                    ) : teacherOverrides?.[card.id] === 'locked' ? (
                      <>
                        <span className="text-slate-600">Verrouillée par le professeur</span>
                        <span className="text-slate-500">Seuil : {cardMaxXp} XP</span>
                      </>
                    ) : hasStudent && unlockInfo ? (
                      <>
                        <span className="text-slate-600">
                          {Math.min(officialXp, cardMaxXp)} / {cardMaxXp} XP officiels
                        </span>
                        <span className="text-slate-600">
                          {unlockInfo.hasEnoughXpButBlocked && unlockInfo.blockedByOrder !== null
                            ? `Après l'étape ${unlockInfo.blockedByOrder}`
                            : `Encore ${unlockInfo.xpMissing} XP`}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-slate-500">Seuil : {cardMaxXp} XP officiels</span>
                        <span className="text-slate-500">Auto-déverrouillage</span>
                      </>
                    )}
                  </div>
                  <div
                    className={`h-2 rounded-full overflow-hidden ${
                      isOpen ? theme.progressTrackClass : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOpen ? theme.progressFillClass : 'bg-slate-400'
                      }`}
                      style={{ width: `${barPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Bottom status & action zone */}
              <div
                className={`px-4 sm:px-5 py-3.5 border-t flex items-center justify-between gap-3 ${
                  isOpen
                    ? 'bg-white/65 border-white/80'
                    : 'bg-slate-200/70 border-slate-300/80'
                }`}
              >
                <span className="text-xs font-bold text-slate-600 tabular-nums">
                  Étape {card.order}/8
                </span>

                {isOpen ? (
                  <button
                    type="button"
                    data-testid={`games-start-btn-${card.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenCategory(card);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white text-sm font-extrabold shadow-[0_6px_18px_-4px_rgba(16,185,129,0.55)] hover:shadow-[0_8px_22px_-3px_rgba(16,185,129,0.7)] transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-white shrink-0" aria-hidden="true" />
                    <span>Commencer</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid={`games-locked-btn-${card.id}`}
                    aria-disabled="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAttemptLocked(card);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-300/90 border border-slate-400/60 text-slate-700 text-xs sm:text-sm font-extrabold cursor-not-allowed whitespace-nowrap"
                  >
                    <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Verrouillé</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
