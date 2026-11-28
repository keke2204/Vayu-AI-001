"""FastAPI entrypoint for VayuAI – Urban Air Quality Assistant."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import (
    create_community_report,
    get_saved_profile,
    init_db,
    list_community_reports,
    save_profile,
)
from app.models import (
    AssistantQuery,
    CommunityReportCreate,
    FamilyProfile,
    ImpactCalculationRequest,
    IndoorGuidanceRequest,
    RoutinePlanRequest,
)
from app.services.ai_assistant import ask_air_assistant
from app.services.air_quality import fetch_air_quality, fetch_urban_grid, search_locations
from app.services.planners import (
    build_family_routine,
    build_indoor_guidance,
    calculate_impact,
    get_green_alternatives,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="VayuAI – Urban Air Quality Assistant API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "gemini_configured": bool(settings.gemini_api_key),
        "data_source": "Open-Meteo Air Quality & Geocoding API",
    }


@app.get("/api/locations/search")
async def locations_search(q: str = Query(..., min_length=2, max_length=80)) -> dict[str, Any]:
    try:
        results = await search_locations(q)
        return {"query": q, "results": results}
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Geocoding service unavailable: {exc}") from exc


@app.get("/api/air-quality")
async def get_air_quality(
    latitude: float = Query(..., ge=-90.0, le=90.0),
    longitude: float = Query(..., ge=-180.0, le=180.0),
    location_name: str = Query("Selected Location", min_length=1, max_length=120),
) -> dict[str, Any]:
    try:
        return await fetch_air_quality(latitude, longitude, location_name)
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Open-Meteo Air Quality API error: {exc}") from exc


@app.get("/api/preferences")
async def read_preferences() -> dict[str, Any]:
    return get_saved_profile()


@app.put("/api/preferences")
async def update_preferences(profile: FamilyProfile) -> dict[str, Any]:
    return save_profile(profile)


@app.post("/api/assistant/ask")
async def assistant_ask(payload: AssistantQuery) -> dict[str, Any]:
    try:
        aqi_data = await fetch_air_quality(
            payload.latitude, payload.longitude, payload.location_name
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Unable to fetch live AQI for grounding: {exc}") from exc

    profile = payload.profile or FamilyProfile(**get_saved_profile()["profile"])
    return await ask_air_assistant(payload.question, aqi_data, profile)


@app.post("/api/routines/plan")
async def routines_plan(payload: RoutinePlanRequest) -> dict[str, Any]:
    try:
        aqi_data = await fetch_air_quality(
            payload.latitude, payload.longitude, payload.location_name
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Unable to fetch live forecast: {exc}") from exc
    return build_family_routine(aqi_data, payload.profile)


@app.post("/api/indoor/guidance")
async def indoor_guidance(payload: IndoorGuidanceRequest) -> dict[str, Any]:
    try:
        aqi_data = await fetch_air_quality(
            payload.latitude, payload.longitude, payload.location_name
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Unable to fetch live air quality: {exc}") from exc
    return build_indoor_guidance(aqi_data, payload.profile)


@app.get("/api/alternatives")
async def alternatives() -> dict[str, Any]:
    return get_green_alternatives()


@app.post("/api/impact/calculate")
async def impact_calculate(payload: ImpactCalculationRequest) -> dict[str, Any]:
    return calculate_impact(payload)


@app.get("/api/community/watch")
async def community_watch(
    latitude: float = Query(..., ge=-90.0, le=90.0),
    longitude: float = Query(..., ge=-180.0, le=180.0),
    location_name: str = Query("Selected Area", min_length=1, max_length=120),
) -> dict[str, Any]:
    try:
        grid = await fetch_urban_grid(latitude, longitude, location_name)
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Open-Meteo grid fetch failed: {exc}") from exc

    reports = list_community_reports(limit=25)
    # Identify hotspots strictly from live grid points where US AQI > 100
    hotspots = [point for point in grid if (point.get("us_aqi") or 0) > 100]

    return {
        "center": {"name": location_name, "latitude": latitude, "longitude": longitude},
        "live_grid_stations": grid,
        "hotspots": hotspots,
        "community_reports": reports,
        "provenance": {
            "grid": "Live Open-Meteo Air Quality 5-point urban grid",
            "reports": "User-submitted local observations (SQLite)",
        },
    }


@app.post("/api/community/reports", status_code=201)
async def submit_community_report(report: CommunityReportCreate) -> dict[str, Any]:
    return create_community_report(report)
