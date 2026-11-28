import { useState } from 'react';
import { CalendarRange, TrendingDown, TrendingUp } from 'lucide-react';
import { AqiChart } from '../components/AqiChart';
import type { AirQualityResponse } from '../types/vayu';

interface ForecastModuleProps {
  aqiData: AirQualityResponse;
}

export function ForecastModule({ aqiData }: ForecastModuleProps) {
  const [metric, setMetric] = useState<'us_aqi' | 'pm2_5' | 'nitrogen_dioxide' | 'ozone'>('us_aqi');
  const forecast = aqiData.forecast_48h;

  const validAqi = forecast.filter((p) => p.us_aqi !== null);
  const peak = validAqi.reduce(
    (best, cur) => ((cur.us_aqi ?? -1) > (best?.us_aqi ?? -1) ? cur : best),
    validAqi[0]
  );
  const cleanest = validAqi.reduce(
    (best, cur) => ((cur.us_aqi ?? 9999) < (best?.us_aqi ?? 9999) ? cur : best),
    validAqi[0]
  );

  const unitMap = {
    us_aqi: 'US AQI',
    pm2_5: 'µg/m³',
    nitrogen_dioxide: 'µg/m³',
    ozone: 'µg/m³',
  };

  function formatTime(iso?: string) {
    if (!iso) return '—';
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? iso
      : d.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  }

  return (
    <div className="animate-vayu-enter space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-[#FB923C]/35 bg-gradient-to-br from-[#2B170C] to-[#140E0A] p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#FDBA74] uppercase">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
            Upcoming Peak Window
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-[#F2F6F4]">
            US AQI {peak?.us_aqi ?? '—'}
          </div>
          <p className="mt-1 text-xs text-[#FED7AA]">
            Expected around <strong>{formatTime(peak?.time)}</strong>. Shift strenuous outdoor
            exercise indoors and keep windows closed.
          </p>
        </div>

        <div className="rounded-3xl border border-[#34D399]/35 bg-gradient-to-br from-[#102920] to-[#0B1511] p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#6EE7B7] uppercase">
            <TrendingDown className="h-4 w-4" aria-hidden="true" />
            Cleanest Forecast Window
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-[#F2F6F4]">
            US AQI {cleanest?.us_aqi ?? '—'}
          </div>
          <p className="mt-1 text-xs text-[#A7F3D0]">
            Expected around <strong>{formatTime(cleanest?.time)}</strong>. Best period for outdoor
            family walks and home cross-ventilation.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#111B18] p-4">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
          <span className="font-display text-sm font-bold text-[#F2F6F4]">
            48-Hour Open-Meteo Forecast
          </span>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Forecast pollutant metric">
          {(
            [
              ['us_aqi', 'US AQI'],
              ['pm2_5', 'PM2.5'],
              ['nitrogen_dioxide', 'NO2'],
              ['ozone', 'Ozone (O3)'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              aria-pressed={metric === key}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                metric === key
                  ? 'bg-[#34D399] text-[#062118]'
                  : 'bg-white/6 text-[#C6D3CC] hover:bg-white/12 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <AqiChart
        points={forecast}
        title={`48-Hour ${metric.toUpperCase()} Forecast`}
        caption={`Live Open-Meteo hourly air quality forecast for ${aqiData.location.name}.`}
        metric={metric}
        unit={unitMap[metric]}
      />
    </div>
  );
}
