import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  Bell,
  BookOpen,
  Bot,
  Camera,
  ChevronRight,
  Compass,
  Flame,
  HeartPulse,
  HelpCircle,
  Info,
  Leaf,
  Map as MapIcon,
  Menu,
  Moon,
  Settings,
  Shield,
  ShieldCheck,
  Sprout,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { AICameraScanner } from './components/AICameraScanner.tsx';
import { BioCamAssistant } from './components/BioCamAssistant.tsx';
import { Botanical3DViewer } from './components/Botanical3DViewer.tsx';
import { HerbariumView } from './components/HerbariumView.tsx';
import { NatureDiscoveryMap } from './components/NatureDiscoveryMap.tsx';
import { PlantHealthDiagnosis } from './components/PlantHealthDiagnosis.tsx';
import { ProgressAndChallenges } from './components/ProgressAndChallenges.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/PWAWidgets.tsx';
import { SpeciesDetailView } from './components/SpeciesDetailView.tsx';
import { SpeciesEncyclopedia } from './components/SpeciesEncyclopedia.tsx';
import { SplashAndOnboarding } from './components/SplashAndOnboarding.tsx';
import {
  AboutEtaHelixPage,
  HelpSupportPage,
  NotificationsPage,
  PrivacyPolicyPage,
  ProfileAndSettingsPage,
} from './components/SupportAndAccountPages.tsx';
import { AdminPortal } from './components/AdminPortal.tsx';
import { apiFetch, setAuthToken } from './lib/api.ts';
import type {
  AchievementBadge,
  ChallengeItem,
  HerbariumDiscovery,
  IdentificationResult,
  LeaderboardEntry,
  NotificationItem,
  PlantGrowthRecord,
  ScanHistoryItem,
  SpeciesRecord,
  UserProfile,
  XpEventItem,
} from './types.ts';

type PageRoute =
  | 'dashboard'
  | 'scanner'
  | 'encyclopedia'
  | 'herbarium'
  | 'timeline'
  | 'health'
  | 'progress'
  | 'map'
  | 'assistant'
  | 'notifications'
  | 'settings'
  | 'privacy'
  | 'help'
  | 'about'
  | 'admin';

const GUEST_STORAGE_KEY = 'verdexa_guest_herbarium_v1';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('verdexa_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [user, setUser] = useState<UserProfile | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [showAuthOverlay, setShowAuthOverlay] = useState(false);
  const [route, setRoute] = useState<PageRoute>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [speciesList, setSpeciesList] = useState<SpeciesRecord[]>([]);
  const [discoveries, setDiscoveries] = useState<HerbariumDiscovery[]>([]);
  const [growthRecords, setGrowthRecords] = useState<PlantGrowthRecord[]>([]);
  const [scanHistory, setScanHistory] = useState<ScanHistoryItem[]>([]);
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);
  const [achievements, setAchievements] = useState<AchievementBadge[]>([]);
  const [xpEvents, setXpEvents] = useState<XpEventItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const [featuredSelected, setFeaturedSelected] = useState<SpeciesRecord | null>(null);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('verdexa_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Initial public catalog load
  useEffect(() => {
    apiFetch<{ species: SpeciesRecord[] }>('/api/species')
      .then((res) => setSpeciesList(res.species))
      .catch(() => undefined);

    apiFetch<{ challenges: ChallengeItem[] }>('/api/challenges/public')
      .then((res) => setChallenges(res.challenges))
      .catch(() => undefined);
  }, []);

  const loadUserWorkspace = async (activeUser: UserProfile, guestMode: boolean) => {
    if (guestMode) {
      try {
        const raw = localStorage.getItem(GUEST_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            discoveries?: HerbariumDiscovery[];
            growthRecords?: PlantGrowthRecord[];
          };
          setDiscoveries(parsed.discoveries || []);
          setGrowthRecords(parsed.growthRecords || []);
        }
      } catch {
        // ignore
      }
      return;
    }

    try {
      const [herb, prog, sp] = await Promise.all([
        apiFetch<{
          discoveries: HerbariumDiscovery[];
          growthRecords: PlantGrowthRecord[];
          scans: ScanHistoryItem[];
        }>('/api/herbarium'),
        apiFetch<{
          user: UserProfile;
          challenges: ChallengeItem[];
          achievements: AchievementBadge[];
          xpEvents: XpEventItem[];
          notifications: NotificationItem[];
          leaderboard: LeaderboardEntry[];
        }>('/api/progress'),
        apiFetch<{ species: SpeciesRecord[] }>('/api/species'),
      ]);
      setDiscoveries(herb.discoveries);
      setGrowthRecords(herb.growthRecords);
      setScanHistory(herb.scans);
      setUser(prog.user);
      setChallenges(prog.challenges);
      setAchievements(prog.achievements);
      setXpEvents(prog.xpEvents);
      setNotifications(prog.notifications);
      setLeaderboard(prog.leaderboard);
      setSpeciesList(sp.species);
    } catch {
      // Keep active user state if network fails
    }
  };

  const persistGuestLocal = (nextDisc: HerbariumDiscovery[], nextGrowth: PlantGrowthRecord[]) => {
    try {
      localStorage.setItem(
        GUEST_STORAGE_KEY,
        JSON.stringify({ discoveries: nextDisc, growthRecords: nextGrowth }),
      );
    } catch {
      // ignore
    }
  };

  const handleAuthenticated = async (authedUser: UserProfile, guestMode: boolean) => {
    setUser(authedUser);
    setIsGuest(guestMode);
    setShowAuthOverlay(false);
    await loadUserWorkspace(authedUser, guestMode);
  };

  const handleSaveToHerbarium = async (
    species: SpeciesRecord,
    imageUrl?: string,
    confidence = 95,
  ) => {
    if (!user) return;
    if (isGuest) {
      const item: HerbariumDiscovery = {
        id: `guest-disc-${Date.now()}`,
        userId: 'guest',
        speciesId: species.id,
        commonName: species.commonName,
        scientificName: species.scientificName,
        family: species.family,
        category: species.category,
        album: 'Field Journal',
        isFavorite: false,
        notes: '',
        latitude: null,
        longitude: null,
        locationLabel: 'Private Field Site',
        locationPrivate: true,
        imageUrl: imageUrl || species.imageUrl,
        imageHash: '',
        confidence,
        discoveredAt: new Date().toISOString(),
        xpAwarded: 0,
      };
      const next = [item, ...discoveries];
      setDiscoveries(next);
      persistGuestLocal(next, growthRecords);
      return;
    }

    const res = await apiFetch<{ discovery: HerbariumDiscovery }>('/api/herbarium', {
      method: 'POST',
      body: JSON.stringify({
        speciesId: species.id,
        imageUrl: imageUrl || species.imageUrl,
        confidence,
      }),
    });
    setDiscoveries((prev) => [res.discovery, ...prev]);
  };

  const handleUpdateDiscovery = async (
    id: string,
    updates: Partial<
      Pick<
        HerbariumDiscovery,
        'isFavorite' | 'notes' | 'album' | 'locationPrivate' | 'latitude' | 'longitude' | 'locationLabel'
      >
    >,
  ) => {
    if (isGuest) {
      const next = discoveries.map((d) => (d.id === id ? { ...d, ...updates } : d));
      setDiscoveries(next);
      persistGuestLocal(next, growthRecords);
      return;
    }
    const res = await apiFetch<{ discovery: HerbariumDiscovery }>(`/api/herbarium/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    setDiscoveries((prev) => prev.map((d) => (d.id === id ? res.discovery : d)));
  };

  const handleDeleteDiscovery = async (id: string) => {
    if (isGuest) {
      const nextDisc = discoveries.filter((d) => d.id !== id);
      const nextGrowth = growthRecords.filter((g) => g.discoveryId !== id);
      setDiscoveries(nextDisc);
      setGrowthRecords(nextGrowth);
      persistGuestLocal(nextDisc, nextGrowth);
      return;
    }
    await apiFetch(`/api/herbarium/${id}`, { method: 'DELETE' });
    setDiscoveries((prev) => prev.filter((d) => d.id !== id));
    setGrowthRecords((prev) => prev.filter((g) => g.discoveryId !== id));
  };

  const handleAddGrowthRecord = async (payload: {
    discoveryId: string;
    photoUrl: string;
    heightCm: number;
    healthStatus: 'thriving' | 'stable' | 'needs_attention';
    notes: string;
  }) => {
    if (isGuest) {
      const target = discoveries.find((d) => d.id === payload.discoveryId);
      const rec: PlantGrowthRecord = {
        id: `guest-gr-${Date.now()}`,
        userId: 'guest',
        discoveryId: payload.discoveryId,
        speciesName: target?.commonName || 'Plant Specimen',
        photoUrl: payload.photoUrl,
        heightCm: payload.heightCm,
        healthStatus: payload.healthStatus,
        notes: payload.notes,
        recordedAt: new Date().toISOString(),
      };
      const next = [rec, ...growthRecords];
      setGrowthRecords(next);
      persistGuestLocal(discoveries, next);
      return;
    }
    const res = await apiFetch<{ record: PlantGrowthRecord }>('/api/growth', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setGrowthRecords((prev) => [res.record, ...prev]);
  };

  const handleScanComplete = async (res: IdentificationResult, imageUrl: string) => {
    if (res.xpAwarded > 0) {
      setCelebrationMsg(
        res.challengeCompleted
          ? `Earned +${res.xpAwarded} XP (including "${res.challengeCompleted}")!`
          : `New species discovered! +${res.xpAwarded} XP awarded.`,
      );
    }
    if (!isGuest && user) {
      await loadUserWorkspace(user, false);
    } else if (res.identified && res.species) {
      setScanHistory((prev) => [
        {
          id: res.scanId,
          userId: 'guest',
          imageHash: '',
          thumbnailUrl: imageUrl,
          detectedCategory: res.detectedCategory,
          identified: res.identified,
          speciesId: res.species?.id || null,
          commonName: res.species?.commonName || 'Uncertain',
          scientificName: res.species?.scientificName || '',
          confidence: res.confidence,
          uncertainReason: res.uncertainReason,
          alternativeSuggestions: res.alternativeSuggestions,
          qualityCheck: res.qualityCheck,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
  };

  const uniqueSpeciesCount = useMemo(
    () => new Set(discoveries.map((d) => d.scientificName.toLowerCase())).size,
    [discoveries],
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  if (!user || showAuthOverlay) {
    return (
      <SplashAndOnboarding
        initialMode={showAuthOverlay ? 'auth' : 'splash'}
        onAuthenticated={handleAuthenticated}
        onCancel={user ? () => setShowAuthOverlay(false) : undefined}
      />
    );
  }

  const navigate = (next: PageRoute) => {
    setFeaturedSelected(null);
    setRoute(next);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const xpProgress = user.xp % 100;
  const activeDailyChallenge = challenges.find((c) => c.cadence === 'daily');

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] dark:bg-[#070D0A] text-[#0D1A13] dark:text-[#F4F3EE] transition-colors">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-emerald-900/10 dark:border-emerald-200/10 bg-[#FAF9F5]/90 dark:bg-[#070D0A]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Title */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="p-2 -ml-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="text-xl font-semibold tracking-tight font-display whitespace-nowrap shrink-0 text-[#0D1A13] dark:text-[#F4F3EE]"
            >
              Verdexa
            </button>
          </div>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#3B4D43] dark:text-[#B9C7BE]">
            {(
              [
                { id: 'dashboard', label: 'Explore' },
                { id: 'encyclopedia', label: 'Encyclopedia' },
                { id: 'herbarium', label: 'Herbarium' },
                { id: 'map', label: 'Map' },
                { id: 'assistant', label: 'BioCam AI' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors ${
                  route === item.id
                    ? 'border-emerald-700 text-[#0D1A13] dark:border-emerald-400 dark:text-white'
                    : 'border-transparent hover:text-[#0D1A13] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => navigate('scanner')}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4" />
              Scan Species
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Full Workspace Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] bg-[#FAF9F5] dark:bg-[#0B1410] border-r border-emerald-900/15 dark:border-emerald-200/15 p-5 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-emerald-900/10 dark:border-emerald-100/10">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/aistudio/image_38f7fba1.png"
                    alt="Verdexa"
                    className="w-9 h-9 rounded-xl object-cover"
                  />
                  <div>
                    <div className="text-sm font-semibold">Verdexa</div>
                    <div className="text-[11px] text-[#56695E] dark:text-[#8CA094]">
                      By Eta Helix
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
                  aria-label="Close navigation menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 space-y-1">
                {(
                  [
                    { id: 'dashboard', label: 'Home Dashboard', icon: Compass },
                    { id: 'scanner', label: 'AI Camera Scanner', icon: Camera },
                    { id: 'encyclopedia', label: 'Species Encyclopedia', icon: BookOpen },
                    { id: 'herbarium', label: 'My Herbarium', icon: Leaf },
                    { id: 'timeline', label: 'Plant Growth Timeline', icon: Sprout },
                    { id: 'health', label: 'Plant Health Diagnosis', icon: HeartPulse },
                    { id: 'progress', label: 'Progress & Challenges', icon: Award },
                    { id: 'map', label: 'Nature Discovery Map', icon: MapIcon },
                    { id: 'assistant', label: 'BioCam AI Assistant', icon: Bot },
                    {
                      id: 'notifications',
                      label: `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
                      icon: Bell,
                    },
                    { id: 'settings', label: 'Profile & Settings', icon: Settings },
                    { id: 'privacy', label: 'Privacy Policy', icon: Shield },
                    { id: 'help', label: 'Help & Support', icon: HelpCircle },
                    { id: 'about', label: 'About Eta Helix', icon: Info },
                    { id: 'admin', label: 'Admin Portal', icon: ShieldCheck },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors text-left ${
                        route === item.id
                          ? 'bg-emerald-700 text-white'
                          : 'text-[#27382E] dark:text-[#CBD7D0] hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-emerald-900/10 dark:border-emerald-100/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDarkMode((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 px-3 py-2 text-xs font-medium"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {darkMode ? 'Light' : 'Dark'}
                </button>
                <PWAInstallButton />
              </div>
              {isGuest && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setShowAuthOverlay(true);
                  }}
                  className="w-full rounded-xl bg-emerald-700 py-2 text-xs font-medium text-white"
                >
                  Sign In / Create Account
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
        {featuredSelected ? (
          <SpeciesDetailView
            species={featuredSelected}
            isGuest={isGuest}
            onBack={() => setFeaturedSelected(null)}
            onSaveToHerbarium={handleSaveToHerbarium}
          />
        ) : route === 'dashboard' ? (
          <div className="space-y-10">
            {/* Hero Dashboard Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 rounded-3xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-7 md:p-9 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                      Welcome back, {user.name} · Explore Nature. One Snap at a Time.
                    </span>
                    <div className="flex items-center gap-2">
                      <PWAInstallButton />
                      <button
                        type="button"
                        onClick={() => setDarkMode((v) => !v)}
                        className="p-2 rounded-lg border border-emerald-900/15 dark:border-emerald-200/15 hover:bg-black/5 dark:hover:bg-white/5"
                        aria-label="Toggle theme"
                      >
                        {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <h1 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE] text-balance leading-[1.12]">
                    Decode living flora with clinical botanical precision.
                  </h1>
                  <p className="mt-4 text-sm sm:text-base text-[#3B4D43] dark:text-[#B9C7BE] max-w-2xl leading-relaxed">
                    Identify plants, trees, flowers, herbs, seeds, and fungi in seconds, diagnose
                    plant health stress, and grow your private digital herbarium.
                  </p>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('scanner')}
                    className="inline-flex items-center gap-2.5 rounded-2xl bg-emerald-700 px-6 py-3.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
                  >
                    <Camera className="w-5 h-5" />
                    Launch AI Camera Scanner
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('health')}
                    className="inline-flex items-center gap-2 rounded-2xl border border-emerald-900/15 dark:border-emerald-200/15 px-5 py-3.5 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                  >
                    <HeartPulse className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                    Diagnose Plant Health
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 relative rounded-3xl overflow-hidden border border-emerald-900/15 dark:border-emerald-200/15 min-h-[280px]">
                <img
                  src="/src/assets/images/hero_botanical_canopy_1797525224729.jpg"
                  alt="Emerald botanical canopy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover min-h-[280px]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-6 flex flex-col justify-end text-white">
                  <div className="text-xs text-emerald-300 font-medium">
                    Verdexa BioCam Engine
                  </div>
                  <div className="mt-1 text-xl font-semibold font-display">
                    11 Botanical Taxa & Pathology Detection
                  </div>
                </div>
              </div>
            </section>

            {/* Full-width 4-column Explorer KPI Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
                <div className="flex items-center justify-between text-xs text-[#56695E] dark:text-[#8CA094]">
                  <span>Daily Streak</span>
                  <Flame className="w-4 h-4 text-amber-500" />
                </div>
                <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums">
                  {user.streak} days
                </div>
                <div className="mt-1 text-xs text-[#56695E] dark:text-[#8CA094]">
                  Best: {user.longestStreak} days
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
                <div className="text-xs text-[#56695E] dark:text-[#8CA094]">Total Discoveries</div>
                <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums">
                  {discoveries.length}
                </div>
                <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                  {uniqueSpeciesCount} unique species
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
                <div className="text-xs text-[#56695E] dark:text-[#8CA094]">Explorer Level</div>
                <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums">
                  Level {user.level}
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-emerald-900/10 dark:bg-emerald-100/10 overflow-hidden">
                  <div
                    style={{ width: `${xpProgress}%` }}
                    className="h-full bg-emerald-600 rounded-full"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('progress')}
                className="text-left rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5 hover:border-emerald-600/45 transition-colors"
              >
                <div className="flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                  <span>Daily Challenge</span>
                  <Target className="w-4 h-4" />
                </div>
                <div className="mt-1.5 text-sm font-semibold line-clamp-1">
                  {activeDailyChallenge?.title || 'Daily Field Snap'}
                </div>
                <div className="mt-1 text-xs text-[#56695E] dark:text-[#8CA094] font-mono">
                  +{activeDailyChallenge?.xpReward || 25} XP Reward
                </div>
              </button>
            </section>

            {/* Interactive 3D Specimen Explorer */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                    Interactive 3D Botanical Specimen Lab
                  </h2>
                  <p className="text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
                    Rotate, zoom, and explode anatomical layers of Monstera, Lotus, and Chanterelle
                    specimens.
                  </p>
                </div>
              </div>
              <Botanical3DViewer />
            </section>

            {/* Featured Species */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                  Featured Botanical Species
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('encyclopedia')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline"
                >
                  View Full Encyclopedia
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {speciesList.slice(0, 4).map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setFeaturedSelected(sp)}
                    className="group text-left rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] overflow-hidden hover:border-emerald-600/45 transition-colors"
                  >
                    <div className="h-44 overflow-hidden bg-[#07120D]">
                      <img
                        src={sp.imageUrl}
                        alt={sp.commonName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-4">
                      <div className="text-xs text-emerald-800 dark:text-emerald-300 capitalize">
                        {sp.category} · {sp.family}
                      </div>
                      <h3 className="mt-1 text-base font-semibold">{sp.commonName}</h3>
                      <p className="text-xs italic text-[#56695E] dark:text-[#8CA094]">
                        {sp.scientificName}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Recent Discoveries */}
            <section className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Recent Herbarium Discoveries</h2>
                <button
                  type="button"
                  onClick={() => navigate('herbarium')}
                  className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline"
                >
                  Open My Herbarium
                </button>
              </div>
              {discoveries.length === 0 ? (
                <p className="mt-3 text-sm text-[#56695E] dark:text-[#8CA094]">
                  No specimens cataloged yet. Launch the AI Camera Scanner to snap your first plant!
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {discoveries.slice(0, 4).map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-emerald-900/10 dark:border-emerald-100/10 overflow-hidden"
                    >
                      <img
                        src={d.imageUrl}
                        alt={d.commonName}
                        className="w-full h-32 object-cover"
                      />
                      <div className="p-3">
                        <div className="text-xs text-emerald-700 dark:text-emerald-300 capitalize">
                          {d.category} · {new Date(d.discoveredAt).toLocaleDateString()}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold truncate">{d.commonName}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : route === 'scanner' ? (
          <AICameraScanner
            isGuest={isGuest}
            scanHistory={scanHistory}
            onScanComplete={handleScanComplete}
            onSaveToHerbarium={handleSaveToHerbarium}
          />
        ) : route === 'encyclopedia' ? (
          <SpeciesEncyclopedia
            speciesList={speciesList}
            isGuest={isGuest}
            onSaveToHerbarium={handleSaveToHerbarium}
          />
        ) : route === 'herbarium' || route === 'timeline' ? (
          <HerbariumView
            discoveries={discoveries}
            growthRecords={growthRecords}
            isGuest={isGuest}
            initialSubTab={route === 'timeline' ? 'timeline' : 'collection'}
            onUpdateDiscovery={handleUpdateDiscovery}
            onDeleteDiscovery={handleDeleteDiscovery}
            onAddGrowthRecord={handleAddGrowthRecord}
            onOpenScanner={() => navigate('scanner')}
          />
        ) : route === 'health' ? (
          <PlantHealthDiagnosis />
        ) : route === 'progress' ? (
          <ProgressAndChallenges
            user={user}
            uniqueSpeciesCount={uniqueSpeciesCount}
            challenges={challenges}
            achievements={achievements}
            xpEvents={xpEvents}
            leaderboard={leaderboard}
            recentCelebration={celebrationMsg}
            onDismissCelebration={() => setCelebrationMsg(null)}
          />
        ) : route === 'map' ? (
          <NatureDiscoveryMap discoveries={discoveries} />
        ) : route === 'assistant' ? (
          <BioCamAssistant defaultLanguage={user.preferredLanguage} />
        ) : route === 'notifications' ? (
          <NotificationsPage
            notifications={notifications}
            onMarkAllRead={async () => {
              if (!isGuest) {
                await apiFetch('/api/notifications/read-all', { method: 'POST' });
              }
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
            }}
          />
        ) : route === 'settings' ? (
          <ProfileAndSettingsPage
            user={user}
            isGuest={isGuest}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((v) => !v)}
            onUpdateProfile={async (updates) => {
              if (!isGuest) {
                const res = await apiFetch<{ user: UserProfile }>('/api/me', {
                  method: 'PATCH',
                  body: JSON.stringify(updates),
                });
                setUser(res.user);
              } else {
                setUser((prev) => (prev ? { ...prev, ...updates } : prev));
              }
            }}
            onSignOut={() => {
              setAuthToken(null);
              setUser(null);
              setDiscoveries([]);
              setGrowthRecords([]);
              setScanHistory([]);
            }}
            onOpenAuth={() => setShowAuthOverlay(true)}
          />
        ) : route === 'privacy' ? (
          <PrivacyPolicyPage />
        ) : route === 'help' ? (
          <HelpSupportPage />
        ) : route === 'about' ? (
          <AboutEtaHelixPage />
        ) : (
          <AdminPortal />
        )}
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar (under 15% mobile height cap) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#FAF9F5]/95 dark:bg-[#070D0A]/95 backdrop-blur-md border-t border-emerald-900/12 dark:border-emerald-200/12 grid grid-cols-5 items-center">
        {(
          [
            { id: 'dashboard', label: 'Home', icon: Compass },
            { id: 'herbarium', label: 'Herbarium', icon: Leaf },
            { id: 'scanner', label: 'Scan', icon: Camera },
            { id: 'map', label: 'Map', icon: MapIcon },
            { id: 'assistant', label: 'BioCam', icon: Bot },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium ${
                active
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-[#56695E] dark:text-[#8CA094]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="mt-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Clean Quiet Application Footer */}
      <footer className="hidden md:block border-t border-emerald-900/10 dark:border-emerald-200/10 bg-[#FAF9F5] dark:bg-[#070D0A] py-6">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#56695E] dark:text-[#8CA094]">
          <div>
            <strong className="text-[#0D1A13] dark:text-[#F4F3EE]">
              Designed and Developed by Eta Helix
            </strong>{' '}
            · Verdexa — Explore Nature. One Snap at a Time.
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => navigate('about')} className="hover:underline">
              About Eta Helix
            </button>
            <button type="button" onClick={() => navigate('privacy')} className="hover:underline">
              Privacy Policy
            </button>
            <button type="button" onClick={() => navigate('help')} className="hover:underline">
              Help & Support
            </button>
            <button type="button" onClick={() => navigate('admin')} className="hover:underline">
              Admin Portal
            </button>
          </div>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
