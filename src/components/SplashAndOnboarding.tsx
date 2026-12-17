import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Camera, Compass, Eye, EyeOff, KeyRound, Leaf, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';

interface SplashAndAuthProps {
  onAuthenticated: (user: UserProfile, isGuest: boolean) => void;
  onCancel?: () => void;
  initialMode?: 'splash' | 'auth';
}

const ONBOARDING_SLIDES = [
  {
    title: 'Explore Nature. One Snap at a Time.',
    subtitle:
      'Point your camera at plants, flowers, trees, herbs, seeds, or fungi for instant AI-powered taxonomic identification.',
  },
  {
    title: 'Build Your Living Digital Herbarium',
    subtitle:
      'Catalog discoveries, log periodic plant growth timelines, and keep GPS coordinates strictly private by default.',
  },
  {
    title: 'Multilingual BioCam AI & Plant Health',
    subtitle:
      'Diagnose leaf spots or nutrient stress and chat with BioCam AI in English, Tamil, or Hindi.',
  },
];

export const SplashAndOnboarding: React.FC<SplashAndAuthProps> = ({
  onAuthenticated,
  onCancel,
  initialMode = 'splash',
}) => {
  const [stage, setStage] = useState<'splash' | 'onboarding' | 'auth'>(initialMode);
  const [slide, setSlide] = useState(0);
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resetRequested, setResetRequested] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);

  useEffect(() => {
    if (stage !== 'splash') return;
    const timer = window.setTimeout(() => setStage('onboarding'), 1700);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, name, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (!resetRequested) {
        const res = await apiFetch<{ sent: boolean; message: string }>(
          '/api/auth/forgot-password',
          {
            method: 'POST',
            body: JSON.stringify({ email }),
          },
        );
        setResetRequested(true);
        setNotice(res.message);
      } else {
        await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email, code: resetCode, newPassword: password }),
        });
        setNotice('Password updated successfully. You can now sign in.');
        setAuthTab('login');
        setResetRequested(false);
        setResetCode('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password recovery failed.');
    } finally {
      setLoading(false);
    }
  };

  const enterGuestMode = () => {
    setAuthToken(null);
    onAuthenticated(
      {
        id: 'guest',
        email: 'guest@verdexa.local',
        name: 'Guest Explorer',
        role: 'guest',
        xp: 0,
        level: 1,
        streak: 0,
        longestStreak: 0,
        lastDiscoveryDate: null,
        preferredLanguage: 'en',
        locationPrivacyDefault: true,
        createdAt: new Date().toISOString(),
      },
      true,
    );
  };

  return (
    <div className="min-h-screen bg-[#070D0A] text-[#F4F3EE] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Subtle animated botanical canopy backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20 bg-cover bg-center"
        style={{ backgroundImage: "url('/src/assets/images/hero_botanical_canopy_1797525224729.jpg')" }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070D0A]/80 via-[#070D0A]/85 to-[#070D0A]" />

      <AnimatePresence mode="wait">
        {stage === 'splash' && (
          <motion.div
            key="splash"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.5 }}
            className="relative z-10 flex flex-col items-center text-center max-w-md"
          >
            <motion.div
              animate={{ scale: [0.96, 1.02, 1] }}
              transition={{ duration: 1.4, ease: 'easeOut' }}
              className="w-44 h-44 rounded-3xl overflow-hidden shadow-2xl border border-emerald-400/25 bg-[#04140D]"
            >
              <img
                src="/assets/aistudio/image_38f7fba1.png"
                alt="Verdexa by Eta Helix"
                className="w-full h-full object-cover"
              />
            </motion.div>
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-white">Verdexa</h1>
            <p className="mt-2 text-sm text-emerald-300">Explore Nature. One Snap at a Time.</p>
            <p className="mt-4 text-xs text-emerald-100/60">Designed and Developed by Eta Helix</p>
          </motion.div>
        )}

        {stage === 'onboarding' && (
          <motion.div
            key="onboarding"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="relative z-10 w-full max-w-xl rounded-3xl border border-emerald-400/20 bg-[#0D1712]/90 p-7 md:p-9 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/image_38f7fba1.png"
                  alt="Verdexa logo"
                  className="w-11 h-11 rounded-xl object-cover border border-emerald-400/25"
                />
                <div>
                  <div className="text-base font-semibold text-white">Verdexa</div>
                  <div className="text-xs text-emerald-300/80">Eta Helix Botanical Platform</div>
                </div>
              </div>
              <button
                type="button"
                onClick={enterGuestMode}
                className="text-xs font-medium text-emerald-200/80 hover:text-white transition-colors px-3 py-1.5"
              >
                Explore as Guest
              </button>
            </div>

            <div className="mt-8 min-h-[150px]">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-300 mb-3">
                {slide === 0 ? (
                  <Camera className="w-4 h-4" />
                ) : slide === 1 ? (
                  <Leaf className="w-4 h-4" />
                ) : (
                  <Compass className="w-4 h-4" />
                )}
                <span>0{slide + 1} / 03</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-semibold text-white text-balance leading-tight">
                {ONBOARDING_SLIDES[slide].title}
              </h2>
              <p className="mt-3 text-sm md:text-base text-emerald-100/75 leading-relaxed">
                {ONBOARDING_SLIDES[slide].subtitle}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {ONBOARDING_SLIDES.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSlide(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all ${
                      slide === idx ? 'w-7 bg-emerald-400' : 'w-2 bg-emerald-100/25'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-3">
                {slide < ONBOARDING_SLIDES.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setSlide((s) => s + 1)}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 transition-colors"
                  >
                    Next
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStage('auth')}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 transition-colors"
                  >
                    Continue to Verdexa
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {stage === 'auth' && (
          <motion.div
            key="auth"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-emerald-400/20 bg-[#0D1712]/95 p-7 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/image_38f7fba1.png"
                  alt="Verdexa"
                  className="w-10 h-10 rounded-xl object-cover border border-emerald-400/25"
                />
                <div>
                  <h2 className="text-xl font-semibold text-white">Verdexa Explorer</h2>
                  <p className="text-xs text-emerald-200/70">Explore Nature. One Snap at a Time.</p>
                </div>
              </div>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="text-xs text-emerald-200/80 hover:text-white px-2 py-1"
                >
                  Close
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#070D0A] p-1 mb-5">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setError(null);
                  setNotice(null);
                }}
                className={`py-2 text-xs font-medium rounded-lg transition-colors ${
                  authTab === 'login' ? 'bg-emerald-700 text-white' : 'text-emerald-100/70 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('register');
                  setError(null);
                  setNotice(null);
                }}
                className={`py-2 text-xs font-medium rounded-lg transition-colors ${
                  authTab === 'register' ? 'bg-emerald-700 text-white' : 'text-emerald-100/70 hover:text-white'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('forgot');
                  setError(null);
                  setNotice(null);
                }}
                className={`py-2 text-xs font-medium rounded-lg transition-colors ${
                  authTab === 'forgot' ? 'bg-emerald-700 text-white' : 'text-emerald-100/70 hover:text-white'
                }`}
              >
                Reset
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/35 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}
            {notice && (
              <div className="mb-4 rounded-xl border border-emerald-500/35 bg-emerald-950/70 px-3.5 py-2.5 text-xs text-emerald-100">
                <p>{notice}</p>
              </div>
            )}

            {authTab === 'login' && (
              <form onSubmit={handleLogin} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-emerald-100/80 mb-1">Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-emerald-300/60 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="botanist@example.com"
                      className="w-full rounded-xl border border-emerald-400/20 bg-[#070D0A] pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-emerald-100/35 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-emerald-100/80 mb-1">Password</label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-emerald-300/60 absolute left-3 top-3" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full rounded-xl border border-emerald-400/20 bg-[#070D0A] pl-9 pr-10 py-2.5 text-sm text-white placeholder:text-emerald-100/35 focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3 top-2.5 text-emerald-200/60 hover:text-white"
                      aria-label="Toggle password visibility"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            )}

            {authTab === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-emerald-100/80 mb-1">Explorer Name</label>
                  <div className="relative">
                    <UserPlus className="w-4 h-4 text-emerald-300/60 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Dr. Aarav Nair"
                      className="w-full rounded-xl border border-emerald-400/20 bg-[#070D0A] pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-emerald-100/35 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-emerald-100/80 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="botanist@example.com"
                    className="w-full rounded-xl border border-emerald-400/20 bg-[#070D0A] px-3.5 py-2.5 text-sm text-white placeholder:text-emerald-100/35 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-emerald-100/80 mb-1">Password</label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-emerald-400/20 bg-[#070D0A] px-3.5 py-2.5 text-sm text-white placeholder:text-emerald-100/35 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Creating Account...' : 'Create Explorer Account'}
                </button>
              </form>
            )}

            {authTab === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-emerald-100/80 mb-1">Account Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="botanist@example.com"
                    className="w-full rounded-xl border border-emerald-400/20 bg-[#070D0A] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                {resetRequested && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-emerald-100/80 mb-1">6-Digit Code</label>
                      <input
                        type="text"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder="123456"
                        className="w-full rounded-xl border border-emerald-400/20 bg-[#070D0A] px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-emerald-100/80 mb-1">New Password</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full rounded-xl border border-emerald-400/20 bg-[#070D0A] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                  </>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                >
                  {resetRequested ? 'Update Password' : 'Issue Recovery Code'}
                </button>
              </form>
            )}

            <div className="mt-5 pt-4 border-t border-emerald-400/15 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowGoogleModal(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/25 bg-[#070D0A] py-2.5 text-xs font-medium text-emerald-100 hover:bg-emerald-950/60 transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Sign in with Google
              </button>
              <button
                type="button"
                onClick={enterGuestMode}
                className="w-full rounded-xl py-2 text-xs font-medium text-emerald-300 hover:text-white transition-colors"
              >
                Continue in Guest Exploration Mode
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {showGoogleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-emerald-400/25 bg-[#0D1712] p-6 text-[#F4F3EE] shadow-2xl">
            <h3 className="text-base font-semibold text-white">Google Sign-In Status</h3>
            <p className="mt-2 text-xs text-emerald-100/80 leading-relaxed">
              Cloud OAuth provisioning is not active in this local workspace. You can create a full
              password-protected explorer account above or enter Guest Exploration Mode immediately
              with live AI identification.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowGoogleModal(false);
                  setAuthTab('register');
                }}
                className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-medium text-white hover:bg-emerald-500"
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowGoogleModal(false);
                  enterGuestMode();
                }}
                className="flex-1 rounded-xl border border-emerald-400/25 py-2 text-xs font-medium text-emerald-100 hover:bg-white/5"
              >
                Guest Mode
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
