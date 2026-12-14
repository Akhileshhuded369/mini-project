import json
import hashlib
import shutil
import tempfile
import zipfile
from pathlib import Path
from typing import Dict, Any, List, Optional
import pandas as pd
import geopandas as gpd
from sqlalchemy.orm import Session

from ..models import (
    District,
    Taluk,
    MonitoringStation,
    GroundwaterObservation,
    WaterQualityRecord,
    DatasetImportLog,
    AppLog,
)
from .geo_utils import (
    standardize_district,
    standardize_taluk,
    is_valid_karnataka_coord,
)

ALLOWED_EXTENSIONS = {".csv", ".xls", ".xlsx", ".zip", ".geojson", ".json", ".kml", ".shp", ".gpkg"}


def safe_extract_zip(zip_path: Path, target_dir: Path) -> List[Path]:
    """Safely extract ZIP preventing path traversal (ZipSlip)."""
    extracted: List[Path] = []
    target_resolved = target_dir.resolve()
    total_size = 0
    with zipfile.ZipFile(zip_path, "r") as zf:
        members = zf.infolist()
        if len(members) > 1000:
            raise ValueError("ZIP contains too many entries")
        for member in members:
            if member.is_dir():
                continue
            dest = (target_dir / member.filename).resolve()
            if not dest.is_relative_to(target_resolved):
                raise ValueError(f"Unsafe ZIP path detected: {member.filename}")
            if (member.external_attr >> 16) & 0o170000 == 0o120000:
                raise ValueError(f"ZIP symlink not allowed: {member.filename}")
            total_size += member.file_size
            if total_size > 250 * 1024 * 1024:
                raise ValueError("ZIP uncompressed contents exceed safe size limit")
            dest.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(member) as src, open(dest, "wb") as dst:
                shutil.copyfileobj(src, dst)
            extracted.append(dest)
    return extracted


def _find_col(cols: List[str], candidates: List[str]) -> Optional[str]:
    lower_map = {c.lower().strip(): c for c in cols}
    for cand in candidates:
        if cand in lower_map:
            return lower_map[cand]
    for lc, orig in lower_map.items():
        for cand in candidates:
            if cand in lc:
                return orig
    return None


def _derive_season(month: Optional[int], raw_season: Optional[str]) -> Optional[str]:
    if raw_season and str(raw_season).strip():
        s = str(raw_season).strip().lower()
        if "pre" in s:
            return "Pre-Monsoon"
        if "post" in s:
            return "Post-Monsoon"
        if "mon" in s or "kharif" in s:
            return "Monsoon"
        if "win" in s or "rabi" in s:
            return "Winter"
        return str(raw_season).strip().title()
    if month is None:
        return None
    if month in (3, 4, 5):
        return "Pre-Monsoon"
    if month in (6, 7, 8, 9):
        return "Monsoon"
    if month in (10, 11):
        return "Post-Monsoon"
    return "Winter"


def ingest_geospatial_file(file_path: Path, db: Session) -> Dict[str, Any]:
    """Ingest GeoJSON, Shapefile, KML, or GeoPackage into Districts/Taluks/Stations."""
    gdf = gpd.read_file(file_path)
    if gdf.empty:
        return {"file": file_path.name, "status": "empty", "imported_polygons": 0}

    if gdf.crs is not None and gdf.crs.to_epsg() != 4326:
        gdf = gdf.to_crs(epsg=4326)
    elif gdf.crs is None:
        gdf = gdf.set_crs(epsg=4326)

    cols = list(gdf.columns)
    dist_col = _find_col(cols, ["district", "dist_name", "dtname", "district_name", "name_2"])
    taluk_col = _find_col(cols, ["taluk", "taluka", "tehsil", "subdist", "taluk_name", "name_3", "block"])
    name_col = _find_col(cols, ["name", "station_name", "well_name"])

    imported_districts = 0
    imported_taluks = 0
    imported_stations = 0
    seen_stations = set()

    for _, row in gdf.iterrows():
        geom = row.geometry
        if geom is None or geom.is_empty:
            continue
        geom_type = geom.geom_type

        if geom_type == "Point":
            lat, lon = float(geom.y), float(geom.x)
            if not is_valid_karnataka_coord(lat, lon):
                continue
            d_name = standardize_district(row[dist_col]) if dist_col else None
            t_name = standardize_taluk(row[taluk_col]) if taluk_col else None
            s_name = str(row[name_col]).strip() if name_col and pd.notna(row[name_col]) else f"Station-{imported_stations+1}"
            digest = hashlib.sha256(f"{s_name}|{lat:.4f}|{lon:.4f}".encode()).hexdigest()[:12]
            code = f"GIS-{digest}"
            if code not in seen_stations and not db.query(MonitoringStation).filter_by(station_code=code).first():
                seen_stations.add(code)
                db.add(
                    MonitoringStation(
                        station_code=code,
                        station_name=s_name,
                        district_name=d_name,
                        taluk_name=t_name,
                        latitude=lat,
                        longitude=lon,
                        source=file_path.name,
                    )
                )
                imported_stations += 1

        elif "Polygon" in geom_type:
            centroid = geom.centroid
            geojson_str = json.dumps(geom.__geo_interface__)
            d_name = standardize_district(row[dist_col]) if dist_col else None
            t_name = standardize_taluk(row[taluk_col]) if taluk_col else None

            if not d_name and not t_name and name_col and pd.notna(row[name_col]):
                d_name = standardize_district(row[name_col])

            if d_name and not t_name:
                existing = db.query(District).filter_by(name=d_name).first()
                if existing:
                    existing.geom_geojson = geojson_str
                    existing.centroid_lat = float(centroid.y)
                    existing.centroid_lon = float(centroid.x)
                    existing.source = file_path.name
                else:
                    db.add(
                        District(
                            name=d_name,
                            centroid_lat=float(centroid.y),
                            centroid_lon=float(centroid.x),
                            geom_geojson=geojson_str,
                            source=file_path.name,
                        )
                    )
                imported_districts += 1

            elif t_name:
                d_name = d_name or "Unknown"
                dist_obj = db.query(District).filter_by(name=d_name).first()
                if not dist_obj and d_name != "Unknown":
                    dist_obj = District(name=d_name, source=file_path.name)
                    db.add(dist_obj)
                    db.flush()
                existing_t = (
                    db.query(Taluk)
                    .filter_by(name=t_name, district_name=d_name)
                    .first()
                )
                if existing_t:
                    existing_t.geom_geojson = geojson_str
                    existing_t.centroid_lat = float(centroid.y)
                    existing_t.centroid_lon = float(centroid.x)
                    existing_t.source = file_path.name
                else:
                    db.add(
                        Taluk(
                            name=t_name,
                            district_id=dist_obj.id if dist_obj else None,
                            district_name=d_name,
                            centroid_lat=float(centroid.y),
                            centroid_lon=float(centroid.x),
                            geom_geojson=geojson_str,
                            source=file_path.name,
                        )
                    )
                imported_taluks += 1

    db.commit()
    return {
        "file": file_path.name,
        "status": "imported",
        "imported_districts": imported_districts,
        "imported_taluks": imported_taluks,
        "imported_stations": imported_stations,
    }


def ingest_tabular_file(file_path: Path, db: Session) -> Dict[str, Any]:
    """Ingest CSV/XLS/XLSX groundwater depth and/or chemical quality records."""
    ext = file_path.suffix.lower()
    if ext == ".csv":
        df = pd.read_csv(file_path)
    elif ext in (".xls", ".xlsx"):
        df = pd.read_excel(file_path)
    else:
        raise ValueError(f"Unsupported tabular format: {ext}")

    total_rows = len(df)
    if total_rows == 0:
        return {"file": file_path.name, "status": "empty", "total_rows": 0, "imported_rows": 0}

    cols = list(df.columns)
    dist_col = _find_col(cols, ["district", "district_name", "dist_name", "dist"])
    taluk_col = _find_col(cols, ["taluk", "taluka", "taluk_name", "block", "tehsil"])
    station_col = _find_col(cols, ["station_name", "station", "well_name", "site_name", "location"])
    code_col = _find_col(cols, ["station_code", "well_id", "wl_code", "site_id", "code"])
    lat_col = _find_col(cols, ["latitude", "lat", "y"])
    lon_col = _find_col(cols, ["longitude", "lon", "long", "lng", "x"])
    depth_col = _find_col(cols, ["depth_to_water_m", "water_level", "wl", "depth", "mbgl", "gwl", "depth_m"])
    date_col = _find_col(cols, ["observation_date", "date", "sample_date", "obs_date"])
    year_col = _find_col(cols, ["year", "yr"])
    month_col = _find_col(cols, ["month", "mon"])
    season_col = _find_col(cols, ["season"])
    rain_col = _find_col(cols, ["rainfall_mm", "rainfall", "rain"])

    # Chemical columns
    ph_col = _find_col(cols, ["ph"])
    ec_col = _find_col(cols, ["ec", "electrical_conductivity", "conductivity"])
    tds_col = _find_col(cols, ["tds", "total_dissolved_solids"])
    no3_col = _find_col(cols, ["nitrate", "no3"])
    cl_col = _find_col(cols, ["chloride", "cl"])
    ca_col = _find_col(cols, ["calcium", "ca"])
    mg_col = _find_col(cols, ["magnesium", "mg"])
    f_col = _find_col(cols, ["fluoride", "f"])

    before_dedup = len(df)
    df = df.drop_duplicates()
    duplicate_rows = before_dedup - len(df)

    missing_values_count = int(df.isna().sum().sum())
    invalid_coords_count = 0
    unmatched_geo_count = 0
    imported_obs = 0
    imported_wq = 0
    seen_stations = set()

    for idx, row in df.iterrows():
        d_name = standardize_district(row[dist_col]) if dist_col and pd.notna(row[dist_col]) else None
        t_name = standardize_taluk(row[taluk_col]) if taluk_col and pd.notna(row[taluk_col]) else None
        if not d_name and not t_name:
            unmatched_geo_count += 1

        lat = pd.to_numeric(row[lat_col], errors="coerce") if lat_col else None
        lon = pd.to_numeric(row[lon_col], errors="coerce") if lon_col else None
        lat_val = float(lat) if lat is not None and pd.notna(lat) else None
        lon_val = float(lon) if lon is not None and pd.notna(lon) else None

        if (lat_val is not None or lon_val is not None) and not is_valid_karnataka_coord(lat_val, lon_val):
            invalid_coords_count += 1
            lat_val, lon_val = None, None

        s_name = str(row[station_col]).strip() if station_col and pd.notna(row[station_col]) else None
        s_code = str(row[code_col]).strip() if code_col and pd.notna(row[code_col]) else None
        if not s_code and s_name:
            digest = hashlib.sha256(f"{s_name}|{d_name}|{t_name}".encode()).hexdigest()[:12]
            s_code = f"STN-{digest}"

        if s_code and (lat_val is not None and lon_val is not None):
            if s_code not in seen_stations and not db.query(MonitoringStation).filter_by(station_code=s_code).first():
                seen_stations.add(s_code)
                db.add(
                    MonitoringStation(
                        station_code=s_code,
                        station_name=s_name or s_code,
                        district_name=d_name,
                        taluk_name=t_name,
                        latitude=lat_val,
                        longitude=lon_val,
                        source=file_path.name,
                    )
                )

        # Parse date / year / month
        obs_date_str = None
        year_val = None
        month_val = None
        if date_col and pd.notna(row[date_col]):
            parsed_dt = pd.to_datetime(row[date_col], errors="coerce")
            if pd.notna(parsed_dt):
                obs_date_str = parsed_dt.strftime("%Y-%m-%d")
                year_val = int(parsed_dt.year)
                month_val = int(parsed_dt.month)
        if year_col and pd.notna(row[year_col]):
            yv = pd.to_numeric(row[year_col], errors="coerce")
            if pd.notna(yv):
                year_val = int(yv)
        if month_col and pd.notna(row[month_col]):
            mv = pd.to_numeric(row[month_col], errors="coerce")
            if pd.notna(mv) and 1 <= int(mv) <= 12:
                month_val = int(mv)

        season_val = _derive_season(month_val, row[season_col] if season_col and pd.notna(row[season_col]) else None)

        # Groundwater observation
        if depth_col and pd.notna(row[depth_col]):
            depth_num = pd.to_numeric(row[depth_col], errors="coerce")
            if pd.notna(depth_num) and 0 <= float(depth_num) <= 500:
                rain_num = pd.to_numeric(row[rain_col], errors="coerce") if rain_col else None
                db.add(
                    GroundwaterObservation(
                        station_code=s_code,
                        station_name=s_name,
                        district_name=d_name,
                        taluk_name=t_name,
                        observation_date=obs_date_str,
                        year=year_val,
                        month=month_val,
                        season=season_val,
                        depth_to_water_m=float(depth_num),
                        unit="m bgl",
                        latitude=lat_val,
                        longitude=lon_val,
                        rainfall_mm=float(rain_num) if rain_num is not None and pd.notna(rain_num) else None,
                        source_file=file_path.name,
                    )
                )
                imported_obs += 1

        # Water quality record
        chem_cols = [ph_col, ec_col, tds_col, no3_col, cl_col, ca_col, mg_col, f_col]
        if any(c is not None and pd.notna(row[c]) for c in chem_cols):
            def _num(c):
                if c is None or pd.isna(row[c]):
                    return None
                v = pd.to_numeric(row[c], errors="coerce")
                return float(v) if pd.notna(v) else None

            db.add(
                WaterQualityRecord(
                    station_code=s_code,
                    district_name=d_name,
                    taluk_name=t_name,
                    sample_date=obs_date_str,
                    year=year_val,
                    latitude=lat_val,
                    longitude=lon_val,
                    ph=_num(ph_col),
                    ec=_num(ec_col),
                    tds=_num(tds_col),
                    nitrate=_num(no3_col),
                    chloride=_num(cl_col),
                    calcium=_num(ca_col),
                    magnesium=_num(mg_col),
                    fluoride=_num(f_col),
                    source_file=file_path.name,
                )
            )
            imported_wq += 1

    db.commit()
    imported_total = max(imported_obs, imported_wq)
    report = {
        "file": file_path.name,
        "total_rows": total_rows,
        "imported_observations": imported_obs,
        "imported_water_quality": imported_wq,
        "duplicate_rows_removed": duplicate_rows,
        "missing_values_count": missing_values_count,
        "invalid_coords_count": invalid_coords_count,
        "unmatched_geo_count": unmatched_geo_count,
        "detected_columns": cols,
    }
    db.add(
        DatasetImportLog(
            filename=file_path.name,
            file_type=ext.lstrip("."),
            status="success",
            total_rows=total_rows,
            imported_rows=imported_total,
            duplicate_rows=duplicate_rows,
            missing_values_count=missing_values_count,
            invalid_coords_count=invalid_coords_count,
            unmatched_geo_count=unmatched_geo_count,
            report_json=json.dumps(report),
        )
    )
    db.add(
        AppLog(
            level="INFO",
            module="ingestion",
            message=f"Imported {file_path.name}: obs={imported_obs}, wq={imported_wq}, dups={duplicate_rows}",
        )
    )
    db.commit()
    return report


def process_uploaded_path(path: Path, db: Session) -> List[Dict[str, Any]]:
    """Process any supported file or ZIP archive (recursively)."""
    results: List[Dict[str, Any]] = []
    ext = path.suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"Unsupported file extension: {ext}")

    if ext == ".zip":
        with tempfile.TemporaryDirectory() as tmp:
            extracted = safe_extract_zip(path, Path(tmp))
            # Process geospatial shapefiles (.shp) and other files
            for item in extracted:
                if item.suffix.lower() in (".csv", ".xls", ".xlsx"):
                    results.append(ingest_tabular_file(item, db))
                elif item.suffix.lower() in (".geojson", ".json", ".kml", ".shp", ".gpkg"):
                    results.append(ingest_geospatial_file(item, db))
    elif ext in (".csv", ".xls", ".xlsx"):
        results.append(ingest_tabular_file(path, db))
    elif ext in (".geojson", ".json", ".kml", ".shp", ".gpkg"):
        results.append(ingest_geospatial_file(path, db))

    return results

