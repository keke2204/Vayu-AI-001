import { useEffect, useState } from 'react';
import { DoorClosed, DoorOpen, Home, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import type { AirQualityResponse, FamilyProfile, IndoorGuidanceResponse } from '../types/vayu';

interface IndoorGuardianModuleProps {
  aqiData: AirQualityResponse;
  profile: FamilyProfile;
}

export function IndoorGuardianModule({ aqiData, profile }: IndoorGuardianModuleProps) {
  const [guidance, setGuidance] = useState<IndoorGuidanceResponse | null>(null);
  const [selectedRoomIdx, setSelectedRoomIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getIndoorGuidance(
          aqiData.location.latitude,
          aqiData.location.longitude,
          aqiData.location.name,
          profile
        );
        if (!cancelled) setGuidance(res);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load indoor guidance.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [aqiData.location.latitude, aqiData.location.longitude, aqiData.location.name, profile]);

  if (loading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#111B18] p-6 text-sm text-[#8CA196]">
        Analyzing outdoor-to-indoor ventilation timing…
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-[#F87171]/40 bg-[#450A0A]/60 p-4 text-sm text-[#FECACA]"
      >
        {error}
      </div>
    );
  }

  if (!guidance) return null;

  const activeRoom = guidance.room_guidance[selectedRoomIdx] ?? guidance.room_guidance[0];

  return (
    <div className="animate-vayu-enter space-y-6">
      <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#12261F] to-[#0D1613] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                guidance.open_windows_now
                  ? 'bg-[#34D399]/15 text-[#34D399] ring-1 ring-[#34D399]/35'
                  : 'bg-[#FBBF24]/15 text-[#FBBF24] ring-1 ring-[#FBBF24]/35'
              }`}
            >
              {guidance.open_windows_now ? (
                <DoorOpen className="h-6 w-6" aria-hidden="true" />
              ) : (
                <DoorClosed className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#F2F6F4]">
                {guidance.open_windows_now
                  ? 'Safe to Cross-Ventilate Now'
                  : 'Keep Windows Closed Right Now'}
              </h2>
              <p className="mt-1 text-sm text-[#C6D3CC]">{guidance.ventilation_summary}</p>
            </div>
          </div>
          <span className="rounded-full border border-white/12 bg-[#09100E] px-3 py-1 font-mono-num text-xs font-semibold text-[#6EE7B7]">
            Outdoor US AQI: {guidance.current_us_aqi ?? '—'}
          </span>
        </div>

        <div className="mt-6">
          <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-[#8CA196] uppercase">
            Next 24-Hour Ventilation Windows (Mint = Recommended ≤ 85 AQI)
          </h3>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {guidance.ventilation_schedule_24h.slice(0, 24).map((slot) => {
              const hour = new Date(slot.time).getHours();
              const label = Number.isNaN(hour) ? slot.time : `${hour}:00`;
              return (
                <div
                  key={slot.time}
                  className={`rounded-xl border p-2 text-center ${
                    slot.recommended
                      ? 'border-[#34D399]/35 bg-[#34D399]/12 text-[#6EE7B7]'
                      : 'border-white/8 bg-[#09100E] text-[#7D9388]'
                  }`}
                >
                  <div className="text-[10px] font-medium">{label}</div>
                  <div className="font-mono-num text-xs font-bold">{slot.us_aqi}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-white/10 bg-[#111B18] p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#F2F6F4]">
              Reduce Indoor Pollution Sources
            </h2>
          </div>
          <ul className="mt-4 space-y-3">
            {guidance.source_reduction.map((item) => (
              <li key={item.source} className="rounded-2xl border border-white/8 bg-[#0B1210] p-4">
                <div className="text-sm font-bold text-[#F2F6F4]">{item.source}</div>
                <p className="mt-1 text-xs leading-relaxed text-[#B6C7BE]">{item.action}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#111B18] p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <Home className="h-5 w-5 text-[#34D399]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#F2F6F4]">
              Room-by-Room Guidance
            </h2>
          </div>

          <div role="tablist" aria-label="Rooms" className="mt-4 flex flex-wrap gap-2">
            {guidance.room_guidance.map((room, idx) => {
              const selected = idx === selectedRoomIdx;
              return (
                <button
                  key={room.room}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSelectedRoomIdx(idx)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? 'bg-[#34D399] text-[#062118]'
                      : 'bg-white/6 text-[#C6D3CC] hover:bg-white/12 hover:text-white'
                  }`}
                >
                  {room.room}
                </button>
              );
            })}
          </div>

          {activeRoom && (
            <div role="tabpanel" className="mt-4 rounded-2xl border border-white/10 bg-[#0B1210] p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#F2F6F4]">
                  {activeRoom.room}
                </h3>
                <span className="rounded-full bg-[#34D399]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#6EE7B7] uppercase">
                  {activeRoom.priority} priority
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#C6D3CC]">{activeRoom.guidance}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
