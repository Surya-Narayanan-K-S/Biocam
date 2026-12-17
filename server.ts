import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  chatWithBioCamAssistant,
  diagnosePlantHealthWithGemini,
  identifySpeciesWithGemini,
  type ParsedImageInput,
} from './server/gemini.ts';
import {
  computeLevel,
  hashPassword,
  sanitizeUser,
  store,
  verifyPassword,
} from './server/store.ts';
import type {
  AchievementBadge,
  AssistantLanguage,
  HerbariumDiscovery,
  SpeciesCategory,
  SpeciesRecord,
} from './src/types.ts';

dotenv.config();

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface TokenPayload {
  sub: string;
  role: 'explorer' | 'admin' | 'guest';
  email: string;
  exp: number;
}

function signToken(payload: Omit<TokenPayload, 'exp'>): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    const verified = verifyToken(token);
    if (verified) {
      req.auth = verified;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const verified = verifyToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.auth = verified;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.auth?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    next();
  });
}

// Simple per-IP sliding-window rate limiter
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const timestamps = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (timestamps.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please pause briefly and try again.' });
      return;
    }
    timestamps.push(now);
    rateBuckets.set(key, timestamps);
    next();
  };
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function parseAndValidateImages(rawImages: unknown): ParsedImageInput[] {
  if (!Array.isArray(rawImages) || rawImages.length === 0 || rawImages.length > 4) {
    throw new Error('Provide between 1 and 4 valid images.');
  }
  return rawImages.map((item) => {
    if (typeof item !== 'string') {
      throw new Error('Invalid image payload format.');
    }
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(item.trim());
    if (!match) {
      throw new Error('Only JPEG, PNG, and WebP base64 images are supported.');
    }
    const mimeType = match[1] as ParsedImageInput['mimeType'];
    if (!ALLOWED_MIMES.has(mimeType)) {
      throw new Error('Unsupported image MIME type.');
    }
    const base64Data = match[2];
    const approxBytes = Math.floor((base64Data.length * 3) / 4);
    if (approxBytes > MAX_IMAGE_BYTES) {
      throw new Error('Each image must be under 8 MB.');
    }
    return { mimeType, base64Data };
  });
}

function sanitizeStoredImageUrl(rawUrl: unknown, fallback: string): string {
  if (typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/src/assets/') && !trimmed.includes('..')) {
    return trimmed;
  }
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(trimmed);
  if (!match) return fallback;
  const approxBytes = Math.floor((match[2].length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) return fallback;
  return trimmed;
}

function parseValidCoord(val: unknown, min: number, max: number): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  if (val < min || val > max) return null;
  return val;
}

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayDateString(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function computeAchievementsForUser(userId: string): AchievementBadge[] {
  const user = store.data.users.find((u) => u.id === userId);
  const userDiscoveries = store.data.discoveries.filter((d) => d.userId === userId);
  const uniqueSpeciesCount = new Set(userDiscoveries.map((d) => d.scientificName.toLowerCase())).size;
  const fungiCount = userDiscoveries.filter((d) => d.category === 'fungi').length;
  const treeCount = userDiscoveries.filter((d) => d.category === 'tree').length;
  const growthCount = store.data.growthRecords.filter((g) => g.userId === userId).length;
  const streak = user?.longestStreak ?? 0;

  return [
    {
      id: 'ach-first-snap',
      title: 'First Botanical Snap',
      description: 'Identify and catalog your very first wild or cultivated specimen.',
      thresholdLabel: '1 Discovery',
      unlocked: userDiscoveries.length >= 1,
      unlockedAt: userDiscoveries[0]?.discoveredAt,
    },
    {
      id: 'ach-apprentice',
      title: 'Botanist Apprentice',
      description: 'Catalog 5 unique biological species in My Herbarium.',
      thresholdLabel: '5 Unique Species',
      unlocked: uniqueSpeciesCount >= 5,
    },
    {
      id: 'ach-canopy',
      title: 'Canopy Explorer',
      description: 'Document a tree species and expand your regional habitat map.',
      thresholdLabel: '1 Tree Species',
      unlocked: treeCount >= 1,
    },
    {
      id: 'ach-mycology',
      title: 'Mycology Scout',
      description: 'Safely identify and log a fungal fruiting body specimen.',
      thresholdLabel: '1 Fungi Specimen',
      unlocked: fungiCount >= 1,
    },
    {
      id: 'ach-streak-7',
      title: '7-Day Field Streak',
      description: 'Maintain an uninterrupted 7-day botanical discovery streak.',
      thresholdLabel: '7-Day Streak',
      unlocked: streak >= 7,
    },
    {
      id: 'ach-growth',
      title: 'Herbarium Steward',
      description: 'Record 3 periodic photographs in Plant Growth Timelines.',
      thresholdLabel: '3 Growth Logs',
      unlocked: growthCount >= 3,
    },
  ];
}

function awardXpAndStreak(
  userId: string,
  baseXp: number,
  reason: string,
  detectedCategory: SpeciesCategory,
): { totalXpAwarded: number; completedChallengeTitle: string | null } {
  const user = store.data.users.find((u) => u.id === userId);
  if (!user) return { totalXpAwarded: 0, completedChallengeTitle: null };

  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();

  if (user.lastDiscoveryDate !== today) {
    if (user.lastDiscoveryDate === yesterday) {
      user.streak += 1;
    } else {
      user.streak = 1;
    }
    if (user.streak > user.longestStreak) {
      user.longestStreak = user.streak;
    }
    user.lastDiscoveryDate = today;
  }

  let totalXpAwarded = baseXp;
  if (baseXp > 0) {
    user.xp += baseXp;
    store.data.xpEvents.push({
      id: `xp-${crypto.randomUUID()}`,
      userId,
      amount: baseXp,
      reason,
      date: today,
      createdAt: new Date().toISOString(),
    });
  }

  // Check active daily/weekly challenges
  let completedChallengeTitle: string | null = null;
  for (const ch of store.data.challenges) {
    if (!ch.active) continue;
    const alreadyDoneToday = store.data.challengeCompletions.some((c) => {
      if (c.userId !== userId || c.challengeId !== ch.id) return false;
      if (ch.cadence === 'daily') return c.completedAt.slice(0, 10) === today;
      const diffDays = (Date.now() - new Date(c.completedAt).getTime()) / (1000 * 60 * 60 * 24);
      return diffDays < 7;
    });
    if (alreadyDoneToday) continue;

    if (ch.targetCategory === 'any' || ch.targetCategory === detectedCategory) {
      store.data.challengeCompletions.push({
        userId,
        challengeId: ch.id,
        completedAt: new Date().toISOString(),
        xpAwarded: ch.xpReward,
      });
      user.xp += ch.xpReward;
      totalXpAwarded += ch.xpReward;
      completedChallengeTitle = ch.title;
      store.data.xpEvents.push({
        id: `xp-${crypto.randomUUID()}`,
        userId,
        amount: ch.xpReward,
        reason: `Completed challenge: ${ch.title}`,
        date: today,
        createdAt: new Date().toISOString(),
      });
      store.data.notifications.unshift({
        id: `notif-${crypto.randomUUID()}`,
        userId,
        title: 'Challenge Completed',
        message: `You earned +${ch.xpReward} XP for completing "${ch.title}".`,
        type: 'challenge',
        read: false,
        createdAt: new Date().toISOString(),
      });
      break;
    }
  }

  const prevLevel = user.level;
  user.level = computeLevel(user.xp);
  if (user.level > prevLevel) {
    store.data.notifications.unshift({
      id: `notif-${crypto.randomUUID()}`,
      userId,
      title: `Explorer Level ${user.level}`,
      message: `Milestone reached! You advanced to Level ${user.level} with ${user.xp} XP.`,
      type: 'milestone',
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  return { totalXpAwarded, completedChallengeTitle };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '28mb' }));
  app.use(optionalAuth);

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'Verdexa API by Eta Helix' });
  });

  // Public species encyclopedia
  app.get('/api/species', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : 'all';
    const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    let list = store.data.species;
    if (category !== 'all') {
      list = list.filter((s) => s.category === category);
    }
    if (search) {
      list = list.filter(
        (s) =>
          s.commonName.toLowerCase().includes(search) ||
          s.scientificName.toLowerCase().includes(search) ||
          s.family.toLowerCase().includes(search) ||
          s.nativeRegion.toLowerCase().includes(search),
      );
    }
    res.json({ species: list });
  });

  // Auth: Register
  app.post('/api/auth/register', rateLimit(20, 60_000), (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!email || !email.includes('@') || email.length > 160) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (!name || name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (store.data.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const newUser = {
      id: `usr-${crypto.randomUUID()}`,
      email,
      name,
      role: 'explorer' as const,
      passwordHash: hash,
      salt,
      xp: 0,
      level: 1,
      streak: 0,
      longestStreak: 0,
      lastDiscoveryDate: null,
      preferredLanguage: 'en' as AssistantLanguage,
      locationPrivacyDefault: true,
      createdAt: new Date().toISOString(),
    };
    store.data.users.push(newUser);
    store.data.notifications.push({
      id: `notif-${crypto.randomUUID()}`,
      userId: newUser.id,
      title: 'Welcome to Verdexa',
      message: 'Start scanning plants, flowers, trees, or fungi to earn XP and build My Herbarium.',
      type: 'system',
      read: false,
      createdAt: new Date().toISOString(),
    });
    store.save();

    const token = signToken({ sub: newUser.id, role: newUser.role, email: newUser.email });
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  // Auth: Login
  app.post('/api/auth/login', rateLimit(25, 60_000), (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = store.data.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash, user.salt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = signToken({ sub: user.id, role: user.role, email: user.email });
    res.json({ token, user: sanitizeUser(user) });
  });

  // Auth: Forgot password & reset
  app.post('/api/auth/forgot-password', rateLimit(10, 60_000), (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const user = store.data.users.find((u) => u.email === email);
    if (user) {
      const code = String(crypto.randomInt(100000, 999999));
      store.data.passwordResets = store.data.passwordResets.filter((r) => r.email !== email);
      store.data.passwordResets.push({ email, code, expiresAt: Date.now() + 15 * 60 * 1000 });
      store.save();
      console.info(`[Verdexa Auth] Password recovery code generated for ${email}: ${code}`);
    }
    res.json({
      sent: true,
      message:
        'If an account matches that email, a 6-digit recovery code has been issued to the server log.',
    });
  });

  app.post('/api/auth/reset-password', rateLimit(5, 60_000), (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const code = typeof req.body.code === 'string' ? req.body.code.trim() : '';
    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    const entry = store.data.passwordResets.find(
      (r) => r.email === email && r.expiresAt > Date.now(),
    );
    const codeMatch =
      entry &&
      entry.code.length === code.length &&
      crypto.timingSafeEqual(Buffer.from(entry.code), Buffer.from(code));
    if (!entry || !codeMatch) {
      res.status(400).json({ error: 'Invalid or expired recovery code.' });
      return;
    }
    const user = store.data.users.find((u) => u.email === email);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const { hash, salt } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.salt = salt;
    store.data.passwordResets = store.data.passwordResets.filter((r) => r.email !== email);
    store.save();
    res.json({ ok: true });
  });

  // Auth: Current user profile
  app.get('/api/me', requireAuth, (req: AuthedRequest, res) => {
    const user = store.data.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  app.patch('/api/me', requireAuth, (req: AuthedRequest, res) => {
    const user = store.data.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    if (typeof req.body.name === 'string' && req.body.name.trim().length >= 2) {
      user.name = req.body.name.trim().slice(0, 80);
    }
    if (req.body.preferredLanguage === 'en' || req.body.preferredLanguage === 'ta' || req.body.preferredLanguage === 'hi') {
      user.preferredLanguage = req.body.preferredLanguage;
    }
    if (typeof req.body.locationPrivacyDefault === 'boolean') {
      user.locationPrivacyDefault = req.body.locationPrivacyDefault;
    }
    store.save();
    res.json({ user: sanitizeUser(user) });
  });

  // AI Species Identification (works for signed-in explorers and guests; persists & awards XP for signed-in users)
  app.post('/api/identify', rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const started = Date.now();
    const userId = req.auth?.sub || 'guest';
    try {
      const images = parseAndValidateImages(req.body.images);
      const categoryHint = typeof req.body.categoryHint === 'string' ? req.body.categoryHint : 'auto';
      const imageHash = crypto.createHash('sha256').update(images[0].base64Data).digest('hex');

      const aiResult = await identifySpeciesWithGemini(images, categoryHint);

      const duplicateImage =
        userId !== 'guest' &&
        store.data.scans.some((s) => s.userId === userId && s.imageHash === imageHash && s.identified);

      let matchedSpecies: SpeciesRecord | null = null;
      if (aiResult.identified && aiResult.scientificName) {
        const existing = store.data.species.find(
          (s) => s.scientificName.toLowerCase() === aiResult.scientificName.toLowerCase(),
        );
        if (existing) {
          matchedSpecies = existing;
        } else {
          matchedSpecies = {
            id: `sp-${crypto.randomUUID()}`,
            commonName: aiResult.commonName || 'Unclassified Botanical Specimen',
            scientificName: aiResult.scientificName,
            family: aiResult.family || 'Unknown family',
            category: aiResult.detectedCategory,
            imageUrl: req.body.images[0],
            nativeRegion: aiResult.nativeRegion,
            habitatClimate: aiResult.habitatClimate,
            growthCharacteristics: aiResult.growthCharacteristics,
            wateringRequirements: aiResult.wateringRequirements,
            sunlightRequirements: aiResult.sunlightRequirements,
            soilRequirements: aiResult.soilRequirements,
            floweringFruitingSeasons: aiResult.floweringFruitingSeasons,
            ecologicalImportance: aiResult.ecologicalImportance,
            conservationStatus: aiResult.conservationStatus,
            toxicityWarning: aiResult.toxicityWarning,
            edibilityNotice: aiResult.edibilityNotice,
            similarSpecies: aiResult.similarSpecies,
            verifiedByAdmin: false,
            createdAt: new Date().toISOString(),
          };
          store.data.species.unshift(matchedSpecies);
        }
      }

      const scanId = `scan-${crypto.randomUUID()}`;
      const scanRecord = {
        id: scanId,
        userId,
        imageHash,
        thumbnailUrl: req.body.images[0],
        detectedCategory: aiResult.detectedCategory,
        identified: aiResult.identified,
        speciesId: matchedSpecies?.id || null,
        commonName: aiResult.commonName || 'Uncertain Specimen',
        scientificName: aiResult.scientificName || '',
        confidence: Math.round(aiResult.confidence),
        uncertainReason: aiResult.uncertainReason,
        alternativeSuggestions: aiResult.alternativeSuggestions,
        qualityCheck: aiResult.qualityCheck,
        createdAt: new Date().toISOString(),
      };

      let xpAwarded = 0;
      let challengeCompleted: string | null = null;

      if (userId !== 'guest') {
        store.data.scans.unshift(scanRecord);

        if (aiResult.identified && matchedSpecies && !duplicateImage) {
          const isNewSpeciesForUser = !store.data.discoveries.some(
            (d) =>
              d.userId === userId &&
              d.scientificName.toLowerCase() === matchedSpecies!.scientificName.toLowerCase(),
          );
          const baseXp = isNewSpeciesForUser ? 10 : 0;
          const reward = awardXpAndStreak(
            userId,
            baseXp,
            isNewSpeciesForUser
              ? `Discovered new species: ${matchedSpecies.commonName}`
              : `Scanned ${matchedSpecies.commonName}`,
            aiResult.detectedCategory,
          );
          xpAwarded = reward.totalXpAwarded;
          challengeCompleted = reward.completedChallengeTitle;
        }
      }

      store.data.aiUsage.unshift({
        id: `ai-${crypto.randomUUID()}`,
        endpoint: 'identify',
        userId,
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - started,
        success: true,
        createdAt: new Date().toISOString(),
      });
      store.save();

      res.json({
        scanId,
        identified: aiResult.identified,
        confidence: Math.round(aiResult.confidence),
        detectedCategory: aiResult.detectedCategory,
        uncertainReason: aiResult.uncertainReason,
        additionalPhotoGuidance: aiResult.additionalPhotoGuidance,
        qualityCheck: aiResult.qualityCheck,
        species: matchedSpecies,
        alternativeSuggestions: aiResult.alternativeSuggestions,
        xpAwarded,
        duplicateImage,
        challengeCompleted,
      });
    } catch (error) {
      store.data.aiUsage.unshift({
        id: `ai-${crypto.randomUUID()}`,
        endpoint: 'identify',
        userId,
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - started,
        success: false,
        createdAt: new Date().toISOString(),
      });
      store.save();
      const message = error instanceof Error ? error.message : 'Identification failed.';
      res.status(400).json({ error: message });
    }
  });

  // Plant Health Diagnosis
  app.post('/api/diagnose', rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const started = Date.now();
    const userId = req.auth?.sub || 'guest';
    try {
      const images = parseAndValidateImages(req.body.images);
      const symptomsNote =
        typeof req.body.symptomsNote === 'string' ? req.body.symptomsNote.trim().slice(0, 400) : '';
      const result = await diagnosePlantHealthWithGemini(images, symptomsNote);

      store.data.aiUsage.unshift({
        id: `ai-${crypto.randomUUID()}`,
        endpoint: 'diagnose',
        userId,
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - started,
        success: true,
        createdAt: new Date().toISOString(),
      });
      store.save();

      res.json({
        diagnosis: {
          id: `diag-${crypto.randomUUID()}`,
          ...result,
          confidence: Math.round(result.confidence),
          createdAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      store.data.aiUsage.unshift({
        id: `ai-${crypto.randomUUID()}`,
        endpoint: 'diagnose',
        userId,
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - started,
        success: false,
        createdAt: new Date().toISOString(),
      });
      store.save();
      const message = error instanceof Error ? error.message : 'Diagnosis failed.';
      res.status(400).json({ error: message });
    }
  });

  // BioCam Multilingual AI Assistant (English, Tamil, Hindi)
  app.post('/api/assistant', rateLimit(25, 60_000), async (req: AuthedRequest, res) => {
    const started = Date.now();
    const userId = req.auth?.sub || 'guest';
    try {
      const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
      const language: AssistantLanguage =
        req.body.language === 'ta' || req.body.language === 'hi' ? req.body.language : 'en';
      const history = Array.isArray(req.body.history)
        ? req.body.history
            .filter(
              (h: unknown): h is { role: 'user' | 'assistant'; text: string } =>
                typeof h === 'object' &&
                h !== null &&
                ((h as { role?: string }).role === 'user' ||
                  (h as { role?: string }).role === 'assistant') &&
                typeof (h as { text?: string }).text === 'string',
            )
            .slice(-8)
        : [];

      if (!message || message.length > 1000) {
        res.status(400).json({ error: 'Enter a botanical question between 1 and 1000 characters.' });
        return;
      }

      const reply = await chatWithBioCamAssistant(message, language, history);

      store.data.aiUsage.unshift({
        id: `ai-${crypto.randomUUID()}`,
        endpoint: 'assistant',
        userId,
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - started,
        success: true,
        createdAt: new Date().toISOString(),
      });
      store.save();

      res.json({ reply, language });
    } catch (error) {
      store.data.aiUsage.unshift({
        id: `ai-${crypto.randomUUID()}`,
        endpoint: 'assistant',
        userId,
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - started,
        success: false,
        createdAt: new Date().toISOString(),
      });
      store.save();
      const msg = error instanceof Error ? error.message : 'Assistant request failed.';
      res.status(500).json({ error: msg });
    }
  });

  // Herbarium (Discoveries) CRUD
  app.get('/api/herbarium', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.auth!.sub;
    const discoveries = store.data.discoveries.filter((d) => d.userId === uid);
    const collections = store.data.collections.filter((c) => c.userId === uid);
    const growthRecords = store.data.growthRecords.filter((g) => g.userId === uid);
    const scans = store.data.scans.filter((s) => s.userId === uid);
    res.json({ discoveries, collections, growthRecords, scans });
  });

  app.post('/api/herbarium', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.auth!.sub;
    const speciesId = typeof req.body.speciesId === 'string' ? req.body.speciesId : '';
    const species = store.data.species.find((s) => s.id === speciesId);
    if (!species) {
      res.status(404).json({ error: 'Species record not found.' });
      return;
    }

    const imageUrl = sanitizeStoredImageUrl(req.body.imageUrl, species.imageUrl);
    const imageHash =
      typeof req.body.imageHash === 'string' && req.body.imageHash.length > 0
        ? req.body.imageHash.slice(0, 128)
        : crypto.createHash('sha256').update(`${species.id}:${imageUrl.slice(0, 128)}`).digest('hex');

    const user = store.data.users.find((u) => u.id === uid);
    const lat = parseValidCoord(req.body.latitude, -90, 90);
    const lng = parseValidCoord(req.body.longitude, -180, 180);
    const locationPrivate =
      typeof req.body.locationPrivate === 'boolean'
        ? req.body.locationPrivate
        : user?.locationPrivacyDefault ?? true;

    const discovery: HerbariumDiscovery = {
      id: `disc-${crypto.randomUUID()}`,
      userId: uid,
      speciesId: species.id,
      commonName: species.commonName,
      scientificName: species.scientificName,
      family: species.family,
      category: species.category,
      album: typeof req.body.album === 'string' && req.body.album.trim() ? req.body.album.trim().slice(0, 50) : 'Field Journal',
      isFavorite: Boolean(req.body.isFavorite),
      notes: typeof req.body.notes === 'string' ? req.body.notes.trim().slice(0, 1000) : '',
      latitude: lat,
      longitude: lng,
      locationLabel: typeof req.body.locationLabel === 'string' ? req.body.locationLabel.trim().slice(0, 120) : 'Private Field Site',
      locationPrivate,
      imageUrl,
      imageHash,
      confidence:
        typeof req.body.confidence === 'number' && Number.isFinite(req.body.confidence)
          ? Math.max(0, Math.min(100, Math.round(req.body.confidence)))
          : 95,
      discoveredAt: new Date().toISOString(),
      xpAwarded:
        typeof req.body.xpAwarded === 'number' && Number.isFinite(req.body.xpAwarded)
          ? Math.max(0, Math.min(100, Math.round(req.body.xpAwarded)))
          : 0,
    };

    store.data.discoveries.unshift(discovery);
    store.save();
    res.status(201).json({ discovery });
  });

  app.patch('/api/herbarium/:id', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.auth!.sub;
    const item = store.data.discoveries.find((d) => d.id === req.params.id && d.userId === uid);
    if (!item) {
      res.status(404).json({ error: 'Herbarium specimen not found.' });
      return;
    }
    if (typeof req.body.isFavorite === 'boolean') item.isFavorite = req.body.isFavorite;
    if (typeof req.body.notes === 'string') item.notes = req.body.notes.trim().slice(0, 1000);
    if (typeof req.body.album === 'string' && req.body.album.trim()) item.album = req.body.album.trim().slice(0, 50);
    if (typeof req.body.locationPrivate === 'boolean') item.locationPrivate = req.body.locationPrivate;
    if (typeof req.body.locationLabel === 'string') item.locationLabel = req.body.locationLabel.trim().slice(0, 120);
    const validLat = parseValidCoord(req.body.latitude, -90, 90);
    const validLng = parseValidCoord(req.body.longitude, -180, 180);
    if (validLat !== null && validLng !== null) {
      item.latitude = validLat;
      item.longitude = validLng;
    }
    store.save();
    res.json({ discovery: item });
  });

  app.delete('/api/herbarium/:id', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.auth!.sub;
    const before = store.data.discoveries.length;
    store.data.discoveries = store.data.discoveries.filter(
      (d) => !(d.id === req.params.id && d.userId === uid),
    );
    if (store.data.discoveries.length === before) {
      res.status(404).json({ error: 'Specimen not found.' });
      return;
    }
    store.data.growthRecords = store.data.growthRecords.filter(
      (g) => !(g.discoveryId === req.params.id && g.userId === uid),
    );
    store.save();
    res.json({ ok: true });
  });

  // Growth Timeline Records
  app.post('/api/growth', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.auth!.sub;
    const discoveryId = typeof req.body.discoveryId === 'string' ? req.body.discoveryId : '';
    const discovery = store.data.discoveries.find((d) => d.id === discoveryId && d.userId === uid);
    if (!discovery) {
      res.status(404).json({ error: 'Specimen not found in your herbarium.' });
      return;
    }
    const photoUrl = sanitizeStoredImageUrl(req.body.photoUrl, discovery.imageUrl);
    const heightCm = Number(req.body.heightCm) || 0;
    const healthStatus =
      req.body.healthStatus === 'needs_attention' || req.body.healthStatus === 'stable'
        ? req.body.healthStatus
        : 'thriving';

    const record = {
      id: `gr-${crypto.randomUUID()}`,
      userId: uid,
      discoveryId,
      speciesName: discovery.commonName,
      photoUrl,
      heightCm: Math.max(0, Math.min(heightCm, 5000)),
      healthStatus,
      notes: typeof req.body.notes === 'string' ? req.body.notes.trim().slice(0, 500) : '',
      recordedAt: new Date().toISOString(),
    };
    store.data.growthRecords.unshift(record);
    store.save();
    res.status(201).json({ record });
  });

  // Progress, Challenges, Achievements, Notifications, Leaderboard
  app.get('/api/progress', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.auth!.sub;
    const user = store.data.users.find((u) => u.id === uid);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const today = getTodayDateString();
    const challenges = store.data.challenges
      .filter((c) => c.active)
      .map((ch) => {
        const completed = store.data.challengeCompletions.some((c) => {
          if (c.userId !== uid || c.challengeId !== ch.id) return false;
          if (ch.cadence === 'daily') return c.completedAt.slice(0, 10) === today;
          const diffDays = (Date.now() - new Date(c.completedAt).getTime()) / (1000 * 60 * 60 * 24);
          return diffDays < 7;
        });
        return { ...ch, completed };
      });

    const achievements = computeAchievementsForUser(uid);
    const xpEvents = store.data.xpEvents.filter((e) => e.userId === uid);
    const notifications = store.data.notifications.filter((n) => n.userId === uid).slice(0, 40);
    const uniqueSpeciesCount = new Set(
      store.data.discoveries.filter((d) => d.userId === uid).map((d) => d.scientificName.toLowerCase()),
    ).size;

    const leaderboard = store.data.users
      .map((u) => ({
        id: u.id,
        name: u.name,
        level: u.level,
        xp: u.xp,
        streak: u.streak,
        uniqueSpecies: new Set(
          store.data.discoveries
            .filter((d) => d.userId === u.id)
            .map((d) => d.scientificName.toLowerCase()),
        ).size,
      }))
      .sort((a, b) => b.xp - a.xp)
      .slice(0, 15);

    res.json({
      user: sanitizeUser(user),
      uniqueSpeciesCount,
      challenges,
      achievements,
      xpEvents,
      notifications,
      leaderboard,
    });
  });

  app.get('/api/challenges/public', (_req, res) => {
    res.json({ challenges: store.data.challenges.filter((c) => c.active) });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.auth!.sub;
    for (const n of store.data.notifications) {
      if (n.userId === uid) n.read = true;
    }
    store.save();
    res.json({ ok: true });
  });

  // Error Reports & Feedback
  app.post('/api/reports', requireAuth, (req: AuthedRequest, res) => {
    const report = {
      id: `rep-${crypto.randomUUID()}`,
      userId: req.auth!.sub,
      scanId: typeof req.body.scanId === 'string' ? req.body.scanId : '',
      speciesName: typeof req.body.speciesName === 'string' ? req.body.speciesName.trim().slice(0, 120) : '',
      reportedIssue: typeof req.body.reportedIssue === 'string' ? req.body.reportedIssue.trim().slice(0, 600) : '',
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    if (!report.reportedIssue) {
      res.status(400).json({ error: 'Please describe the identification issue.' });
      return;
    }
    store.data.errorReports.unshift(report);
    store.save();
    res.status(201).json({ report });
  });

  app.post('/api/feedback', optionalAuth, (req: AuthedRequest, res) => {
    const message = typeof req.body.message === 'string' ? req.body.message.trim().slice(0, 1000) : '';
    const category = typeof req.body.category === 'string' ? req.body.category.trim().slice(0, 60) : 'General';
    if (!message) {
      res.status(400).json({ error: 'Please enter feedback message.' });
      return;
    }
    const item = {
      id: `fb-${crypto.randomUUID()}`,
      userId: req.auth?.sub || 'guest',
      userEmail: req.auth?.email || 'guest@verdexa.local',
      category,
      message,
      status: 'new' as const,
      createdAt: new Date().toISOString(),
    };
    store.data.feedback.unshift(item);
    store.save();
    res.status(201).json({ feedback: item });
  });

  // Admin Portal Auth & Status (supports env ADMIN_PASSCODE or first-run claim)
  app.get('/api/admin/status', (req: AuthedRequest, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const isClaimed = Boolean(envPasscode) || store.data.adminCredential.claimed;
    res.json({
      isClaimed,
      usesEnvPasscode: Boolean(envPasscode),
      isAdminAuthenticated: req.auth?.role === 'admin',
    });
  });

  app.post('/api/admin/claim', rateLimit(10, 60_000), (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode || store.data.adminCredential.claimed) {
      res.status(409).json({ error: 'Admin access is already configured.' });
      return;
    }
    const passcode = typeof req.body.passcode === 'string' ? req.body.passcode : '';
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ error: 'Admin passcode must be at least 8 characters.' });
      return;
    }
    const { hash, salt } = hashPassword(passcode);
    store.data.adminCredential = {
      claimed: true,
      passwordHash: hash,
      salt,
      claimedAt: new Date().toISOString(),
    };
    store.save();
    const token = signToken({ sub: 'admin-portal', role: 'admin', email: 'admin@etahelix.local' });
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', rateLimit(15, 60_000), (req, res) => {
    const passcode = typeof req.body.passcode === 'string' ? req.body.passcode : '';
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }
      const token = signToken({ sub: 'admin-portal', role: 'admin', email: 'admin@etahelix.local' });
      res.json({ token });
      return;
    }
    if (!store.data.adminCredential.claimed || !store.data.adminCredential.passwordHash || !store.data.adminCredential.salt) {
      res.status(400).json({ error: 'Admin passcode has not been claimed yet.' });
      return;
    }
    if (!verifyPassword(passcode, store.data.adminCredential.passwordHash, store.data.adminCredential.salt)) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }
    const token = signToken({ sub: 'admin-portal', role: 'admin', email: 'admin@etahelix.local' });
    res.json({ token });
  });

  // Admin Portal Protected Routes
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const users = store.data.users.map(sanitizeUser);
    const totalScans = store.data.scans.length;
    const totalDiscoveries = store.data.discoveries.length;
    const totalSpecies = store.data.species.length;
    const aiLogs = store.data.aiUsage.slice(0, 100);
    const successRate =
      aiLogs.length > 0
        ? Math.round((aiLogs.filter((l) => l.success).length / aiLogs.length) * 100)
        : 100;
    const avgLatencyMs =
      aiLogs.length > 0
        ? Math.round(aiLogs.reduce((acc, l) => acc + l.latencyMs, 0) / aiLogs.length)
        : 0;

    res.json({
      metrics: {
        userCount: users.length,
        totalSpecies,
        totalScans,
        totalDiscoveries,
        aiCallsCount: store.data.aiUsage.length,
        aiSuccessRate: successRate,
        avgLatencyMs,
      },
      users,
      species: store.data.species,
      challenges: store.data.challenges,
      errorReports: store.data.errorReports,
      feedback: store.data.feedback,
      aiUsage: aiLogs.slice(0, 25),
    });
  });

  app.patch('/api/admin/users/:id/role', requireAdmin, (req, res) => {
    const user = store.data.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (req.body.role === 'explorer' || req.body.role === 'admin') {
      user.role = req.body.role;
      store.save();
    }
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/admin/species', requireAdmin, (req, res) => {
    const commonName = typeof req.body.commonName === 'string' ? req.body.commonName.trim() : '';
    const scientificName = typeof req.body.scientificName === 'string' ? req.body.scientificName.trim() : '';
    if (!commonName || !scientificName) {
      res.status(400).json({ error: 'Common name and scientific name are required.' });
      return;
    }
    const newSp: SpeciesRecord = {
      id: `sp-${crypto.randomUUID()}`,
      commonName,
      scientificName,
      family: typeof req.body.family === 'string' ? req.body.family.trim() : 'Botanical Family',
      category: (req.body.category as SpeciesCategory) || 'plant',
      imageUrl: '/src/assets/images/hero_botanical_canopy_1797525224729.jpg',
      nativeRegion: typeof req.body.nativeRegion === 'string' ? req.body.nativeRegion : 'Tropical & Temperate Zones',
      habitatClimate: typeof req.body.habitatClimate === 'string' ? req.body.habitatClimate : 'Varied terrestrial habitats',
      growthCharacteristics: typeof req.body.growthCharacteristics === 'string' ? req.body.growthCharacteristics : 'Cataloged specimen.',
      wateringRequirements: typeof req.body.wateringRequirements === 'string' ? req.body.wateringRequirements : 'Moderate.',
      sunlightRequirements: typeof req.body.sunlightRequirements === 'string' ? req.body.sunlightRequirements : 'Filtered to full sun.',
      soilRequirements: typeof req.body.soilRequirements === 'string' ? req.body.soilRequirements : 'Well-draining loam.',
      floweringFruitingSeasons: typeof req.body.floweringFruitingSeasons === 'string' ? req.body.floweringFruitingSeasons : 'Seasonal.',
      ecologicalImportance: typeof req.body.ecologicalImportance === 'string' ? req.body.ecologicalImportance : 'Supports local biodiversity.',
      conservationStatus: typeof req.body.conservationStatus === 'string' ? req.body.conservationStatus : 'Not Evaluated',
      toxicityWarning: typeof req.body.toxicityWarning === 'string' ? req.body.toxicityWarning : 'Verify toxicity prior to handling.',
      edibilityNotice: 'Never certify edibility solely from visual identification.',
      similarSpecies: [],
      verifiedByAdmin: true,
      createdAt: new Date().toISOString(),
    };
    store.data.species.unshift(newSp);
    store.save();
    res.status(201).json({ species: newSp });
  });

  app.patch('/api/admin/species/:id/verify', requireAdmin, (req, res) => {
    const sp = store.data.species.find((s) => s.id === req.params.id);
    if (!sp) {
      res.status(404).json({ error: 'Species not found.' });
      return;
    }
    sp.verifiedByAdmin = Boolean(req.body.verifiedByAdmin);
    store.save();
    res.json({ species: sp });
  });

  app.post('/api/admin/challenges', requireAdmin, (req, res) => {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    if (!title || !description) {
      res.status(400).json({ error: 'Title and description are required.' });
      return;
    }
    const ch = {
      id: `ch-${crypto.randomUUID()}`,
      title,
      description,
      cadence: req.body.cadence === 'weekly' ? ('weekly' as const) : ('daily' as const),
      targetCategory: (req.body.targetCategory as SpeciesCategory | 'any') || 'any',
      xpReward: req.body.cadence === 'weekly' ? 50 : 25,
      active: true,
    };
    store.data.challenges.unshift(ch);
    store.save();
    res.status(201).json({ challenge: ch });
  });

  app.patch('/api/admin/reports/:id', requireAdmin, (req, res) => {
    const report = store.data.errorReports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    if (req.body.status === 'open' || req.body.status === 'reviewed' || req.body.status === 'resolved') {
      report.status = req.body.status;
      store.save();
    }
    res.json({ report });
  });

  app.patch('/api/admin/feedback/:id', requireAdmin, (req, res) => {
    const fb = store.data.feedback.find((f) => f.id === req.params.id);
    if (!fb) {
      res.status(404).json({ error: 'Feedback not found.' });
      return;
    }
    fb.status = 'acknowledged';
    store.save();
    res.json({ feedback: fb });
  });

  // Mount Vite middleware in development or serve production static bundle
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Verdexa server by Eta Helix listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Verdexa server:', err);
  process.exit(1);
});
