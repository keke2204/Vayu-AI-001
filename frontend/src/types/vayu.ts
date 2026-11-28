export type SensitivityLevel = 'standard' | 'sensitive' | 'high_risk';
export type CommuteMode =
  | 'car_petrol'
  | 'car_diesel'
  | 'motorcycle'
  | 'bus'
  | 'metro_rail'
  | 'bicycle'
  | 'walking';
export type CookingFuel = 'gas' | 'induction' | 'electric_coil' | 'biomass';
export type VentilationType = 'natural_windows' | 'exhaust_fans' | 'hepa_purifier' | 'hvac_filtered';

export interface LocationInfo {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  timezone?: string;
}

export interface FamilyProfile {
  location: LocationInfo;
  adults: number;
  children: number;
  seniors: number;
  sensitivity: SensitivityLevel;
  commute_mode: CommuteMode;
  commute_distance_km_week: number;
  cooking_fuel: CookingFuel;
  ventilation_type: VentilationType;
  preferred_outdoor_window: 'morning' | 'afternoon' | 'evening' | 'flexible';
}

export interface HourlyPoint {
  time: string;
  us_aqi: number | null;
  pm2_5: number | null;
  pm10: number | null;
  nitrogen_dioxide: number | null;
  ozone: number | null;
}

export interface SourceBreakdownItem {
  source: string;
  share_percent: number;
  drivers: string[];
  explanation: string;
}

export interface AirQualityResponse {
  location: LocationInfo;
  data_origin: string;
  fetched_at: string | null;
  current: {
    us_aqi: number | null;
    european_aqi: number | null;
    pm2_5: number | null;
    pm10: number | null;
    nitrogen_dioxide: number | null;
    ozone: number | null;
    carbon_monoxide: number | null;
    sulphur_dioxide: number | null;
    dust: number | null;
    uv_index: number | null;
    aerosol_optical_depth: number | null;
  };
  status: {
    category: string;
    level: string;
    summary: string;
  };
  source_attribution: {
    method: string;
    disclaimer: string;
    dominant_source: string;
    breakdown: SourceBreakdownItem[];
  };
  recent_24h: HourlyPoint[];
  forecast_48h: HourlyPoint[];
}

export interface AssistantRecommendation {
  title: string;
  action: string;
  why_it_matters: string;
  priority: 'high' | 'medium' | 'low';
}

export interface AssistantResponse {
  answer: string;
  recommendations: AssistantRecommendation[];
  mode: string;
  model: string | null;
  disclaimer: string;
}

export interface RoutinePlanResponse {
  location: LocationInfo;
  current_us_aqi: number | null;
  has_vulnerable_members: boolean;
  outdoor_advice: string;
  best_outdoor_windows: Array<{
    time: string;
    label: string;
    us_aqi: number;
    pm2_5: number | null;
    ozone: number | null;
  }>;
  travel_alternatives: Array<{
    from_mode: string;
    recommended_mode: string;
    reason: string;
    tip: string;
  }>;
  daily_schedule: Array<{
    period: string;
    activity: string;
    guidance: string;
  }>;
}

export interface IndoorGuidanceResponse {
  current_us_aqi: number | null;
  open_windows_now: boolean;
  ventilation_summary: string;
  ventilation_schedule_24h: Array<{
    time: string;
    us_aqi: number;
    recommended: boolean;
  }>;
  source_reduction: Array<{
    source: string;
    action: string;
  }>;
  room_guidance: Array<{
    room: string;
    priority: string;
    guidance: string;
  }>;
}

export interface AlternativesResponse {
  transport: Array<{
    category: string;
    conventional: string;
    alternative: string;
    co2_reduction_pct: string;
    exposure_benefit: string;
  }>;
  household: Array<{
    category: string;
    conventional: string;
    alternative: string;
    benefit: string;
  }>;
  note: string;
}

export interface ImpactResponse {
  is_estimate: boolean;
  label: string;
  results: {
    annual_distance_km: number;
    estimated_co2e_saved_kg_year: number;
    transport_co2e_saved_kg_year: number;
    cooking_co2e_saved_kg_year: number;
    estimated_nox_avoided_g_year: number;
    estimated_pm25_avoided_g_year: number;
    commute_exposure_change_pct: number;
    indoor_guidance_note: string;
  };
  assumptions: string[];
  methodology: string;
}

export interface GridStation {
  label: string;
  latitude: number;
  longitude: number;
  us_aqi: number | null;
  pm2_5: number | null;
  pm10: number | null;
  nitrogen_dioxide: number | null;
  ozone: number | null;
  status: string;
  level: string;
  data_origin: string;
}

export interface CommunityReport {
  id: number;
  location_name: string;
  latitude: number;
  longitude: number;
  category: string;
  severity: 'low' | 'moderate' | 'high';
  note: string;
  created_at: string;
  data_origin: string;
}

export interface CommunityWatchResponse {
  center: LocationInfo;
  live_grid_stations: GridStation[];
  hotspots: GridStation[];
  community_reports: CommunityReport[];
  provenance: {
    grid: string;
    reports: string;
  };
}
