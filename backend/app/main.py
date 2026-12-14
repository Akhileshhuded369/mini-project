import csv
import io
import json
import uuid
from pathlib import Path
from typing import Optional, List, Dict, Any

from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from .config import DATASETS_DIR
from .database import get_db, init_db
from .models import (
    User,
    StateBoundary,
    District,
    Taluk,
    Village,
    MonitoringStation,
    GroundwaterObservation,
    WaterQualityRecord,
    DatasetImportLog,
    MLModelRun,
    SavedLocation,
    FavouriteRegion,
    AppLog,
)
from .auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    get_optional_user,
    require_admin,
)
from .services.geo_utils import (
    KARNATAKA_31_DISTRICTS,
    is_valid_karnataka_coord,
    haversine_km,
    standardize_district,
    standardize_taluk,
)
from .services.ingestion import ALLOWED_EXTENSIONS, process_uploaded_path
from .services.ml_engine import train_and_evaluate_models, predict_groundwater_depth
from .services.land_analysis import analyse_land_location, identify_region_by_gps
from .services.pdf_report import generate_land_analysis_pdf
from .services.assistant import answer_aqua_query

app = FastAPI(
    title="AquaPredict AI API",
    description="Intelligent Groundwater Monitoring and Borewell Decision Support System for Karnataka",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()


# ---------- Pydantic Schemas ----------
class RegisterReq(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class LoginReq(BaseModel):
    email: EmailStr
    password: str


class PredictReq(BaseModel):
    district_name: Optional[str] = None
    taluk_name: Optional[str] = None
    season: str = "Monsoon"
    year: int = 2025
    month: int = 7
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    rainfall_mm: Optional[float] = None
    lag_depth_m: Optional[float] = None


class LandAnalyseReq(BaseModel):
    land_name: str = "My Agricultural Land"
    latitude: float
    longitude: float
    accuracy_m: Optional[float] = None
    district_name: Optional[str] = None
    taluk_name: Optional[str] = None
    village: Optional[str] = None
    land_area_acres: Optional[float] = None
    purpose: str = "Agricultural"
    existing_borewell: Optional[str] = None
    boundary_geojson: Optional[str] = None


class AssistantReq(BaseModel):
    question: str = Field(..., min_length=2)
    district_name: Optional[str] = None
    taluk_name: Optional[str] = None


class SaveLocationReq(BaseModel):
    land_name: str
    district_name: Optional[str] = None
    taluk_name: Optional[str] = None
    village: Optional[str] = None
    latitude: float
    longitude: float
    land_area_acres: Optional[float] = None
    purpose: str = "Agricultural"
    existing_borewell: Optional[str] = None
    boundary_geojson: Optional[str] = None
    analysis_json: Optional[str] = None


class FavouriteReq(BaseModel):
    district_name: str
    taluk_name: Optional[str] = None


# ---------- Health ----------
@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    return {
        "status": "ok",
        "service": "AquaPredict AI",
        "observations": db.query(GroundwaterObservation).count(),
        "stations": db.query(MonitoringStation).count(),
        "districts": db.query(District).count(),
        "taluks": db.query(Taluk).count(),
    }


# ---------- Auth ----------
@app.post("/api/auth/register")
def register(req: RegisterReq, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == req.email.lower()).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    is_first = db.query(User).count() == 0
    user = User(
        name=req.name.strip(),
        email=req.email.lower(),
        hashed_password=hash_password(req.password),
        role="admin" if is_first else "user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role},
    }


@app.post("/api/auth/login")
def login(req: LoginReq, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email.lower()).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role},
    }


@app.get("/api/auth/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role}


# ---------- Geo & Boundaries ----------
@app.get("/api/geo/districts")
def list_districts(db: Session = Depends(get_db)):
    db_dists = db.query(District).order_by(District.name).all()
    obs_dists = {
        r[0]
        for r in db.query(GroundwaterObservation.district_name).distinct().all()
        if r[0]
    }
    if db_dists:
        return {
            "count": len(db_dists),
            "verified_31_districts_reference": KARNATAKA_31_DISTRICTS,
            "districts": [
                {
                    "id": d.id,
                    "name": d.name,
                    "district_code": d.district_code,
                    "centroid_lat": d.centroid_lat,
                    "centroid_lon": d.centroid_lon,
                    "has_polygon": bool(d.geom_geojson_simplified or d.geom_geojson),
                    "has_observations": d.name in obs_dists,
                }
                for d in db_dists
            ],
        }
    return {
        "count": len(KARNATAKA_31_DISTRICTS),
        "verified_31_districts_reference": KARNATAKA_31_DISTRICTS,
        "districts": [
            {"id": i + 1, "name": name, "district_code": None, "has_polygon": False, "has_observations": name in obs_dists}
            for i, name in enumerate(KARNATAKA_31_DISTRICTS)
        ],
    }


@app.get("/api/geo/taluks")
def list_taluks(
    district: Optional[str] = None,
    district_id: Optional[int] = None,
    district_code: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(Taluk)
    d_std = standardize_district(district) if district else None

    if district_id is not None:
        dist_obj = db.query(District).filter(District.id == district_id).first()
        if dist_obj:
            d_std = dist_obj.name
            q = q.filter(
                (Taluk.district_id == district_id)
                | (Taluk.district_name == dist_obj.name)
                | ((Taluk.district_code == dist_obj.district_code) if dist_obj.district_code else False)
            )
    elif district_code:
        q = q.filter(Taluk.district_code == district_code)
    elif d_std:
        dist_obj = db.query(District).filter(District.name == d_std).first()
        if dist_obj:
            q = q.filter(
                (Taluk.district_id == dist_obj.id)
                | (Taluk.district_name == d_std)
                | ((Taluk.district_code == dist_obj.district_code) if dist_obj.district_code else False)
            )
        else:
            q = q.filter(Taluk.district_name == d_std)

    taluks = q.order_by(Taluk.name).all()
    if taluks:
        return {
            "count": len(taluks),
            "taluks": [
                {
                    "id": t.id,
                    "name": t.name,
                    "taluk_code": t.taluk_code,
                    "district_id": t.district_id,
                    "district_code": t.district_code,
                    "district_name": t.district_name,
                    "centroid_lat": t.centroid_lat,
                    "centroid_lon": t.centroid_lon,
                    "has_polygon": bool(t.geom_geojson_simplified or t.geom_geojson),
                }
                for t in taluks
            ],
        }

    # Fallback to distinct taluks from observations if no taluk polygons imported yet
    oq = db.query(GroundwaterObservation.taluk_name, GroundwaterObservation.district_name).distinct()
    if d_std:
        oq = oq.filter(GroundwaterObservation.district_name == d_std)
    rows = [r for r in oq.all() if r[0]]
    return {
        "count": len(rows),
        "taluks": [
            {"id": i + 1, "name": r[0], "taluk_code": None, "district_name": r[1], "has_polygon": False}
            for i, r in enumerate(sorted(rows, key=lambda x: x[0]))
        ],
    }


@app.get("/api/geo/villages")
def list_villages(
    taluk: Optional[str] = None,
    taluk_id: Optional[int] = None,
    district: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(200, ge=1, le=1000),
    db: Session = Depends(get_db),
):
    q = db.query(Village)
    if taluk_id is not None:
        q = q.filter(Village.taluk_id == taluk_id)
    elif taluk:
        q = q.filter(Village.taluk_name == standardize_taluk(taluk))
    if district:
        q = q.filter(Village.district_name == standardize_district(district))
    if search:
        q = q.filter(Village.name.ilike(f"%{search.strip()}%"))

    rows = q.order_by(Village.name).limit(limit).all()
    return {
        "count": len(rows),
        "villages": [
            {
                "id": v.id,
                "name": v.name,
                "village_code": v.village_code,
                "taluk_id": v.taluk_id,
                "taluk_name": v.taluk_name,
                "district_name": v.district_name,
                "centroid_lat": v.centroid_lat,
                "centroid_lon": v.centroid_lon,
                "has_polygon": bool(v.geom_geojson),
            }
            for v in rows
        ],
    }


@app.get("/api/geo/boundaries")
def get_boundaries(
    level: str = Query("district", pattern="^(state|district|taluk|village)$"),
    district: Optional[str] = None,
    taluk: Optional[str] = None,
    db: Session = Depends(get_db),
):
    features: List[Dict[str, Any]] = []
    if level == "state":
        for s in db.query(StateBoundary).all():
            if s.geom_geojson:
                features.append(
                    {
                        "type": "Feature",
                        "properties": {"name": s.name, "level": "state"},
                        "geometry": json.loads(s.geom_geojson),
                    }
                )
    elif level == "district":
        for d in db.query(District).all():
            geom_str = d.geom_geojson_simplified or d.geom_geojson
            if not geom_str:
                continue
            avg_depth = (
                db.query(func.avg(GroundwaterObservation.depth_to_water_m))
                .filter(GroundwaterObservation.district_name == d.name)
                .scalar()
            )
            features.append(
                {
                    "type": "Feature",
                    "properties": {
                        "id": d.id,
                        "name": d.name,
                        "district_code": d.district_code,
                        "level": "district",
                        "avg_depth_m": round(float(avg_depth), 2) if avg_depth is not None else None,
                    },
                    "geometry": json.loads(geom_str),
                }
            )
    elif level == "taluk":
        tq = db.query(Taluk)
        if district:
            tq = tq.filter(Taluk.district_name == standardize_district(district))
        for t in tq.all():
            geom_str = t.geom_geojson_simplified or t.geom_geojson
            if not geom_str:
                continue
            avg_depth = (
                db.query(func.avg(GroundwaterObservation.depth_to_water_m))
                .filter(GroundwaterObservation.taluk_name == t.name)
                .scalar()
            )
            features.append(
                {
                    "type": "Feature",
                    "properties": {
                        "id": t.id,
                        "name": t.name,
                        "taluk_code": t.taluk_code,
                        "district_name": t.district_name,
                        "level": "taluk",
                        "avg_depth_m": round(float(avg_depth), 2) if avg_depth is not None else None,
                    },
                    "geometry": json.loads(geom_str),
                }
            )
    else:
        # On-demand village boundaries: require taluk filter to avoid loading all villages at once
        if not taluk:
            return {"type": "FeatureCollection", "features": []}
        vq = db.query(Village).filter(Village.taluk_name == standardize_taluk(taluk))
        if district:
            vq = vq.filter(Village.district_name == standardize_district(district))
        for v in vq.limit(300).all():
            if not v.geom_geojson:
                continue
            features.append(
                {
                    "type": "Feature",
                    "properties": {
                        "id": v.id,
                        "name": v.name,
                        "taluk_name": v.taluk_name,
                        "district_name": v.district_name,
                        "level": "village",
                    },
                    "geometry": json.loads(v.geom_geojson),
                }
            )
    return {"type": "FeatureCollection", "features": features}


@app.get("/api/geo/stations")
def list_stations(
    district: Optional[str] = None,
    taluk: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(MonitoringStation)
    if district:
        q = q.filter(MonitoringStation.district_name == standardize_district(district))
    if taluk:
        q = q.filter(MonitoringStation.taluk_name == standardize_taluk(taluk))
    rows = q.limit(500).all()
    return {
        "count": len(rows),
        "stations": [
            {
                "station_code": s.station_code,
                "station_name": s.station_name,
                "district_name": s.district_name,
                "taluk_name": s.taluk_name,
                "latitude": s.latitude,
                "longitude": s.longitude,
                "well_type": s.well_type,
                "aquifer_type": s.aquifer_type,
            }
            for s in rows
        ],
    }


@app.get("/api/geo/nearest-stations")
def nearest_stations(lat: float, lon: float, limit: int = 5, db: Session = Depends(get_db)):
    if not is_valid_karnataka_coord(lat, lon):
        raise HTTPException(status_code=400, detail="Coordinates outside Karnataka valid bounds")
    stations = db.query(MonitoringStation).filter(
        MonitoringStation.latitude.isnot(None),
        MonitoringStation.longitude.isnot(None),
    ).all()
    out = []
    for s in stations:
        out.append(
            {
                "station_code": s.station_code,
                "station_name": s.station_name,
                "district_name": s.district_name,
                "taluk_name": s.taluk_name,
                "latitude": s.latitude,
                "longitude": s.longitude,
                "distance_km": round(haversine_km(lat, lon, float(s.latitude), float(s.longitude)), 2),
            }
        )
    out.sort(key=lambda x: x["distance_km"])
    return {"stations": out[:limit]}


@app.get("/api/geo/locate")
def locate_gps(lat: float, lon: float, accuracy_m: Optional[float] = None, db: Session = Depends(get_db)):
    res = identify_region_by_gps(lat, lon, db, accuracy_m=accuracy_m)
    if not res["in_karnataka"]:
        raise HTTPException(status_code=400, detail="Coordinates outside Karnataka valid bounds")
    return res


# ---------- Groundwater Analytics & Quality ----------
def _apply_obs_filters(q, district, taluk, year, month, season, station_code):
    if district:
        q = q.filter(GroundwaterObservation.district_name == standardize_district(district))
    if taluk:
        q = q.filter(GroundwaterObservation.taluk_name == standardize_taluk(taluk))
    if year:
        q = q.filter(GroundwaterObservation.year == year)
    if month:
        q = q.filter(GroundwaterObservation.month == month)
    if season:
        q = q.filter(GroundwaterObservation.season == season)
    if station_code:
        q = q.filter(GroundwaterObservation.station_code == station_code)
    return q


@app.get("/api/groundwater/summary")
def groundwater_summary(
    district: Optional[str] = None,
    taluk: Optional[str] = None,
    year: Optional[int] = None,
    month: Optional[int] = None,
    season: Optional[str] = None,
    station_code: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = _apply_obs_filters(
        db.query(GroundwaterObservation), district, taluk, year, month, season, station_code
    )
    total_records = q.count()
    avg_depth = q.with_entities(func.avg(GroundwaterObservation.depth_to_water_m)).scalar()
    latest_date = q.with_entities(func.max(GroundwaterObservation.observation_date)).scalar()
    latest_year = q.with_entities(func.max(GroundwaterObservation.year)).scalar()

    monitored_districts = len(
        [r[0] for r in q.with_entities(GroundwaterObservation.district_name).distinct().all() if r[0]]
    )
    monitored_taluks = len(
        [r[0] for r in q.with_entities(GroundwaterObservation.taluk_name).distinct().all() if r[0]]
    )
    station_count = db.query(MonitoringStation).count()

    return {
        "monitored_districts": monitored_districts,
        "monitored_taluks": monitored_taluks,
        "monitoring_stations": station_count,
        "groundwater_records": total_records,
        "average_depth_m": round(float(avg_depth), 2) if avg_depth is not None else None,
        "latest_observation_date": latest_date or (str(latest_year) if latest_year else None),
        "unit": "m bgl",
    }


@app.get("/api/groundwater/observations")
def list_observations(
    district: Optional[str] = None,
    taluk: Optional[str] = None,
    year: Optional[int] = None,
    month: Optional[int] = None,
    season: Optional[str] = None,
    station_code: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
):
    q = _apply_obs_filters(
        db.query(GroundwaterObservation), district, taluk, year, month, season, station_code
    )
    total = q.count()
    rows = q.offset((page - 1) * page_size).limit(page_size).all()
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            {
                "id": r.id,
                "station_code": r.station_code,
                "station_name": r.station_name,
                "district_name": r.district_name,
                "taluk_name": r.taluk_name,
                "observation_date": r.observation_date,
                "year": r.year,
                "month": r.month,
                "season": r.season,
                "depth_to_water_m": r.depth_to_water_m,
                "unit": r.unit,
                "latitude": r.latitude,
                "longitude": r.longitude,
            }
            for r in rows
        ],
    }


@app.get("/api/groundwater/trends")
def groundwater_trends(
    district: Optional[str] = None,
    taluk: Optional[str] = None,
    year: Optional[int] = None,
    season: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = _apply_obs_filters(db.query(GroundwaterObservation), district, taluk, year, None, season, None)
    rows = q.all()

    by_year: Dict[int, List[float]] = {}
    by_season: Dict[str, List[float]] = {}
    by_district: Dict[str, List[float]] = {}
    for r in rows:
        if r.year:
            by_year.setdefault(r.year, []).append(r.depth_to_water_m)
        if r.season:
            by_season.setdefault(r.season, []).append(r.depth_to_water_m)
        if r.district_name:
            by_district.setdefault(r.district_name, []).append(r.depth_to_water_m)

    return {
        "yearly": [
            {"year": y, "avg_depth_m": round(sum(v) / len(v), 2), "count": len(v)}
            for y, v in sorted(by_year.items())
        ],
        "seasonal": [
            {"season": s, "avg_depth_m": round(sum(v) / len(v), 2), "count": len(v)}
            for s, v in sorted(by_season.items())
        ],
        "district_comparison": [
            {"district_name": d, "avg_depth_m": round(sum(v) / len(v), 2), "count": len(v)}
            for d, v in sorted(by_district.items())
        ],
    }


@app.get("/api/groundwater/quality")
def water_quality_analysis(
    district: Optional[str] = None,
    taluk: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(WaterQualityRecord)
    if district:
        q = q.filter(WaterQualityRecord.district_name == standardize_district(district))
    if taluk:
        q = q.filter(WaterQualityRecord.taluk_name == standardize_taluk(taluk))
    rows = q.all()

    def _stats(attr: str):
        vals = [getattr(r, attr) for r in rows if getattr(r, attr) is not None]
        if not vals:
            return {"avg": None, "min": None, "max": None, "count": 0}
        return {
            "avg": round(sum(vals) / len(vals), 2),
            "min": round(min(vals), 2),
            "max": round(max(vals), 2),
            "count": len(vals),
        }

    standards = {
        "ph": {"limit": "6.5–8.5", "unit": "pH", "source": "BIS IS 10500:2012"},
        "tds": {"limit": "500 (acceptable) / 2000 (permissible)", "unit": "mg/L", "source": "BIS IS 10500:2012"},
        "nitrate": {"limit": "45", "unit": "mg/L", "source": "BIS IS 10500:2012"},
        "chloride": {"limit": "250 (acceptable) / 1000 (permissible)", "unit": "mg/L", "source": "BIS IS 10500:2012"},
        "fluoride": {"limit": "1.0 (acceptable) / 1.5 (permissible)", "unit": "mg/L", "source": "BIS IS 10500:2012"},
        "ec": {"limit": "N/A (irrigation salinity indicator)", "unit": "µS/cm", "source": "CGWB / FAO"},
    }

    params = {k: _stats(k) for k in ("ph", "ec", "tds", "nitrate", "chloride", "calcium", "magnesium", "fluoride")}
    missing_params = [k for k, v in params.items() if v["count"] == 0]

    return {
        "total_records": len(rows),
        "parameters": params,
        "standards": standards,
        "missing_parameters": missing_params,
        "drinking_water_warning": (
            "Groundwater cannot be declared safe for drinking from partial regional records. "
            "Certified laboratory testing is required for drinking-water decisions."
        ),
    }


# ---------- ML & Land Analysis ----------
@app.post("/api/ml/train")
def train_models(db: Session = Depends(get_db)):
    return train_and_evaluate_models(db)


@app.get("/api/ml/evaluation")
def ml_evaluation(db: Session = Depends(get_db)):
    runs = db.query(MLModelRun).order_by(MLModelRun.id.desc()).limit(10).all()
    if not runs:
        return {"available": False, "message": "No trained models yet.", "runs": []}
    return {
        "available": True,
        "runs": [
            {
                "id": r.id,
                "model_name": r.model_name,
                "is_best": r.is_best,
                "mae": r.mae,
                "rmse": r.rmse,
                "r2_score": r.r2_score,
                "train_rows": r.train_rows,
                "test_rows": r.test_rows,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in runs
        ],
    }


@app.post("/api/ml/predict")
def predict_endpoint(req: PredictReq):
    return predict_groundwater_depth(
        district_name=standardize_district(req.district_name),
        taluk_name=standardize_taluk(req.taluk_name),
        season=req.season,
        year=req.year,
        month=req.month,
        latitude=req.latitude,
        longitude=req.longitude,
        rainfall_mm=req.rainfall_mm,
        lag_depth_m=req.lag_depth_m,
    )


@app.post("/api/land/analyse")
def analyse_land(req: LandAnalyseReq, db: Session = Depends(get_db)):
    try:
        return analyse_land_location(
            lat=req.latitude,
            lon=req.longitude,
            db=db,
            land_name=req.land_name,
            district_input=req.district_name,
            taluk_input=req.taluk_name,
            village=req.village,
            land_area_acres=req.land_area_acres,
            purpose=req.purpose,
            existing_borewell=req.existing_borewell,
            accuracy_m=req.accuracy_m,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/land/report/pdf")
def export_land_pdf(req: LandAnalyseReq, db: Session = Depends(get_db)):
    analysis = analyse_land_location(
        lat=req.latitude,
        lon=req.longitude,
        db=db,
        land_name=req.land_name,
        district_input=req.district_name,
        taluk_input=req.taluk_name,
        village=req.village,
        land_area_acres=req.land_area_acres,
        purpose=req.purpose,
        existing_borewell=req.existing_borewell,
    )
    report_id = f"AQP-{uuid.uuid4().hex[:8].upper()}"
    pdf_bytes = generate_land_analysis_pdf(analysis, report_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="AquaPredict_{report_id}.pdf"'},
    )


@app.post("/api/land/report/csv")
def export_land_csv(req: LandAnalyseReq, db: Session = Depends(get_db)):
    analysis = analyse_land_location(
        lat=req.latitude,
        lon=req.longitude,
        db=db,
        land_name=req.land_name,
        district_input=req.district_name,
        taluk_input=req.taluk_name,
        village=req.village,
        land_area_acres=req.land_area_acres,
        purpose=req.purpose,
        existing_borewell=req.existing_borewell,
    )
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["Field", "Value"])
    writer.writerow(["Land Name", analysis["land_name"]])
    writer.writerow(["Latitude", analysis["gps"]["latitude"]])
    writer.writerow(["Longitude", analysis["gps"]["longitude"]])
    writer.writerow(["District", analysis["district_name"]])
    writer.writerow(["Taluk", analysis["taluk_name"]])
    writer.writerow(["Average Depth (m bgl)", analysis["groundwater_summary"]["average_depth_m"]])
    writer.writerow(["Latest Depth (m bgl)", analysis["groundwater_summary"]["latest_depth_m"]])
    writer.writerow(["Assessment Category", analysis["assessment"]["category"]])
    return Response(
        content=out.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="AquaPredict_Analysis.csv"'},
    )


# ---------- User Saved Locations & Favourites ----------
@app.get("/api/user/locations")
def get_saved_locations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(SavedLocation).filter(SavedLocation.user_id == user.id).order_by(SavedLocation.id.desc()).all()
    return {
        "locations": [
            {
                "id": r.id,
                "land_name": r.land_name,
                "district_name": r.district_name,
                "taluk_name": r.taluk_name,
                "village": r.village,
                "latitude": r.latitude,
                "longitude": r.longitude,
                "land_area_acres": r.land_area_acres,
                "purpose": r.purpose,
                "analysis": json.loads(r.analysis_json) if r.analysis_json else None,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }


@app.post("/api/user/locations")
def save_location(req: SaveLocationReq, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    loc = SavedLocation(
        user_id=user.id,
        land_name=req.land_name,
        district_name=req.district_name,
        taluk_name=req.taluk_name,
        village=req.village,
        latitude=req.latitude,
        longitude=req.longitude,
        land_area_acres=req.land_area_acres,
        purpose=req.purpose,
        existing_borewell=req.existing_borewell,
        boundary_geojson=req.boundary_geojson,
        analysis_json=req.analysis_json,
    )
    db.add(loc)
    db.commit()
    db.refresh(loc)
    return {"id": loc.id, "status": "saved"}


@app.delete("/api/user/locations/{loc_id}")
def delete_saved_location(loc_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    loc = db.query(SavedLocation).filter(SavedLocation.id == loc_id, SavedLocation.user_id == user.id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Saved location not found")
    db.delete(loc)
    db.commit()
    return {"status": "deleted"}


@app.get("/api/user/favourites")
def get_favourites(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(FavouriteRegion).filter(FavouriteRegion.user_id == user.id).all()
    return {"favourites": [{"id": r.id, "district_name": r.district_name, "taluk_name": r.taluk_name} for r in rows]}


@app.post("/api/user/favourites")
def add_favourite(req: FavouriteReq, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    fav = FavouriteRegion(user_id=user.id, district_name=req.district_name, taluk_name=req.taluk_name)
    db.add(fav)
    db.commit()
    db.refresh(fav)
    return {"id": fav.id, "status": "added"}


@app.delete("/api/user/favourites/{fav_id}")
def delete_favourite(fav_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    fav = db.query(FavouriteRegion).filter(FavouriteRegion.id == fav_id, FavouriteRegion.user_id == user.id).first()
    if not fav:
        raise HTTPException(status_code=404, detail="Favourite not found")
    db.delete(fav)
    db.commit()
    return {"status": "deleted"}


# ---------- Aqua Assistant ----------
@app.post("/api/assistant/query")
def assistant_query(req: AssistantReq, db: Session = Depends(get_db)):
    return answer_aqua_query(req.question, db, req.district_name, req.taluk_name)


# ---------- Admin ----------
@app.post("/api/admin/upload")
async def admin_upload_dataset(
    file: UploadFile = File(...),
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")

    safe_name = f"{uuid.uuid4().hex[:6]}_{Path(file.filename).name}"
    dest = DATASETS_DIR / safe_name
    content = await file.read()
    if len(content) > 100 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 100 MB limit")
    dest.write_bytes(content)

    try:
        reports = process_uploaded_path(dest, db)
        return {"status": "success", "filename": safe_name, "reports": reports}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Import error: {e}")


@app.get("/api/admin/imports")
def admin_imports(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    logs = db.query(DatasetImportLog).order_by(DatasetImportLog.id.desc()).limit(50).all()
    return {
        "imports": [
            {
                "id": l.id,
                "filename": l.filename,
                "file_type": l.file_type,
                "status": l.status,
                "total_rows": l.total_rows,
                "imported_rows": l.imported_rows,
                "duplicate_rows": l.duplicate_rows,
                "missing_values_count": l.missing_values_count,
                "invalid_coords_count": l.invalid_coords_count,
                "unmatched_geo_count": l.unmatched_geo_count,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs
        ]
    }


@app.get("/api/admin/users")
def admin_users(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.id).all()
    return {
        "users": [
            {"id": u.id, "name": u.name, "email": u.email, "role": u.role, "created_at": u.created_at.isoformat()}
            for u in users
        ]
    }


@app.get("/api/admin/logs")
def admin_logs(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    logs = db.query(AppLog).order_by(AppLog.id.desc()).limit(100).all()
    return {
        "logs": [
            {
                "id": l.id,
                "level": l.level,
                "module": l.module,
                "message": l.message,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs
        ]
    }

