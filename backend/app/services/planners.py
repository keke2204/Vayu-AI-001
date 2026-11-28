"""Domain planners for Family Routines, Indoor Air Guardian, Green Alternatives, and Impact Calculator."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from app.models import CommuteMode, FamilyProfile, ImpactCalculationRequest


# Documented average passenger-km CO2e (grams/km) & relative urban NOx/PM2.5 factors
# Sources: UK DEFRA / US EPA passenger transport emission factor ranges (2023-2024)
TRANSPORT_FACTORS: dict[CommuteMode, dict[str, Any]] = {
    "car_petrol": {
        "label": "Petrol Car (Solo)",
        "co2_g_per_km": 170.0,
        "nox_mg_per_km": 60.0,
        "pm25_mg_per_km": 5.0,
        "in_traffic_exposure_index": 1.35,
    },
    "car_diesel": {
        "label": "Diesel Car (Solo)",
        "co2_g_per_km": 165.0,
        "nox_mg_per_km": 220.0,
        "pm25_mg_per_km": 14.0,
        "in_traffic_exposure_index": 1.40,
    },
    "motorcycle": {
        "label": "Motorcycle / Scooter",
        "co2_g_per_km": 113.0,
        "nox_mg_per_km": 140.0,
        "pm25_mg_per_km": 10.0,
        "in_traffic_exposure_index": 1.65,
    },
    "bus": {
        "label": "City Bus (per passenger)",
        "co2_g_per_km": 89.0,
        "nox_mg_per_km": 35.0,
        "pm25_mg_per_km": 2.5,
        "in_traffic_exposure_index": 1.05,
    },
    "metro_rail": {
        "label": "Metro / Urban Rail",
        "co2_g_per_km": 35.0,
        "nox_mg_per_km": 6.0,
        "pm25_mg_per_km": 0.8,
        "in_traffic_exposure_index": 0.72,
    },
    "bicycle": {
        "label": "Bicycle / E-Bike",
        "co2_g_per_km": 0.0,
        "nox_mg_per_km": 0.0,
        "pm25_mg_per_km": 0.0,
        "in_traffic_exposure_index": 0.88,
    },
    "walking": {
        "label": "Walking (Green Corridor)",
        "co2_g_per_km": 0.0,
        "nox_mg_per_km": 0.0,
        "pm25_mg_per_km": 0.0,
        "in_traffic_exposure_index": 0.82,
    },
}


def _find_best_windows(forecast_hours: list[dict[str, Any]], count: int = 3) -> list[dict[str, Any]]:
    """Find the lowest-AQI hours in the next 24 hours from live Open-Meteo forecast."""
    next_24 = [h for h in forecast_hours[:24] if h.get("us_aqi") is not None]
    if not next_24:
        return []
    ranked = sorted(next_24, key=lambda h: float(h["us_aqi"]))[:count]
    windows = []
    for item in ranked:
        ts = item["time"]
        try:
            dt = datetime.fromisoformat(ts)
            label = dt.strftime("%a %I:%M %p")
        except ValueError:
            label = ts
        windows.append(
            {
                "time": ts,
                "label": label,
                "us_aqi": item["us_aqi"],
                "pm2_5": item.get("pm2_5"),
                "ozone": item.get("ozone"),
            }
        )
    return windows


def build_family_routine(aqi_data: dict[str, Any], profile: FamilyProfile) -> dict[str, Any]:
    """Generate a personalized daily family routine from live Open-Meteo data & family profile."""
    current = aqi_data.get("current", {})
    forecast = aqi_data.get("forecast_48h", [])
    us_aqi = current.get("us_aqi") or 0
    best_windows = _find_best_windows(forecast, count=4)

    has_vulnerable = profile.children > 0 or profile.seniors > 0 or profile.sensitivity != "standard"
    risk_threshold = 90 if has_vulnerable else 120

    if us_aqi <= 50:
        outdoor_advice = "Ideal for outdoor play, parks, and active commutes."
    elif us_aqi <= risk_threshold:
        outdoor_advice = "Moderate air: choose shaded, low-traffic parks and avoid main road intersections."
    else:
        outdoor_advice = (
            "Elevated pollution: keep vigorous play indoors today and use the cleanest forecast windows below."
        )

    travel_alternatives = []
    if profile.commute_mode in ("car_petrol", "car_diesel", "motorcycle"):
        travel_alternatives.append(
            {
                "from_mode": TRANSPORT_FACTORS[profile.commute_mode]["label"],
                "recommended_mode": "Metro / Urban Rail or City Bus",
                "reason": "Cuts per-km CO2e by 48–79% and avoids stop-and-go tailpipe plumes at school drop-off zones.",
                "tip": "Combine errands into one trip or carpool on high-AQI days.",
            }
        )
    if us_aqi <= 110:
        travel_alternatives.append(
            {
                "from_mode": "Short motorized trips (< 3 km)",
                "recommended_mode": "Walking or Cycling on side streets",
                "reason": "Side-street routes reduce personal NO2/PM2.5 exposure compared to idling in arterial traffic.",
                "tip": "Leave 10 minutes earlier to take quieter residential lanes.",
            }
        )
    else:
        travel_alternatives.append(
            {
                "from_mode": "Open-air two-wheeler / roadside walk",
                "recommended_mode": "Enclosed transit (Metro/Bus) or filtered cabin (recirculate mode)",
                "reason": f"At US AQI {us_aqi}, open-air roadside travel increases inhaled particulate dose.",
                "tip": "If walking is essential, wear a well-fitted N95/KN95 mask.",
            }
        )

    daily_blocks = [
        {
            "period": "Morning (06:30 – 09:30)",
            "activity": "School run & brisk movement",
            "guidance": (
                "Prefer low-traffic routes; if morning AQI is above 100, keep car/bus windows closed "
                "with AC on recirculate."
            ),
        },
        {
            "period": "Midday (12:00 – 15:30)",
            "activity": "Indoor learning, rest & meal prep",
            "guidance": (
                "Ground-level ozone often rises in sunny afternoons. Run kitchen exhaust during cooking "
                "and keep children indoors if AQI exceeds threshold."
            ),
        },
        {
            "period": "Late Afternoon / Evening (16:30 – 20:00)",
            "activity": "Family walk or indoor play",
            "guidance": (
                best_windows[0]["label"] + f" is projected as one of the cleanest hours (US AQI {best_windows[0]['us_aqi']})."
                if best_windows
                else "Check hourly forecast before heading out for evening walks."
            ),
        },
    ]

    return {
        "location": aqi_data.get("location"),
        "current_us_aqi": current.get("us_aqi"),
        "has_vulnerable_members": has_vulnerable,
        "outdoor_advice": outdoor_advice,
        "best_outdoor_windows": best_windows,
        "travel_alternatives": travel_alternatives,
        "daily_schedule": daily_blocks,
    }


def build_indoor_guidance(aqi_data: dict[str, Any], profile: FamilyProfile) -> dict[str, Any]:
    """Generate Indoor Air Guardian recommendations and ventilation timing."""
    current = aqi_data.get("current", {})
    forecast = aqi_data.get("forecast_48h", [])
    us_aqi = float(current.get("us_aqi") or 0)
    pm25 = float(current.get("pm2_5") or 0)
    no2 = float(current.get("nitrogen_dioxide") or 0)

    next_24 = [h for h in forecast[:24] if h.get("us_aqi") is not None]
    ventilation_hours = [
        {
            "time": h["time"],
            "us_aqi": h["us_aqi"],
            "recommended": float(h["us_aqi"]) <= 85,
        }
        for h in next_24
    ]

    open_windows_now = us_aqi <= 85
    if open_windows_now:
        ventilation_summary = (
            f"Outdoor US AQI is {us_aqi:.0f} (acceptable). Cross-ventilate rooms for 15–20 minutes "
            "to flush indoor CO2 and cooking fumes."
        )
    else:
        cleanest = _find_best_windows(forecast, count=2)
        window_hint = (
            f"Next cleanest window: {cleanest[0]['label']} (US AQI {cleanest[0]['us_aqi']})."
            if cleanest
            else "Wait until outdoor AQI drops below 85."
        )
        ventilation_summary = (
            f"Outdoor US AQI is elevated ({us_aqi:.0f}). Keep windows closed now, run indoor filtration "
            f"if available, and ventilate briefly during lower-AQI hours. {window_hint}"
        )

    source_reduction = [
        {
            "source": "Cooking combustion & frying aerosols",
            "action": (
                "Use an electric kettle/induction where possible, cover pans, and run the range hood 10 minutes after cooking."
                if profile.cooking_fuel == "gas"
                else "Use lids while simmering and run kitchen exhaust during high-heat searing."
            ),
        },
        {
            "source": "Resuspended indoor dust",
            "action": "Damp-mop hard floors and use a HEPA vacuum instead of dry sweeping; remove shoes at the entry.",
        },
        {
            "source": "Incense, candles & harsh sprays",
            "action": "Avoid burning incense, scented candles, or aerosol sprays—especially when windows are closed.",
        },
    ]

    rooms = [
        {
            "room": "Kitchen",
            "priority": "high" if profile.cooking_fuel in ("gas", "biomass") else "medium",
            "guidance": (
                f"Outdoor NO2 is {no2:.1f} µg/m³. Gas burners add indoor NO2 and ultrafine particles; "
                "always vent outdoors or use back burners with exhaust on."
            ),
        },
        {
            "room": "Bedrooms & Nursery",
            "priority": "high" if (profile.children > 0 or profile.seniors > 0) else "medium",
            "guidance": (
                f"Outdoor PM2.5 is {pm25:.1f} µg/m³. Keep bedroom doors/windows sealed during night traffic peaks "
                "and place a HEPA purifier (if used) 1m from the bed."
            ),
        },
        {
            "room": "Living Room",
            "priority": "medium",
            "guidance": (
                "Designate a 'clean air room' on high-AQI days by sealing drafty window gaps and running recirculation."
            ),
        },
        {
            "room": "Entryway & Balcony",
            "priority": "low",
            "guidance": (
                "Leave outdoor shoes, strollers, and dusty coats at the door to prevent tracking coarse PM10 indoors."
            ),
        },
    ]

    return {
        "current_us_aqi": current.get("us_aqi"),
        "open_windows_now": open_windows_now,
        "ventilation_summary": ventilation_summary,
        "ventilation_schedule_24h": ventilation_hours,
        "source_reduction": source_reduction,
        "room_guidance": rooms,
    }


def get_green_alternatives() -> dict[str, Any]:
    """Return structured transport & household comparisons."""
    transport_comparisons = [
        {
            "category": "Daily Commute (10 km round trip)",
            "conventional": "Solo Petrol Car (~1.70 kg CO2e/day)",
            "alternative": "Metro / Urban Rail (~0.35 kg CO2e/day)",
            "co2_reduction_pct": "~79%",
            "exposure_benefit": "Avoids idling in surface traffic plumes; lower NO2 inhalation.",
        },
        {
            "category": "Short Neighborhood Errands (3 km)",
            "conventional": "Scooter / Motorcycle (~0.34 kg CO2e/trip)",
            "alternative": "Walking or Bicycle (0 kg tailpipe CO2e)",
            "co2_reduction_pct": "100% tailpipe",
            "exposure_benefit": "Zero tailpipe NOx/PM2.5; choose green side streets for lowest exposure.",
        },
        {
            "category": "School & Office Drop-off",
            "conventional": "Individual Car Trips",
            "alternative": "Neighborhood Carpool or School Bus",
            "co2_reduction_pct": "50–75% per person",
            "exposure_benefit": "Reduces congestion and idling outside school gates where children breathe.",
        },
    ]

    household_comparisons = [
        {
            "category": "Daily Cooking",
            "conventional": "LPG / Natural Gas Stove",
            "alternative": "Induction Cooktop + Electric Kettle",
            "benefit": "Eliminates indoor NO2, CO, and methane leaks; ~2x faster heating efficiency.",
        },
        {
            "category": "Indoor Air Cleaning",
            "conventional": "Keeping windows open during rush hour",
            "alternative": "Timed cross-ventilation + True HEPA / DIY MERV-13 box fan",
            "benefit": "Cuts indoor PM2.5 infiltration by 60–85% during pollution spikes.",
        },
        {
            "category": "Garden & Yard Waste",
            "conventional": "Open burning of dry leaves",
            "alternative": "Home composting or municipal green-waste pickup",
            "benefit": "Prevents severe local PM2.5 and dioxin spikes in the neighborhood.",
        },
    ]

    return {
        "transport": transport_comparisons,
        "household": household_comparisons,
        "note": "Percentage reductions are benchmark estimates based on standard urban emission factors.",
    }


def calculate_impact(req: ImpactCalculationRequest) -> dict[str, Any]:
    """
    Calculate transparent, estimated emissions savings & personal exposure changes.
    Never presents estimates as measured reductions.
    """
    curr = TRANSPORT_FACTORS[req.current_mode]
    targ = TRANSPORT_FACTORS[req.target_mode]

    annual_km = req.weekly_distance_km * 52.0
    curr_co2_kg = (curr["co2_g_per_km"] * annual_km) / 1000.0
    targ_co2_kg = (targ["co2_g_per_km"] * annual_km) / 1000.0
    co2_saved_kg = round(curr_co2_kg - targ_co2_kg, 1)

    curr_nox_g = (curr["nox_mg_per_km"] * annual_km) / 1000.0
    targ_nox_g = (targ["nox_mg_per_km"] * annual_km) / 1000.0
    nox_saved_g = round(curr_nox_g - targ_nox_g, 1)

    curr_pm25_g = (curr["pm25_mg_per_km"] * annual_km) / 1000.0
    targ_pm25_g = (targ["pm25_mg_per_km"] * annual_km) / 1000.0
    pm25_saved_g = round(curr_pm25_g - targ_pm25_g, 1)

    # Household additions (estimates)
    cooking_co2_saved_kg = 180.0 if req.switch_gas_to_induction else 0.0
    total_co2_saved_kg = round(co2_saved_kg + cooking_co2_saved_kg, 1)

    # Relative personal exposure index change (%)
    curr_exp = curr["in_traffic_exposure_index"]
    targ_exp = targ["in_traffic_exposure_index"]
    commute_exposure_change_pct = round(((targ_exp - curr_exp) / curr_exp) * 100.0, 1)

    indoor_pm25_reduction_note = (
        "Adding HEPA filtration is estimated to lower indoor PM2.5 exposure by ~50–70% during closed-window hours."
        if req.add_hepa_filtration
        else "Consider HEPA filtration for bedrooms if outdoor AQI frequently exceeds 100."
    )

    return {
        "is_estimate": True,
        "label": "Modelled Estimate (Not a Measured Reduction)",
        "inputs": req.model_dump(),
        "results": {
            "annual_distance_km": round(annual_km, 1),
            "estimated_co2e_saved_kg_year": total_co2_saved_kg,
            "transport_co2e_saved_kg_year": co2_saved_kg,
            "cooking_co2e_saved_kg_year": cooking_co2_saved_kg,
            "estimated_nox_avoided_g_year": nox_saved_g,
            "estimated_pm25_avoided_g_year": pm25_saved_g,
            "commute_exposure_change_pct": commute_exposure_change_pct,
            "indoor_guidance_note": indoor_pm25_reduction_note,
        },
        "assumptions": [
            f"Current mode ({curr['label']}): {curr['co2_g_per_km']} g CO2e/km, {curr['nox_mg_per_km']} mg NOx/km, {curr['pm25_mg_per_km']} mg PM2.5/km.",
            f"Target mode ({targ['label']}): {targ['co2_g_per_km']} g CO2e/km, {targ['nox_mg_per_km']} mg NOx/km, {targ['pm25_mg_per_km']} mg PM2.5/km.",
            "Annualized over 52 weeks at constant weekly commute distance.",
            "Gas-to-induction cooking switch assumes ~180 kg CO2e/year household reduction based on average urban LPG/natural gas usage.",
            "In-traffic exposure index compares relative near-road pollutant concentration vs enclosed rail or green-corridor routes.",
        ],
        "methodology": (
            "Calculated by multiplying annualized commute distance (weekly_km × 52) by the difference in "
            "published DEFRA/EPA per-passenger-km emission factors, plus optional household appliance benchmarks. "
            "Actual savings depend on local electricity grid mix, vehicle age, driving style, and route traffic."
        ),
    }
