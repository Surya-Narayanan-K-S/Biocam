import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ChallengeItem,
  ErrorReportItem,
  FeedbackItem,
  HerbariumDiscovery,
  NotificationItem,
  PlantGrowthRecord,
  ScanHistoryItem,
  SpeciesRecord,
  UserProfile,
  XpEventItem,
} from '../src/types.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  salt: string;
}

export interface AiUsageLog {
  id: string;
  endpoint: 'identify' | 'diagnose' | 'assistant';
  userId: string;
  model: string;
  latencyMs: number;
  success: boolean;
  createdAt: string;
}

export interface CollectionAlbum {
  id: string;
  userId: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface ChallengeCompletion {
  userId: string;
  challengeId: string;
  completedAt: string;
  xpAwarded: number;
}

export interface AdminCredentialStore {
  claimed: boolean;
  passwordHash?: string;
  salt?: string;
  claimedAt?: string;
}

export interface DatabaseState {
  users: StoredUser[];
  species: SpeciesRecord[];
  scans: ScanHistoryItem[];
  discoveries: HerbariumDiscovery[];
  collections: CollectionAlbum[];
  growthRecords: PlantGrowthRecord[];
  challenges: ChallengeItem[];
  challengeCompletions: ChallengeCompletion[];
  xpEvents: XpEventItem[];
  notifications: NotificationItem[];
  errorReports: ErrorReportItem[];
  feedback: FeedbackItem[];
  aiUsage: AiUsageLog[];
  passwordResets: Array<{ email: string; code: string; expiresAt: number }>;
  adminCredential: AdminCredentialStore;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'verdexa-db.json');

const SEED_SPECIES: SpeciesRecord[] = [
  {
    id: 'sp-monstera-deliciosa',
    commonName: 'Swiss Cheese Plant',
    scientificName: 'Monstera deliciosa',
    family: 'Araceae',
    category: 'ornamental',
    imageUrl: '/src/assets/images/species_monstera_1797525227801.jpg',
    nativeRegion: 'Southern Mexico to Panama',
    habitatClimate: 'Humid tropical forest understory (18–30°C)',
    growthCharacteristics: 'Hemiepiphytic evergreen climber with fenestrated leaves and aerial roots reaching up to 20 m in wild canopies.',
    wateringRequirements: 'Moderate; allow the top 3–5 cm of potting mix to dry between deep waterings.',
    sunlightRequirements: 'Bright indirect filtered light; avoid harsh midday sun that scorches foliage.',
    soilRequirements: 'Chunky, well-aerated acidic to neutral organic bark and peat mix (pH 5.5–7.0).',
    floweringFruitingSeasons: 'Produces creamy-white spathes and cone-like fruit after 3+ years in tropical climates.',
    ecologicalImportance: 'Provides canopy microhabitats for arboreal insects and tree frogs in Neotropical rainforests.',
    conservationStatus: 'Least Concern (IUCN / widespread cultivation)',
    toxicityWarning: 'Contains insoluble calcium oxalate crystals; toxic if chewed or ingested by pets and humans.',
    edibilityNotice: 'Never certify edibility from visual recognition alone. Unripe fruit contains high levels of irritating oxalates.',
    similarSpecies: ['Rhaphidophora tetrasperma', 'Philodendron bipinnatifidum', 'Epipremnum pinnatum'],
    verifiedByAdmin: true,
    createdAt: '2026-01-15T08:00:00.000Z',
  },
  {
    id: 'sp-nelumbo-nucifera',
    commonName: 'Sacred Lotus',
    scientificName: 'Nelumbo nucifera',
    family: 'Nelumbonaceae',
    category: 'flower',
    imageUrl: '/src/assets/images/species_lotus_1797525227510.jpg',
    nativeRegion: 'South Asia, Southeast Asia, and Northern Australia',
    habitatClimate: 'Subtropical and temperate shallow freshwater ponds and floodplains',
    growthCharacteristics: 'Rhizomatous aquatic perennial with hydrophobic peltate leaves and fragrant rose-ivory blooms.',
    wateringRequirements: 'Submerged aquatic root system requiring 30–90 cm standing clean freshwater.',
    sunlightRequirements: 'Full direct sun (6+ hours daily) for robust flowering.',
    soilRequirements: 'Heavy clay-loam pond silt rich in organic sediment.',
    floweringFruitingSeasons: 'Late spring through late summer; seed pods mature in autumn.',
    ecologicalImportance: 'Oxygenates shallow wetlands, shades algal blooms, and supports native aquatic pollinators.',
    conservationStatus: 'Data Deficient / Locally protected in heritage wetland sanctuaries',
    toxicityWarning: 'Generally low toxicity, though wild aquatic specimens can bioaccumulate heavy metals from polluted water.',
    edibilityNotice: 'Visual identification alone never certifies safe consumption; water-borne contaminants and lookalikes must be verified.',
    similarSpecies: ['Nymphaea alba', 'Nelumbo lutea', 'Victoria amazonica'],
    verifiedByAdmin: true,
    createdAt: '2026-01-18T08:00:00.000Z',
  },
  {
    id: 'sp-curcuma-longa',
    commonName: 'Turmeric',
    scientificName: 'Curcuma longa',
    family: 'Zingiberaceae',
    category: 'medicinal',
    imageUrl: '/src/assets/images/species_turmeric_1797525226451.jpg',
    nativeRegion: 'Indian Subcontinent and Southeast Asia',
    habitatClimate: 'Warm monsoon tropical climates (20–35°C) with high seasonal humidity',
    growthCharacteristics: 'Herbaceous perennial reaching 1 m tall with pleated oblong leaves arising from bright orange rhizomes.',
    wateringRequirements: 'Consistent moisture during active monsoon growth; reduce watering during winter dormancy.',
    sunlightRequirements: 'Full sun to light dappled partial shade.',
    soilRequirements: 'Loose, fertile, well-drained sandy loam rich in compost (pH 5.5–6.8).',
    floweringFruitingSeasons: 'Pale yellow-white bracted spikes appear mid-to-late summer; rhizomes mature 8–10 months after planting.',
    ecologicalImportance: 'Supports soil microbial diversity in polyculture agroforestry and feeds specialist pollinators.',
    conservationStatus: 'Domesticated cultigen (Not Evaluated in wild)',
    toxicityWarning: 'Concentrated extracts or contaminated soils may cause gastrointestinal irritation in sensitive individuals.',
    edibilityNotice: 'Visual AI identification cannot verify culinary grade, cultivar purity, or absence of toxic Zingiberaceae lookalikes.',
    similarSpecies: ['Curcuma aromatica', 'Curcuma zedoaria', 'Zingiber officinale'],
    verifiedByAdmin: true,
    createdAt: '2026-01-22T08:00:00.000Z',
  },
  {
    id: 'sp-cantharellus-cibarius',
    commonName: 'Golden Chanterelle',
    scientificName: 'Cantharellus cibarius',
    family: 'Cantharellaceae',
    category: 'fungi',
    imageUrl: '/src/assets/images/species_chanterelle_1797525227631.jpg',
    nativeRegion: 'Temperate forests of Europe, North America, and Asia',
    habitatClimate: 'Cool, damp mossy hardwood and conifer forest floors',
    growthCharacteristics: 'Funnel-shaped golden fruiting body with forked, decurrent false-gill ridges and faint apricot aroma.',
    wateringRequirements: 'Naturally dependent on high forest floor moisture and seasonal rainfall.',
    sunlightRequirements: 'Deep to dappled woodland canopy shade.',
    soilRequirements: 'Acidic, moss-covered forest humus forming mycorrhizal symbioses with oak, beech, and pine.',
    floweringFruitingSeasons: 'Spore fruiting occurs from mid-summer through late autumn after warm rains.',
    ecologicalImportance: 'Vital ectomycorrhizal partner that helps forest trees absorb phosphorus and water.',
    conservationStatus: 'Least Concern (sensitive to habitat disturbance and over-harvesting)',
    toxicityWarning: 'HIGH CAUTION: Closely resembles toxic Omphalotus (Jack-o-Lantern) mushrooms which cause severe GI poisoning.',
    edibilityNotice: 'CRITICAL: Never consume wild mushrooms based on image recognition. Expert physical mycological verification is mandatory.',
    similarSpecies: ['Omphalotus illudens (Toxic)', 'Hygrophoropsis aurantiaca', 'Cantharellus formosus'],
    verifiedByAdmin: true,
    createdAt: '2026-02-01T08:00:00.000Z',
  },
  {
    id: 'sp-ocimum-tenuiflorum',
    commonName: 'Holy Basil (Tulsi)',
    scientificName: 'Ocimum tenuiflorum',
    family: 'Lamiaceae',
    category: 'herb',
    imageUrl: '/src/assets/images/hero_botanical_canopy_1797525224729.jpg',
    nativeRegion: 'Indian Subcontinent and Tropical Asia',
    habitatClimate: 'Warm tropical and subtropical plains',
    growthCharacteristics: 'Aromatic branching subshrub (30–60 cm) with hairy stems, serrated opposite leaves, and purple-tinted flower whorls.',
    wateringRequirements: 'Regular moderate watering when topsoil dries; avoid waterlogged roots.',
    sunlightRequirements: 'Full sun (5–6 hours daily) for essential oil richness.',
    soilRequirements: 'Well-draining loamy garden soil enriched with organic compost.',
    floweringFruitingSeasons: 'Flowers nearly year-round in tropical regions, peaking post-monsoon.',
    ecologicalImportance: 'High nectar value supporting native honeybees, carpenter bees, and butterflies.',
    conservationStatus: 'Least Concern (widely cultivated)',
    toxicityWarning: 'Contains eugenol; concentrated essential oils should not be ingested undiluted.',
    edibilityNotice: 'Never certify edibility or medicinal safety solely from a photograph.',
    similarSpecies: ['Ocimum basilicum', 'Ocimum gratissimum', 'Plectranthus amboinicus'],
    verifiedByAdmin: true,
    createdAt: '2026-02-10T08:00:00.000Z',
  },
  {
    id: 'sp-azadirachta-indica',
    commonName: 'Neem Tree',
    scientificName: 'Azadirachta indica',
    family: 'Meliaceae',
    category: 'tree',
    imageUrl: '/src/assets/images/hero_botanical_canopy_1797525224729.jpg',
    nativeRegion: 'Indian Subcontinent and Indo-Burma',
    habitatClimate: 'Semi-arid to tropical dry deciduous regions',
    growthCharacteristics: 'Fast-growing evergreen-to-semi-deciduous tree up to 20 m tall with pinnate serrated leaves and fragrant white panicles.',
    wateringRequirements: 'Highly drought-tolerant once established; young saplings need weekly watering.',
    sunlightRequirements: 'Full sun.',
    soilRequirements: 'Adaptable to stony, sandy, or clay soils provided drainage is adequate.',
    floweringFruitingSeasons: 'Flowers February–May; olive-like drupes ripen June–August.',
    ecologicalImportance: 'Provides shade, windbreak protection, nectar for pollinators, and natural limonoid insect deterrence.',
    conservationStatus: 'Least Concern (IUCN)',
    toxicityWarning: 'Seeds and concentrated neem oil can be toxic if ingested, especially to children and pets.',
    edibilityNotice: 'Never consume plant parts based on image identification alone.',
    similarSpecies: ['Melia azedarach (Toxic lookalike)', 'Murraya koenigii'],
    verifiedByAdmin: true,
    createdAt: '2026-02-14T08:00:00.000Z',
  },
];

const SEED_CHALLENGES: ChallengeItem[] = [
  {
    id: 'ch-daily-herb',
    title: 'Daily Field Snap: Aromatic Herbs',
    description: 'Photograph and identify any herb or medicinal leaf specimen today to earn bonus explorer XP.',
    cadence: 'daily',
    targetCategory: 'herb',
    xpReward: 25,
    active: true,
  },
  {
    id: 'ch-daily-any',
    title: 'Daily Discovery Check-In',
    description: 'Identify any verified botanical species in nature or your garden today.',
    cadence: 'daily',
    targetCategory: 'any',
    xpReward: 25,
    active: true,
  },
  {
    id: 'ch-weekly-flower',
    title: 'Weekly Pollinator Survey',
    description: 'Capture and catalog a flowering angiosperm species into your digital herbarium.',
    cadence: 'weekly',
    targetCategory: 'flower',
    xpReward: 50,
    active: true,
  },
  {
    id: 'ch-weekly-tree',
    title: 'Canopy & Bark Explorer',
    description: 'Identify a tree species and document its leaves or habitat notes.',
    cadence: 'weekly',
    targetCategory: 'tree',
    xpReward: 50,
    active: true,
  },
];

function createDefaultState(): DatabaseState {
  return {
    users: [],
    species: [...SEED_SPECIES],
    scans: [],
    discoveries: [],
    collections: [],
    growthRecords: [],
    challenges: [...SEED_CHALLENGES],
    challengeCompletions: [],
    xpEvents: [],
    notifications: [],
    errorReports: [],
    feedback: [],
    aiUsage: [],
    passwordResets: [],
    adminCredential: { claimed: false },
  };
}

class LocalStore {
  private state: DatabaseState;

  constructor() {
    this.state = this.load();
  }

  private load(): DatabaseState {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (!fs.existsSync(DB_PATH)) {
        const initial = createDefaultState();
        fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
        return initial;
      }
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      const defaults = createDefaultState();
      return {
        ...defaults,
        ...parsed,
        species: parsed.species && parsed.species.length > 0 ? parsed.species : defaults.species,
        challenges: parsed.challenges && parsed.challenges.length > 0 ? parsed.challenges : defaults.challenges,
        adminCredential: parsed.adminCredential ?? defaults.adminCredential,
      };
    } catch (err) {
      console.error('Failed to load store, initializing fresh state:', err);
      return createDefaultState();
    }
  }

  save() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf-8');
    fs.renameSync(tmpPath, DB_PATH);
  }

  get data(): DatabaseState {
    return this.state;
  }
}

export const store = new LocalStore();

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function computeLevel(xp: number): number {
  return Math.floor(xp / 100) + 1;
}

export function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _ph, salt: _s, ...profile } = user;
  return profile;
}
