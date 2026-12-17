export type SpeciesCategory =
  | 'plant'
  | 'tree'
  | 'flower'
  | 'fruit'
  | 'vegetable'
  | 'herb'
  | 'leaf'
  | 'seed'
  | 'fungi'
  | 'medicinal'
  | 'ornamental';

export type AssistantLanguage = 'en' | 'ta' | 'hi';

export interface SpeciesRecord {
  id: string;
  commonName: string;
  scientificName: string;
  family: string;
  category: SpeciesCategory;
  imageUrl: string;
  nativeRegion: string;
  habitatClimate: string;
  growthCharacteristics: string;
  wateringRequirements: string;
  sunlightRequirements: string;
  soilRequirements: string;
  floweringFruitingSeasons: string;
  ecologicalImportance: string;
  conservationStatus: string;
  toxicityWarning: string;
  edibilityNotice: string;
  similarSpecies: string[];
  verifiedByAdmin: boolean;
  createdAt: string;
}

export interface ImageQualityCheck {
  sharp: boolean;
  wellLit: boolean;
  botanicalSubject: boolean;
  notes: string;
}

export interface AlternativeSuggestion {
  commonName: string;
  scientificName: string;
  confidence: number;
  distinguishingFeatures: string;
}

export interface IdentificationResult {
  scanId: string;
  identified: boolean;
  confidence: number;
  detectedCategory: SpeciesCategory;
  uncertainReason: string;
  additionalPhotoGuidance: string;
  qualityCheck: ImageQualityCheck;
  species: SpeciesRecord | null;
  alternativeSuggestions: AlternativeSuggestion[];
  xpAwarded: number;
  duplicateImage: boolean;
  challengeCompleted?: string | null;
}

export interface ScanHistoryItem {
  id: string;
  userId: string;
  imageHash: string;
  thumbnailUrl: string;
  detectedCategory: SpeciesCategory;
  identified: boolean;
  speciesId: string | null;
  commonName: string;
  scientificName: string;
  confidence: number;
  uncertainReason: string;
  alternativeSuggestions: AlternativeSuggestion[];
  qualityCheck: ImageQualityCheck;
  createdAt: string;
}

export interface HerbariumDiscovery {
  id: string;
  userId: string;
  speciesId: string;
  commonName: string;
  scientificName: string;
  family: string;
  category: SpeciesCategory;
  album: string;
  isFavorite: boolean;
  notes: string;
  latitude: number | null;
  longitude: number | null;
  locationLabel: string;
  locationPrivate: boolean;
  imageUrl: string;
  imageHash: string;
  confidence: number;
  discoveredAt: string;
  xpAwarded: number;
}

export interface PlantGrowthRecord {
  id: string;
  userId: string;
  discoveryId: string;
  speciesName: string;
  photoUrl: string;
  heightCm: number;
  healthStatus: 'thriving' | 'stable' | 'needs_attention';
  notes: string;
  recordedAt: string;
}

export interface PlantDiagnosisResult {
  id: string;
  issueDetected: boolean;
  primaryCondition: string;
  category:
    | 'healthy'
    | 'leaf_spot'
    | 'fungal_disease'
    | 'nutrient_deficiency'
    | 'pest_damage'
    | 'watering_stress'
    | 'environmental_stress'
    | 'uncertain';
  confidence: number;
  severity: 'none' | 'mild' | 'moderate' | 'severe';
  symptomsObserved: string[];
  careRecommendations: string[];
  uncertaintyWarning: string;
  createdAt: string;
}

export interface ChallengeItem {
  id: string;
  title: string;
  description: string;
  cadence: 'daily' | 'weekly';
  targetCategory: SpeciesCategory | 'any';
  xpReward: number;
  active: boolean;
  completed?: boolean;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  thresholdLabel: string;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'milestone' | 'challenge' | 'system';
  read: boolean;
  createdAt: string;
}

export interface XpEventItem {
  id: string;
  userId: string;
  amount: number;
  reason: string;
  date: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: 'explorer' | 'admin' | 'guest';
  xp: number;
  level: number;
  streak: number;
  longestStreak: number;
  lastDiscoveryDate: string | null;
  preferredLanguage: AssistantLanguage;
  locationPrivacyDefault: boolean;
  createdAt: string;
}

export interface ErrorReportItem {
  id: string;
  userId: string;
  scanId: string;
  speciesName: string;
  reportedIssue: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

export interface FeedbackItem {
  id: string;
  userId: string;
  userEmail: string;
  category: string;
  message: string;
  status: 'new' | 'acknowledged';
  createdAt: string;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  level: number;
  xp: number;
  streak: number;
  uniqueSpecies: number;
}
