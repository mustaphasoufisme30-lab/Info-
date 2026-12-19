import { useMemo } from 'react';
import { Award, Clock, Gamepad2, Lock, ShieldCheck, Star, Trophy } from 'lucide-react';
import type { GameResultRecord } from '../types';
import { getCategoryById, type GameCategoryId } from '../utils/gamesSessionLogic';
import {
  computeStudentGameRewardsSummary,
  formatGameDuration,
} from '../utils/gamesRewardsLogic';
import { formatShortDate } from '../utils/robotixLogic';

interface GameRewardsPanelProps {
  records: GameResultRecord[];
  title?: string;
  compact?: boolean;
  onOpenGames?: () => void;
}

function difficultyLabel(diff: GameResultRecord['difficulty']): string {
  if (diff === 'difficile') return 'Difficile';
  if (diff === 'moyen') return 'Moyen';
  return 'Facile';
}

export function GameRewardsPanel({
  records,
  title = 'Mes récompenses & historique de jeux',
  compact = false,
  onOpenGames,
}: GameRewardsPanelProps) {
  const summary = useMemo(() => computeStudentGameRewardsSummary(records), [records]);

  return (
    <section
      data-testid="games-rewards-section"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#112A5C] flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
            <span>{title}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>
              Récompenses propres aux jeux · <strong>0 XP pédagogique ajouté</strong> · Indépendant des notes, évaluations et déblocages.
            </span>
          </p>
        </div>

        {onOpenGames && (
          <button
            type="button"
            onClick={onOpenGames}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-bold transition-colors whitespace-nowrap"
          >
            <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Jouer aux défis</span>
          </button>
        )}
      </div>

      {/* 4 KPI Summary Cards (Strictly game-only stats) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1">
          <p className="text-xs font-semibold text-slate-600">Défis terminés</p>
          <p className="font-display text-2xl font-extrabold text-[#112A5C] tabular-nums">
            {summary.totalChallenges}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {summary.uniqueCategoriesCount} catégorie{summary.uniqueCategoriesCount > 1 ? 's' : ''}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-1">
          <p className="text-xs font-semibold text-amber-800 inline-flex items-center gap-1">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
            <span>Étoiles de jeux</span>
          </p>
          <p className="font-display text-2xl font-extrabold text-amber-900 tabular-nums">
            {summary.totalStars}
          </p>
          <p className="text-[11px] text-amber-800/80">Hors XP pédagogiques</p>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 space-y-1">
          <p className="text-xs font-semibold text-blue-800 inline-flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            <span>Trophées ludiques</span>
          </p>
          <p className="font-display text-2xl font-extrabold text-blue-950 tabular-nums">
            {summary.unlockedTrophies.length} / {summary.trophies.length}
          </p>
          <p className="text-[11px] text-blue-800/80 tabular-nums">
            {summary.unlockedBadges.length} / {summary.badges.length} badges
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-1">
          <p className="text-xs font-semibold text-emerald-800 inline-flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            <span>Meilleur score</span>
          </p>
          <p className="font-display text-2xl font-extrabold text-emerald-950 tabular-nums">
            {summary.overallBestScore ? `${summary.overallBestScore.percent}%` : '—'}
          </p>
          <p className="text-[11px] text-emerald-800/80 tabular-nums">
            {summary.overallBestScore
              ? `${summary.overallBestScore.correctCount}/${summary.overallBestScore.total} · ${formatGameDuration(summary.overallBestScore.durationSeconds)}`
              : 'Aucun record'}
          </p>
        </div>
      </div>

      {/* Trophées de jeux */}
      <div className="space-y-3">
        <h3 className="font-display text-sm sm:text-base font-extrabold text-[#112A5C]">
          Trophées de jeux ({summary.unlockedTrophies.length}/{summary.trophies.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {summary.trophies.map((trophy) => (
            <div
              key={trophy.id}
              data-testid={`game-trophy-${trophy.id}`}
              data-unlocked={trophy.unlocked ? 'true' : 'false'}
              className={`rounded-2xl border p-4 flex items-start gap-3 transition-colors ${
                trophy.unlocked
                  ? 'bg-gradient-to-br from-amber-50 to-white border-amber-300 shadow-xs'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <span
                className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${
                  trophy.unlocked ? 'bg-amber-100' : 'bg-slate-200 grayscale opacity-70'
                }`}
                aria-hidden="true"
              >
                {trophy.unlocked ? trophy.emoji : <Lock className="w-4 h-4 text-slate-600" />}
              </span>
              <div className="min-w-0">
                <p
                  className={`text-sm font-extrabold leading-snug ${
                    trophy.unlocked ? 'text-[#112A5C]' : 'text-slate-600'
                  }`}
                >
                  {trophy.title}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  {trophy.unlocked ? trophy.description : trophy.conditionLabel}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Badges de réussite propres aux jeux */}
      <div className="space-y-3">
        <h3 className="font-display text-sm sm:text-base font-extrabold text-[#112A5C]">
          Badges de réussite des jeux ({summary.unlockedBadges.length}/{summary.badges.length})
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {summary.badges.map((badge) => (
            <div
              key={badge.id}
              data-testid={`game-badge-${badge.id}`}
              data-unlocked={badge.unlocked ? 'true' : 'false'}
              className={`rounded-2xl border p-3.5 text-center space-y-1 ${
                badge.unlocked
                  ? 'bg-blue-50/70 border-blue-200'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div
                className={`text-2xl mx-auto w-9 h-9 rounded-xl flex items-center justify-center ${
                  badge.unlocked ? 'bg-white shadow-xs' : 'bg-slate-200/80 grayscale opacity-65'
                }`}
                aria-hidden="true"
              >
                {badge.emoji}
              </div>
              <p
                className={`text-xs font-extrabold leading-snug ${
                  badge.unlocked ? 'text-[#112A5C]' : 'text-slate-600'
                }`}
              >
                {badge.title}
              </p>
              <p className="text-[11px] text-slate-500 leading-tight">{badge.conditionLabel}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Historique des défis terminés */}
      <div className="space-y-3">
        <h3 className="font-display text-sm sm:text-base font-extrabold text-[#112A5C]">
          Historique des défis terminés ({summary.history.length})
        </h3>

        {summary.history.length === 0 ? (
          <p className="text-sm text-slate-500 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center">
            Aucun défi terminé pour le moment. Lance un jeu débloqué pour gagner tes premières étoiles, badges et trophées ludiques.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                  <th className="py-2.5 px-4">Défi</th>
                  <th className="py-2.5 px-3">Niveau</th>
                  <th className="py-2.5 px-3">Score</th>
                  <th className="py-2.5 px-3">Étoiles</th>
                  <th className="py-2.5 px-3">Temps</th>
                  <th className="py-2.5 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {summary.history.slice(0, compact ? 6 : 20).map((rec) => {
                  const cat = getCategoryById(rec.categoryId as GameCategoryId);
                  return (
                    <tr key={rec.id} data-testid={`game-history-row-${rec.id}`}>
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {cat.order}. {cat.title}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {rec.level} · {difficultyLabel(rec.difficulty)}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {rec.correctCount}/{rec.total} ({rec.percent}%)
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-0.5"
                          aria-label={`${rec.stars} étoiles sur 3`}
                        >
                          {[1, 2, 3].map((n) => (
                            <Star
                              key={n}
                              className={`w-3.5 h-3.5 ${
                                n <= rec.stars
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-slate-300'
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          {formatGameDuration(rec.durationSeconds)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {rec.completedAt ? formatShortDate(rec.completedAt) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
