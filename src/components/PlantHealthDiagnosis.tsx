import React, { useRef, useState } from 'react';
import { AlertTriangle, HeartPulse, ShieldAlert, Stethoscope, Upload } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { PlantDiagnosisResult } from '../types.ts';

export const PlantHealthDiagnosis: React.FC = () => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState<PlantDiagnosisResult | null>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setImage(canvas.toDataURL('image/jpeg', 0.88));
        setDiagnosis(null);
        setError(null);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const runDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!image) {
      setError('Upload a clear photograph of affected leaves, stems, or soil first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ diagnosis: PlantDiagnosisResult }>('/api/diagnose', {
        method: 'POST',
        body: JSON.stringify({ images: [image], symptomsNote: notes }),
      });
      setDiagnosis(res.diagnosis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Plant health diagnosis failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
          Plant Health Diagnosis
        </h1>
        <p className="mt-1 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
          Detect leaf spots, fungal infections, nutrient deficiencies, pest damage, watering issues,
          and environmental stress using computer vision pathology analysis.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={runDiagnosis}
          className="lg:col-span-5 rounded-2xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] p-6 space-y-4"
        >
          <div
            onClick={() => inputRef.current?.click()}
            className="cursor-pointer rounded-xl border border-dashed border-emerald-700/35 dark:border-emerald-300/30 bg-[#FAF9F5] dark:bg-[#070D0A] p-6 text-center hover:border-emerald-600 transition-colors"
          >
            {image ? (
              <img
                src={image}
                alt="Plant health specimen"
                className="mx-auto max-h-60 rounded-lg object-contain"
              />
            ) : (
              <div className="py-6">
                <Upload className="w-8 h-8 text-emerald-700 dark:text-emerald-300 mx-auto" />
                <p className="mt-2.5 text-sm font-medium text-[#0D1A13] dark:text-[#F4F3EE]">
                  Upload Unhealthy Leaf or Stem Photo
                </p>
                <p className="mt-1 text-xs text-[#56695E] dark:text-[#8CA094]">
                  JPEG, PNG, or WebP up to 8 MB
                </p>
              </div>
            )}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleUpload}
          />

          <div>
            <label className="block text-xs font-medium text-[#3B4D43] dark:text-[#B9C7BE] mb-1.5">
              Observed Symptoms or Care History (Optional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Yellowing lower leaves after heavy watering, powdery white patches..."
              className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] p-3 text-sm focus:outline-none focus:border-emerald-600"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-50 dark:bg-rose-950/50 p-3 text-xs text-rose-900 dark:text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !image}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors"
          >
            <Stethoscope className="w-4 h-4" />
            {loading ? 'Diagnosing Plant Health...' : 'Analyze Plant Health'}
          </button>
        </form>

        <div className="lg:col-span-7">
          {loading && (
            <div className="rounded-2xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] p-6 space-y-4 animate-pulse">
              <div className="h-5 w-1/3 rounded bg-emerald-900/10 dark:bg-emerald-100/10" />
              <div className="h-8 w-1/2 rounded bg-emerald-900/15 dark:bg-emerald-100/15" />
              <div className="h-24 w-full rounded bg-emerald-900/10 dark:bg-emerald-100/10" />
            </div>
          )}

          {!loading && !diagnosis && (
            <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-8 text-center">
              <HeartPulse className="w-10 h-10 text-emerald-700 dark:text-emerald-300 mx-auto" />
              <h2 className="mt-3 text-lg font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                Diagnostic Report Ready When You Upload
              </h2>
              <p className="mt-1.5 text-sm text-[#56695E] dark:text-[#8CA094] max-w-md mx-auto">
                Include both the top and underside of affected foliage for the clearest assessment of
                fungal spores, mites, or chlorosis patterns.
              </p>
            </div>
          )}

          {!loading && diagnosis && (
            <div className="rounded-2xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] p-6 md:p-8 space-y-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-300 capitalize">
                  <span>{diagnosis.category.replace('_', ' ')}</span>
                  <span aria-hidden="true">·</span>
                  <span>Severity: {diagnosis.severity}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{diagnosis.confidence}% Confidence</span>
                </div>
                <h2 className="mt-2 text-2xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                  {diagnosis.primaryCondition}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-sm font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                    Visual Symptoms Observed
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
                    {diagnosis.symptomsObserved.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-600">•</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                    General Care Information
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
                    {diagnosis.careRecommendations.map((r, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-600">•</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-amber-600/30 bg-amber-50/80 dark:bg-amber-950/35 p-4 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                {diagnosis.severity === 'severe' ? (
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{diagnosis.uncertaintyWarning}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
