from datetime import datetime
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    DateTime,
    Boolean,
    Text,
    ForeignKey,
    Index,
)
from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(200), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(32), default="user", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class StateBoundary(Base):
    __tablename__ = "state_boundaries"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), unique=True, nullable=False)
    state_code = Column(String(32), nullable=True, index=True)
    geom_geojson = Column(Text, nullable=True)
    source = Column(String(255), nullable=True)


class District(Base):
    __tablename__ = "districts"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), unique=True, index=True, nullable=False)
    district_code = Column(String(64), nullable=True, index=True)
    lgd_code = Column(String(32), nullable=True)
    centroid_lat = Column(Float, nullable=True)
    centroid_lon = Column(Float, nullable=True)
    geom_geojson = Column(Text, nullable=True)
    geom_geojson_simplified = Column(Text, nullable=True)
    source = Column(String(255), nullable=True)


class Taluk(Base):
    __tablename__ = "taluks"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), index=True, nullable=False)
    taluk_code = Column(String(64), nullable=True, index=True)
    district_id = Column(Integer, ForeignKey("districts.id"), nullable=True, index=True)
    district_code = Column(String(64), nullable=True, index=True)
    district_name = Column(String(120), index=True, nullable=False)
    centroid_lat = Column(Float, nullable=True)
    centroid_lon = Column(Float, nullable=True)
    geom_geojson = Column(Text, nullable=True)
    geom_geojson_simplified = Column(Text, nullable=True)
    source = Column(String(255), nullable=True)


class Village(Base):
    __tablename__ = "villages"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), index=True, nullable=False)
    village_code = Column(String(64), nullable=True, index=True)
    taluk_id = Column(Integer, ForeignKey("taluks.id"), nullable=True, index=True)
    taluk_code = Column(String(64), nullable=True, index=True)
    taluk_name = Column(String(120), index=True, nullable=False)
    district_id = Column(Integer, ForeignKey("districts.id"), nullable=True, index=True)
    district_code = Column(String(64), nullable=True, index=True)
    district_name = Column(String(120), index=True, nullable=False)
    centroid_lat = Column(Float, nullable=True)
    centroid_lon = Column(Float, nullable=True)
    geom_geojson = Column(Text, nullable=True)
    source = Column(String(255), nullable=True)

    __table_args__ = (
        Index("ix_village_dist_taluk", "district_name", "taluk_name"),
    )


class MonitoringStation(Base):
    __tablename__ = "monitoring_stations"

    id = Column(Integer, primary_key=True, index=True)
    station_code = Column(String(100), unique=True, index=True, nullable=False)
    station_name = Column(String(200), nullable=False)
    district_name = Column(String(120), index=True, nullable=True)
    taluk_name = Column(String(120), index=True, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    well_type = Column(String(80), nullable=True)
    aquifer_type = Column(String(120), nullable=True)
    source = Column(String(255), nullable=True)


class GroundwaterObservation(Base):
    __tablename__ = "groundwater_observations"

    id = Column(Integer, primary_key=True, index=True)
    station_code = Column(String(100), index=True, nullable=True)
    station_name = Column(String(200), nullable=True)
    district_name = Column(String(120), index=True, nullable=True)
    taluk_name = Column(String(120), index=True, nullable=True)
    observation_date = Column(String(32), index=True, nullable=True)
    year = Column(Integer, index=True, nullable=True)
    month = Column(Integer, nullable=True)
    season = Column(String(32), index=True, nullable=True)
    depth_to_water_m = Column(Float, nullable=False)
    unit = Column(String(24), default="m bgl", nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    rainfall_mm = Column(Float, nullable=True)
    data_type = Column(String(48), nullable=True)
    is_outlier = Column(Boolean, default=False)
    source_file = Column(String(255), nullable=True)

    __table_args__ = (
        Index("ix_obs_dist_taluk_year", "district_name", "taluk_name", "year"),
    )


class WaterQualityRecord(Base):
    __tablename__ = "water_quality_records"

    id = Column(Integer, primary_key=True, index=True)
    station_code = Column(String(100), index=True, nullable=True)
    district_name = Column(String(120), index=True, nullable=True)
    taluk_name = Column(String(120), index=True, nullable=True)
    sample_date = Column(String(32), nullable=True)
    year = Column(Integer, index=True, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    ph = Column(Float, nullable=True)
    ec = Column(Float, nullable=True)
    tds = Column(Float, nullable=True)
    nitrate = Column(Float, nullable=True)
    chloride = Column(Float, nullable=True)
    calcium = Column(Float, nullable=True)
    magnesium = Column(Float, nullable=True)
    fluoride = Column(Float, nullable=True)
    source_file = Column(String(255), nullable=True)


class DatasetImportLog(Base):
    __tablename__ = "dataset_import_logs"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    file_type = Column(String(32), nullable=False)
    status = Column(String(32), nullable=False)
    total_rows = Column(Integer, default=0)
    imported_rows = Column(Integer, default=0)
    duplicate_rows = Column(Integer, default=0)
    missing_values_count = Column(Integer, default=0)
    invalid_coords_count = Column(Integer, default=0)
    unmatched_geo_count = Column(Integer, default=0)
    report_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class MLModelRun(Base):
    __tablename__ = "ml_model_runs"

    id = Column(Integer, primary_key=True, index=True)
    model_name = Column(String(120), nullable=False)
    is_best = Column(Boolean, default=False)
    mae = Column(Float, nullable=True)
    rmse = Column(Float, nullable=True)
    r2_score = Column(Float, nullable=True)
    train_rows = Column(Integer, default=0)
    test_rows = Column(Integer, default=0)
    feature_list_json = Column(Text, nullable=True)
    model_path = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class SavedLocation(Base):
    __tablename__ = "saved_locations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    land_name = Column(String(200), nullable=False)
    district_name = Column(String(120), nullable=True)
    taluk_name = Column(String(120), nullable=True)
    village = Column(String(120), nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    land_area_acres = Column(Float, nullable=True)
    purpose = Column(String(64), default="Agricultural")
    existing_borewell = Column(String(120), nullable=True)
    boundary_geojson = Column(Text, nullable=True)
    analysis_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class FavouriteRegion(Base):
    __tablename__ = "favourite_regions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    district_name = Column(String(120), nullable=False)
    taluk_name = Column(String(120), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class AppLog(Base):
    __tablename__ = "app_logs"

    id = Column(Integer, primary_key=True, index=True)
    level = Column(String(16), default="INFO")
    module = Column(String(64), nullable=False)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
