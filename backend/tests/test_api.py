"""Backend unit and API tests for VayuAI."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.database import (
    create_community_report,
    get_saved_profile,
    init_db,
    list_community_reports,
    save_profile,
)
from app.main import app
from app.models import CommunityReportCreate, FamilyProfile, ImpactCalculationRequest
from app.services.air_quality import classify_us_aqi, estimate_source_attribution
from app.services.planners import calculate_impact


def test_classify_us_aqi_boundaries():
    assert classify_us_aqi(25)["level"] == "good"
    assert classify_us_aqi(75)["level"] == "moderate"
    assert classify_us_aqi(125)["level"] == "sensitive"
    assert classify_us_aqi(175)["level"] == "unhealthy"
    assert classify_us_aqi(250)["level"] == "very_unhealthy"
    assert classify_us_aqi(350)["level"] == "hazardous"
    assert classify_us_aqi(None)["level"] == "unknown"


def test_source_attribution_sums_to_100():
    result = estimate_source_attribution(
        {
            "pm2_5": 38.0,
            "pm10": 62.0,
            "nitrogen_dioxide": 45.0,
            "ozone": 70.0,
            "carbon_monoxide": 550.0,
            "dust": 12.0,
        }
    )
    assert result["method"] == "heuristic_pollutant_ratio_estimate"
    total_share = sum(item["share_percent"] for item in result["breakdown"])
    assert total_share == 100
    assert result["dominant_source"] == result["breakdown"][0]["source"]


def test_impact_calculator_returns_estimates_and_assumptions():
    req = ImpactCalculationRequest(
        current_mode="car_petrol",
        target_mode="metro_rail",
        weekly_distance_km=50.0,
        switch_gas_to_induction=True,
        add_hepa_filtration=True,
        household_size=4,
    )
    res = calculate_impact(req)
    assert res["is_estimate"] is True
    assert "Not a Measured Reduction" in res["label"]
    # (170 - 35) * 50 * 52 / 1000 = 351.0 kg transport + 180.0 kg cooking = 531.0 kg
    assert res["results"]["transport_co2e_saved_kg_year"] == 351.0
    assert res["results"]["estimated_co2e_saved_kg_year"] == 531.0
    assert len(res["assumptions"]) >= 4


def test_sqlite_preferences_and_reports(tmp_path: Path):
    db_file = str(tmp_path / "test_vayu.db")
    init_db(db_file)

    initial = get_saved_profile(db_file)
    assert initial["saved"] is False

    profile = FamilyProfile(adults=2, children=2, sensitivity="sensitive", commute_mode="bus")
    saved = save_profile(profile, db_file)
    assert saved["saved"] is True
    assert saved["profile"]["children"] == 2

    loaded = get_saved_profile(db_file)
    assert loaded["saved"] is True
    assert loaded["profile"]["commute_mode"] == "bus"

    report = CommunityReportCreate(
        location_name="Indiranagar",
        latitude=12.9784,
        longitude=77.6408,
        category="traffic_smoke",
        severity="moderate",
        note="Heavy evening bus idling near junction.",
    )
    created = create_community_report(report, db_file)
    assert created["data_origin"] == "community_submitted"
    reports = list_community_reports(10, db_file)
    assert len(reports) == 1
    assert reports[0]["location_name"] == "Indiranagar"


def test_api_validation_and_endpoints(tmp_path: Path):
    client = TestClient(app)

    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    # Invalid coordinates should fail validation (422)
    bad_aqi = client.get("/api/air-quality", params={"latitude": 200, "longitude": 77})
    assert bad_aqi.status_code == 422

    # Invalid impact distance <= 0 should fail validation (422)
    bad_impact = client.post(
        "/api/impact/calculate",
        json={"current_mode": "car_petrol", "target_mode": "bus", "weekly_distance_km": 0},
    )
    assert bad_impact.status_code == 422

    # Valid impact calculation
    good_impact = client.post(
        "/api/impact/calculate",
        json={"current_mode": "car_petrol", "target_mode": "bicycle", "weekly_distance_km": 20},
    )
    assert good_impact.status_code == 200
    assert good_impact.json()["results"]["transport_co2e_saved_kg_year"] > 0

    # Mocked live air quality endpoint
    mock_payload = {
        "location": {"name": "Test City", "latitude": 12.97, "longitude": 77.59, "timezone": "Asia/Kolkata"},
        "data_origin": "live_open_meteo",
        "fetched_at": "2026-11-27T19:00",
        "current": {
            "us_aqi": 68,
            "european_aqi": 42,
            "pm2_5": 19.5,
            "pm10": 32.0,
            "nitrogen_dioxide": 24.0,
            "ozone": 55.0,
            "carbon_monoxide": 310.0,
            "sulphur_dioxide": 6.0,
            "dust": 4.0,
            "uv_index": 0.0,
            "aerosol_optical_depth": 0.25,
        },
        "status": classify_us_aqi(68),
        "source_attribution": estimate_source_attribution({"pm2_5": 19.5, "pm10": 32.0, "nitrogen_dioxide": 24.0, "ozone": 55.0, "carbon_monoxide": 310.0, "dust": 4.0}),
        "recent_24h": [],
        "forecast_48h": [],
    }
    with patch("app.main.fetch_air_quality", new=AsyncMock(return_value=mock_payload)):
        resp = client.get("/api/air-quality", params={"latitude": 12.97, "longitude": 77.59, "location_name": "Test City"})
        assert resp.status_code == 200
        assert resp.json()["current"]["us_aqi"] == 68
