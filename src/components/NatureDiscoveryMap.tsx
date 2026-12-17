import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Compass, Lock, MapPin, Shield } from 'lucide-react';
import type { HerbariumDiscovery, SpeciesCategory } from '../types.ts';

interface MapProps {
  discoveries: HerbariumDiscovery[];
}

const BIODIVERSITY_ZONES = [
  {
    name: 'Western Ghats Montane Flora',
    coords: '11.41° N, 76.69° E',
    summary: 'High endemism across wild Zingiberaceae, medicinal herbs, and evergreen canopy trees.',
  },
  {
    name: 'Neotropical Cloud Understory',
    coords: '9.92° N, 84.09° W',
    summary: 'Epiphytic Araceae biodiversity including Monstera, Philodendron, and bryophyte carpets.',
  },
  {
    name: 'Temperate Woodland Mycelial Belt',
    coords: '45.51° N, 122.67° W',
    summary: 'Ectomycorrhizal oak-conifer floors supporting seasonal Cantharellus and forest ferns.',
  },
];

export const NatureDiscoveryMap: React.FC<MapProps> = ({ discoveries }) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<'all' | SpeciesCategory>('all');
  const [includePrivate, setIncludePrivate] = useState(true);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [askGpsModal, setAskGpsModal] = useState(false);

  const mappableDiscoveries = useMemo(() => {
    return discoveries.filter((d) => {
      if (d.latitude === null || d.longitude === null) return false;
      if (!includePrivate && d.locationPrivate) return false;
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      return true;
    });
  }, [discoveries, includePrivate, categoryFilter]);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapInstanceRef.current) return;

    const map = L.map(el, {
      center: [20.5937, 78.9629],
      zoom: 4,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    markersLayerRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layerGroup = markersLayerRef.current;
    const map = mapInstanceRef.current;
    if (!layerGroup || !map) return;

    layerGroup.clearLayers();
    mappableDiscoveries.forEach((d) => {
      if (d.latitude === null || d.longitude === null) return;
      const marker = L.circleMarker([d.latitude, d.longitude], {
        radius: 8,
        fillColor: '#059669',
        color: '#ECFDF5',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      });
      marker.bindPopup(
        `<div style="font-family:sans-serif;min-width:160px">
          <strong>${d.commonName}</strong><br/>
          <em>${d.scientificName}</em><br/>
          <span style="font-size:11px;color:#065f46">${d.locationPrivate ? 'Private field record' : 'Shared coordinate'}</span>
        </div>`,
      );
      marker.addTo(layerGroup);
    });

    if (mappableDiscoveries.length > 0) {
      const first = mappableDiscoveries[0];
      if (first.latitude !== null && first.longitude !== null) {
        map.setView([first.latitude, first.longitude], 10);
      }
    }
  }, [mappableDiscoveries]);

  const locateMeWithPermission = () => {
    setAskGpsModal(false);
    if (!navigator.geolocation) {
      setGpsNotice('Geolocation is not supported by this browser.');
      return;
    }
    setGpsNotice('Fetching your current coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const map = mapInstanceRef.current;
        if (map) {
          map.setView([pos.coords.latitude, pos.coords.longitude], 13);
          if (markersLayerRef.current) {
            L.circleMarker([pos.coords.latitude, pos.coords.longitude], {
              radius: 7,
              fillColor: '#10B981',
              color: '#022C22',
              weight: 2,
              fillOpacity: 0.85,
            })
              .bindPopup('Your current exploration position (not saved unless you tag a specimen)')
              .addTo(markersLayerRef.current);
          }
        }
        setGpsNotice(
          `Centered at ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
        );
      },
      () => {
        setGpsNotice('GPS access declined. Map remains private without location tracking.');
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            Nature Discovery Map
          </h1>
          <p className="mt-1 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
            Explore your optionally saved field locations and regional biodiversity hotspots. All
            coordinates stay private by default.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAskGpsModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 self-start"
        >
          <Compass className="w-4 h-4" />
          Center on My GPS
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | SpeciesCategory)}
            className="rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-3 py-2 text-xs font-medium"
            aria-label="Filter map species"
          >
            <option value="all">All Categories</option>
            <option value="plant">Plants</option>
            <option value="tree">Trees</option>
            <option value="flower">Flowers</option>
            <option value="herb">Herbs</option>
            <option value="medicinal">Medicinal</option>
            <option value="fungi">Fungi</option>
          </select>

          <button
            type="button"
            onClick={() => setIncludePrivate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 px-3 py-2 text-xs font-medium"
          >
            <Lock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
            {includePrivate ? 'Showing Your Private Pins' : 'Private Pins Hidden'}
          </button>
        </div>

        <div className="text-xs text-[#56695E] dark:text-[#8CA094] font-mono tabular-nums">
          {mappableDiscoveries.length} geotagged specimens
        </div>
      </div>

      {gpsNotice && (
        <div className="rounded-xl border border-emerald-600/30 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-200">
          {gpsNotice}
        </div>
      )}

      <div className="rounded-2xl overflow-hidden border border-emerald-900/15 dark:border-emerald-200/15 h-[400px] bg-[#07120D]">
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>

      {/* Regional Biodiversity & Personal History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            Regional Biodiversity Profiles
          </h2>
          <div className="space-y-4">
            {BIODIVERSITY_ZONES.map((zone) => (
              <div
                key={zone.name}
                className="pb-3 border-b last:border-b-0 border-emerald-900/10 dark:border-emerald-100/10"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                    {zone.name}
                  </span>
                  <span className="text-xs font-mono text-emerald-700 dark:text-emerald-300">
                    {zone.coords}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#3B4D43] dark:text-[#B9C7BE]">{zone.summary}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            Exploration History
          </h2>
          {discoveries.length === 0 ? (
            <p className="text-xs text-[#56695E] dark:text-[#8CA094]">
              Tag any specimen in My Herbarium with optional GPS coordinates to chart your field
              history.
            </p>
          ) : (
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {discoveries.slice(0, 10).map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-3 text-xs pb-2 border-b border-emerald-900/5 dark:border-emerald-100/5"
                >
                  <div>
                    <div className="font-medium text-[#0D1A13] dark:text-[#F4F3EE]">
                      {d.commonName}
                    </div>
                    <div className="text-[#56695E] dark:text-[#8CA094]">{d.locationLabel}</div>
                  </div>
                  <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {askGpsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-emerald-900/20 dark:border-emerald-200/20 bg-[#FAF9F5] dark:bg-[#0D1712] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <Shield className="w-5 h-5" />
              <h3 className="text-base font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                Explicit GPS Permission
              </h3>
            </div>
            <p className="text-xs text-[#3B4D43] dark:text-[#B9C7BE] leading-relaxed">
              Verdexa only accesses GPS coordinates when you explicitly consent, and never shares
              your location records publicly without your approval.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAskGpsModal(false)}
                className="px-4 py-2 text-xs rounded-xl border border-emerald-900/15 dark:border-emerald-200/15"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={locateMeWithPermission}
                className="px-4 py-2 text-xs font-medium rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"
              >
                Grant GPS Access
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
