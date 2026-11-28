import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Calculator,
  CalendarClock,
  CalendarRange,
  Gauge,
  Home,
  Leaf,
  MapPinned,
  Menu,
  Wind,
} from 'lucide-react';
import { LocationBar } from './components/LocationBar';
import { AlternativesModule } from './modules/AlternativesModule';
import { AssistantModule } from './modules/AssistantModule';
import { CommunityWatchModule } from './modules/CommunityWatchModule';
import { DashboardModule } from './modules/DashboardModule';
import { ForecastModule } from './modules/ForecastModule';
import { ImpactCalculatorModule } from './modules/ImpactCalculatorModule';
import { IndoorGuardianModule } from './modules/IndoorGuardianModule';
import { RoutinePlannerModule } from './modules/RoutinePlannerModule';
import { api } from './services/api';
import type { AirQualityResponse, FamilyProfile, LocationInfo } from './types/vayu';

type ModuleId =
  | 'dashboard'
  | 'assistant'
  | 'routine'
  | 'indoor'
  | 'alternatives'
  | 'impact'
  | 'community'
  | 'forecast';

const NAV_ITEMS: Array<{ id: ModuleId; label: string; icon: typeof Gauge }> = [
  { id: 'dashboard', label: 'Dashboard', icon: Gauge },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'routine', label: 'Family Routine', icon: CalendarClock },
  { id: 'indoor', label: 'Indoor Guardian', icon: Home },
  { id: 'alternatives', label: 'Green Swaps', icon: Leaf },
  { id: 'impact', label: 'Impact Calculator', icon: Calculator },
  { id: 'community', label: 'Community Watch', icon: MapPinned },
  { id: 'forecast', label: 'Forecast', icon: CalendarRange },
];

const DEFAULT_PROFILE: FamilyProfile = {
  location: {
    name: 'Bengaluru',
    latitude: 12.9716,
    longitude: 77.5946,
    country: 'India',
    admin1: 'Karnataka',
  },
  adults: 2,
  children: 1,
  seniors: 0,
  sensitivity: 'standard',
  commute_mode: 'car_petrol',
  commute_distance_km_week: 60,
  cooking_fuel: 'gas',
  ventilation_type: 'natural_windows',
  preferred_outdoor_window: 'morning',
};

export function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [profile, setProfile] = useState<FamilyProfile>(DEFAULT_PROFILE);
  const [location, setLocation] = useState<LocationInfo>(DEFAULT_PROFILE.location);
  const [aqiData, setAqiData] = useState<AirQualityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAirQuality = useCallback(async (loc: LocationInfo) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAirQuality(loc.latitude, loc.longitude, loc.name);
      setAqiData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch air quality data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const pref = await api.getPreferences();
        if (mounted && pref.profile) {
          setProfile(pref.profile);
          setLocation(pref.profile.location);
          await loadAirQuality(pref.profile.location);
          return;
        }
      } catch {
        // Fallback to default location if preferences endpoint is unavailable
      }
      if (mounted) {
        await loadAirQuality(DEFAULT_PROFILE.location);
      }
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [loadAirQuality]);

  useEffect(() => {
    const currentItem = NAV_ITEMS.find((n) => n.id === activeModule);
    document.title = `${currentItem?.label ?? 'Dashboard'} | VayuAI – Urban Air Quality Assistant`;
  }, [activeModule]);

  async function handleSelectLocation(loc: LocationInfo) {
    setLocation(loc);
    const updatedProfile = { ...profile, location: loc };
    setProfile(updatedProfile);
    await loadAirQuality(loc);
  }

  async function handleSaveProfile(updated: FamilyProfile) {
    const res = await api.savePreferences(updated);
    setProfile(res.profile);
  }

  return (
    <div className="relative min-h-dvh bg-[#09100E] text-[#F2F6F4]">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#09100E]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#143628] to-[#0D2118] text-white ring-1 ring-[#34D399]/35">
              <Wind className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
            </div>
            <div>
              <span className="font-display block text-base font-bold tracking-tight text-[#F2F6F4]">
                VayuAI
              </span>
              <span className="block text-[11px] font-medium text-[#8CA196]">
                Urban Air Quality Intelligence
              </span>
            </div>
          </div>

          {/* Mobile Popover Menu */}
          <nav aria-label="Mobile Navigation" className="lg:hidden">
            <button
              type="button"
              popoverTarget="mobile-nav-menu"
              popoverTargetAction="toggle"
              aria-controls="mobile-nav-menu"
              className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#111B18] px-3 py-2 text-xs font-semibold text-[#F2F6F4]"
            >
              <Menu className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
              <span>Menu</span>
            </button>
            <ul
              id="mobile-nav-menu"
              {...({ popover: 'auto' } as Record<string, string>)}
              className="m-0 w-64 rounded-2xl border border-white/12 bg-[#111B18] p-2 shadow-2xl"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isCurrent = activeModule === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-current={isCurrent ? 'page' : undefined}
                      onClick={() => {
                        setActiveModule(item.id);
                        const menuEl = document.getElementById('mobile-nav-menu') as
                          | (HTMLElement & { hidePopover?: () => void })
                          | null;
                        menuEl?.hidePopover?.();
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                        isCurrent
                          ? 'bg-[#34D399] font-bold text-[#062118]'
                          : 'text-[#D6E2DC] hover:bg-white/6'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Desktop Quick Status */}
          <div className="hidden items-center gap-3 lg:flex">
            <span className="rounded-full border border-white/12 bg-[#111B18] px-3.5 py-1.5 text-xs font-medium text-[#C6D3CC]">
              {location.name} · US AQI{' '}
              <strong className="font-mono-num text-[#34D399]">
                {aqiData?.current.us_aqi ?? '—'}
              </strong>
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:col-span-3 lg:block">
          <nav
            aria-label="Primary"
            className="sticky top-24 rounded-3xl border border-white/10 bg-[#111B18]/85 p-3 backdrop-blur-md"
          >
            <ul className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isCurrent = activeModule === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-current={isCurrent ? 'page' : undefined}
                      onClick={() => setActiveModule(item.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                        isCurrent
                          ? 'bg-[#34D399] text-[#062118] shadow-[0_8px_24px_rgba(52,211,153,0.22)]'
                          : 'text-[#B6C7BE] hover:bg-white/6 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 ${isCurrent ? 'text-[#062118]' : 'text-[#34D399]'}`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 space-y-6 lg:col-span-9">
          <h1
            id="main-content"
            tabIndex={-1}
            className="font-display text-2xl font-bold tracking-tight text-[#F2F6F4] sm:text-3xl"
          >
            {NAV_ITEMS.find((item) => item.id === activeModule)?.label ?? 'Dashboard'}
          </h1>

          <LocationBar
            currentLocation={location}
            fetchedAt={aqiData?.fetched_at ?? null}
            loading={loading}
            onSelectLocation={(loc) => void handleSelectLocation(loc)}
            onRefresh={() => void loadAirQuality(location)}
          />

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-[#F87171]/40 bg-[#450A0A]/60 p-4 text-sm text-[#FECACA]"
            >
              <strong>Error loading live air quality:</strong> {error}
            </div>
          )}

          {loading && !aqiData && (
            <div
              role="status"
              className="rounded-3xl border border-white/10 bg-[#111B18] p-8 text-center text-sm text-[#8CA196]"
            >
              Fetching live air quality & forecast from Open-Meteo…
            </div>
          )}

          {activeModule === 'alternatives' && <AlternativesModule />}
          {activeModule === 'impact' && <ImpactCalculatorModule />}

          {aqiData && (
            <>
              {activeModule === 'dashboard' && <DashboardModule data={aqiData} />}
              {activeModule === 'assistant' && (
                <AssistantModule aqiData={aqiData} profile={profile} />
              )}
              {activeModule === 'routine' && (
                <RoutinePlannerModule
                  aqiData={aqiData}
                  profile={profile}
                  onSaveProfile={handleSaveProfile}
                />
              )}
              {activeModule === 'indoor' && (
                <IndoorGuardianModule aqiData={aqiData} profile={profile} />
              )}
              {activeModule === 'community' && <CommunityWatchModule aqiData={aqiData} />}
              {activeModule === 'forecast' && <ForecastModule aqiData={aqiData} />}
            </>
          )}
        </main>
      </div>

      <footer className="mt-12 border-t border-white/8 bg-[#070D0B] py-6 text-center text-xs text-[#7D9388]">
        <div className="mx-auto max-w-7xl px-4">
          VayuAI – Urban Air Quality Assistant · Live measurements via Open-Meteo Air Quality &
          Geocoding APIs · Impact & source attribution figures are transparently labelled estimates.
        </div>
      </footer>
    </div>
  );
}

export default App;
