import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  FolderPlus,
  Heart,
  Lock,
  MapPin,
  Plus,
  Search,
  Sprout,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { HerbariumDiscovery, PlantGrowthRecord, SpeciesCategory } from '../types.ts';

interface HerbariumProps {
  discoveries: HerbariumDiscovery[];
  growthRecords: PlantGrowthRecord[];
  isGuest: boolean;
  initialSubTab?: 'collection' | 'timeline';
  onUpdateDiscovery: (
    id: string,
    updates: Partial<
      Pick<
        HerbariumDiscovery,
        'isFavorite' | 'notes' | 'album' | 'locationPrivate' | 'latitude' | 'longitude' | 'locationLabel'
      >
    >,
  ) => Promise<void>;
  onDeleteDiscovery: (id: string) => Promise<void>;
  onAddGrowthRecord: (payload: {
    discoveryId: string;
    photoUrl: string;
    heightCm: number;
    healthStatus: 'thriving' | 'stable' | 'needs_attention';
    notes: string;
  }) => Promise<void>;
  onOpenScanner: () => void;
}

export const HerbariumView: React.FC<HerbariumProps> = ({
  discoveries,
  growthRecords,
  isGuest,
  initialSubTab = 'collection',
  onUpdateDiscovery,
  onDeleteDiscovery,
  onAddGrowthRecord,
  onOpenScanner,
}) => {
  const [subTab, setSubTab] = useState<'collection' | 'timeline'>(initialSubTab);
  const [search, setSearch] = useState('');
  const [albumFilter, setAlbumFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SpeciesCategory>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [albumDraft, setAlbumDraft] = useState('');

  // Growth timeline modal state
  const [growthTargetId, setGrowthTargetId] = useState<string>('');
  const [growthHeight, setGrowthHeight] = useState('24');
  const [growthStatus, setGrowthStatus] = useState<'thriving' | 'stable' | 'needs_attention'>('thriving');
  const [growthNotes, setGrowthNotes] = useState('');
  const [growthPhoto, setGrowthPhoto] = useState<string>('');
  const [savingGrowth, setSavingGrowth] = useState(false);
  const growthFileRef = useRef<HTMLInputElement | null>(null);

  // Explicit GPS consent modal for tagging a discovery
  const [gpsTarget, setGpsTarget] = useState<HerbariumDiscovery | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const albums = useMemo(() => {
    const set = new Set<string>(['Field Journal', 'Medicinal & Herbs', 'Home Conservatory']);
    discoveries.forEach((d) => {
      if (d.album) set.add(d.album);
    });
    return Array.from(set);
  }, [discoveries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return discoveries.filter((d) => {
      if (favoritesOnly && !d.isFavorite) return false;
      if (albumFilter !== 'all' && d.album !== albumFilter) return false;
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (
        q &&
        !d.commonName.toLowerCase().includes(q) &&
        !d.scientificName.toLowerCase().includes(q) &&
        !d.notes.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [discoveries, favoritesOnly, albumFilter, categoryFilter, search]);

  const handleGrowthPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 960 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setGrowthPhoto(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const submitGrowth = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = growthTargetId || discoveries[0]?.id;
    if (!targetId) return;
    setSavingGrowth(true);
    try {
      const disc = discoveries.find((d) => d.id === targetId);
      await onAddGrowthRecord({
        discoveryId: targetId,
        photoUrl: growthPhoto || disc?.imageUrl || '',
        heightCm: Number(growthHeight) || 0,
        healthStatus: growthStatus,
        notes: growthNotes,
      });
      setGrowthNotes('');
      setGrowthPhoto('');
    } finally {
      setSavingGrowth(false);
    }
  };

  const requestAndAttachGps = () => {
    if (!gpsTarget) return;
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is unavailable in this browser.');
      return;
    }
    setGpsStatus('Requesting location coordinates...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await onUpdateDiscovery(gpsTarget.id, {
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
          locationLabel: `Field Coordinates (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
        });
        setGpsTarget(null);
        setGpsStatus(null);
      },
      () => {
        setGpsStatus('Location access declined. Record stays private without coordinates.');
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            My Herbarium
          </h1>
          <p className="mt-1 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
            Your private botanical collection, curated albums, field notes, and growth timelines.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[#EFECE3] dark:bg-[#0D1712] p-1 border border-emerald-900/10 dark:border-emerald-100/10 self-start">
          <button
            type="button"
            onClick={() => setSubTab('collection')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'collection'
                ? 'bg-emerald-700 text-white'
                : 'text-[#3B4D43] dark:text-[#B9C7BE]'
            }`}
          >
            Collection ({discoveries.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('timeline')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'timeline'
                ? 'bg-emerald-700 text-white'
                : 'text-[#3B4D43] dark:text-[#B9C7BE]'
            }`}
          >
            Growth Timeline ({growthRecords.length})
          </button>
        </div>
      </div>

      {isGuest && (
        <div className="rounded-2xl border border-emerald-700/25 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-xs text-emerald-900 dark:text-emerald-200">
          Guest Mode saves specimens locally in this browser. Sign in with an explorer account to
          sync your herbarium across sessions and earn persistent XP rewards.
        </div>
      )}

      {subTab === 'collection' && (
        <>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#56695E] dark:text-[#8CA094] absolute left-3.5 top-3" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search species, Latin name, or field notes..."
                className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={albumFilter}
                onChange={(e) => setAlbumFilter(e.target.value)}
                className="rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] px-3 py-2 text-xs font-medium"
                aria-label="Filter by album"
              >
                <option value="all">All Albums</option>
                {albums.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | SpeciesCategory)}
                className="rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] px-3 py-2 text-xs font-medium"
                aria-label="Filter by category"
              >
                <option value="all">All Categories</option>
                <option value="plant">Plant</option>
                <option value="tree">Tree</option>
                <option value="flower">Flower</option>
                <option value="herb">Herb</option>
                <option value="medicinal">Medicinal</option>
                <option value="ornamental">Ornamental</option>
                <option value="fungi">Fungi</option>
              </select>

              <button
                type="button"
                onClick={() => setFavoritesOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  favoritesOnly
                    ? 'bg-emerald-700 border-emerald-700 text-white'
                    : 'border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712]'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                Favorites
              </button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-12 text-center">
              <Sprout className="w-10 h-10 text-emerald-700 dark:text-emerald-300 mx-auto" />
              <h2 className="mt-3 text-lg font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                No Herbarium Specimens Yet
              </h2>
              <p className="mt-1.5 text-sm text-[#56695E] dark:text-[#8CA094] max-w-md mx-auto">
                Scan a plant with BioCam or save a species from the encyclopedia to begin cataloging
                your living botanical archive.
              </p>
              <button
                type="button"
                onClick={onOpenScanner}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Open AI Scanner
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-44 bg-[#07120D]">
                        <img
                          src={item.imageUrl}
                          alt={item.commonName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDiscovery(item.id, { isFavorite: !item.isFavorite })
                          }
                          aria-label="Toggle favorite"
                          className="absolute top-2.5 right-2.5 rounded-full bg-black/65 p-2 text-white hover:bg-black/85"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              item.isFavorite ? 'fill-emerald-400 text-emerald-400' : ''
                            }`}
                          />
                        </button>
                      </div>

                      <div className="p-5 space-y-2.5">
                        <div className="text-xs text-emerald-800 dark:text-emerald-300 capitalize">
                          {item.album} · {item.category} ·{' '}
                          <span className="font-mono tabular-nums">{item.confidence}%</span>
                        </div>
                        <h3 className="text-lg font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                          {item.commonName}
                        </h3>
                        <p className="text-xs italic text-[#56695E] dark:text-[#8CA094]">
                          {item.scientificName} · {new Date(item.discoveredAt).toLocaleDateString()}
                        </p>

                        {isEditing ? (
                          <div className="space-y-2 pt-2">
                            <input
                              type="text"
                              value={albumDraft}
                              onChange={(e) => setAlbumDraft(e.target.value)}
                              placeholder="Album name"
                              className="w-full rounded-lg border border-emerald-900/20 dark:border-emerald-200/20 bg-[#FAF9F5] dark:bg-[#070D0A] px-2.5 py-1.5 text-xs"
                            />
                            <textarea
                              rows={2}
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="Personal field observations..."
                              className="w-full rounded-lg border border-emerald-900/20 dark:border-emerald-200/20 bg-[#FAF9F5] dark:bg-[#070D0A] p-2 text-xs"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpdateDiscovery(item.id, {
                                    notes: noteDraft,
                                    album: albumDraft || 'Field Journal',
                                  });
                                  setEditingId(null);
                                }}
                                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs text-white"
                              >
                                Save Note
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-lg border border-emerald-900/15 dark:border-emerald-200/15 px-3 py-1.5 text-xs"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-[#3B4D43] dark:text-[#B9C7BE]">
                            {item.notes || 'No personal notes recorded yet.'}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-5 py-3 border-t border-emerald-900/10 dark:border-emerald-100/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setNoteDraft(item.notes);
                            setAlbumDraft(item.album);
                          }}
                          className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300 hover:underline"
                        >
                          <FolderPlus className="w-3.5 h-3.5" />
                          Edit Note
                        </button>
                        <button
                          type="button"
                          onClick={() => setGpsTarget(item)}
                          className="inline-flex items-center gap-1 text-[#56695E] dark:text-[#8CA094] hover:text-emerald-700 dark:hover:text-emerald-300"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          {item.latitude !== null ? 'Update GPS' : 'Tag GPS'}
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDiscovery(item.id, { locationPrivate: !item.locationPrivate })
                          }
                          title={item.locationPrivate ? 'Private location' : 'Visible on map'}
                          className="p-1 text-[#56695E] dark:text-[#8CA094] hover:text-emerald-700"
                        >
                          {item.locationPrivate ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            <Unlock className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDiscovery(item.id)}
                          aria-label="Remove specimen"
                          className="p-1 text-[#56695E] hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {subTab === 'timeline' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={submitGrowth}
            className="lg:col-span-5 rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
              Log Periodic Growth Update
            </h2>
            {discoveries.length === 0 ? (
              <p className="text-xs text-[#56695E] dark:text-[#8CA094]">
                Save at least one plant to My Herbarium before logging growth milestones.
              </p>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">Specimen</label>
                  <select
                    value={growthTargetId || discoveries[0]?.id}
                    onChange={(e) => setGrowthTargetId(e.target.value)}
                    className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3 py-2 text-sm"
                  >
                    {discoveries.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.commonName} ({d.scientificName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Height (cm)</label>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      value={growthHeight}
                      onChange={(e) => setGrowthHeight(e.target.value)}
                      className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Vitality Status</label>
                    <select
                      value={growthStatus}
                      onChange={(e) =>
                        setGrowthStatus(
                          e.target.value as 'thriving' | 'stable' | 'needs_attention',
                        )
                      }
                      className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3 py-2 text-sm"
                    >
                      <option value="thriving">Thriving</option>
                      <option value="stable">Stable</option>
                      <option value="needs_attention">Needs Attention</option>
                    </select>
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => growthFileRef.current?.click()}
                    className="w-full rounded-xl border border-dashed border-emerald-700/35 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  >
                    {growthPhoto ? 'Photo Ready — Click to Replace' : 'Upload Periodic Growth Photo'}
                  </button>
                  <input
                    ref={growthFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleGrowthPhoto}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Growth Notes</label>
                  <textarea
                    rows={2}
                    value={growthNotes}
                    onChange={(e) => setGrowthNotes(e.target.value)}
                    placeholder="New leaf node emerging, repotted with fresh bark mix..."
                    className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] p-3 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingGrowth}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  {savingGrowth ? 'Recording...' : 'Record Timeline Entry'}
                </button>
              </>
            )}
          </form>

          <div className="lg:col-span-7 space-y-4">
            {growthRecords.length === 0 ? (
              <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-10 text-center">
                <Calendar className="w-8 h-8 text-emerald-700 dark:text-emerald-300 mx-auto" />
                <p className="mt-3 text-sm text-[#56695E] dark:text-[#8CA094]">
                  No growth entries yet. Log periodic snapshots to track leaf unfurling and height.
                </p>
              </div>
            ) : (
              growthRecords.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-4 flex flex-col sm:flex-row gap-4"
                >
                  <img
                    src={rec.photoUrl}
                    alt={rec.speciesName}
                    className="w-full sm:w-28 h-28 rounded-xl object-cover shrink-0"
                  />
                  <div className="flex-1">
                    <div className="text-xs text-emerald-800 dark:text-emerald-300 capitalize">
                      {new Date(rec.recordedAt).toLocaleDateString()} ·{' '}
                      <span className="font-mono tabular-nums">{rec.heightCm} cm</span> ·{' '}
                      {rec.healthStatus.replace('_', ' ')}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                      {rec.speciesName}
                    </h3>
                    <p className="mt-1 text-xs text-[#3B4D43] dark:text-[#B9C7BE]">
                      {rec.notes || 'Routine photographic check-in.'}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {gpsTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-emerald-900/20 dark:border-emerald-200/20 bg-[#FAF9F5] dark:bg-[#0D1712] p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
              Location Permission Request
            </h3>
            <p className="text-xs text-[#3B4D43] dark:text-[#B9C7BE] leading-relaxed">
              Verdexa keeps all discovery locations private by default. Grant browser GPS access to
              pin <strong>{gpsTarget.commonName}</strong> to your personal Nature Discovery Map?
            </p>
            {gpsStatus && (
              <p className="text-xs text-emerald-700 dark:text-emerald-300">{gpsStatus}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setGpsTarget(null);
                  setGpsStatus(null);
                }}
                className="px-4 py-2 text-xs rounded-xl border border-emerald-900/15 dark:border-emerald-200/15"
              >
                Keep Without GPS
              </button>
              <button
                type="button"
                onClick={requestAndAttachGps}
                className="px-4 py-2 text-xs font-medium rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"
              >
                Allow GPS Tagging
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
