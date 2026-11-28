"""Open-Meteo Air Quality & Geocoding integration, status, and source attribution."""

from __future__ import annotations

from datetime import datetime
from typing import Any

import httpx

from app.config import settings


def classify_us_aqi(aqi: float | int | None) -> dict[str, str]:
    """Return EPA-aligned US AQI category, health summary, and semantic level."""
    if aqi is None:
        return {
            "category": "Unavailable",
            "level": "unknown",
            "summary": "Live US AQI reading is currently unavailable for this location.",
        }
    val = float(aqi)
    if val <= 50:
        return {
            "category": "Good",
            "level": "good",
            "summary": "Air quality is satisfactory and poses little or no risk for daily family activities.",
        }
    if val <= 100:
        return {
            "category": "Moderate",
            "level": "moderate",
            "summary": "Acceptable air quality; unusually sensitive individuals may experience mild symptoms.",
        }
    if val <= 150:
        return {
            "category": "Unhealthy for Sensitive Groups",
            "level": "sensitive",
            "summary": "Children, older adults, and people with respiratory conditions should limit prolonged outdoor exertion.",
        }
    if val <= 200:
        return {
            "category": "Unhealthy",
            "level": "unhealthy",
            "summary": "Everyone may begin to experience health effects; sensitive groups should stay indoors.",
        }
    if val <= 300:
        return {
            "category": "Very Unhealthy",
            "level": "very_unhealthy",
            "summary": "Health alert: everyone should avoid strenuous outdoor activity and keep indoor air filtered.",
        }
    return {
        "category": "Hazardous",
        "level": "hazardous",
        "summary": "Emergency conditions: remain indoors with windows sealed and air filtration running.",
    }


def estimate_source_attribution(current: dict[str, Any]) -> dict[str, Any]:
    """
    Compute transparent heuristic source attribution from live pollutant ratios.
    Clearly marked as an estimate derived from Open-Meteo pollutant concentrations.
    """
    pm25 = float(current.get("pm2_5") or 0.0)
    pm10 = float(current.get("pm10") or 0.0)
    no2 = float(current.get("nitrogen_dioxide") or 0.0)
    o3 = float(current.get("ozone") or 0.0)
    co = float(current.get("carbon_monoxide") or 0.0)
    dust = float(current.get("dust") or 0.0)

    # Heuristic signal scores (relative weights, not measured source apportionment)
    traffic_score = max(no2 * 1.4 + (co / 100.0) * 1.2, 5.0)
    coarse_pm = max(pm10 - pm25, 0.0)
    dust_score = max(coarse_pm * 1.3 + dust * 0.8, 5.0)
    photochemical_score = max((o3 / 2.5) + (no2 * 0.3), 5.0)
    combustion_score = max(pm25 * 1.1 + (co / 150.0), 5.0)

    total = traffic_score + dust_score + photochemical_score + combustion_score
    sources = [
        {
            "source": "Vehicular & Urban Traffic",
            "share_percent": round((traffic_score / total) * 100),
            "drivers": ["NO2", "CO"],
            "explanation": f"NO2 at {no2:.1f} µg/m³ and CO at {co:.0f} µg/m³ indicate tailpipe and road-corridor emissions.",
        },
        {
            "source": "Road & Construction Dust",
            "share_percent": round((dust_score / total) * 100),
            "drivers": ["PM10", "Dust"],
            "explanation": f"Coarse particle fraction (PM10 {pm10:.1f} vs PM2.5 {pm25:.1f} µg/m³) reflects resuspended dust.",
        },
        {
            "source": "Photochemical Smog",
            "share_percent": round((photochemical_score / total) * 100),
            "drivers": ["O3", "NO2"],
            "explanation": f"Ground-level Ozone at {o3:.1f} µg/m³ forms when sunlight reacts with urban precursor gases.",
        },
        {
            "source": "Fine Combustion & Regional Haze",
            "share_percent": 0,  # filled below to sum to 100
            "drivers": ["PM2.5", "CO"],
            "explanation": f"PM2.5 at {pm25:.1f} µg/m³ captures fine secondary aerosols, cooking, and regional burning.",
        },
    ]
    used = sum(s["share_percent"] for s in sources[:3])
    sources[3]["share_percent"] = max(100 - used, 0)
    sources.sort(key=lambda item: item["share_percent"], reverse=True)

    return {
        "method": "heuristic_pollutant_ratio_estimate",
        "disclaimer": (
            "Estimated from live Open-Meteo pollutant ratios (NO2, PM2.5, PM10, O3, CO, Dust). "
            "Not a laboratory chemical-speciation measurement."
        ),
        "dominant_source": sources[0]["source"],
        "breakdown": sources,
    }


async def search_locations(query: str, count: int = 6) -> list[dict[str, Any]]:
    """Search cities and neighborhoods using Open-Meteo Geocoding API."""
    params = {"name": query.strip(), "count": count, "language": "en", "format": "json"}
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(settings.open_meteo_geocode_url, params=params)
        resp.raise_for_status()
        data = resp.json()

    results = data.get("results") or []
    return [
        {
            "name": item.get("name", ""),
            "latitude": item.get("latitude"),
            "longitude": item.get("longitude"),
            "country": item.get("country", ""),
            "admin1": item.get("admin1", ""),
        }
        for item in results
        if item.get("latitude") is not None and item.get("longitude") is not None
    ]


async def fetch_air_quality(latitude: float, longitude: float, location_name: str) -> dict[str, Any]:
    """Fetch live current + hourly (past 24h & 72h forecast) air quality from Open-Meteo."""
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": ",".join(
            [
                "us_aqi",
                "european_aqi",
                "pm10",
                "pm2_5",
                "carbon_monoxide",
                "nitrogen_dioxide",
                "sulphur_dioxide",
                "ozone",
                "dust",
                "uv_index",
                "aerosol_optical_depth",
            ]
        ),
        "hourly": ",".join(
            [
                "pm10",
                "pm2_5",
                "nitrogen_dioxide",
                "ozone",
                "us_aqi",
            ]
        ),
        "past_days": 1,
        "forecast_days": 3,
        "timezone": "auto",
    }

    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.get(settings.open_meteo_aqi_url, params=params)
        resp.raise_for_status()
        raw = resp.json()

    current = raw.get("current") or {}
    hourly_raw = raw.get("hourly") or {}
    times = hourly_raw.get("time") or []
    us_aqi_series = hourly_raw.get("us_aqi") or []
    pm25_series = hourly_raw.get("pm2_5") or []
    pm10_series = hourly_raw.get("pm10") or []
    no2_series = hourly_raw.get("nitrogen_dioxide") or []
    o3_series = hourly_raw.get("ozone") or []

    hourly_points: list[dict[str, Any]] = []
    for idx, ts in enumerate(times):
        hourly_points.append(
            {
                "time": ts,
                "us_aqi": us_aqi_series[idx] if idx < len(us_aqi_series) else None,
                "pm2_5": pm25_series[idx] if idx < len(pm25_series) else None,
                "pm10": pm10_series[idx] if idx < len(pm10_series) else None,
                "nitrogen_dioxide": no2_series[idx] if idx < len(no2_series) else None,
                "ozone": o3_series[idx] if idx < len(o3_series) else None,
            }
        )

    current_time_str = current.get("time")
    # Split past 24h vs upcoming forecast around current_time_str
    split_idx = 24
    if current_time_str and times:
        try:
            curr_dt = datetime.fromisoformat(current_time_str)
            for idx, ts in enumerate(times):
                if datetime.fromisoformat(ts) >= curr_dt:
                    split_idx = idx
                    break
        except ValueError:
            split_idx = min(24, len(hourly_points))

    recent_24h = hourly_points[max(0, split_idx - 24) : split_idx + 1]
    forecast_48h = hourly_points[split_idx : split_idx + 49]

    us_aqi = current.get("us_aqi")
    status = classify_us_aqi(us_aqi)
    attribution = estimate_source_attribution(current)

    return {
        "location": {
            "name": location_name,
            "latitude": raw.get("latitude", latitude),
            "longitude": raw.get("longitude", longitude),
            "timezone": raw.get("timezone", "UTC"),
        },
        "data_origin": "live_open_meteo",
        "fetched_at": current_time_str,
        "current": {
            "us_aqi": us_aqi,
            "european_aqi": current.get("european_aqi"),
            "pm2_5": current.get("pm2_5"),
            "pm10": current.get("pm10"),
            "nitrogen_dioxide": current.get("nitrogen_dioxide"),
            "ozone": current.get("ozone"),
            "carbon_monoxide": current.get("carbon_monoxide"),
            "sulphur_dioxide": current.get("sulphur_dioxide"),
            "dust": current.get("dust"),
            "uv_index": current.get("uv_index"),
            "aerosol_optical_depth": current.get("aerosol_optical_depth"),
        },
        "status": status,
        "source_attribution": attribution,
        "recent_24h": recent_24h,
        "forecast_48h": forecast_48h,
    }


async def fetch_urban_grid(latitude: float, longitude: float, location_name: str) -> list[dict[str, Any]]:
    """
    Query Open-Meteo Air Quality API across 5 surrounding urban grid coordinates
    (Center, North, South, East, West ~6km offset) in a single batched request.
    """
    offset = 0.055  # ~6 km
    points = [
        {"label": f"{location_name} (Central)", "lat": round(latitude, 4), "lon": round(longitude, 4)},
        {"label": f"{location_name} North", "lat": round(latitude + offset, 4), "lon": round(longitude, 4)},
        {"label": f"{location_name} South", "lat": round(latitude - offset, 4), "lon": round(longitude, 4)},
        {"label": f"{location_name} East", "lat": round(latitude, 4), "lon": round(longitude + offset, 4)},
        {"label": f"{location_name} West", "lat": round(latitude, 4), "lon": round(longitude - offset, 4)},
    ]

    params = {
        "latitude": ",".join(str(p["lat"]) for p in points),
        "longitude": ",".join(str(p["lon"]) for p in points),
        "current": "us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone",
        "timezone": "auto",
    }

    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.get(settings.open_meteo_aqi_url, params=params)
        resp.raise_for_status()
        raw = resp.json()

    items = raw if isinstance(raw, list) else [raw]
    grid_results: list[dict[str, Any]] = []
    for idx, item in enumerate(items):
        meta = points[idx] if idx < len(points) else {"label": location_name, "lat": latitude, "lon": longitude}
        curr = item.get("current") or {}
        aqi_val = curr.get("us_aqi")
        status = classify_us_aqi(aqi_val)
        grid_results.append(
            {
                "label": meta["label"],
                "latitude": item.get("latitude", meta["lat"]),
                "longitude": item.get("longitude", meta["lon"]),
                "us_aqi": aqi_val,
                "pm2_5": curr.get("pm2_5"),
                "pm10": curr.get("pm10"),
                "nitrogen_dioxide": curr.get("nitrogen_dioxide"),
                "ozone": curr.get("ozone"),
                "status": status["category"],
                "level": status["level"],
                "data_origin": "live_open_meteo_grid",
            }
        )
    return grid_results
