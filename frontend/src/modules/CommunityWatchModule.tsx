import { useEffect, useId, useRef, useState } from 'react';
import L from 'leaflet';
import { AlertCircle, MapPinned, MessageSquarePlus } from 'lucide-react';
import { api } from '../services/api';
import type { AirQualityResponse, CommunityWatchResponse } from '../types/vayu';

interface CommunityWatchModuleProps {
  aqiData: AirQualityResponse;
}

function markerColor(aqi: number | null): string {
  if (aqi === null) return '#94A3B8';
  if (aqi <= 50) return '#34D399';
  if (aqi <= 100) return '#FBBF24';
  if (aqi <= 150) return '#FB923C';
  return '#F87171';
}

export function CommunityWatchModule({ aqiData }: CommunityWatchModuleProps) {
  const [watchData, setWatchData] = useState<CommunityWatchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState('traffic_smoke');
  const [severity, setSeverity] = useState<'low' | 'moderate' | 'high'>('moderate');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const catId = useId();
  const sevId = useId();
  const noteId = useId();

  async function loadWatch() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getCommunityWatch(
        aqiData.location.latitude,
        aqiData.location.longitude,
        aqiData.location.name
      );
      setWatchData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load community watch data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadWatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aqiData.location.latitude, aqiData.location.longitude, aqiData.location.name]);

  useEffect(() => {
    if (!watchData || !mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current).setView(
      [watchData.center.latitude, watchData.center.longitude],
      12
    );
    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    watchData.live_grid_stations.forEach((station) => {
      const color = markerColor(station.us_aqi);
      L.circleMarker([station.latitude, station.longitude], {
        radius: 13,
        color: '#09100E',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<strong>${station.label}</strong><br/>US AQI: ${station.us_aqi ?? '—'} (${station.status})<br/>PM2.5: ${station.pm2_5 ?? '—'} µg/m³<br/><em>Live Open-Meteo Grid</em>`
        )
        .addTo(map);
    });

    watchData.community_reports.forEach((rep) => {
      L.circleMarker([rep.latitude, rep.longitude], {
        radius: 7,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#34D399',
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<strong>Community Report: ${rep.category.replace('_', ' ')}</strong><br/>${rep.note}<br/><em>Severity: ${rep.severity}</em>`
        )
        .addTo(map);
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [watchData]);

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (note.trim().length < 5) return;
    setSubmitting(true);
    setSubmitStatus(null);
    try {
      await api.submitCommunityReport({
        location_name: aqiData.location.name,
        latitude: aqiData.location.latitude,
        longitude: aqiData.location.longitude,
        category,
        severity,
        note: note.trim(),
      });
      setNote('');
      setSubmitStatus('Observation recorded in community log.');
      await loadWatch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit observation.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="animate-vayu-enter space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#F87171]/40 bg-[#450A0A]/60 p-4 text-sm text-[#FECACA]"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-white/10 bg-[#111B18] p-5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPinned className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#F2F6F4]">
                Neighborhood Air Quality Map — {aqiData.location.name}
              </h2>
            </div>
            <span className="rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-2.5 py-0.5 text-xs font-semibold text-[#6EE7B7]">
              5-Point Live Open-Meteo Grid
            </span>
          </div>

          {loading ? (
            <div className="flex h-80 items-center justify-center rounded-2xl bg-[#09100E] text-sm text-[#8CA196]">
              Loading live urban grid map…
            </div>
          ) : (
            <div
              ref={mapContainerRef}
              aria-label={`Interactive air quality map for ${aqiData.location.name}`}
              className="h-80 w-full overflow-hidden rounded-2xl border border-white/12"
            />
          )}

          {watchData && (
            <div className="mt-4">
              {watchData.hotspots.length > 0 ? (
                <div className="rounded-2xl border border-[#FB923C]/40 bg-[#431407]/50 p-3 text-xs text-[#FED7AA]">
                  <strong className="flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 text-[#FB923C]" aria-hidden="true" />
                    Detected Live Grid Hotspots (US AQI &gt; 100):
                  </strong>
                  <ul className="mt-1 list-disc pl-5">
                    {watchData.hotspots.map((h) => (
                      <li key={h.label}>
                        {h.label}: US AQI {h.us_aqi} ({h.status})
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-xs text-[#6EE7B7]">
                  No live grid hotspots above US AQI 100 detected across the 5 surrounding sampling
                  points.
                </p>
              )}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#111B18] p-5 lg:col-span-4">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#F2F6F4]">
              Log Local Observation
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#8CA196]">
            Share neighborhood smoke, dust, or clean-air notes. Stored separately from Open-Meteo
            sensor data.
          </p>

          <form onSubmit={handleReportSubmit} className="mt-4 space-y-3">
            <div>
              <label htmlFor={catId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
                Observation Type
              </label>
              <select
                id={catId}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
              >
                <option value="traffic_smoke">Traffic / Idling Smoke</option>
                <option value="construction_dust">Construction Dust</option>
                <option value="waste_burning">Waste / Leaf Burning</option>
                <option value="industrial_odor">Industrial Odor</option>
                <option value="clean_breeze">Clean Breeze / Clear Air</option>
              </select>
            </div>

            <div>
              <label htmlFor={sevId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
                Perceived Severity
              </label>
              <select
                id={sevId}
                value={severity}
                onChange={(e) => setSeverity(e.target.value as 'low' | 'moderate' | 'high')}
                className="w-full rounded-xl border border-white/12 bg-[#09100E] px-3 py-2 text-sm text-[#F2F6F4]"
              >
                <option value="low">Low</option>
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
              </select>
            </div>

            <div>
              <label htmlFor={noteId} className="mb-1 block text-xs font-semibold text-[#C6D3CC]">
                Details (5–280 characters)
              </label>
              <textarea
                id={noteId}
                rows={3}
                required
                minLength={5}
                maxLength={280}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe street/landmark and what you observe..."
                className="w-full rounded-xl border border-white/12 bg-[#09100E] p-2.5 text-sm text-[#F2F6F4] placeholder:text-[#687E73]"
              />
              <div className="error-msg">Please enter at least 5 characters.</div>
            </div>

            <button
              type="submit"
              disabled={submitting || note.trim().length < 5}
              className="w-full rounded-xl bg-[#34D399] px-4 py-2.5 text-sm font-bold text-[#062118] transition hover:bg-[#6EE7B7] disabled:opacity-50"
            >
              {submitting ? 'Submitting…' : 'Submit Observation'}
            </button>

            {submitStatus && (
              <p role="status" className="text-xs font-medium text-[#6EE7B7]">
                {submitStatus}
              </p>
            )}
          </form>
        </section>
      </div>

      {watchData && (
        <section className="rounded-3xl border border-white/10 bg-[#111B18] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#F2F6F4]">
              Community Observation Log
            </h3>
            <span className="text-xs text-[#8CA196]">User-submitted (SQLite)</span>
          </div>
          {watchData.community_reports.length === 0 ? (
            <p className="mt-3 text-xs text-[#8CA196]">
              No community observations logged yet. Use the form above to add the first local note.
            </p>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {watchData.community_reports.map((rep) => (
                <li
                  key={rep.id}
                  className="rounded-2xl border border-white/8 bg-[#0B1210] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-[#F2F6F4]">
                    <span>{rep.category.replace('_', ' ')}</span>
                    <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] text-[#A7F3D0] uppercase">
                      {rep.severity}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#C6D3CC]">{rep.note}</p>
                  <div className="mt-2 text-[11px] text-[#7D9388]">
                    {rep.location_name} · {new Date(rep.created_at).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
