"""Gemini API integration with strict live-data grounding and local fallback."""

from __future__ import annotations

import json
from typing import Any

import httpx

from app.config import settings
from app.models import FamilyProfile


def _build_grounded_fallback(
    question: str,
    aqi_data: dict[str, Any],
    profile: FamilyProfile,
) -> dict[str, Any]:
    """Deterministic, live-data-grounded advisor when GEMINI_API_KEY is not configured."""
    current = aqi_data.get("current", {})
    status = aqi_data.get("status", {})
    location_name = aqi_data.get("location", {}).get("name", "your area")
    us_aqi = current.get("us_aqi")
    pm25 = current.get("pm2_5")
    no2 = current.get("nitrogen_dioxide")
    o3 = current.get("ozone")

    aqi_text = f"US AQI {us_aqi}" if us_aqi is not None else "unavailable US AQI"
    pm25_text = f"{pm25} µg/m³" if pm25 is not None else "unavailable"

    recommendations = []

    if us_aqi is not None and us_aqi > 100:
        recommendations.append(
            {
                "title": "Shift outdoor exertion to lower-AQI hours",
                "action": "Keep children and sensitive family members indoors during peak pollution; schedule short walks only during the lowest-AQI forecast window.",
                "why_it_matters": f"Live {aqi_text} ({status.get('category')}) with PM2.5 at {pm25_text} increases respiratory irritation during deep breathing.",
                "priority": "high",
            }
        )
    else:
        recommendations.append(
            {
                "title": "Take advantage of cleaner outdoor air",
                "action": "Outdoor play, walking, and cycling are suitable now, preferably away from heavy traffic corridors.",
                "why_it_matters": f"Live {aqi_text} in {location_name} is within a safer range ({status.get('category')}).",
                "priority": "medium",
            }
        )

    if profile.cooking_fuel == "gas" or (no2 is not None and no2 > 40):
        recommendations.append(
            {
                "title": "Reduce indoor NO2 and combustion buildup",
                "action": "Run the kitchen exhaust hood on high while cooking, use back burners, and crack a window only when outdoor AQI is below 100.",
                "why_it_matters": f"Gas cooking adds indoor NO2 on top of outdoor NO2 ({no2 if no2 is not None else 'N/A'} µg/m³), which can irritate airways.",
                "priority": "high" if profile.children > 0 or profile.sensitivity != "standard" else "medium",
            }
        )

    if o3 is not None and o3 > 100:
        recommendations.append(
            {
                "title": "Avoid afternoon ozone peaks",
                "action": "Complete errands and exercise before 11:00 AM or after sunset.",
                "why_it_matters": f"Live Ozone is {o3} µg/m³; ground-level ozone peaks in sunny afternoon hours and triggers airway inflammation.",
                "priority": "medium",
            }
        )
    else:
        recommendations.append(
            {
                "title": "Adopt low-emission daily commutes",
                "action": f"Replace short {profile.commute_mode.replace('_', ' ')} trips with metro/rail, bus, or walking along tree-lined streets.",
                "why_it_matters": "Tailpipe emissions concentrate right at breathing height along urban roads; shifting modes cuts both community emissions and personal exposure.",
                "priority": "medium",
            }
        )

    answer = (
        f"Based on live Open-Meteo readings for {location_name} ({aqi_text}, {status.get('category')}, "
        f"PM2.5 {pm25_text}), here is tailored guidance for your household "
        f"({profile.adults} adults, {profile.children} children, {profile.seniors} seniors, "
        f"{profile.sensitivity} sensitivity) regarding: \"{question.strip()}\"."
    )

    return {
        "answer": answer,
        "recommendations": recommendations,
        "mode": "grounded_local_advisor",
        "model": None,
        "disclaimer": (
            "GEMINI_API_KEY is not set in backend/.env. Using VayuAI's deterministic advisor grounded "
            "strictly in live Open-Meteo measurements. Set GEMINI_API_KEY to enable generative Gemini responses."
        ),
    }


async def ask_air_assistant(
    question: str,
    aqi_data: dict[str, Any],
    profile: FamilyProfile,
) -> dict[str, Any]:
    """Query Gemini API with strict live-measurement grounding, or fall back cleanly."""
    if not settings.gemini_api_key:
        return _build_grounded_fallback(question, aqi_data, profile)

    location = aqi_data.get("location", {})
    current = aqi_data.get("current", {})
    status = aqi_data.get("status", {})
    attribution = aqi_data.get("source_attribution", {})

    system_prompt = (
        "You are VayuAI, an urban air quality assistant for families and communities.\n"
        "CRITICAL RULES:\n"
        "1. NEVER invent, guess, or alter live AQI or pollutant measurements. Only cite the exact live Open-Meteo values provided below.\n"
        "2. If a value is null/missing, state that it is unavailable.\n"
        "3. Explain WHY each recommendation matters in clear, practical language.\n"
        "4. Return valid JSON matching this exact schema:\n"
        "{\n"
        '  "answer": "Concise 2-4 sentence direct answer citing exact live measurements.",\n'
        '  "recommendations": [\n'
        "    {\n"
        '      "title": "Short actionable title",\n'
        '      "action": "Practical step for the family",\n'
        '      "why_it_matters": "Clear health/environmental reason",\n'
        '      "priority": "high" | "medium" | "low"\n'
        "    }\n"
        "  ]\n"
        "}"
    )

    user_context = {
        "question": question,
        "live_open_meteo_data": {
            "location": location.get("name"),
            "fetched_at": aqi_data.get("fetched_at"),
            "us_aqi": current.get("us_aqi"),
            "status_category": status.get("category"),
            "pm2_5_ug_m3": current.get("pm2_5"),
            "pm10_ug_m3": current.get("pm10"),
            "no2_ug_m3": current.get("nitrogen_dioxide"),
            "o3_ug_m3": current.get("ozone"),
            "co_ug_m3": current.get("carbon_monoxide"),
            "dominant_estimated_source": attribution.get("dominant_source"),
        },
        "family_profile": profile.model_dump(),
    }

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": json.dumps(user_context)}]}],
        "generationConfig": {
            "temperature": 0.3,
            "responseMimeType": "application/json",
        },
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                params={"key": settings.gemini_api_key},
                json=payload,
            )
            resp.raise_for_status()
            data = resp.json()

        raw_text = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
        )
        parsed = json.loads(raw_text)
        return {
            "answer": parsed.get("answer", "Guidance generated from live air quality data."),
            "recommendations": parsed.get("recommendations", []),
            "mode": "gemini_live",
            "model": settings.gemini_model,
            "disclaimer": "AI recommendations grounded in live Open-Meteo air quality measurements.",
        }
    except Exception:
        fallback = _build_grounded_fallback(question, aqi_data, profile)
        fallback["disclaimer"] = (
            "Gemini API request failed or returned an unexpected format; showing VayuAI's "
            "grounded local advisor based on live Open-Meteo measurements."
        )
        return fallback
