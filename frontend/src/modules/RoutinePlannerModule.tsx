import { useEffect, useId, useState } from 'react';
import { CalendarClock, CheckCircle2, Save, Users } from 'lucide-react';
import { api } from '../services/api';
import type {
  AirQualityResponse,
  CommuteMode,
  CookingFuel,
  FamilyProfile,
  RoutinePlanResponse,
  SensitivityLevel,
} from '../types/vayu';

interface RoutinePlannerModuleProps {
  aqiData: AirQualityResponse;
  profile: FamilyProfile;
  onSaveProfile: (updated: FamilyProfile) => Promise<void>;
}

export function RoutinePlannerModule({
  aqiData,
  profile,
  onSaveProfile,
}: RoutinePlannerModuleProps) {
  const [draft, setDraft] = useState<FamilyProfile>(profile);
  const [plan, setPlan] = useState<RoutinePlanResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const adultsId = useId();
  const childrenId = useId();
  const seniorsId = useId();
  const sensitivityId = useId();
  const commuteId = useId();
  const fuelId = useId();

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  useEffect(() => {
    let cancelled = false;
    async function loadPlan() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.planRoutine(
          aqiData.location.latitude,
          aqiData.location.longitude,
          aqiData.location.name,
          profile
        );
        if (!cancelled) setPlan(res);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to generate routine plan.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadPlan();
    return () => {
      cancelled = true;
    };
  }, [aqiData.location.latitude, aqiData.location.longitude, aqiData.location.name, profile]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      await onSaveProfile({ ...draft, location: aqiData.location });
      setSaveMessage('Family preferences saved to SQLite.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="animate-vayu-enter grid gap-6 lg:grid-cols-12">
      <section className="rounded-3xl border border-white/10 bg-[#111B18] p-6 lg:col-span-5">
        <div className="flex items-center gap-2.5">
          <Users className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#F2F6F4]">
            Household Profile & Constraints
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#8CA196]">
          Saved locally in SQLite to tailor outdoor windows, indoor guidance, and AI advice.
        </p>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor={adultsId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
                Adults
              </label>
              <input
                id={adultsId}
                type="number"
                min={1}
                max={12}
                required
                value={draft.adults}
                onChange={(e) => setDraft({ ...draft, adults: Number(e.target.value) })}
                className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
              />
            </div>
            <div>
              <label htmlFor={childrenId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
                Children
              </label>
              <input
                id={childrenId}
                type="number"
                min={0}
                max={10}
                required
                value={draft.children}
                onChange={(e) => setDraft({ ...draft, children: Number(e.target.value) })}
                className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
              />
            </div>
            <div>
              <label htmlFor={seniorsId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
                Seniors
              </label>
              <input
                id={seniorsId}
                type="number"
                min={0}
                max={10}
                required
                value={draft.seniors}
                onChange={(e) => setDraft({ ...draft, seniors: Number(e.target.value) })}
                className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
              />
            </div>
          </div>

          <div>
            <label htmlFor={sensitivityId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
              Respiratory Sensitivity
            </label>
            <select
              id={sensitivityId}
              value={draft.sensitivity}
              onChange={(e) =>
                setDraft({ ...draft, sensitivity: e.target.value as SensitivityLevel })
              }
              className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
            >
              <option value="standard">Standard</option>
              <option value="sensitive">Sensitive (Asthma / Allergies)</option>
              <option value="high_risk">High Risk (Cardiorespiratory)</option>
            </select>
          </div>

          <div>
            <label htmlFor={commuteId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
              Primary Commute Mode
            </label>
            <select
              id={commuteId}
              value={draft.commute_mode}
              onChange={(e) => setDraft({ ...draft, commute_mode: e.target.value as CommuteMode })}
              className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
            >
              <option value="car_petrol">Petrol Car</option>
              <option value="car_diesel">Diesel Car</option>
              <option value="motorcycle">Motorcycle / Scooter</option>
              <option value="bus">City Bus</option>
              <option value="metro_rail">Metro / Rail</option>
              <option value="bicycle">Bicycle / E-Bike</option>
              <option value="walking">Walking</option>
            </select>
          </div>

          <div>
            <label htmlFor={fuelId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
              Kitchen Cooking Fuel
            </label>
            <select
              id={fuelId}
              value={draft.cooking_fuel}
              onChange={(e) => setDraft({ ...draft, cooking_fuel: e.target.value as CookingFuel })}
              className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
            >
              <option value="gas">LPG / Natural Gas</option>
              <option value="induction">Induction</option>
              <option value="electric_coil">Electric Coil</option>
              <option value="biomass">Wood / Biomass</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#34D399] px-4 py-2.5 text-sm font-bold text-[#062118] transition hover:bg-[#6EE7B7] disabled:opacity-60"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Saving…' : 'Save Family Profile'}</span>
          </button>

          {saveMessage && (
            <p role="status" className="flex items-center gap-1.5 text-xs font-medium text-[#6EE7B7]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {saveMessage}
            </p>
          )}
        </form>
      </section>

      <section className="space-y-4 lg:col-span-7">
        {loading && (
          <div className="rounded-3xl border border-white/10 bg-[#111B18] p-6 text-sm text-[#8CA196]">
            Computing personalized routine from live forecast…
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-[#F87171]/40 bg-[#450A0A]/60 p-4 text-sm text-[#FECACA]"
          >
            {error}
          </div>
        )}
        {plan && !loading && (
          <>
            <div className="rounded-3xl border border-white/10 bg-[#111B18] p-6">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-[#F2F6F4]">
                  Best Outdoor Windows (Next 24 Hours)
                </h3>
              </div>
              <p className="mt-2 text-sm text-[#C6D3CC]">{plan.outdoor_advice}</p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {plan.best_outdoor_windows.map((win) => (
                  <div
                    key={win.time}
                    className="rounded-2xl border border-[#34D399]/30 bg-[#34D399]/10 p-3.5"
                  >
                    <div className="text-xs font-semibold text-[#6EE7B7]">{win.label}</div>
                    <div className="mt-1 font-mono-num text-xl font-bold text-[#F2F6F4]">
                      US AQI {win.us_aqi}
                    </div>
                    <div className="text-[11px] text-[#A7F3D0]">
                      PM2.5: {win.pm2_5 ?? '—'} µg/m³ · O3: {win.ozone ?? '—'} µg/m³
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#111B18] p-6">
              <h3 className="font-display text-base font-bold text-[#F2F6F4]">
                Low-Emission Travel Alternatives
              </h3>
              <div className="mt-3 space-y-3">
                {plan.travel_alternatives.map((alt) => (
                  <div
                    key={alt.from_mode}
                    className="rounded-2xl border border-white/8 bg-[#0B1210] p-4 text-xs"
                  >
                    <div className="font-semibold text-[#F2F6F4]">
                      Instead of {alt.from_mode} →{' '}
                      <span className="text-[#34D399]">{alt.recommended_mode}</span>
                    </div>
                    <p className="mt-1 text-[#C6D3CC]">{alt.reason}</p>
                    <p className="mt-1 font-medium text-[#8CA196]">Tip: {alt.tip}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#111B18] p-6">
              <h3 className="font-display text-base font-bold text-[#F2F6F4]">
                Daily Household Rhythm
              </h3>
              <div className="mt-4 space-y-4">
                {plan.daily_schedule.map((block) => (
                  <div key={block.period} className="border-l-2 border-[#34D399] pl-3.5">
                    <div className="text-xs font-bold text-[#F2F6F4]">
                      {block.period} — {block.activity}
                    </div>
                    <p className="mt-0.5 text-xs text-[#9AB0A5]">{block.guidance}</p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
