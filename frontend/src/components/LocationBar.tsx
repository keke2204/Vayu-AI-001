import { useId, useState } from 'react';
import { MapPin, RefreshCw, Search } from 'lucide-react';
import { api } from '../services/api';
import type { LocationInfo } from '../types/vayu';

interface LocationBarProps {
  currentLocation: LocationInfo;
  fetchedAt: string | null;
  loading: boolean;
  onSelectLocation: (loc: LocationInfo) => void;
  onRefresh: () => void;
}

const PRESET_CITIES: LocationInfo[] = [
  { name: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, country: 'India', admin1: 'Karnataka' },
  { name: 'New Delhi', latitude: 28.6139, longitude: 77.209, country: 'India', admin1: 'Delhi' },
  { name: 'London', latitude: 51.5072, longitude: -0.1276, country: 'United Kingdom', admin1: 'England' },
  { name: 'San Francisco', latitude: 37.7749, longitude: -122.4194, country: 'United States', admin1: 'California' },
];

export function LocationBar({
  currentLocation,
  fetchedAt,
  loading,
  onSelectLocation,
  onRefresh,
}: LocationBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationInfo[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchId = useId();

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true);
    setSearchError(null);
    try {
      const res = await api.searchLocations(query.trim());
      setResults(res.results);
      if (res.results.length === 0) {
        setSearchError(`No locations found for "${query.trim()}".`);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Location search failed.');
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#111B18]/85 p-4 backdrop-blur-md">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#182E26] text-[#34D399] ring-1 ring-[#34D399]/25">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#F2F6F4] sm:text-base">
                {currentLocation.name}
                {currentLocation.admin1 ? `, ${currentLocation.admin1}` : ''}
                {currentLocation.country ? ` · ${currentLocation.country}` : ''}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#34D399]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#6EE7B7] ring-1 ring-[#34D399]/25">
                <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" aria-hidden="true" />
                Live: Open-Meteo
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#8CA196]">
              Coordinates:{' '}
              <span className="font-mono-num text-[#B6C7BE]">
                {currentLocation.latitude.toFixed(3)}, {currentLocation.longitude.toFixed(3)}
              </span>
              {fetchedAt ? ` · Synced ${fetchedAt.replace('T', ' ')}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <label htmlFor={searchId} className="visually-hidden">
              Search city or neighborhood
            </label>
            <div className="relative flex-1 sm:flex-initial">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7D9388]"
                aria-hidden="true"
              />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search city (e.g. Mumbai, Tokyo)"
                minLength={2}
                required
                className="w-full rounded-xl border border-white/12 bg-[#0A110F] py-2 pr-3 pl-9 text-sm text-[#F2F6F4] placeholder:text-[#687E73] sm:w-56"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="rounded-xl bg-[#34D399] px-3.5 py-2 text-sm font-bold text-[#062118] transition hover:bg-[#6EE7B7] disabled:opacity-60"
            >
              {searching ? 'Searching…' : 'Find'}
            </button>
          </form>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh live air quality data"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-sm font-medium text-[#D6E2DC] transition hover:bg-white/10 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/8 pt-3">
        <span className="text-xs font-medium text-[#7D9388]">Quick switch:</span>
        {PRESET_CITIES.map((city) => {
          const active =
            Math.abs(city.latitude - currentLocation.latitude) < 0.05 &&
            Math.abs(city.longitude - currentLocation.longitude) < 0.05;
          return (
            <button
              key={city.name}
              type="button"
              onClick={() => {
                setResults([]);
                onSelectLocation(city);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                active
                  ? 'bg-[#34D399] text-[#062118]'
                  : 'bg-white/6 text-[#C6D3CC] hover:bg-white/12 hover:text-white'
              }`}
            >
              {city.name}
            </button>
          );
        })}
      </div>

      {searchError && (
        <p role="status" className="mt-2 text-xs font-medium text-[#FCA5A5]">
          {searchError}
        </p>
      )}

      {results.length > 0 && (
        <ul
          aria-label="Matching locations"
          className="mt-3 grid gap-2 border-t border-white/8 pt-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          {results.map((loc) => (
            <li key={`${loc.latitude}-${loc.longitude}`}>
              <button
                type="button"
                onClick={() => {
                  onSelectLocation(loc);
                  setResults([]);
                  setQuery('');
                }}
                className="w-full rounded-xl border border-white/10 bg-[#0A110F] px-3 py-2 text-left text-xs transition hover:border-[#34D399]/60 hover:bg-[#14251F]"
              >
                <div className="font-semibold text-[#F2F6F4]">{loc.name}</div>
                <div className="text-[#8CA196]">
                  {[loc.admin1, loc.country].filter(Boolean).join(', ')}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
