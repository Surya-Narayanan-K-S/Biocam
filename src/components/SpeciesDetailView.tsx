import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  Check,
  Droplets,
  Flag,
  Globe,
  Leaf,
  Share2,
  ShieldAlert,
  Sprout,
  Sun,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { AlternativeSuggestion, SpeciesRecord } from '../types.ts';

interface SpeciesDetailProps {
  species: SpeciesRecord;
  confidence?: number;
  alternativeSuggestions?: AlternativeSuggestion[];
  capturedImageUrl?: string;
  scanId?: string;
  isGuest: boolean;
  onBack: () => void;
  onSaveToHerbarium: (species: SpeciesRecord, imageUrl?: string, confidence?: number) => Promise<void>;
  onSelectSpeciesByName?: (name: string) => void;
}

export const SpeciesDetailView: React.FC<SpeciesDetailProps> = ({
  species,
  confidence,
  alternativeSuggestions = [],
  capturedImageUrl,
  scanId,
  isGuest,
  onBack,
  onSaveToHerbarium,
  onSelectSpeciesByName,
}) => {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportText, setReportText] = useState('');
  const [reportSent, setReportSent] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const heroImage = capturedImageUrl || species.imageUrl;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveToHerbarium(species, heroImage, confidence);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  const handleShare = async () => {
    const shareText = `${species.commonName} (${species.scientificName}) — Identified with Verdexa by Eta Helix.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: species.commonName, text: shareText });
        setShareMsg('Shared specimen card');
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setShareMsg('Copied species summary to clipboard');
    } catch {
      setShareMsg('Copy unavailable in this browser');
    }
    window.setTimeout(() => setShareMsg(null), 3000);
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          scanId: scanId || '',
          speciesName: `${species.commonName} (${species.scientificName})`,
          reportedIssue: reportText,
        }),
      });
      setReportSent(true);
      setReportText('');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-emerald-800 dark:text-emerald-300 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isGuest && (
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 px-3.5 py-2 text-xs font-medium text-[#0D1A13] dark:text-[#F4F3EE] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <Flag className="w-3.5 h-3.5" />
              Report Misidentification
            </button>
          )}
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 px-3.5 py-2 text-xs font-medium text-[#0D1A13] dark:text-[#F4F3EE] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
          <button
            type="button"
            disabled={saving || saved}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-70 transition-colors"
          >
            {saved ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
            {saved ? 'Saved to My Herbarium' : saving ? 'Saving...' : 'Save to Collection'}
          </button>
        </div>
      </div>

      {shareMsg && (
        <div className="rounded-xl border border-emerald-600/30 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-200">
          {shareMsg}
        </div>
      )}

      {/* Hero Specimen Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-emerald-900/15 dark:border-emerald-200/15 bg-[#07120D] min-h-[300px]">
          <img
            src={heroImage}
            alt={species.commonName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover min-h-[300px]"
          />
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] p-6 md:p-8 flex flex-col justify-between">
          <div>
            {/* Zero-pill metadata line */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-300 capitalize">
              <span>{species.category}</span>
              <span aria-hidden="true">·</span>
              <span>Family {species.family}</span>
              {typeof confidence === 'number' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{confidence}% AI Confidence</span>
                </>
              )}
              {species.verifiedByAdmin && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Verified Record</span>
                </>
              )}
            </div>

            <h1 className="mt-3 text-3xl md:text-4xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE] text-balance">
              {species.commonName}
            </h1>
            <p className="mt-1 text-lg italic text-[#3B4D43] dark:text-[#A9BBB0]">
              {species.scientificName}
            </p>

            <p className="mt-5 text-sm md:text-base text-[#27382E] dark:text-[#CBD7D0] leading-relaxed">
              {species.growthCharacteristics}
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-emerald-900/10 dark:border-emerald-100/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-[#56695E] dark:text-[#8CA094]">Native Region</span>
              <p className="mt-1 font-medium text-[#0D1A13] dark:text-[#F4F3EE]">
                {species.nativeRegion}
              </p>
            </div>
            <div>
              <span className="text-[#56695E] dark:text-[#8CA094]">Conservation Status</span>
              <p className="mt-1 font-medium text-[#0D1A13] dark:text-[#F4F3EE]">
                {species.conservationStatus}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Toxicity & Edibility Safety Notice (Never certify safe to eat from images alone) */}
      <div className="rounded-2xl border border-amber-600/30 bg-amber-50/80 dark:bg-amber-950/35 p-5 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Toxicity & Consumption Safety Advisory</span>
        </div>
        <p className="text-sm text-amber-900/90 dark:text-amber-100/85 leading-relaxed">
          {species.toxicityWarning}
        </p>
        <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
          {species.edibilityNotice ||
            'Safety Notice: Verdexa never certifies that any plant, fruit, or mushroom is safe to eat based solely on image recognition.'}
        </p>
      </div>

      {/* Botanical & Cultivation Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <Globe className="w-4 h-4" />
            Habitat & Climate
          </div>
          <p className="mt-2.5 text-sm text-[#27382E] dark:text-[#CBD7D0] leading-relaxed">
            {species.habitatClimate}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <Droplets className="w-4 h-4" />
            Watering Requirements
          </div>
          <p className="mt-2.5 text-sm text-[#27382E] dark:text-[#CBD7D0] leading-relaxed">
            {species.wateringRequirements}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <Sun className="w-4 h-4" />
            Sunlight Requirements
          </div>
          <p className="mt-2.5 text-sm text-[#27382E] dark:text-[#CBD7D0] leading-relaxed">
            {species.sunlightRequirements}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <Sprout className="w-4 h-4" />
            Soil Requirements
          </div>
          <p className="mt-2.5 text-sm text-[#27382E] dark:text-[#CBD7D0] leading-relaxed">
            {species.soilRequirements}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <Leaf className="w-4 h-4" />
            Flowering & Fruiting Seasons
          </div>
          <p className="mt-2.5 text-sm text-[#27382E] dark:text-[#CBD7D0] leading-relaxed">
            {species.floweringFruitingSeasons}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <AlertTriangle className="w-4 h-4" />
            Ecological Importance
          </div>
          <p className="mt-2.5 text-sm text-[#27382E] dark:text-[#CBD7D0] leading-relaxed">
            {species.ecologicalImportance}
          </p>
        </div>
      </div>

      {/* Similar-Looking Species & Alternative AI Suggestions */}
      {(species.similarSpecies.length > 0 || alternativeSuggestions.length > 0) && (
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 space-y-5">
          {species.similarSpecies.length > 0 && (
            <div>
              <h3 className="text-base font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                Similar-Looking Species
              </h3>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-emerald-800 dark:text-emerald-300">
                {species.similarSpecies.map((sim, idx) => (
                  <React.Fragment key={sim}>
                    <button
                      type="button"
                      onClick={() => onSelectSpeciesByName?.(sim)}
                      className="italic hover:underline text-left"
                    >
                      {sim}
                    </button>
                    {idx < species.similarSpecies.length - 1 && (
                      <span className="text-emerald-900/30 dark:text-emerald-200/30" aria-hidden="true">
                        /
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {alternativeSuggestions.length > 0 && (
            <div className="pt-4 border-t border-emerald-900/10 dark:border-emerald-100/10">
              <h3 className="text-base font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                Alternative AI Candidate Matches
              </h3>
              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                {alternativeSuggestions.map((alt) => (
                  <div
                    key={alt.scientificName}
                    className="rounded-xl border border-emerald-900/10 dark:border-emerald-100/10 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#0D1A13] dark:text-[#F4F3EE]">
                        {alt.commonName}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                        {Math.round(alt.confidence)}%
                      </span>
                    </div>
                    <p className="text-xs italic text-[#56695E] dark:text-[#8CA094]">
                      {alt.scientificName}
                    </p>
                    <p className="mt-1.5 text-xs text-[#3B4D43] dark:text-[#B9C7BE]">
                      {alt.distinguishingFeatures}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <form
            onSubmit={submitReport}
            className="w-full max-w-md rounded-2xl border border-emerald-900/20 dark:border-emerald-200/20 bg-[#FAF9F5] dark:bg-[#0D1712] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
              Report Identification Error
            </h3>
            {reportSent ? (
              <p className="text-sm text-emerald-700 dark:text-emerald-300">
                Thank you. Your taxonomic correction report has been logged for Eta Helix botanists.
              </p>
            ) : (
              <>
                <p className="text-xs text-[#3B4D43] dark:text-[#B9C7BE]">
                  Help refine BioCam accuracy by describing why {species.commonName} does not match
                  your specimen.
                </p>
                {reportError && <p className="text-xs text-rose-600">{reportError}</p>}
                <textarea
                  required
                  rows={3}
                  value={reportText}
                  onChange={(e) => setReportText(e.target.value)}
                  placeholder="Describe leaf arrangement, flower count, or suggested species..."
                  className="w-full rounded-xl border border-emerald-900/20 dark:border-emerald-200/20 bg-white dark:bg-[#070D0A] p-3 text-sm focus:outline-none focus:border-emerald-600"
                />
              </>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowReportModal(false);
                  setReportSent(false);
                }}
                className="px-4 py-2 text-xs font-medium rounded-xl border border-emerald-900/15 dark:border-emerald-200/15"
              >
                Close
              </button>
              {!reportSent && (
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"
                >
                  Submit Report
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
