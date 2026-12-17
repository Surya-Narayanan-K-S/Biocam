import React, { useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import type { SpeciesCategory, SpeciesRecord } from '../types.ts';
import { SpeciesDetailView } from './SpeciesDetailView.tsx';

interface EncyclopediaProps {
  speciesList: SpeciesRecord[];
  isGuest: boolean;
  onSaveToHerbarium: (species: SpeciesRecord, imageUrl?: string, confidence?: number) => Promise<void>;
}

const CATEGORIES: Array<{ id: 'all' | SpeciesCategory; label: string }> = [
  { id: 'all', label: 'All Species' },
  { id: 'plant', label: 'Plants' },
  { id: 'tree', label: 'Trees' },
  { id: 'flower', label: 'Flowers' },
  { id: 'herb', label: 'Herbs' },
  { id: 'medicinal', label: 'Medicinal' },
  { id: 'ornamental', label: 'Ornamental' },
  { id: 'fungi', label: 'Fungi' },
  { id: 'fruit', label: 'Fruits' },
];

export const SpeciesEncyclopedia: React.FC<EncyclopediaProps> = ({
  speciesList,
  isGuest,
  onSaveToHerbarium,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | SpeciesCategory>('all');
  const [selected, setSelected] = useState<SpeciesRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return speciesList.filter((s) => {
      const catOk = category === 'all' || s.category === category;
      const qOk =
        !q ||
        s.commonName.toLowerCase().includes(q) ||
        s.scientificName.toLowerCase().includes(q) ||
        s.family.toLowerCase().includes(q) ||
        s.nativeRegion.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [speciesList, category, query]);

  if (selected) {
    return (
      <SpeciesDetailView
        species={selected}
        isGuest={isGuest}
        onBack={() => setSelected(null)}
        onSaveToHerbarium={onSaveToHerbarium}
        onSelectSpeciesByName={(name) => {
          const match = speciesList.find(
            (s) =>
              s.scientificName.toLowerCase().includes(name.toLowerCase()) ||
              s.commonName.toLowerCase().includes(name.toLowerCase()),
          );
          if (match) setSelected(match);
        }}
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            Species Encyclopedia
          </h1>
          <p className="mt-1 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
            Browse verified botanical monographs, ecological notes, and cultivation profiles.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#56695E] dark:text-[#8CA094] absolute left-3.5 top-3" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search common, Latin, or family..."
            className="w-full rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-emerald-600"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#EFECE3] dark:bg-[#0D1712] p-1.5 border border-emerald-900/10 dark:border-emerald-100/10">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              category === cat.id
                ? 'bg-emerald-700 text-white'
                : 'text-[#3B4D43] dark:text-[#B9C7BE] hover:text-[#0D1A13] dark:hover:text-white'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-10 text-center">
          <BookOpen className="w-8 h-8 text-emerald-700 dark:text-emerald-300 mx-auto" />
          <p className="mt-3 text-sm font-medium text-[#0D1A13] dark:text-[#F4F3EE]">
            No species match your search filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((sp) => (
            <button
              key={sp.id}
              type="button"
              onClick={() => setSelected(sp)}
              className="group text-left rounded-2xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] overflow-hidden hover:border-emerald-600/45 transition-colors flex flex-col"
            >
              <div className="h-48 w-full overflow-hidden bg-[#07120D]">
                <img
                  src={sp.imageUrl}
                  alt={sp.commonName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300 capitalize">
                    {sp.category} · {sp.family}
                  </div>
                  <h2 className="mt-1.5 text-xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
                    {sp.commonName}
                  </h2>
                  <p className="text-xs italic text-[#56695E] dark:text-[#8CA094]">
                    {sp.scientificName}
                  </p>
                  <p className="mt-2.5 text-xs text-[#3B4D43] dark:text-[#B9C7BE] line-clamp-2">
                    {sp.growthCharacteristics}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-emerald-900/10 dark:border-emerald-100/10 text-xs text-[#56695E] dark:text-[#8CA094]">
                  {sp.nativeRegion}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
