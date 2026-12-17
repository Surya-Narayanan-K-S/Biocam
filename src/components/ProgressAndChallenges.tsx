import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Award, Flame, Sparkles, Target, Trophy } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AchievementBadge,
  ChallengeItem,
  LeaderboardEntry,
  UserProfile,
  XpEventItem,
} from '../types.ts';

interface ProgressProps {
  user: UserProfile;
  uniqueSpeciesCount: number;
  challenges: ChallengeItem[];
  achievements: AchievementBadge[];
  xpEvents: XpEventItem[];
  leaderboard: LeaderboardEntry[];
  recentCelebration: string | null;
  onDismissCelebration: () => void;
}

export const ProgressAndChallenges: React.FC<ProgressProps> = ({
  user,
  uniqueSpeciesCount,
  challenges,
  achievements,
  xpEvents,
  leaderboard,
  recentCelebration,
  onDismissCelebration,
}) => {
  const [graphMode, setGraphMode] = useState<'weekly' | 'monthly'>('weekly');
  const [showLeaderboard, setShowLeaderboard] = useState(true);

  const xpIntoLevel = user.xp % 100;

  const activityData = useMemo(() => {
    const days = graphMode === 'weekly' ? 7 : 30;
    const rows: Array<{ label: string; xp: number }> = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const xpSum = xpEvents
        .filter((e) => e.date === iso)
        .reduce((acc, e) => acc + e.amount, 0);
      rows.push({
        label: graphMode === 'weekly' ? d.toLocaleDateString(undefined, { weekday: 'short' }) : iso.slice(5),
        xp: xpSum,
      });
    }
    return rows;
  }, [xpEvents, graphMode]);

  return (
    <div className="space-y-8">
      {recentCelebration && (
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="rounded-2xl border border-emerald-500/40 bg-gradient-to-r from-emerald-900 to-[#064E3B] p-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-lg"
        >
          <div className="flex items-center gap-3">
            <Sparkles className="w-6 h-6 text-emerald-300 shrink-0" />
            <div>
              <div className="text-sm font-semibold">Milestone Unlocked</div>
              <p className="text-xs text-emerald-100">{recentCelebration}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissCelebration}
            className="rounded-xl bg-white/15 px-3.5 py-1.5 text-xs font-medium hover:bg-white/25"
          >
            Dismiss
          </button>
        </motion.div>
      )}

      <div>
        <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
          Explorer Progress & Challenges
        </h1>
        <p className="mt-1 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
          Earn +10 XP for every new unique species identified and +25 XP for completing daily
          challenges.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="text-xs text-[#56695E] dark:text-[#8CA094]">Explorer Level</div>
          <div className="mt-1.5 text-3xl font-semibold font-mono tabular-nums text-[#0D1A13] dark:text-[#F4F3EE]">
            Lv. {user.level}
          </div>
          <div className="mt-2 h-2 w-full rounded-full bg-emerald-900/10 dark:bg-emerald-100/10 overflow-hidden">
            <div
              style={{ width: `${xpIntoLevel}%` }}
              className="h-full bg-emerald-600 rounded-full transition-all duration-300"
            />
          </div>
          <div className="mt-1.5 text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
            {user.xp} total XP ({100 - xpIntoLevel} to next)
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="flex items-center justify-between text-xs text-[#56695E] dark:text-[#8CA094]">
            <span>Daily Streak</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-1.5 text-3xl font-semibold font-mono tabular-nums text-[#0D1A13] dark:text-[#F4F3EE]">
            {user.streak}d
          </div>
          <div className="mt-1 text-xs text-[#56695E] dark:text-[#8CA094] font-mono tabular-nums">
            Longest: {user.longestStreak} days
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="text-xs text-[#56695E] dark:text-[#8CA094]">Unique Species</div>
          <div className="mt-1.5 text-3xl font-semibold font-mono tabular-nums text-[#0D1A13] dark:text-[#F4F3EE]">
            {uniqueSpeciesCount}
          </div>
          <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
            Cataloged taxa
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="text-xs text-[#56695E] dark:text-[#8CA094]">Unlocked Badges</div>
          <div className="mt-1.5 text-3xl font-semibold font-mono tabular-nums text-[#0D1A13] dark:text-[#F4F3EE]">
            {achievements.filter((a) => a.unlocked).length} / {achievements.length}
          </div>
          <div className="mt-1 text-xs text-[#56695E] dark:text-[#8CA094]">Field honors</div>
        </div>
      </div>

      {/* Activity Graph */}
      <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
              Discovery XP Activity
            </h2>
            <p className="text-xs text-[#56695E] dark:text-[#8CA094]">
              Verified unique-species discoveries and completed field challenges
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-[#EFECE3] dark:bg-[#070D0A] p-1">
            <button
              type="button"
              onClick={() => setGraphMode('weekly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg ${
                graphMode === 'weekly' ? 'bg-emerald-700 text-white' : ''
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setGraphMode('monthly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg ${
                graphMode === 'monthly' ? 'bg-emerald-700 text-white' : ''
              }`}
            >
              Monthly
            </button>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {graphMode === 'weekly' ? (
              <BarChart data={activityData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="xp" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            ) : (
              <AreaChart data={activityData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="xp"
                  stroke="#059669"
                  fill="#10B981"
                  fillOpacity={0.2}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Daily & Weekly Challenges */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
          <h2 className="text-xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            Daily & Weekly Nature Challenges
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {challenges.map((ch) => (
            <div
              key={ch.id}
              className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5 flex items-start justify-between gap-4"
            >
              <div>
                <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300 capitalize">
                  {ch.cadence} Challenge · +{ch.xpReward} XP
                </div>
                <h3 className="mt-1 text-base font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                  {ch.title}
                </h3>
                <p className="mt-1.5 text-xs text-[#3B4D43] dark:text-[#B9C7BE] leading-relaxed">
                  {ch.description}
                </p>
              </div>
              <span
                className={`text-xs font-mono font-semibold whitespace-nowrap ${
                  ch.completed
                    ? 'text-emerald-600 dark:text-emerald-300'
                    : 'text-[#56695E] dark:text-[#8CA094]'
                }`}
              >
                {ch.completed ? 'Completed' : 'Active'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Achievements */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
          <h2 className="text-xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            Achievement Badges
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {achievements.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl border p-5 transition-opacity ${
                badge.unlocked
                  ? 'border-emerald-600/35 bg-white dark:bg-[#0D1712]'
                  : 'border-emerald-900/10 dark:border-emerald-200/10 bg-white/60 dark:bg-[#0D1712]/50 opacity-65'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                  {badge.thresholdLabel}
                </span>
                <span className="font-medium">
                  {badge.unlocked ? 'Unlocked' : 'Locked'}
                </span>
              </div>
              <h3 className="mt-2 text-base font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                {badge.title}
              </h3>
              <p className="mt-1 text-xs text-[#3B4D43] dark:text-[#B9C7BE]">{badge.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Optional Leaderboard */}
      <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
            <h2 className="text-lg font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
              Community Explorer Leaderboard
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowLeaderboard((v) => !v)}
            className="text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline"
          >
            {showLeaderboard ? 'Hide Leaderboard' : 'Show Leaderboard'}
          </button>
        </div>

        {showLeaderboard && (
          <div className="mt-4 overflow-x-auto">
            {leaderboard.length === 0 ? (
              <p className="text-xs text-[#56695E] dark:text-[#8CA094]">
                Create an explorer account and log discoveries to appear on the community board.
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-emerald-900/10 dark:border-emerald-100/10 text-xs text-[#56695E] dark:text-[#8CA094]">
                    <th className="py-2 pr-4">Rank</th>
                    <th className="py-2 pr-4">Explorer</th>
                    <th className="py-2 pr-4">Level</th>
                    <th className="py-2 pr-4">Unique Species</th>
                    <th className="py-2 pr-4">Streak</th>
                    <th className="py-2 text-right">XP</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className="border-b border-emerald-900/5 dark:border-emerald-100/5"
                    >
                      <td className="py-2.5 pr-4 font-mono tabular-nums">#{idx + 1}</td>
                      <td className="py-2.5 pr-4 font-medium">{entry.name}</td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums">Lv. {entry.level}</td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums">{entry.uniqueSpecies}</td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums">{entry.streak}d</td>
                      <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-300">
                        {entry.xp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
