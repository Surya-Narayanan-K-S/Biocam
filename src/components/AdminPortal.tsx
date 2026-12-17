import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Lock, Plus, Shield, Users } from 'lucide-react';
import { apiFetch, getAdminToken, setAdminToken } from '../lib/api.ts';
import type {
  ChallengeItem,
  ErrorReportItem,
  FeedbackItem,
  SpeciesCategory,
  SpeciesRecord,
  UserProfile,
} from '../types.ts';

interface AdminOverview {
  metrics: {
    userCount: number;
    totalSpecies: number;
    totalScans: number;
    totalDiscoveries: number;
    aiCallsCount: number;
    aiSuccessRate: number;
    avgLatencyMs: number;
  };
  users: UserProfile[];
  species: SpeciesRecord[];
  challenges: ChallengeItem[];
  errorReports: ErrorReportItem[];
  feedback: FeedbackItem[];
  aiUsage: Array<{
    id: string;
    endpoint: string;
    userId: string;
    model: string;
    latencyMs: number;
    success: boolean;
    createdAt: string;
  }>;
}

export const AdminPortal: React.FC = () => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [isClaimed, setIsClaimed] = useState(true);
  const [authenticated, setAuthenticated] = useState(Boolean(getAdminToken()));
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<'analytics' | 'users' | 'species' | 'reports' | 'challenges' | 'feedback'>('analytics');

  // New species form
  const [commonName, setCommonName] = useState('');
  const [scientificName, setScientificName] = useState('');
  const [family, setFamily] = useState('');
  const [category, setCategory] = useState<SpeciesCategory>('plant');

  // New challenge form
  const [chTitle, setChTitle] = useState('');
  const [chDesc, setChDesc] = useState('');
  const [chCadence, setChCadence] = useState<'daily' | 'weekly'>('daily');
  const [chCategory, setChCategory] = useState<SpeciesCategory | 'any'>('any');

  const checkStatus = async () => {
    setStatusLoading(true);
    try {
      const st = await apiFetch<{
        isClaimed: boolean;
        isAdminAuthenticated: boolean;
      }>('/api/admin/status', {}, true);
      setIsClaimed(st.isClaimed);
      if (st.isAdminAuthenticated) {
        setAuthenticated(true);
        await loadOverview();
      }
    } catch {
      // ignore
    } finally {
      setStatusLoading(false);
    }
  };

  const loadOverview = async () => {
    const data = await apiFetch<AdminOverview>('/api/admin/overview', {}, true);
    setOverview(data);
  };

  useEffect(() => {
    checkStatus();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const endpoint = isClaimed ? '/api/admin/login' : '/api/admin/claim';
      const res = await apiFetch<{ token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
      setAdminToken(res.token);
      setAuthenticated(true);
      setIsClaimed(true);
      setPasscode('');
      await loadOverview();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin authentication failed.');
    }
  };

  const addSpecies = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(
      '/api/admin/species',
      {
        method: 'POST',
        body: JSON.stringify({ commonName, scientificName, family, category }),
      },
      true,
    );
    setCommonName('');
    setScientificName('');
    setFamily('');
    await loadOverview();
  };

  const addChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(
      '/api/admin/challenges',
      {
        method: 'POST',
        body: JSON.stringify({
          title: chTitle,
          description: chDesc,
          cadence: chCadence,
          targetCategory: chCategory,
        }),
      },
      true,
    );
    setChTitle('');
    setChDesc('');
    await loadOverview();
  };

  if (statusLoading) {
    return (
      <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-8 animate-pulse">
        <div className="h-6 w-48 rounded bg-emerald-900/10 dark:bg-emerald-100/10" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="max-w-md mx-auto rounded-2xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] p-7 space-y-5">
        <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300">
          <Shield className="w-5 h-5" />
          <h1 className="text-xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            {isClaimed ? 'Eta Helix Admin Portal' : 'Claim First-Run Admin Access'}
          </h1>
        </div>
        <p className="text-xs text-[#3B4D43] dark:text-[#B9C7BE] leading-relaxed">
          {isClaimed
            ? 'Enter the administrator passcode to manage species records, challenges, error reports, and AI usage metrics.'
            : 'No administrator passcode is set yet. Choose an 8+ character passcode to lock and claim the Eta Helix Admin Portal.'}
        </p>
        {authError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-50 dark:bg-rose-950/50 p-3 text-xs text-rose-800 dark:text-rose-200">
            {authError}
          </div>
        )}
        <form onSubmit={handleAuth} className="space-y-3">
          <input
            type="password"
            required
            minLength={8}
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder={isClaimed ? 'Enter admin passcode' : 'Create admin passcode (min 8 chars)'}
            className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
          >
            <Lock className="w-4 h-4" />
            {isClaimed ? 'Unlock Admin Portal' : 'Claim & Enter Portal'}
          </button>
        </form>
      </div>
    );
  }

  if (!overview) return null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            Eta Helix Admin Portal
          </h1>
          <p className="mt-1 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
            Application analytics, AI usage monitoring, species verification, and user governance.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setAdminToken(null);
            setAuthenticated(false);
          }}
          className="rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 px-4 py-2 text-xs font-medium"
        >
          Lock Portal
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="text-xs text-[#56695E] dark:text-[#8CA094]">Registered Explorers</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums">
            {overview.metrics.userCount}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="text-xs text-[#56695E] dark:text-[#8CA094]">Cataloged Species</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums">
            {overview.metrics.totalSpecies}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="text-xs text-[#56695E] dark:text-[#8CA094]">AI Model Calls</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums">
            {overview.metrics.aiCallsCount}
          </div>
          <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300">
            {overview.metrics.aiSuccessRate}% success · {overview.metrics.avgLatencyMs}ms avg
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="text-xs text-[#56695E] dark:text-[#8CA094]">Scans / Discoveries</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums">
            {overview.metrics.totalScans} / {overview.metrics.totalDiscoveries}
          </div>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl bg-[#EFECE3] dark:bg-[#0D1712] p-1.5 border border-emerald-900/10 dark:border-emerald-100/10">
        {(
          [
            { id: 'analytics', label: 'AI Usage' },
            { id: 'users', label: `Users (${overview.users.length})` },
            { id: 'species', label: `Species (${overview.species.length})` },
            { id: 'reports', label: `Error Reports (${overview.errorReports.length})` },
            { id: 'challenges', label: `Challenges (${overview.challenges.length})` },
            { id: 'feedback', label: `Feedback (${overview.feedback.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
              tab === item.id ? 'bg-emerald-700 text-white' : 'text-[#3B4D43] dark:text-[#B9C7BE]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && (
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
            <h2 className="text-base font-semibold">Recent AI Usage Events</h2>
          </div>
          {overview.aiUsage.length === 0 ? (
            <p className="text-xs text-[#56695E] dark:text-[#8CA094]">No AI usage recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-emerald-900/10 dark:border-emerald-100/10 text-[#56695E] dark:text-[#8CA094]">
                    <th className="py-2 pr-4">Endpoint</th>
                    <th className="py-2 pr-4">Model</th>
                    <th className="py-2 pr-4">Latency</th>
                    <th className="py-2 pr-4">Outcome</th>
                    <th className="py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.aiUsage.map((log) => (
                    <tr key={log.id} className="border-b border-emerald-900/5 dark:border-emerald-100/5">
                      <td className="py-2 pr-4 font-medium capitalize">{log.endpoint}</td>
                      <td className="py-2 pr-4 font-mono">{log.model}</td>
                      <td className="py-2 pr-4 font-mono tabular-nums">{log.latencyMs} ms</td>
                      <td className="py-2 pr-4">{log.success ? 'Success' : 'Failed'}</td>
                      <td className="py-2 font-mono">{new Date(log.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
            <h2 className="text-base font-semibold">User Accounts & Roles</h2>
          </div>
          {overview.users.length === 0 ? (
            <p className="text-xs text-[#56695E]">No registered accounts yet.</p>
          ) : (
            <div className="space-y-2.5">
              {overview.users.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-emerald-900/10 dark:border-emerald-100/10 text-xs"
                >
                  <div>
                    <div className="font-semibold text-sm">{u.name}</div>
                    <div className="text-[#56695E] dark:text-[#8CA094]">
                      {u.email} · Lv. {u.level} · {u.xp} XP
                    </div>
                  </div>
                  <select
                    value={u.role}
                    onChange={async (e) => {
                      await apiFetch(
                        `/api/admin/users/${u.id}/role`,
                        { method: 'PATCH', body: JSON.stringify({ role: e.target.value }) },
                        true,
                      );
                      await loadOverview();
                    }}
                    className="rounded-lg border border-emerald-900/20 dark:border-emerald-200/20 bg-[#FAF9F5] dark:bg-[#070D0A] px-2.5 py-1.5 text-xs"
                  >
                    <option value="explorer">Explorer</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'species' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={addSpecies}
            className="lg:col-span-4 rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5 space-y-3"
          >
            <h2 className="text-base font-semibold">Add Botanical Species</h2>
            <input
              type="text"
              required
              value={commonName}
              onChange={(e) => setCommonName(e.target.value)}
              placeholder="Common name"
              className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={scientificName}
              onChange={(e) => setScientificName(e.target.value)}
              placeholder="Scientific binomial name"
              className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={family}
              onChange={(e) => setFamily(e.target.value)}
              placeholder="Botanical family"
              className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3 py-2 text-xs"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SpeciesCategory)}
              className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3 py-2 text-xs"
            >
              <option value="plant">Plant</option>
              <option value="tree">Tree</option>
              <option value="flower">Flower</option>
              <option value="herb">Herb</option>
              <option value="medicinal">Medicinal</option>
              <option value="fungi">Fungi</option>
            </select>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Verified Species
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5 space-y-2.5">
            <h2 className="text-base font-semibold">Species Database</h2>
            {overview.species.map((sp) => (
              <div
                key={sp.id}
                className="flex items-center justify-between gap-3 py-2 border-b border-emerald-900/10 dark:border-emerald-100/10 text-xs"
              >
                <div>
                  <span className="font-semibold text-sm">{sp.commonName}</span>{' '}
                  <span className="italic text-[#56695E] dark:text-[#8CA094]">
                    ({sp.scientificName})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(
                      `/api/admin/species/${sp.id}/verify`,
                      {
                        method: 'PATCH',
                        body: JSON.stringify({ verifiedByAdmin: !sp.verifiedByAdmin }),
                      },
                      true,
                    );
                    await loadOverview();
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                    sp.verifiedByAdmin
                      ? 'bg-emerald-700 text-white'
                      : 'border border-emerald-900/20 dark:border-emerald-200/20'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {sp.verifiedByAdmin ? 'Verified' : 'Verify'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 space-y-3">
          <h2 className="text-base font-semibold">Reported Identification Errors</h2>
          {overview.errorReports.length === 0 ? (
            <p className="text-xs text-[#56695E]">No identification error reports submitted.</p>
          ) : (
            overview.errorReports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-emerald-900/10 dark:border-emerald-100/10 text-xs"
              >
                <div>
                  <div className="font-semibold">{rep.speciesName}</div>
                  <p className="text-[#3B4D43] dark:text-[#B9C7BE]">{rep.reportedIssue}</p>
                </div>
                <select
                  value={rep.status}
                  onChange={async (e) => {
                    await apiFetch(
                      `/api/admin/reports/${rep.id}`,
                      { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) },
                      true,
                    );
                    await loadOverview();
                  }}
                  className="rounded-lg border border-emerald-900/20 dark:border-emerald-200/20 bg-[#FAF9F5] dark:bg-[#070D0A] px-2.5 py-1.5"
                >
                  <option value="open">Open</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'challenges' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={addChallenge}
            className="lg:col-span-4 rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5 space-y-3"
          >
            <h2 className="text-base font-semibold">Create Nature Challenge</h2>
            <input
              type="text"
              required
              value={chTitle}
              onChange={(e) => setChTitle(e.target.value)}
              placeholder="Challenge title"
              className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={2}
              value={chDesc}
              onChange={(e) => setChDesc(e.target.value)}
              placeholder="Challenge instructions"
              className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] p-3 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={chCadence}
                onChange={(e) => setChCadence(e.target.value as 'daily' | 'weekly')}
                className="rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-2.5 py-2 text-xs"
              >
                <option value="daily">Daily (25 XP)</option>
                <option value="weekly">Weekly (50 XP)</option>
              </select>
              <select
                value={chCategory}
                onChange={(e) => setChCategory(e.target.value as SpeciesCategory | 'any')}
                className="rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-2.5 py-2 text-xs"
              >
                <option value="any">Any Category</option>
                <option value="herb">Herb</option>
                <option value="flower">Flower</option>
                <option value="tree">Tree</option>
                <option value="fungi">Fungi</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-700 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Publish Challenge
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5 space-y-3">
            <h2 className="text-base font-semibold">Active Challenges</h2>
            {overview.challenges.map((c) => (
              <div key={c.id} className="py-2 border-b border-emerald-900/10 dark:border-emerald-100/10 text-xs">
                <div className="font-semibold">
                  {c.title} ({c.cadence} · +{c.xpReward} XP)
                </div>
                <p className="text-[#56695E] dark:text-[#8CA094]">{c.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'feedback' && (
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 space-y-3">
          <h2 className="text-base font-semibold">User Feedback Inbox</h2>
          {overview.feedback.length === 0 ? (
            <p className="text-xs text-[#56695E]">No user feedback received yet.</p>
          ) : (
            overview.feedback.map((fb) => (
              <div
                key={fb.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-emerald-900/10 dark:border-emerald-100/10 text-xs"
              >
                <div>
                  <div className="font-semibold">
                    {fb.category} · {fb.userEmail}
                  </div>
                  <p className="text-[#3B4D43] dark:text-[#B9C7BE]">{fb.message}</p>
                </div>
                <button
                  type="button"
                  disabled={fb.status === 'acknowledged'}
                  onClick={async () => {
                    await apiFetch(`/api/admin/feedback/${fb.id}`, { method: 'PATCH' }, true);
                    await loadOverview();
                  }}
                  className="rounded-lg border border-emerald-900/20 dark:border-emerald-200/20 px-3 py-1 disabled:opacity-50"
                >
                  {fb.status === 'acknowledged' ? 'Acknowledged' : 'Acknowledge'}
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
