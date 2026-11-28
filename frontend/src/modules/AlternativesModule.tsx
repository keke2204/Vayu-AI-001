import { useEffect, useState } from 'react';
import { ArrowRight, Leaf, TrainFront } from 'lucide-react';
import { api } from '../services/api';
import type { AlternativesResponse } from '../types/vayu';

export function AlternativesModule() {
  const [data, setData] = useState<AlternativesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await api.getAlternatives();
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load alternatives.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#111B18] p-6 text-sm text-[#8CA196]">
        Loading sustainable transport & household comparisons…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-[#F87171]/40 bg-[#450A0A]/60 p-4 text-sm text-[#FECACA]"
      >
        {error ?? 'No alternatives data available.'}
      </div>
    );
  }

  return (
    <div className="animate-vayu-enter space-y-6">
      <section className="rounded-3xl border border-white/10 bg-[#111B18] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrainFront className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[#F2F6F4]">
              Low-Emission Transport Swaps
            </h2>
          </div>
          <span className="rounded-full bg-white/8 px-3 py-0.5 text-xs font-medium text-[#A7F3D0]">
            Benchmark Estimates
          </span>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {data.transport.map((item) => (
            <article
              key={item.category}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0B1210] p-4"
            >
              <div>
                <span className="text-xs font-bold tracking-wide text-[#6EE7B7] uppercase">
                  {item.category}
                </span>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="rounded-xl border border-white/6 bg-white/4 p-2.5 text-[#9AB0A5]">
                    <span className="block text-[10px] font-semibold uppercase">Conventional</span>
                    {item.conventional}
                  </div>
                  <div className="flex justify-center text-[#34D399]">
                    <ArrowRight className="h-4 w-4 rotate-90" aria-hidden="true" />
                  </div>
                  <div className="rounded-xl border border-[#34D399]/35 bg-[#34D399]/12 p-2.5 font-semibold text-[#F2F6F4]">
                    <span className="block text-[10px] font-semibold text-[#6EE7B7] uppercase">
                      Sustainable Choice
                    </span>
                    {item.alternative}
                  </div>
                </div>
              </div>
              <div className="mt-4 border-t border-white/8 pt-3 text-xs">
                <div className="font-mono-num font-bold text-[#34D399]">
                  Est. reduction: {item.co2_reduction_pct}
                </div>
                <p className="mt-1 text-[#8CA196]">{item.exposure_benefit}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#111B18] p-6">
        <div className="flex items-center gap-2">
          <Leaf className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#F2F6F4]">
            Clean Household Alternatives
          </h2>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {data.household.map((item) => (
            <article
              key={item.category}
              className="rounded-2xl border border-white/10 bg-[#0B1210] p-4"
            >
              <h3 className="text-sm font-bold text-[#F2F6F4]">{item.category}</h3>
              <p className="mt-2 text-xs text-[#8CA196]">
                <strong>Instead of:</strong> {item.conventional}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#6EE7B7]">
                <strong>Switch to:</strong> {item.alternative}
              </p>
              <p className="mt-2.5 border-t border-white/8 pt-2 text-xs text-[#C6D3CC]">
                {item.benefit}
              </p>
            </article>
          ))}
        </div>
        <p className="mt-4 text-xs text-[#7D9388]">{data.note}</p>
      </section>
    </div>
  );
}
