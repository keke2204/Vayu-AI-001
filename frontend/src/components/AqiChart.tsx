import { useId, useState } from 'react';
import type { HourlyPoint } from '../types/vayu';

interface AqiChartProps {
  points: HourlyPoint[];
  title: string;
  caption: string;
  metric?: 'us_aqi' | 'pm2_5' | 'nitrogen_dioxide' | 'ozone';
  unit?: string;
}

function formatHour(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function AqiChart({
  points,
  title,
  caption,
  metric = 'us_aqi',
  unit = 'US AQI',
}: AqiChartProps) {
  const [showTable, setShowTable] = useState(false);
  const headingId = useId();

  const validPoints = points.filter((p) => p[metric] !== null && p[metric] !== undefined);
  if (validPoints.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#111B18]/80 p-6 text-sm text-[#9AB0A5]">
        No hourly {unit} data available for this window.
      </div>
    );
  }

  const values = validPoints.map((p) => Number(p[metric] ?? 0));
  const maxVal = Math.max(...values, 60);
  const minVal = Math.min(...values, 0);
  const range = Math.max(maxVal - minVal, 10);

  const width = 680;
  const height = 220;
  const padX = 40;
  const padY = 24;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const coords = validPoints.map((p, idx) => {
    const x =
      validPoints.length === 1
        ? padX + plotW / 2
        : padX + (idx / (validPoints.length - 1)) * plotW;
    const val = Number(p[metric] ?? 0);
    const y = padY + plotH - ((val - minVal) / range) * plotH;
    return { x, y, val, time: p.time };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padY + plotH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`;

  return (
    <figure className="rounded-3xl border border-white/10 bg-gradient-to-b from-[#13201C] to-[#0E1714] p-6 shadow-[0_20px_50px_rgba(0,0,0,0.35)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id={headingId} className="font-display text-base font-semibold text-[#F2F6F4]">
            {title}
          </h3>
          <figcaption className="mt-0.5 text-xs text-[#8CA196]">{caption}</figcaption>
        </div>
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-expanded={showTable}
          className="rounded-xl border border-white/12 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-[#D6E2DC] transition hover:border-[#34D399]/50 hover:bg-[#34D399]/10 hover:text-white"
        >
          {showTable ? 'View Chart' : 'Accessible Data Table'}
        </button>
      </div>

      {!showTable ? (
        <div className="w-full overflow-x-auto">
          <svg
            role="img"
            aria-labelledby={headingId}
            viewBox={`0 0 ${width} ${height}`}
            className="h-56 w-full min-w-[360px]"
          >
            <title>{title}</title>
            <defs>
              <linearGradient id={`grad-${metric}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#34D399" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {[0, 0.5, 1].map((frac) => {
              const y = padY + plotH * (1 - frac);
              const labelVal = Math.round(minVal + range * frac);
              return (
                <g key={frac}>
                  <line
                    x1={padX}
                    y1={y}
                    x2={width - padX}
                    y2={y}
                    stroke="rgba(255,255,255,0.08)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={padX - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-[#7D9388] text-[10px]"
                  >
                    {labelVal}
                  </text>
                </g>
              );
            })}

            <path d={areaPath} fill={`url(#grad-${metric})`} />
            <path
              d={linePath}
              fill="none"
              stroke="#34D399"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {coords
              .filter(
                (_, i) =>
                  i === 0 ||
                  i === coords.length - 1 ||
                  i % Math.max(1, Math.floor(coords.length / 6)) === 0
              )
              .map((c) => (
                <g key={c.time}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="4"
                    fill="#0E1714"
                    stroke="#34D399"
                    strokeWidth="2"
                  />
                  <text
                    x={c.x}
                    y={height - 4}
                    textAnchor="middle"
                    className="fill-[#8CA196] text-[10px]"
                  >
                    {formatHour(c.time)}
                  </text>
                </g>
              ))}
          </svg>
        </div>
      ) : (
        <div className="max-h-64 overflow-auto rounded-2xl border border-white/10 bg-[#0A110F]">
          <table className="w-full text-left text-xs">
            <caption className="visually-hidden">{title} hourly data</caption>
            <thead className="sticky top-0 bg-[#14221D] text-[#A7F3D0]">
              <tr>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">
                  Time
                </th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">
                  {unit}
                </th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">
                  PM2.5 (µg/m³)
                </th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">
                  NO2 (µg/m³)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-[#D6E2DC]">
              {validPoints.slice(0, 24).map((p) => (
                <tr key={p.time} className="hover:bg-white/4">
                  <td className="px-3.5 py-2 font-mono-num">{formatHour(p.time)}</td>
                  <td className="px-3.5 py-2 font-mono-num font-semibold text-[#34D399]">
                    {p[metric]}
                  </td>
                  <td className="px-3.5 py-2 font-mono-num">{p.pm2_5 ?? '—'}</td>
                  <td className="px-3.5 py-2 font-mono-num">{p.nitrogen_dioxide ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}
