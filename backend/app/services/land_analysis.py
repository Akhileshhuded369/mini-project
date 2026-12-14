from datetime import datetime
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session

from ..models import (
    District,
    Taluk,
    MonitoringStation,
    GroundwaterObservation,
    WaterQualityRecord,
)
from .geo_utils import (
    is_valid_karnataka_coord,
    haversine_km,
    point_in_geojson,
    standardize_district,
    standardize_taluk,
)
from .ml_engine import predict_groundwater_depth


def identify_region_by_gps(lat: float, lon: float, db: Session) -> Dict[str, Optional[str]]:
    """Identify district & taluk via point-in-polygon on verified boundaries."""
    matched_taluk = None
    matched_district = None

    for t in db.query(Taluk).all():
        if point_in_geojson(lat, lon, t.geom_geojson):
            matched_taluk = t.name
            matched_district = t.district_name
            break

    if not matched_district:
        for d in db.query(District).all():
            if point_in_geojson(lat, lon, d.geom_geojson):
                matched_district = d.name
                break

    return {"district_name": matched_district, "taluk_name": matched_taluk}


def analyse_land_location(
    lat: float,
    lon: float,
    db: Session,
    land_name: str = "Selected Land",
    district_input: Optional[str] = None,
    taluk_input: Optional[str] = None,
    village: Optional[str] = None,
    land_area_acres: Optional[float] = None,
    purpose: str = "Agricultural",
    existing_borewell: Optional[str] = None,
) -> Dict[str, Any]:
    if not is_valid_karnataka_coord(lat, lon):
        raise ValueError("Coordinates are outside Karnataka valid bounds (Lat 11.4–18.8, Lon 73.8–78.8).")

    geo_match = identify_region_by_gps(lat, lon, db)
    district_name = geo_match["district_name"] or standardize_district(district_input)
    taluk_name = geo_match["taluk_name"] or standardize_taluk(taluk_input)

    # Nearest monitoring stations
    stations = db.query(MonitoringStation).filter(
        MonitoringStation.latitude.isnot(None),
        MonitoringStation.longitude.isnot(None),
    ).all()

    station_distances: List[Dict[str, Any]] = []
    for s in stations:
        dist_km = haversine_km(lat, lon, float(s.latitude), float(s.longitude))
        station_distances.append(
            {
                "station_code": s.station_code,
                "station_name": s.station_name,
                "district_name": s.district_name,
                "taluk_name": s.taluk_name,
                "latitude": s.latitude,
                "longitude": s.longitude,
                "distance_km": round(dist_km, 2),
                "well_type": s.well_type,
                "aquifer_type": s.aquifer_type,
            }
        )
    station_distances.sort(key=lambda x: x["distance_km"])
    nearest_stations = station_distances[:5]

    # Retrieve observations for taluk, or fallback to district
    obs_query = db.query(GroundwaterObservation)
    if taluk_name:
        obs = obs_query.filter(GroundwaterObservation.taluk_name == taluk_name).all()
        scope_used = f"Taluk ({taluk_name})"
    else:
        obs = []
        scope_used = "None"

    if not obs and district_name:
        obs = obs_query.filter(GroundwaterObservation.district_name == district_name).all()
        scope_used = f"District ({district_name})"

    obs_sorted = sorted(
        obs,
        key=lambda o: (o.year or 0, o.month or 0, o.observation_date or ""),
    )

    latest_obs = obs_sorted[-1] if obs_sorted else None
    depths = [o.depth_to_water_m for o in obs_sorted if o.depth_to_water_m is not None]
    avg_depth = round(sum(depths) / len(depths), 2) if depths else None
    min_depth = round(min(depths), 2) if depths else None
    max_depth = round(max(depths), 2) if depths else None

    # Seasonal breakdown
    seasonal: Dict[str, List[float]] = {}
    for o in obs_sorted:
        if o.season:
            seasonal.setdefault(o.season, []).append(o.depth_to_water_m)
    seasonal_summary = {
        s: round(sum(vals) / len(vals), 2) for s, vals in seasonal.items()
    }

    # Historical trend (yearly avg)
    yearly: Dict[int, List[float]] = {}
    for o in obs_sorted:
        if o.year:
            yearly.setdefault(o.year, []).append(o.depth_to_water_m)
    historical_trend = [
        {"year": yr, "avg_depth_m": round(sum(vals) / len(vals), 2), "count": len(vals)}
        for yr, vals in sorted(yearly.items())
    ]

    # ML Prediction
    now = datetime.utcnow()
    lag_val = latest_obs.depth_to_water_m if latest_obs else avg_depth
    prediction = predict_groundwater_depth(
        district_name=district_name,
        taluk_name=taluk_name,
        season="Pre-Monsoon" if now.month in (3, 4, 5) else "Monsoon" if now.month in (6, 7, 8, 9) else "Post-Monsoon",
        year=now.year,
        month=now.month,
        latitude=lat,
        longitude=lon,
        lag_depth_m=lag_val,
    )

    # Water quality lookup
    wq_q = db.query(WaterQualityRecord)
    wq_rows = wq_q.filter(WaterQualityRecord.taluk_name == taluk_name).all() if taluk_name else []
    if not wq_rows and district_name:
        wq_rows = wq_q.filter(WaterQualityRecord.district_name == district_name).all()

    def _avg_attr(rows, attr):
        vals = [getattr(r, attr) for r in rows if getattr(r, attr) is not None]
        return round(sum(vals) / len(vals), 2) if vals else None

    water_quality = {
        "record_count": len(wq_rows),
        "ph": _avg_attr(wq_rows, "ph"),
        "ec": _avg_attr(wq_rows, "ec"),
        "tds": _avg_attr(wq_rows, "tds"),
        "nitrate": _avg_attr(wq_rows, "nitrate"),
        "chloride": _avg_attr(wq_rows, "chloride"),
        "fluoride": _avg_attr(wq_rows, "fluoride"),
        "note": "Laboratory testing is required before using groundwater for drinking.",
    }

    # Transparent regional assessment category (no unsupported borewell success %)
    if not depths:
        category = "Insufficient data"
        factors = ["No verified groundwater depth observations found for this district/taluk in the database."]
    else:
        factors = [
            f"Regional average depth to water: {avg_depth} m bgl across {len(depths)} observations ({scope_used}).",
        ]
        if latest_obs:
            factors.append(
                f"Latest recorded measurement: {latest_obs.depth_to_water_m} m bgl ({latest_obs.observation_date or latest_obs.year})."
            )
        if avg_depth <= 10.0:
            category = "Favourable regional indicators"
        elif avg_depth <= 20.0:
            category = "Moderate regional indicators"
        else:
            category = "Unfavourable regional indicators"

    recommendations = [
        "Plan borewell/recharge activities with seasonal fluctuations in mind (Pre-Monsoon levels are typically deepest).",
        "Implement farm-level rainwater harvesting, percolation pits, or check-dams to enhance local aquifer recharge.",
        "Engage a qualified hydrogeologist and conduct a site-specific geophysical survey (e.g., VES) before drilling.",
    ]

    return {
        "land_name": land_name,
        "gps": {"latitude": lat, "longitude": lon},
        "district_name": district_name,
        "taluk_name": taluk_name,
        "village": village,
        "land_area_acres": land_area_acres,
        "purpose": purpose,
        "existing_borewell": existing_borewell,
        "nearest_stations": nearest_stations,
        "data_coverage": {
            "scope": scope_used,
            "observation_count": len(obs_sorted),
            "earliest_year": historical_trend[0]["year"] if historical_trend else None,
            "latest_year": historical_trend[-1]["year"] if historical_trend else None,
        },
        "groundwater_summary": {
            "latest_depth_m": latest_obs.depth_to_water_m if latest_obs else None,
            "latest_date": latest_obs.observation_date if latest_obs else None,
            "average_depth_m": avg_depth,
            "min_depth_m": min_depth,
            "max_depth_m": max_depth,
            "unit": "m bgl",
            "seasonal_averages_m": seasonal_summary,
            "historical_trend": historical_trend,
        },
        "prediction": prediction,
        "water_quality": water_quality,
        "assessment": {
            "category": category,
            "factors": factors,
            "recommendations": recommendations,
            "scientific_limitation": (
                "GPS coordinates and regional monitoring-station data cannot identify an exact underground "
                "water vein or guarantee borewell drilling success at a specific spot."
            ),
        },
    }

