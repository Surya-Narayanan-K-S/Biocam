import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Crop,
  Flashlight,
  Focus,
  ImagePlus,
  RefreshCw,
  ScanLine,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type {
  IdentificationResult,
  ScanHistoryItem,
  SpeciesCategory,
  SpeciesRecord,
} from '../types.ts';
import { SpeciesDetailView } from './SpeciesDetailView.tsx';

interface ScannerProps {
  isGuest: boolean;
  scanHistory: ScanHistoryItem[];
  onScanComplete: (result: IdentificationResult, imageUrl: string) => void;
  onSaveToHerbarium: (species: SpeciesRecord, imageUrl?: string, confidence?: number) => Promise<void>;
}

const CATEGORY_HINTS: Array<{ id: string; label: string }> = [
  { id: 'auto', label: 'Auto Detect' },
  { id: 'plant', label: 'Plant' },
  { id: 'tree', label: 'Tree' },
  { id: 'flower', label: 'Flower' },
  { id: 'fruit', label: 'Fruit' },
  { id: 'vegetable', label: 'Vegetable' },
  { id: 'herb', label: 'Herb' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'seed', label: 'Seed' },
  { id: 'fungi', label: 'Fungi' },
  { id: 'medicinal', label: 'Medicinal' },
  { id: 'ornamental', label: 'Ornamental' },
];

export const AICameraScanner: React.FC<ScannerProps> = ({
  isGuest,
  scanHistory,
  onScanComplete,
  onSaveToHerbarium,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [flashOn, setFlashOn] = useState(false);
  const [flashSupported, setFlashSupported] = useState(false);
  const [focusPulse, setFocusPulse] = useState<{ x: number; y: number } | null>(null);

  const [images, setImages] = useState<string[]>([]);
  const [cropIndex, setCropIndex] = useState<number | null>(null);
  const [cropBox, setCropBox] = useState({ xPct: 10, yPct: 10, sizePct: 80 });
  const [categoryHint, setCategoryHint] = useState<string>('auto');

  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IdentificationResult | null>(null);
  const [viewingSpecies, setViewingSpecies] = useState<SpeciesRecord | null>(null);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setFlashOn(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera preview is unavailable in this browser. Upload a photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      const track = stream.getVideoTracks()[0];
      const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
      setFlashSupported(Boolean(caps?.torch));

      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      setCameraError(
        'Camera permission denied or no camera device detected. You can upload images from your gallery below.',
      );
    }
  };

  const toggleFlash = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !flashOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setFlashOn(next);
    } catch {
      setFlashSupported(false);
    }
  };

  const triggerTapFocus = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setFocusPulse({ x, y });
    window.setTimeout(() => setFocusPulse(null), 900);
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video || !cameraActive) return;
    const canvas = document.createElement('canvas');
    const targetW = Math.min(video.videoWidth || 1024, 1280);
    const targetH = Math.min(video.videoHeight || 768, 960);
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, targetW, targetH);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setImages((prev) => [...prev.slice(0, 3), dataUrl]);
    setResult(null);
    setError(null);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4 - images.length);
    files.forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1280;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.88);
          setImages((prev) => [...prev.slice(0, 3), compressed]);
          setResult(null);
          setError(null);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const applyCrop = () => {
    if (cropIndex === null || !images[cropIndex]) return;
    const src = images[cropIndex];
    const img = new Image();
    img.onload = () => {
      const sx = Math.round((cropBox.xPct / 100) * img.width);
      const sy = Math.round((cropBox.yPct / 100) * img.height);
      const sw = Math.max(64, Math.round((cropBox.sizePct / 100) * img.width));
      const sh = Math.max(64, Math.round((cropBox.sizePct / 100) * img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(sw, 1024);
      canvas.height = Math.min(sh, 1024);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      const croppedUrl = canvas.toDataURL('image/jpeg', 0.9);
      setImages((prev) => prev.map((item, idx) => (idx === cropIndex ? croppedUrl : item)));
      setCropIndex(null);
    };
    img.src = src;
  };

  const runIdentification = async () => {
    if (images.length === 0) {
      setError('Capture a live photograph or upload at least 1 botanical image first.');
      return;
    }
    setScanning(true);
    setError(null);
    setResult(null);
    try {
      const res = await apiFetch<IdentificationResult>('/api/identify', {
        method: 'POST',
        body: JSON.stringify({ images, categoryHint }),
      });
      setResult(res);
      onScanComplete(res, images[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Identification failed.');
    } finally {
      setScanning(false);
    }
  };

  if (viewingSpecies) {
    return (
      <SpeciesDetailView
        species={viewingSpecies}
        confidence={result?.confidence}
        alternativeSuggestions={result?.alternativeSuggestions}
        capturedImageUrl={images[0]}
        scanId={result?.scanId}
        isGuest={isGuest}
        onBack={() => setViewingSpecies(null)}
        onSaveToHerbarium={onSaveToHerbarium}
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            BioCam Vision Scanner
          </h1>
          <p className="mt-1 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
            Real-time botanical identification across plants, trees, flowers, fruits, herbs, seeds,
            and fungi. Upload up to 4 angles for higher taxonomic accuracy.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (cameraActive ? stopCamera() : startCamera())}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className="w-4 h-4" />
            {cameraActive ? 'Stop Camera' : 'Start Live Camera'}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-900/20 dark:border-emerald-200/20 bg-white dark:bg-[#0D1712] px-4 py-2.5 text-xs font-medium text-[#0D1A13] dark:text-[#F4F3EE] hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4" />
            Gallery Upload
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={handleFileSelect}
          />
        </div>
      </div>

      {/* Category hint selector */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#EFECE3] dark:bg-[#0D1712] p-1.5 border border-emerald-900/10 dark:border-emerald-100/10">
        {CATEGORY_HINTS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryHint(cat.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              categoryHint === cat.id
                ? 'bg-emerald-700 text-white'
                : 'text-[#3B4D43] dark:text-[#B9C7BE] hover:text-[#0D1A13] dark:hover:text-white'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Live Viewfinder & Frame */}
        <div className="lg:col-span-7 rounded-2xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#07120D] overflow-hidden flex flex-col justify-between min-h-[380px]">
          <div
            onClick={triggerTapFocus}
            className="relative flex-1 min-h-[320px] flex items-center justify-center cursor-crosshair overflow-hidden"
          >
            {cameraActive ? (
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover min-h-[320px]"
              />
            ) : images.length > 0 ? (
              <img
                src={images[0]}
                alt="Selected specimen"
                className="w-full h-full object-contain max-h-[420px]"
              />
            ) : (
              <div className="p-8 text-center max-w-sm">
                <ScanLine className="w-10 h-10 text-emerald-400 mx-auto" />
                <p className="mt-3 text-sm font-medium text-white">
                  Activate Live Camera or Upload Specimen Photos
                </p>
                <p className="mt-1 text-xs text-emerald-100/70">
                  Center a leaf, blossom, fruit, or stem inside the viewfinder frame in natural light.
                </p>
              </div>
            )}

            {/* Animated Viewfinder Reticle */}
            <div className="pointer-events-none absolute inset-6 sm:inset-10 border border-emerald-400/35 rounded-2xl">
              <div className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-2 border-l-2 border-emerald-400 rounded-tl-xl" />
              <div className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-2 border-r-2 border-emerald-400 rounded-tr-xl" />
              <div className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-2 border-l-2 border-emerald-400 rounded-bl-xl" />
              <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-2 border-r-2 border-emerald-400 rounded-br-xl" />
              {scanning && (
                <div className="animate-scan-sweep absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent" />
              )}
            </div>

            {focusPulse && (
              <div
                style={{ left: `${focusPulse.x}%`, top: `${focusPulse.y}%` }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 border-emerald-300"
              />
            )}
          </div>

          <div className="px-4 py-3 bg-[#0A1811] border-t border-emerald-400/15 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {cameraActive && (
                <button
                  type="button"
                  onClick={captureFromCamera}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#04140D] hover:bg-emerald-400 transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  Snap Photo
                </button>
              )}
              {cameraActive && (
                <button
                  type="button"
                  onClick={() => setFocusPulse({ x: 50, y: 50 })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/25 px-3 py-2 text-xs text-emerald-100 hover:bg-white/5"
                >
                  <Focus className="w-3.5 h-3.5" />
                  Autofocus
                </button>
              )}
              {cameraActive && flashSupported && (
                <button
                  type="button"
                  onClick={toggleFlash}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs ${
                    flashOn
                      ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                      : 'border-emerald-400/25 text-emerald-100'
                  }`}
                >
                  <Flashlight className="w-3.5 h-3.5" />
                  {flashOn ? 'Flash On' : 'Flash'}
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={scanning || images.length === 0}
              onClick={runIdentification}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-45 transition-colors ml-auto"
            >
              <Sparkles className="w-4 h-4" />
              {scanning ? 'Analyzing Specimen...' : `Identify (${images.length} photo${images.length === 1 ? '' : 's'})`}
            </button>
          </div>
        </div>

        {/* Right: Multi-Image Queue & Analysis Result */}
        <div className="lg:col-span-5 space-y-4">
          {cameraError && (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-50 dark:bg-amber-950/50 p-4 text-xs text-amber-900 dark:text-amber-200">
              {cameraError}
            </div>
          )}

          {/* Multi-image tray */}
          <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                Specimen Photos ({images.length}/4)
              </h2>
              {images.length < 4 && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Add Angle
                </button>
              )}
            </div>

            {images.length === 0 ? (
              <p className="mt-3 text-xs text-[#56695E] dark:text-[#8CA094]">
                No photos queued yet. Adding both upper leaf surface and flower/stem improves AI
                confidence.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3">
                {images.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative rounded-xl overflow-hidden border border-emerald-900/15 dark:border-emerald-200/15 bg-[#07120D] aspect-[4/3]"
                  >
                    <img src={src} alt={`Angle ${idx + 1}`} className="w-full h-full object-cover" />
                    <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCropIndex(idx)}
                        className="rounded-lg bg-black/75 p-1.5 text-white hover:bg-emerald-700"
                        aria-label="Crop photo"
                      >
                        <Crop className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                        }
                        className="rounded-lg bg-black/75 p-1.5 text-white hover:bg-rose-600"
                        aria-label="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-2xl border border-rose-500/35 bg-rose-50 dark:bg-rose-950/50 p-4 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Skeleton loader */}
          {scanning && (
            <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-5 space-y-3 animate-pulse">
              <div className="h-4 w-1/3 rounded bg-emerald-900/10 dark:bg-emerald-100/10" />
              <div className="h-7 w-2/3 rounded bg-emerald-900/15 dark:bg-emerald-100/15" />
              <div className="h-16 w-full rounded bg-emerald-900/10 dark:bg-emerald-100/10" />
            </div>
          )}

          {/* Identification Result Card */}
          {result && !scanning && (
            <div className="rounded-2xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] p-5 space-y-4">
              {/* Quality verification summary */}
              <div className="text-xs text-[#3B4D43] dark:text-[#B9C7BE] flex flex-wrap items-center gap-2">
                <span>
                  Sharpness: {result.qualityCheck.sharp ? 'Pass' : 'Blurry'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Lighting: {result.qualityCheck.wellLit ? 'Clear' : 'Low Light'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {result.confidence}% Confidence
                </span>
              </div>

              {result.identified && result.species ? (
                <>
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 capitalize">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Identified · {result.detectedCategory}</span>
                      {result.xpAwarded > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">+{result.xpAwarded} XP</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-2xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                      {result.species.commonName}
                    </h3>
                    <p className="text-sm italic text-[#56695E] dark:text-[#8CA094]">
                      {result.species.scientificName} · {result.species.family}
                    </p>
                  </div>

                  {result.duplicateImage && (
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      Duplicate photograph detected — specimen identified without awarding duplicate
                      discovery XP.
                    </p>
                  )}

                  {result.challengeCompleted && (
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      Challenge Completed: {result.challengeCompleted}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setViewingSpecies(result.species)}
                      className="flex-1 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-emerald-800 transition-colors"
                    >
                      Open Full Species Sheet
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveToHerbarium(result.species!, images[0], result.confidence)}
                      className="rounded-xl border border-emerald-900/20 dark:border-emerald-200/20 px-4 py-2.5 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                    >
                      Save
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-300">
                    <RefreshCw className="w-4 h-4" />
                    <span>Uncertain Identification — More Photographs Needed</span>
                  </div>
                  <p className="text-xs text-[#3B4D43] dark:text-[#B9C7BE] leading-relaxed">
                    {result.uncertainReason || result.qualityCheck.notes}
                  </p>
                  <p className="text-xs font-medium text-[#0D1A13] dark:text-[#F4F3EE]">
                    Suggested next shot: {result.additionalPhotoGuidance}
                  </p>
                </div>
              )}

              {result.alternativeSuggestions.length > 0 && (
                <div className="pt-3 border-t border-emerald-900/10 dark:border-emerald-100/10 space-y-2">
                  <div className="text-xs font-semibold text-[#56695E] dark:text-[#8CA094]">
                    Alternative Candidates
                  </div>
                  {result.alternativeSuggestions.slice(0, 3).map((alt) => (
                    <div
                      key={alt.scientificName}
                      className="flex items-center justify-between text-xs gap-2"
                    >
                      <span className="text-[#0D1A13] dark:text-[#F4F3EE]">
                        {alt.commonName}{' '}
                        <span className="italic text-[#56695E] dark:text-[#8CA094]">
                          ({alt.scientificName})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                        {Math.round(alt.confidence)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Scan History Strip */}
      {scanHistory.length > 0 && (
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6">
          <h2 className="text-lg font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            Recent Scan History
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {scanHistory.slice(0, 8).map((scan) => (
              <div
                key={scan.id}
                className="rounded-xl border border-emerald-900/10 dark:border-emerald-100/10 overflow-hidden"
              >
                <img
                  src={scan.thumbnailUrl}
                  alt={scan.commonName}
                  className="w-full h-32 object-cover"
                />
                <div className="p-3">
                  <div className="text-xs text-emerald-700 dark:text-emerald-300 capitalize">
                    {scan.detectedCategory} ·{' '}
                    <span className="font-mono tabular-nums">{scan.confidence}%</span>
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-[#0D1A13] dark:text-[#F4F3EE] truncate">
                    {scan.commonName}
                  </div>
                  <div className="text-xs text-[#56695E] dark:text-[#8CA094]">
                    {new Date(scan.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Simple Cropper Modal */}
      {cropIndex !== null && images[cropIndex] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-emerald-400/25 bg-[#0D1712] p-6 text-white space-y-4">
            <h3 className="text-base font-semibold">Crop Specimen Focus Area</h3>
            <div className="relative mx-auto w-full max-w-sm aspect-square bg-black rounded-xl overflow-hidden">
              <img
                src={images[cropIndex]}
                alt="Crop target"
                className="w-full h-full object-contain"
              />
              <div
                style={{
                  left: `${cropBox.xPct}%`,
                  top: `${cropBox.yPct}%`,
                  width: `${cropBox.sizePct}%`,
                  height: `${cropBox.sizePct}%`,
                }}
                className="pointer-events-none absolute border-2 border-emerald-400 bg-emerald-400/10"
              />
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span>X Offset ({cropBox.xPct}%)</span>
                <input
                  type="range"
                  min={0}
                  max={100 - cropBox.sizePct}
                  value={cropBox.xPct}
                  onChange={(e) => setCropBox((b) => ({ ...b, xPct: Number(e.target.value) }))}
                  className="w-full accent-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span>Y Offset ({cropBox.yPct}%)</span>
                <input
                  type="range"
                  min={0}
                  max={100 - cropBox.sizePct}
                  value={cropBox.yPct}
                  onChange={(e) => setCropBox((b) => ({ ...b, yPct: Number(e.target.value) }))}
                  className="w-full accent-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span>Size ({cropBox.sizePct}%)</span>
                <input
                  type="range"
                  min={30}
                  max={100}
                  value={cropBox.sizePct}
                  onChange={(e) => {
                    const sizePct = Number(e.target.value);
                    setCropBox((b) => ({
                      sizePct,
                      xPct: Math.min(b.xPct, 100 - sizePct),
                      yPct: Math.min(b.yPct, 100 - sizePct),
                    }));
                  }}
                  className="w-full accent-emerald-500"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCropIndex(null)}
                className="px-4 py-2 text-xs rounded-xl border border-emerald-400/25"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={applyCrop}
                className="px-4 py-2 text-xs font-medium rounded-xl bg-emerald-600 text-white hover:bg-emerald-500"
              >
                Apply Crop
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
