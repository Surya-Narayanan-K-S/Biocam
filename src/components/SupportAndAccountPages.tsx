import React, { useState } from 'react';
import { Bell, Check, HelpCircle, Lock, Moon, Send, Shield, Sun, User } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { AssistantLanguage, NotificationItem, UserProfile } from '../types.ts';
import { PWAInstallButton } from './PWAWidgets.tsx';

export const NotificationsPage: React.FC<{
  notifications: NotificationItem[];
  onMarkAllRead: () => Promise<void>;
}> = ({ notifications, onMarkAllRead }) => (
  <div className="space-y-6">
    <div className="flex items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">Notifications</h1>
        <p className="mt-1 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
          Milestone alerts, challenge completions, and field updates.
        </p>
      </div>
      {notifications.some((n) => !n.read) && (
        <button
          type="button"
          onClick={onMarkAllRead}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 px-3.5 py-2 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
        >
          <Check className="w-3.5 h-3.5" />
          Mark all read
        </button>
      )}
    </div>

    {notifications.length === 0 ? (
      <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-10 text-center">
        <Bell className="w-8 h-8 text-emerald-700 dark:text-emerald-300 mx-auto" />
        <p className="mt-3 text-sm text-[#56695E] dark:text-[#8CA094]">
          You are all caught up. Scan new botanical specimens to unlock milestones.
        </p>
      </div>
    ) : (
      <div className="space-y-3">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`rounded-2xl border p-4 ${
              n.read
                ? 'border-emerald-900/10 dark:border-emerald-200/10 bg-white dark:bg-[#0D1712]'
                : 'border-emerald-600/35 bg-emerald-50/70 dark:bg-emerald-950/35'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-[#56695E] dark:text-[#8CA094]">
              <span className="capitalize font-medium text-emerald-800 dark:text-emerald-300">
                {n.type}
              </span>
              <span>{new Date(n.createdAt).toLocaleString()}</span>
            </div>
            <h2 className="mt-1 text-sm font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
              {n.title}
            </h2>
            <p className="mt-0.5 text-xs text-[#3B4D43] dark:text-[#B9C7BE]">{n.message}</p>
          </div>
        ))}
      </div>
    )}
  </div>
);

export const ProfileAndSettingsPage: React.FC<{
  user: UserProfile;
  isGuest: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onUpdateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onSignOut: () => void;
  onOpenAuth: () => void;
}> = ({
  user,
  isGuest,
  darkMode,
  onToggleDarkMode,
  onUpdateProfile,
  onSignOut,
  onOpenAuth,
}) => {
  const [name, setName] = useState(user.name);
  const [lang, setLang] = useState<AssistantLanguage>(user.preferredLanguage);
  const [privateLoc, setPrivateLoc] = useState(user.locationPrivacyDefault);
  const [saved, setSaved] = useState(false);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({
      name,
      preferredLanguage: lang,
      locationPrivacyDefault: privateLoc,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
          Profile & Settings
        </h1>
        <p className="mt-1 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
          Manage your explorer identity, theme preference, BioCam language, and location privacy.
        </p>
      </div>

      <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <div>
            <div className="text-lg font-semibold">{user.name}</div>
            <div className="text-xs text-[#56695E] dark:text-[#8CA094]">
              {user.email} · Level {user.level} · {user.xp} XP
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <PWAInstallButton variant="card" />
          {isGuest ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Sign In / Register
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 px-4 py-2.5 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
            >
              Sign Out
            </button>
          )}
        </div>
      </div>

      <form
        onSubmit={saveSettings}
        className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 space-y-5"
      >
        <h2 className="text-lg font-semibold">Preferences</h2>

        <div className="flex items-center justify-between py-2 border-b border-emerald-900/10 dark:border-emerald-100/10">
          <div>
            <div className="text-sm font-medium">Appearance Theme</div>
            <div className="text-xs text-[#56695E] dark:text-[#8CA094]">
              Switch between Ivory Daylight and Obsidian Canopy dark mode
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 px-3.5 py-2 text-xs font-medium"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1">Display Name</label>
          <input
            type="text"
            value={name}
            disabled={isGuest}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3.5 py-2.5 text-sm disabled:opacity-60"
          />
        </div>

        <div>
          <label className="block text-xs font-medium mb-1">BioCam Assistant Default Language</label>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as AssistantLanguage)}
            className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3.5 py-2.5 text-sm"
          >
            <option value="en">English</option>
            <option value="ta">Tamil (தமிழ்)</option>
            <option value="hi">Hindi (हिन्दी)</option>
          </select>
        </div>

        <label className="flex items-center justify-between gap-4 cursor-pointer py-2">
          <div>
            <div className="text-sm font-medium flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
              Keep Discovery Locations Private by Default
            </div>
            <div className="text-xs text-[#56695E] dark:text-[#8CA094]">
              GPS coordinates are never captured or shared without explicit per-action permission.
            </div>
          </div>
          <input
            type="checkbox"
            checked={privateLoc}
            onChange={(e) => setPrivateLoc(e.target.checked)}
            className="w-4 h-4 accent-emerald-700"
          />
        </label>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-medium text-white hover:bg-emerald-800"
          >
            Save Preferences
          </button>
          {saved && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
              Preferences saved
            </span>
          )}
        </div>
      </form>
    </div>
  );
};

export const PrivacyPolicyPage: React.FC = () => (
  <div className="max-w-3xl space-y-6">
    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
      <Shield className="w-5 h-5" />
      <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">Privacy Policy</h1>
    </div>
    <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 md:p-8 space-y-4 text-sm text-[#27382E] dark:text-[#CBD7D0] leading-relaxed">
      <p>
        <strong>1. Location Privacy by Default:</strong> Verdexa by Eta Helix never accesses your
        device GPS unless you explicitly click &ldquo;Tag GPS&rdquo; or &ldquo;Center on My
        GPS&rdquo; and grant browser permission. Saved coordinates remain private by default.
      </p>
      <p>
        <strong>2. Botanical Image Processing:</strong> Photographs submitted to BioCam Vision
        Scanner or Plant Health Diagnosis are validated on the server and sent strictly for
        real-time taxonomic or pathology analysis without exposing API credentials to the browser.
      </p>
      <p>
        <strong>3. Edibility & Toxicity Safety:</strong> Verdexa never certifies that any wild
        plant, fruit, seed, or fungus is safe to eat based solely on image recognition. Always
        consult a qualified botanist or mycologist prior to ingestion.
      </p>
      <p>
        <strong>4. Account Security:</strong> Passwords are protected with per-user cryptographic
        scrypt hashing on the server, and session tokens stay strictly in memory.
      </p>
    </div>
  </div>
);

export const HelpSupportPage: React.FC = () => {
  const [category, setCategory] = useState('Identification Question');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({ category, message }),
      });
      setSent(true);
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send feedback.');
    }
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
        <HelpCircle className="w-5 h-5" />
        <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
          Help & Support
        </h1>
      </div>

      <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 space-y-3 text-sm text-[#27382E] dark:text-[#CBD7D0]">
        <h2 className="text-base font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
          Tips for High-Confidence Botanical Scans
        </h2>
        <p>1. Capture sharp daylight photographs showing leaf venation, margins, and stem nodes.</p>
        <p>2. Use Multi-Image Mode (up to 4 photos) to include flowers, fruit, bark, or undersides.</p>
        <p>3. If BioCam reports an uncertain match, follow its recommended next-angle guidance.</p>
      </div>

      <form
        onSubmit={submitFeedback}
        className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 space-y-4"
      >
        <h2 className="text-base font-semibold">Send Feedback to Eta Helix</h2>
        {sent && (
          <div className="rounded-xl border border-emerald-600/30 bg-emerald-50 dark:bg-emerald-950/50 p-3 text-xs text-emerald-900 dark:text-emerald-200">
            Thank you. Your message has been delivered to the Eta Helix team.
          </div>
        )}
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <div>
          <label className="block text-xs font-medium mb-1">Topic</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3 py-2 text-sm"
          >
            <option>Identification Question</option>
            <option>Feature Request</option>
            <option>Bug Report</option>
            <option>Botanical Data Suggestion</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Message</label>
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share your experience or suggest a botanical species..."
            className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] p-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-medium text-white hover:bg-emerald-800"
        >
          <Send className="w-3.5 h-3.5" />
          Submit Feedback
        </button>
      </form>
    </div>
  );
};

export const AboutEtaHelixPage: React.FC = () => (
  <div className="max-w-3xl space-y-6">
    <div className="rounded-3xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] p-7 md:p-9 space-y-5">
      <div className="flex items-center gap-4">
        <img
          src="/assets/aistudio/image_38f7fba1.png"
          alt="Verdexa by Eta Helix"
          className="w-20 h-20 rounded-2xl object-cover border border-emerald-500/25"
        />
        <div>
          <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">Verdexa</h1>
          <p className="text-sm text-emerald-700 dark:text-emerald-300">
            Explore Nature. One Snap at a Time.
          </p>
        </div>
      </div>

      <p className="text-sm text-[#27382E] dark:text-[#CBD7D0] leading-relaxed">
        Verdexa is an intelligent botanical identification, plant health pathology, and personal
        herbarium platform created to help naturalists, students, gardeners, and researchers study
        Earth&apos;s flora responsibly.
      </p>

      <div className="pt-4 border-t border-emerald-900/10 dark:border-emerald-100/10">
        <div className="text-base font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
          Designed and Developed by Eta Helix
        </div>
        <p className="mt-1 text-xs text-[#56695E] dark:text-[#8CA094]">
          Crafted with computer vision species recognition, interactive 3D botanical specimens,
          private-by-default biodiversity mapping, and multilingual BioCam AI support in English,
          Tamil, and Hindi.
        </p>
      </div>
    </div>
  </div>
);
