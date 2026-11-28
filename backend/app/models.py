"""Pydantic request and response schemas with input validation."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


SensitivityLevel = Literal["standard", "sensitive", "high_risk"]
CommuteMode = Literal["car_petrol", "car_diesel", "motorcycle", "bus", "metro_rail", "bicycle", "walking"]
CookingFuel = Literal["gas", "induction", "electric_coil", "biomass"]
VentilationType = Literal["natural_windows", "exhaust_fans", "hepa_purifier", "hvac_filtered"]
ReportCategory = Literal["traffic_smoke", "construction_dust", "waste_burning", "industrial_odor", "clean_breeze"]


class LocationInfo(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    country: str = Field(default="", max_length=80)
    admin1: str = Field(default="", max_length=80)


class FamilyProfile(BaseModel):
    location: LocationInfo = Field(
        default_factory=lambda: LocationInfo(
            name="Bengaluru",
            latitude=12.9716,
            longitude=77.5946,
            country="India",
            admin1="Karnataka",
        )
    )
    adults: int = Field(default=2, ge=1, le=12)
    children: int = Field(default=1, ge=0, le=10)
    seniors: int = Field(default=0, ge=0, le=10)
    sensitivity: SensitivityLevel = "standard"
    commute_mode: CommuteMode = "car_petrol"
    commute_distance_km_week: float = Field(default=60.0, ge=0.0, le=2000.0)
    cooking_fuel: CookingFuel = "gas"
    ventilation_type: VentilationType = "natural_windows"
    preferred_outdoor_window: Literal["morning", "afternoon", "evening", "flexible"] = "morning"


class AssistantQuery(BaseModel):
    question: str = Field(..., min_length=3, max_length=800)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    location_name: str = Field(..., min_length=1, max_length=120)
    profile: FamilyProfile | None = None


class RoutinePlanRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    location_name: str = Field(..., min_length=1, max_length=120)
    profile: FamilyProfile


class IndoorGuidanceRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    location_name: str = Field(..., min_length=1, max_length=120)
    profile: FamilyProfile


class ImpactCalculationRequest(BaseModel):
    current_mode: CommuteMode = "car_petrol"
    target_mode: CommuteMode = "metro_rail"
    weekly_distance_km: float = Field(..., gt=0.0, le=2000.0)
    switch_gas_to_induction: bool = False
    add_hepa_filtration: bool = False
    household_size: int = Field(default=3, ge=1, le=15)


class CommunityReportCreate(BaseModel):
    location_name: str = Field(..., min_length=2, max_length=120)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    category: ReportCategory
    severity: Literal["low", "moderate", "high"]
    note: str = Field(..., min_length=5, max_length=280)
