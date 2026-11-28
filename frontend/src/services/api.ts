import type {
  AirQualityResponse,
  AlternativesResponse,
  AssistantResponse,
  CommuteMode,
  CommunityReport,
  CommunityWatchResponse,
  FamilyProfile,
  ImpactResponse,
  IndoorGuidanceResponse,
  LocationInfo,
  RoutinePlanResponse,
} from '../types/vayu';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(url), {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (typeof errBody?.detail === 'string') {
        detail = errBody.detail;
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => requestJson<{ status: string; gemini_configured: boolean }>('/api/health'),

  searchLocations: (query: string) =>
    requestJson<{ query: string; results: LocationInfo[] }>(
      `/api/locations/search?q=${encodeURIComponent(query)}`
    ),

  getAirQuality: (lat: number, lon: number, name: string) =>
    requestJson<AirQualityResponse>(
      `/api/air-quality?latitude=${lat}&longitude=${lon}&location_name=${encodeURIComponent(name)}`
    ),

  getPreferences: () =>
    requestJson<{ profile: FamilyProfile; saved: boolean; updated_at: string | null }>(
      '/api/preferences'
    ),

  savePreferences: (profile: FamilyProfile) =>
    requestJson<{ profile: FamilyProfile; saved: boolean; updated_at: string }>(
      '/api/preferences',
      {
        method: 'PUT',
        body: JSON.stringify(profile),
      }
    ),

  askAssistant: (
    question: string,
    lat: number,
    lon: number,
    locationName: string,
    profile: FamilyProfile
  ) =>
    requestJson<AssistantResponse>('/api/assistant/ask', {
      method: 'POST',
      body: JSON.stringify({
        question,
        latitude: lat,
        longitude: lon,
        location_name: locationName,
        profile,
      }),
    }),

  planRoutine: (lat: number, lon: number, locationName: string, profile: FamilyProfile) =>
    requestJson<RoutinePlanResponse>('/api/routines/plan', {
      method: 'POST',
      body: JSON.stringify({
        latitude: lat,
        longitude: lon,
        location_name: locationName,
        profile,
      }),
    }),

  getIndoorGuidance: (lat: number, lon: number, locationName: string, profile: FamilyProfile) =>
    requestJson<IndoorGuidanceResponse>('/api/indoor/guidance', {
      method: 'POST',
      body: JSON.stringify({
        latitude: lat,
        longitude: lon,
        location_name: locationName,
        profile,
      }),
    }),

  getAlternatives: () => requestJson<AlternativesResponse>('/api/alternatives'),

  calculateImpact: (payload: {
    current_mode: CommuteMode;
    target_mode: CommuteMode;
    weekly_distance_km: number;
    switch_gas_to_induction: boolean;
    add_hepa_filtration: boolean;
    household_size: number;
  }) =>
    requestJson<ImpactResponse>('/api/impact/calculate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCommunityWatch: (lat: number, lon: number, locationName: string) =>
    requestJson<CommunityWatchResponse>(
      `/api/community/watch?latitude=${lat}&longitude=${lon}&location_name=${encodeURIComponent(locationName)}`
    ),

  submitCommunityReport: (payload: {
    location_name: string;
    latitude: number;
    longitude: number;
    category: string;
    severity: 'low' | 'moderate' | 'high';
    note: string;
  }) =>
    requestJson<CommunityReport>('/api/community/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
