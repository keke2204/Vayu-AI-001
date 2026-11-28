import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

const MOCK_AQI = {
  location: { name: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, timezone: 'Asia/Kolkata' },
  data_origin: 'live_open_meteo',
  fetched_at: '2026-11-27T19:00',
  current: {
    us_aqi: 74,
    european_aqi: 48,
    pm2_5: 22.1,
    pm10: 36.4,
    nitrogen_dioxide: 28.0,
    ozone: 61.0,
    carbon_monoxide: 320.0,
    sulphur_dioxide: 7.0,
    dust: 5.0,
    uv_index: 0.0,
    aerosol_optical_depth: 0.28,
  },
  status: {
    category: 'Moderate',
    level: 'moderate',
    summary: 'Acceptable air quality; unusually sensitive individuals may experience mild symptoms.',
  },
  source_attribution: {
    method: 'heuristic_pollutant_ratio_estimate',
    disclaimer: 'Estimated from live Open-Meteo pollutant ratios.',
    dominant_source: 'Vehicular & Urban Traffic',
    breakdown: [
      {
        source: 'Vehicular & Urban Traffic',
        share_percent: 45,
        drivers: ['NO2', 'CO'],
        explanation: 'Traffic corridor signal.',
      },
    ],
  },
  recent_24h: [
    { time: '2026-11-27T18:00', us_aqi: 70, pm2_5: 20.1, pm10: 33.0, nitrogen_dioxide: 25.0, ozone: 58.0 },
    { time: '2026-11-27T19:00', us_aqi: 74, pm2_5: 22.1, pm10: 36.4, nitrogen_dioxide: 28.0, ozone: 61.0 },
  ],
  forecast_48h: [
    { time: '2026-11-27T20:00', us_aqi: 68, pm2_5: 19.0, pm10: 31.0, nitrogen_dioxide: 22.0, ozone: 50.0 },
  ],
};

describe('VayuAI App', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/preferences')) {
        return new Response(
          JSON.stringify({
            saved: false,
            updated_at: null,
            profile: {
              location: MOCK_AQI.location,
              adults: 2,
              children: 1,
              seniors: 0,
              sensitivity: 'standard',
              commute_mode: 'car_petrol',
              commute_distance_km_week: 60,
              cooking_fuel: 'gas',
              ventilation_type: 'natural_windows',
              preferred_outdoor_window: 'morning',
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/air-quality')) {
        return new Response(JSON.stringify(MOCK_AQI), { status: 200 });
      }
      if (url.includes('/api/impact/calculate')) {
        return new Response(
          JSON.stringify({
            is_estimate: true,
            label: 'Modelled Estimate (Not a Measured Reduction)',
            results: {
              annual_distance_km: 3120,
              estimated_co2e_saved_kg_year: 601.2,
              transport_co2e_saved_kg_year: 421.2,
              cooking_co2e_saved_kg_year: 180.0,
              estimated_nox_avoided_g_year: 168.5,
              estimated_pm25_avoided_g_year: 13.1,
              commute_exposure_change_pct: -46.7,
              indoor_guidance_note: 'Consider HEPA filtration.',
            },
            assumptions: ['Assumption 1'],
            methodology: 'Annualized DEFRA/EPA factors.',
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
  });

  it('renders live AQI dashboard and switches to Impact Calculator', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getAllByText('74').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('Moderate').length).toBeGreaterThan(0);
    expect(screen.getByText('Vehicular & Urban Traffic')).toBeInTheDocument();

    const calcButtons = screen.getAllByRole('button', { name: /Impact Calculator/i });
    fireEvent.click(calcButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Modelled Estimate \(Not a Measured Reduction\)/i)).toBeInTheDocument();
    });
    expect(screen.getByText('601.2 kg')).toBeInTheDocument();
  });
});
