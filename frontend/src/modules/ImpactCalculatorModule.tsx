import { useEffect, useId, useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import { api } from '../services/api';
import type { CommuteMode, ImpactResponse } from '../types/vayu';

export function ImpactCalculatorModule() {
  const [currentMode, setCurrentMode] = useState<CommuteMode>('car_petrol');
  const [targetMode, setTargetMode] = useState<CommuteMode>('metro_rail');
  const [weeklyKm, setWeeklyKm] = useState(60);
  const [switchInduction, setSwitchInduction] = useState(true);
  const [addHepa, setAddHepa] = useState(false);
  const [householdSize, setHouseholdSize] = useState(3);
  const [result, setResult] = useState<ImpactResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const currId = useId();
  const targId = useId();
  const kmId = useId();
  const sizeId = useId();

  useEffect(() => {
    let cancelled = false;
    async function compute() {
      if (weeklyKm <= 0) return;
      setError(null);
      try {
        const res = await api.calculateImpact({
          current_mode: currentMode,
          target_mode: targetMode,
          weekly_distance_km: weeklyKm,
          switch_gas_to_induction: switchInduction,
          add_hepa_filtration: addHepa,
          household_size: householdSize,
        });
        if (!cancelled) setResult(res);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Calculation failed.');
        }
      }
    }
    void compute();
    return () => {
      cancelled = true;
    };
  }, [currentMode, targetMode, weeklyKm, switchInduction, addHepa, householdSize]);

  return (
    <div className="animate-vayu-enter grid gap-6 lg:grid-cols-12">
      <section className="rounded-3xl border border-white/10 bg-[#111B18] p-6 lg:col-span-5">
        <div className="flex items-center gap-2.5">
          <Calculator className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#F2F6F4]">
            Impact & Exposure Estimator
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#8CA196]">
          Adjust your weekly commute and household choices to estimate annual emissions & exposure
          shifts.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor={currId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
              Current Commute Mode
            </label>
            <select
              id={currId}
              value={currentMode}
              onChange={(e) => setCurrentMode(e.target.value as CommuteMode)}
              className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
            >
              <option value="car_petrol">Petrol Car (Solo)</option>
              <option value="car_diesel">Diesel Car (Solo)</option>
              <option value="motorcycle">Motorcycle / Scooter</option>
              <option value="bus">City Bus</option>
            </select>
          </div>

          <div>
            <label htmlFor={targId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
              Sustainable Target Mode
            </label>
            <select
              id={targId}
              value={targetMode}
              onChange={(e) => setTargetMode(e.target.value as CommuteMode)}
              className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
            >
              <option value="metro_rail">Metro / Urban Rail</option>
              <option value="bus">City Bus</option>
              <option value="bicycle">Bicycle / E-Bike</option>
              <option value="walking">Walking (Green Corridor)</option>
            </select>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-[#C6D3CC]">
              <label htmlFor={kmId}>Weekly Commute Distance</label>
              <span className="font-mono-num text-[#34D399]">{weeklyKm} km/week</span>
            </div>
            <input
              id={kmId}
              type="range"
              min={5}
              max={300}
              step={5}
              value={weeklyKm}
              onChange={(e) => setWeeklyKm(Number(e.target.value))}
              className="w-full accent-[#34D399]"
            />
          </div>

          <div>
            <label htmlFor={sizeId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
              Household Size
            </label>
            <input
              id={sizeId}
              type="number"
              min={1}
              max={15}
              value={householdSize}
              onChange={(e) => setHouseholdSize(Math.max(1, Number(e.target.value)))}
              className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#D6E2DC]">
            <input
              type="checkbox"
              checked={switchInduction}
              onChange={(e) => setSwitchInduction(e.target.checked)}
              className="h-4 w-4 accent-[#34D399]"
            />
            <span>Switch gas stove to induction / electric kettle</span>
          </label>

          <label className="flex items-center gap-2.5 text-sm text-[#D6E2DC]">
            <input
              type="checkbox"
              checked={addHepa}
              onChange={(e) => setAddHepa(e.target.checked)}
              className="h-4 w-4 accent-[#34D399]"
            />
            <span>Add True HEPA filtration in bedrooms</span>
          </label>
        </div>
      </section>

      <section className="space-y-4 lg:col-span-7">
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-[#F87171]/40 bg-[#450A0A]/60 p-4 text-sm text-[#FECACA]"
          >
            {error}
          </div>
        )}

        {result && (
          <>
            <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#12261F] to-[#0D1613] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#F2F6F4]">
                  Estimated Annual Impact
                </h3>
                <span className="rounded-full border border-[#FBBF24]/35 bg-[#FBBF24]/15 px-3 py-0.5 text-xs font-semibold text-[#FDE68A]">
                  {result.label}
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#34D399]/35 bg-[#34D399]/12 p-4">
                  <div className="text-xs font-semibold text-[#6EE7B7]">Est. CO2e Avoided</div>
                  <div className="mt-1 font-mono-num text-3xl font-bold text-[#F2F6F4]">
                    {result.results.estimated_co2e_saved_kg_year} kg
                  </div>
                  <div className="mt-1 text-[11px] text-[#A7F3D0]">
                    Transport: {result.results.transport_co2e_saved_kg_year} kg · Cooking:{' '}
                    {result.results.cooking_co2e_saved_kg_year} kg
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0A110F] p-4">
                  <div className="text-xs font-semibold text-[#9AB0A5]">
                    Est. Commute Exposure Change
                  </div>
                  <div className="mt-1 font-mono-num text-3xl font-bold text-[#F2F6F4]">
                    {result.results.commute_exposure_change_pct}%
                  </div>
                  <div className="mt-1 text-[11px] text-[#8CA196]">
                    Est. NOx avoided: {result.results.estimated_nox_avoided_g_year} g/yr · PM2.5:{' '}
                    {result.results.estimated_pm25_avoided_g_year} g/yr
                  </div>
                </div>
              </div>

              <p className="mt-4 text-xs text-[#C6D3CC]">{result.results.indoor_guidance_note}</p>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#111B18] p-6">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold text-[#F2F6F4]">
                  Assumptions & Methodology
                </h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#9AB0A5]">{result.methodology}</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-[#8CA196]">
                {result.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
