import { Activity, AlertTriangle, Sparkles, Wind } from 'lucide-react';
import { AqiChart } from '../components/AqiChart';
import type { AirQualityResponse } from '../types/vayu';

interface DashboardModuleProps {
  data: AirQualityResponse;
}

function getAqiPalette(level: string) {
  switch (level) {
    case 'good':
      return {
        stroke: '#34D399',
        glow: 'rgba(52, 211, 153, 0.25)',
        badge: 'bg-[#34D399]/15 text-[#6EE7B7] border-[#34D399]/35',
      };
    case 'moderate':
      return {
        stroke: '#FBBF24',
        glow: 'rgba(251, 191, 36, 0.22)',
        badge: 'bg-[#FBBF24]/15 text-[#FDE68A] border-[#FBBF24]/35',
      };
    case 'sensitive':
      return {
        stroke: '#FB923C',
        glow: 'rgba(251, 146, 60, 0.25)',
        badge: 'bg-[#FB923C]/15 text-[#FED7AA] border-[#FB923C]/35',
      };
    case 'unhealthy':
    case 'very_unhealthy':
    case 'hazardous':
      return {
        stroke: '#F87171',
        glow: 'rgba(248, 113, 113, 0.28)',
        badge: 'bg-[#F87171]/15 text-[#FECACA] border-[#F87171]/40',
      };
    default:
      return {
        stroke: '#94A3B8',
        glow: 'rgba(148, 163, 184, 0.2)',
        badge: 'bg-white/10 text-[#CBD5E1] border-white/20',
      };
  }
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardModule({ data }: DashboardModuleProps) {
  const { current, status, source_attribution, recent_24h, location } = data;
  const palette = getAqiPalette(status.level);

  const aqiVal = current.us_aqi ?? 0;
  const clampedPct = Math.min(Math.max(aqiVal / 300, 0.04), 1);
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clampedPct);

  const pollutants = [
    { label: 'PM2.5', value: current.pm2_5, unit: 'µg/m³', desc: 'Fine inhalable particles' },
    { label: 'PM10', value: current.pm10, unit: 'µg/m³', desc: 'Coarse dust & aerosols' },
    { label: 'NO2', value: current.nitrogen_dioxide, unit: 'µg/m³', desc: 'Traffic & combustion gas' },
    { label: 'O3', value: current.ozone, unit: 'µg/m³', desc: 'Ground-level ozone' },
    { label: 'CO', value: current.carbon_monoxide, unit: 'µg/m³', desc: 'Carbon monoxide' },
    { label: 'SO2', value: current.sulphur_dioxide, unit: 'µg/m³', desc: 'Sulfur dioxide' },
    { label: 'Dust', value: current.dust, unit: 'µg/m³', desc: 'Mineral dust concentration' },
    { label: 'UV Index', value: current.uv_index, unit: 'index', desc: 'Solar UV intensity' },
  ];

  return (
    <div className="animate-vayu-enter space-y-6">
      {/* A. Atmospheric Hero + B. Live Circular AQI Visualization */}
      <section className="relative overflow-hidden rounded-3xl border border-white/12 bg-gradient-to-br from-[#122820] via-[#0F1E19] to-[#0A120F] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.45)] sm:p-8">
        {/* Animated atmospheric background */}
        <div
          aria-hidden="true"
          className="animate-vayu-drift pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-[#34D399]/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#10B981]/12 blur-3xl"
        />

        <div className="relative grid items-center gap-8 lg:grid-cols-12">
          {/* Hero Narrative */}
          <div className="space-y-4 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-3 py-1 text-xs font-semibold text-[#6EE7B7]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>VayuAI Atmospheric Intelligence</span>
            </div>

            <div>
              <p className="text-sm font-medium text-[#9AB0A5]">
                {getGreeting()} — Live telemetry for{' '}
                <span className="font-semibold text-[#F2F6F4]">{location.name}</span>
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-[#F2F6F4] sm:text-3xl">
                Air quality is{' '}
                <span style={{ color: palette.stroke }}>{status.category}</span>
              </h2>
            </div>

            <p className="max-w-xl text-sm leading-relaxed text-[#C6D3CC]">{status.summary}</p>

            {/* Primary PM2.5 & PM10 Callouts */}
            <div className="grid max-w-md grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl border border-white/10 bg-[#0A120F]/70 p-3.5 backdrop-blur-xs">
                <div className="text-[11px] font-semibold tracking-wider text-[#8CA196] uppercase">
                  PM2.5 Fine
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono-num text-2xl font-bold text-[#F2F6F4]">
                    {current.pm2_5 ?? '—'}
                  </span>
                  <span className="text-xs text-[#8CA196]">µg/m³</span>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0A120F]/70 p-3.5 backdrop-blur-xs">
                <div className="text-[11px] font-semibold tracking-wider text-[#8CA196] uppercase">
                  PM10 Coarse
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono-num text-2xl font-bold text-[#F2F6F4]">
                    {current.pm10 ?? '—'}
                  </span>
                  <span className="text-xs text-[#8CA196]">µg/m³</span>
                </div>
              </div>
            </div>
          </div>

          {/* Circular Progress AQI Gauge */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#0A120F]/65 p-6 backdrop-blur-md lg:col-span-5">
            <div className="relative flex h-44 w-44 items-center justify-center">
              <svg className="h-44 w-44 -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="12"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={palette.stroke}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{
                    transition: 'stroke-dashoffset 700ms cubic-bezier(0.16, 1, 0.3, 1)',
                    filter: `drop-shadow(0 0 10px ${palette.glow})`,
                  }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold tracking-widest text-[#8CA196] uppercase">
                  US AQI
                </span>
                <span className="font-mono-num mt-0.5 text-5xl font-bold text-[#F2F6F4]">
                  {current.us_aqi ?? '—'}
                </span>
                <span
                  className={`mt-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${palette.badge}`}
                >
                  {status.category}
                </span>
              </div>
            </div>

            <div className="mt-4 flex w-full justify-center gap-5 border-t border-white/8 pt-3 text-xs text-[#8CA196]">
              <span>
                EU AQI:{' '}
                <strong className="font-mono-num text-[#F2F6F4]">
                  {current.european_aqi ?? '—'}
                </strong>
              </span>
              <span>
                AOD:{' '}
                <strong className="font-mono-num text-[#F2F6F4]">
                  {current.aerosol_optical_depth ?? '—'}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Source Attribution + Pollutant Telemetry */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-white/10 bg-[#111B18]/90 p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wind className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#F2F6F4]">
                Estimated Source Attribution
              </h2>
            </div>
            <span className="rounded-full bg-white/8 px-2.5 py-0.5 text-[11px] font-medium text-[#9AB0A5]">
              Heuristic Ratio Estimate
            </span>
          </div>

          <p className="mt-2 text-xs text-[#8CA196]">{source_attribution.disclaimer}</p>

          <div className="mt-5 space-y-4">
            {source_attribution.breakdown.map((item) => (
              <div key={item.source}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#E5ECE8]">{item.source}</span>
                  <span className="font-mono-num font-bold text-[#34D399]">
                    {item.share_percent}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/8">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#6EE7B7] transition-all duration-500"
                    style={{ width: `${item.share_percent}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#7D9388]">{item.explanation}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="pollutants-heading"
          className="rounded-3xl border border-white/10 bg-[#111B18]/90 p-6 lg:col-span-6"
        >
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
            <h2 id="pollutants-heading" className="font-display text-base font-bold text-[#F2F6F4]">
              Live Pollutant Telemetry
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {pollutants.map((p) => (
              <div
                key={p.label}
                className="rounded-2xl border border-white/8 bg-[#0B1210] p-3.5 transition hover:border-[#34D399]/35"
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold tracking-wide text-[#D6E2DC]">{p.label}</span>
                  <span className="text-[11px] text-[#7D9388]">{p.unit}</span>
                </div>
                <div className="mt-1.5 font-mono-num text-2xl font-bold text-[#F2F6F4]">
                  {p.value !== null && p.value !== undefined ? p.value : '—'}
                </div>
                <p className="mt-0.5 text-[11px] text-[#8CA196]">{p.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 24h Trend Chart */}
      <section>
        <AqiChart
          points={recent_24h}
          title="Past 24-Hour Air Quality Trend"
          caption={`Live hourly Open-Meteo US AQI progression for ${location.name}.`}
          metric="us_aqi"
          unit="US AQI"
        />
      </section>

      {current.us_aqi !== null && current.us_aqi > 150 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-[#F87171]/40 bg-[#450A0A]/60 p-4 text-sm text-[#FECACA]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#F87171]" aria-hidden="true" />
          <div>
            <strong>High Pollution Advisory:</strong> Outdoor US AQI is currently{' '}
            <span className="font-mono-num font-bold">{current.us_aqi}</span>. Keep windows closed
            and check Indoor Guardian and Family Routine for protective adjustments.
          </div>
        </div>
      )}
    </div>
  );
}
