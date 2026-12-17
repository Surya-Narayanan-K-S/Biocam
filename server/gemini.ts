import { GoogleGenAI } from '@google/genai';
import type {
  AssistantLanguage,
  PlantDiagnosisResult,
  SpeciesCategory,
} from '../src/types.ts';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-4-hydrogen';

export interface ParsedImageInput {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64Data: string;
}

export interface GeminiIdentificationPayload {
  identified: boolean;
  confidence: number;
  detectedCategory: SpeciesCategory;
  uncertainReason: string;
  additionalPhotoGuidance: string;
  qualityCheck: {
    sharp: boolean;
    wellLit: boolean;
    botanicalSubject: boolean;
    notes: string;
  };
  commonName: string;
  scientificName: string;
  family: string;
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
  alternativeSuggestions: Array<{
    commonName: string;
    scientificName: string;
    confidence: number;
    distinguishingFeatures: string;
  }>;
}

export async function identifySpeciesWithGemini(
  images: ParsedImageInput[],
  categoryHint?: string,
): Promise<GeminiIdentificationPayload> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const imageBlocks = images.map((img) => ({
    type: 'image' as const,
    mime_type: img.mimeType,
    data: img.base64Data,
  }));

  const promptText = `Analyze the attached botanical image(s)${
    categoryHint && categoryHint !== 'auto' ? ` (user hint: ${categoryHint})` : ''
  } and perform rigorous taxonomic identification.

CRITICAL SAFETY & HONESTY RULES:
1. Never fabricate certainty. If the photo is blurry, too dark, lacks diagnostic structures (leaves/flowers/spores/venation), or does not depict a botanical/fungal specimen, set "identified": false, keep "confidence" low (< 60), explain why in "uncertainReason", and specify what additional angles/photographs would help in "additionalPhotoGuidance".
2. NEVER certify that any plant, fruit, seed, or mushroom is safe to eat based solely on visual image recognition. Always include an explicit safety disclaimer in "edibilityNotice".
3. Verify image quality honestly in "qualityCheck".
4. Classify "detectedCategory" strictly as one of: plant, tree, flower, fruit, vegetable, herb, leaf, seed, fungi, medicinal, ornamental.`;

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction:
      'You are Verdexa BioCam, an expert botanical taxonomist and mycologist. Be scientifically accurate, cautious about lookalikes and toxicity, and transparent when confidence is insufficient.',
    input: [
      ...imageBlocks,
      {
        type: 'text',
        text: promptText,
      },
    ],
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          identified: { type: 'boolean' },
          confidence: { type: 'number' },
          detectedCategory: {
            type: 'string',
            enum: [
              'plant',
              'tree',
              'flower',
              'fruit',
              'vegetable',
              'herb',
              'leaf',
              'seed',
              'fungi',
              'medicinal',
              'ornamental',
            ],
          },
          uncertainReason: { type: 'string' },
          additionalPhotoGuidance: { type: 'string' },
          qualityCheck: {
            type: 'object',
            properties: {
              sharp: { type: 'boolean' },
              wellLit: { type: 'boolean' },
              botanicalSubject: { type: 'boolean' },
              notes: { type: 'string' },
            },
            required: ['sharp', 'wellLit', 'botanicalSubject', 'notes'],
          },
          commonName: { type: 'string' },
          scientificName: { type: 'string' },
          family: { type: 'string' },
          nativeRegion: { type: 'string' },
          habitatClimate: { type: 'string' },
          growthCharacteristics: { type: 'string' },
          wateringRequirements: { type: 'string' },
          sunlightRequirements: { type: 'string' },
          soilRequirements: { type: 'string' },
          floweringFruitingSeasons: { type: 'string' },
          ecologicalImportance: { type: 'string' },
          conservationStatus: { type: 'string' },
          toxicityWarning: { type: 'string' },
          edibilityNotice: { type: 'string' },
          similarSpecies: {
            type: 'array',
            items: { type: 'string' },
          },
          alternativeSuggestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                commonName: { type: 'string' },
                scientificName: { type: 'string' },
                confidence: { type: 'number' },
                distinguishingFeatures: { type: 'string' },
              },
              required: ['commonName', 'scientificName', 'confidence', 'distinguishingFeatures'],
            },
          },
        },
        required: [
          'identified',
          'confidence',
          'detectedCategory',
          'uncertainReason',
          'additionalPhotoGuidance',
          'qualityCheck',
          'commonName',
          'scientificName',
          'family',
          'nativeRegion',
          'habitatClimate',
          'growthCharacteristics',
          'wateringRequirements',
          'sunlightRequirements',
          'soilRequirements',
          'floweringFruitingSeasons',
          'ecologicalImportance',
          'conservationStatus',
          'toxicityWarning',
          'edibilityNotice',
          'similarSpecies',
          'alternativeSuggestions',
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Model returned an empty identification response.');
  }
  return JSON.parse(raw) as GeminiIdentificationPayload;
}

export async function diagnosePlantHealthWithGemini(
  images: ParsedImageInput[],
  symptomsNote?: string,
): Promise<Omit<PlantDiagnosisResult, 'id' | 'createdAt'>> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const imageBlocks = images.map((img) => ({
    type: 'image' as const,
    mime_type: img.mimeType,
    data: img.base64Data,
  }));

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction:
      'You are a plant pathologist providing careful visual botanical health assessments. Distinguish leaf spots, fungal infections, nutrient deficiencies, pest damage, watering issues, and environmental stress. Never overstate diagnostic certainty from photos alone.',
    input: [
      ...imageBlocks,
      {
        type: 'text',
        text: `Inspect the plant image(s) for signs of disease, pests, nutrient deficiency, watering issues, or environmental stress.${
          symptomsNote ? ` Owner notes: ${symptomsNote}` : ''
        } Provide general care recommendations and an explicit uncertainty warning.`,
      },
    ],
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          issueDetected: { type: 'boolean' },
          primaryCondition: { type: 'string' },
          category: {
            type: 'string',
            enum: [
              'healthy',
              'leaf_spot',
              'fungal_disease',
              'nutrient_deficiency',
              'pest_damage',
              'watering_stress',
              'environmental_stress',
              'uncertain',
            ],
          },
          confidence: { type: 'number' },
          severity: {
            type: 'string',
            enum: ['none', 'mild', 'moderate', 'severe'],
          },
          symptomsObserved: {
            type: 'array',
            items: { type: 'string' },
          },
          careRecommendations: {
            type: 'array',
            items: { type: 'string' },
          },
          uncertaintyWarning: { type: 'string' },
        },
        required: [
          'issueDetected',
          'primaryCondition',
          'category',
          'confidence',
          'severity',
          'symptomsObserved',
          'careRecommendations',
          'uncertaintyWarning',
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Model returned an empty plant diagnosis response.');
  }
  return JSON.parse(raw) as Omit<PlantDiagnosisResult, 'id' | 'createdAt'>;
}

export async function chatWithBioCamAssistant(
  message: string,
  language: AssistantLanguage,
  history: Array<{ role: 'user' | 'assistant'; text: string }>,
): Promise<string> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const languageLabel =
    language === 'ta' ? 'Tamil (தமிழ்)' : language === 'hi' ? 'Hindi (हिन्दी)' : 'English';

  const recentTranscript = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Explorer' : 'BioCam AI'}: ${m.text}`)
    .join('\n');

  const prompt = recentTranscript
    ? `Conversation history:\n${recentTranscript}\n\nExplorer: ${message}`
    : message;

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction: `You are BioCam AI, the botanical and ecological assistant inside Verdexa by Eta Helix.
Answer questions about species identification, plant care, biodiversity, plant biology, and conservation.
Respond strictly in ${languageLabel}.
CRITICAL SAFETY RULE: Never certify that any wild plant, fruit, or mushroom is safe to eat based solely on descriptions or photographs; always recommend consulting a qualified local botanist or mycologist before ingesting wild specimens.
Keep answers structured, accurate, and concise (2-4 short paragraphs or bullet points).`,
    input: prompt,
    store: false,
  });

  const reply = interaction.output_text?.trim();
  if (!reply) {
    throw new Error('BioCam AI returned an empty response.');
  }
  return reply;
}
