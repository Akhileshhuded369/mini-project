import json
import shutil
import tempfile
import zipfile
from pathlib import Path
from typing import Dict, Any, List, Optional
import pandas as pd
import geopandas as gpd
import pyogrio
from shapely.geometry import shape, Point
from sqlalchemy.orm import Session

from ..models import (
    StateBoundary,
    District,
    Taluk,
    Village,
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
    with zipfile.ZipFile(zip_path, "r") as zf:
        for member in zf.infolist():
            if member.is_dir():
                continue
            dest = (target_dir / member.filename).resolve()
            if not str(dest).startswith(str(target_resolved)):
                raise ValueError(f"Unsafe ZIP path detected: {member.filename}")
            dest.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(member) as src, open(dest, "wb") as dst:
                shutil.copyfileobj(src, dst)
            extracted.append(dest)
    return extracted


def _find_col(cols: List[str], candidates: List[str]) -> Optional[str]:
    lower_map = {str(c).lower().strip(): c for c in cols}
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


def _simplify_geojson(geom, tolerance: float = 0.004) -> str:
    try:
        simp = geom.simplify(tolerance, preserve_topology=True)
        return json.dumps(simp.__geo_interface__)
    except Exception:
        return json.dumps(geom.__geo_interface__)


def _ingest_gdf_layer(gdf: gpd.GeoDataFrame, source_label: str, layer_hint: str, db: Session) -> Dict[str, Any]:
    if gdf.empty:
        return {"imported_states": 0, "imported_districts": 0, "imported_taluks": 0, "imported_villages": 0, "imported_stations": 0}

    if gdf.crs is not None and gdf.crs.to_epsg() != 4326:
        gdf = gdf.to_crs(epsg=4326)
    elif gdf.crs is None:
        gdf = gdf.set_crs(epsg=4326)

    cols = list(gdf.columns)
    state_col = _find_col(cols, ["state", "stname", "state_name", "name_1"])
    dist_col = _find_col(cols, ["district", "dist_name", "dtname", "district_name", "name_2", "dist"])
    dist_code_col = _find_col(cols, ["district_code", "dtcode", "dist_code", "lgd_dist", "dt_cen_cd", "censuscode_dist"])
    taluk_col = _find_col(cols, ["taluk", "taluka", "tehsil", "subdist", "taluk_name", "sdtname", "name_3", "block"])
    taluk_code_col = _find_col(cols, ["taluk_code", "sdtcode", "thcode", "lgd_subdist", "subdist_code"])
    village_col = _find_col(cols, ["village", "vilname", "village_name", "vil_name", "name_4"])
    village_code_col = _find_col(cols, ["village_code", "vilcode", "lgd_vil", "v_code"])
    name_col = _find_col(cols, ["name", "station_name", "well_name"])

    hint = layer_hint.lower()
    imported_states = 0
    imported_districts = 0
    imported_taluks = 0
    imported_villages = 0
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
            code = f"GIS-{abs(hash((s_name, round(lat, 4), round(lon, 4)))) % 1000000}"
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
                        source=source_label,
                    )
                )
                imported_stations += 1
            continue

        if "Polygon" not in geom_type:
            continue

        centroid = geom.centroid
        geojson_str = json.dumps(geom.__geo_interface__)
        simp_str = _simplify_geojson(geom)

        s_name = str(row[state_col]).strip() if state_col and pd.notna(row[state_col]) else None
        d_name = standardize_district(row[dist_col]) if dist_col and pd.notna(row[dist_col]) else None
        d_code = str(row[dist_code_col]).strip() if dist_code_col and pd.notna(row[dist_code_col]) else None
        t_name = standardize_taluk(row[taluk_col]) if taluk_col and pd.notna(row[taluk_col]) else None
        t_code = str(row[taluk_code_col]).strip() if taluk_code_col and pd.notna(row[taluk_code_col]) else None
        v_name = str(row[village_col]).strip() if village_col and pd.notna(row[village_col]) else None
        v_code = str(row[village_code_col]).strip() if village_code_col and pd.notna(row[village_code_col]) else None

        if "state" in hint and not d_name and not t_name and not v_name:
            st_label = s_name or (str(row[name_col]).strip() if name_col and pd.notna(row[name_col]) else "Karnataka")
            existing_s = db.query(StateBoundary).filter_by(name=st_label).first()
            if existing_s:
                existing_s.geom_geojson = geojson_str
                existing_s.source = source_label
            else:
                db.add(StateBoundary(name=st_label, geom_geojson=geojson_str, source=source_label))
            imported_states += 1
            continue

        if ("village" in hint or v_name) and v_name:
            d_name = d_name or "Unknown"
            t_name = t_name or "Unknown"
            dist_obj = db.query(District).filter_by(name=d_name).first()
            taluk_obj = db.query(Taluk).filter_by(name=t_name, district_name=d_name).first()
            existing_v = db.query(Village).filter_by(name=v_name, taluk_name=t_name, district_name=d_name).first()
            if existing_v:
                existing_v.geom_geojson = simp_str
                existing_v.village_code = v_code or existing_v.village_code
                existing_v.centroid_lat = float(centroid.y)
                existing_v.centroid_lon = float(centroid.x)
            else:
                db.add(
                    Village(
                        name=v_name,
                        village_code=v_code,
                        taluk_id=taluk_obj.id if taluk_obj else None,
                        taluk_code=t_code,
                        taluk_name=t_name,
                        district_id=dist_obj.id if dist_obj else None,
                        district_code=d_code,
                        district_name=d_name,
                        centroid_lat=float(centroid.y),
                        centroid_lon=float(centroid.x),
                        geom_geojson=simp_str,
                        source=source_label,
                    )
                )
            imported_villages += 1
            continue

        if not d_name and not t_name and name_col and pd.notna(row[name_col]):
            if "taluk" in hint:
                t_name = standardize_taluk(row[name_col])
            else:
                d_name = standardize_district(row[name_col])

        if d_name and not t_name:
            existing = db.query(District).filter_by(name=d_name).first()
            if existing:
                existing.geom_geojson = geojson_str
                existing.geom_geojson_simplified = simp_str
                existing.district_code = d_code or existing.district_code
                existing.centroid_lat = float(centroid.y)
                existing.centroid_lon = float(centroid.x)
                existing.source = source_label
            else:
                db.add(
                    District(
                        name=d_name,
                        district_code=d_code,
                        centroid_lat=float(centroid.y),
                        centroid_lon=float(centroid.x),
                        geom_geojson=geojson_str,
                        geom_geojson_simplified=simp_str,
                        source=source_label,
                    )
                )
            imported_districts += 1

        elif t_name:
            d_name = d_name or "Unknown"
            dist_obj = db.query(District).filter_by(name=d_name).first()
            if not dist_obj and d_name != "Unknown":
                dist_obj = District(name=d_name, district_code=d_code, source=source_label)
                db.add(dist_obj)
                db.flush()
            existing_t = db.query(Taluk).filter_by(name=t_name, district_name=d_name).first()
            if existing_t:
                existing_t.geom_geojson = geojson_str
                existing_t.geom_geojson_simplified = simp_str
                existing_t.taluk_code = t_code or existing_t.taluk_code
                existing_t.district_code = d_code or existing_t.district_code
                existing_t.district_id = dist_obj.id if dist_obj else existing_t.district_id
                existing_t.centroid_lat = float(centroid.y)
                existing_t.centroid_lon = float(centroid.x)
                existing_t.source = source_label
            else:
                db.add(
                    Taluk(
                        name=t_name,
                        taluk_code=t_code,
                        district_id=dist_obj.id if dist_obj else None,
                        district_code=d_code,
                        district_name=d_name,
                        centroid_lat=float(centroid.y),
                        centroid_lon=float(centroid.x),
                        geom_geojson=geojson_str,
                        geom_geojson_simplified=simp_str,
                        source=source_label,
                    )
                )
            imported_taluks += 1

    db.commit()
    return {
        "imported_states": imported_states,
        "imported_districts": imported_districts,
        "imported_taluks": imported_taluks,
        "imported_villages": imported_villages,
        "imported_stations": imported_stations,
    }


def ingest_geospatial_file(file_path: Path, db: Session) -> Dict[str, Any]:
    """Ingest GeoJSON, Shapefile, KML, or multi-layer GeoPackage into State/District/Taluk/Village."""
    ext = file_path.suffix.lower()
    totals = {
        "file": file_path.name,
        "status": "imported",
        "imported_states": 0,
        "imported_districts": 0,
        "imported_taluks": 0,
        "imported_villages": 0,
        "imported_stations": 0,
        "layers_inspected": [],
    }

    if ext == ".gpkg":
        layers = pyogrio.list_layers(file_path)
        for layer_name, _ in layers:
            totals["layers_inspected"].append(layer_name)
            gdf = gpd.read_file(file_path, layer=layer_name)
            res = _ingest_gdf_layer(gdf, f"{file_path.name}:{layer_name}", f"{file_path.stem}_{layer_name}", db)
            for k in ("imported_states", "imported_districts", "imported_taluks", "imported_villages", "imported_stations"):
                totals[k] += res[k]
    else:
        gdf = gpd.read_file(file_path)
        res = _ingest_gdf_layer(gdf, file_path.name, file_path.stem, db)
        for k in ("imported_states", "imported_districts", "imported_taluks", "imported_villages", "imported_stations"):
            totals[k] += res[k]

    db.add(
        AppLog(
            level="INFO",
            module="ingestion",
            message=f"GIS import {file_path.name}: states={totals['imported_states']}, dist={totals['imported_districts']}, taluk={totals['imported_taluks']}, village={totals['imported_villages']}",
        )
    )
    db.commit()
    return totals


def _spatial_lookup_cache(db: Session):
    taluks = [(t.name, t.district_name, shape(json.loads(t.geom_geojson_simplified or t.geom_geojson))) for t in db.query(Taluk).all() if (t.geom_geojson_simplified or t.geom_geojson)]
    districts = [(d.name, shape(json.loads(d.geom_geojson_simplified or d.geom_geojson))) for d in db.query(District).all() if (d.geom_geojson_simplified or d.geom_geojson)]
    return taluks, districts


def ingest_tabular_file(file_path: Path, db: Session, chunksize: int = 5000) -> Dict[str, Any]:
    """Chunk-based CSV / Excel ingestion with telemetry sign-convention check & batch DB insertion."""
    ext = file_path.suffix.lower()
    if ext == ".csv":
        chunks = pd.read_csv(file_path, chunksize=chunksize, low_memory=False)
    elif ext in (".xls", ".xlsx"):
        chunks = [pd.read_excel(file_path)]
    else:
        raise ValueError(f"Unsupported tabular format: {ext}")

    total_rows = 0
    duplicate_rows = 0
    missing_values_count = 0
    invalid_coords_count = 0
    unmatched_geo_count = 0
    imported_obs = 0
    imported_wq = 0
    outliers_flagged = 0
    sign_convention = "positive_depth_m_bgl"
    detected_cols: List[str] = []

    seen_stations = {r[0] for r in db.query(MonitoringStation.station_code).all()}
    taluk_polys, dist_polys = _spatial_lookup_cache(db)
    is_telemetry = "tel" in file_path.name.lower() or "6_hourly" in file_path.name.lower()

    for chunk_idx, df in enumerate(chunks):
        if df.empty:
            continue
        if chunk_idx == 0:
            detected_cols = list(df.columns)

        total_rows += len(df)
        before_dedup = len(df)
        df = df.drop_duplicates()
        duplicate_rows += before_dedup - len(df)
        missing_values_count += int(df.isna().sum().sum())

        cols = list(df.columns)
        dist_col = _find_col(cols, ["district", "district_name", "dist_name", "dist"])
        taluk_col = _find_col(cols, ["taluk", "taluka", "taluk_name", "block", "tehsil"])
        station_col = _find_col(cols, ["station_name", "station", "well_name", "site_name", "location"])
        code_col = _find_col(cols, ["station_code", "well_id", "wl_code", "site_id", "code"])
        lat_col = _find_col(cols, ["latitude", "lat", "y"])
        lon_col = _find_col(cols, ["longitude", "lon", "long", "lng", "x"])
        depth_col = _find_col(cols, ["depth_to_water_m", "water_level", "wl", "depth", "mbgl", "gwl", "depth_m", "data_value"])
        date_col = _find_col(cols, ["observation_date", "date", "sample_date", "obs_date", "data_time", "timestamp"])
        year_col = _find_col(cols, ["year", "yr"])
        month_col = _find_col(cols, ["month", "mon"])
        season_col = _find_col(cols, ["season"])
        rain_col = _find_col(cols, ["rainfall_mm", "rainfall", "rain"])

        ph_col = _find_col(cols, ["ph"])
        ec_col = _find_col(cols, ["ec", "electrical_conductivity", "conductivity"])
        tds_col = _find_col(cols, ["tds", "total_dissolved_solids"])
        no3_col = _find_col(cols, ["nitrate", "no3"])
        cl_col = _find_col(cols, ["chloride", "cl"])
        ca_col = _find_col(cols, ["calcium", "ca"])
        mg_col = _find_col(cols, ["magnesium", "mg"])
        f_col = _find_col(cols, ["fluoride", "f"])

        # Verify telemetry sign convention on first chunk
        if chunk_idx == 0 and depth_col:
            numeric_depths = pd.to_numeric(df[depth_col], errors="coerce").dropna()
            if len(numeric_depths) > 0 and (numeric_depths < 0).mean() > 0.5:
                sign_convention = "negative_below_ground_converted_to_positive_m_bgl"

        obs_batch: List[GroundwaterObservation] = []
        wq_batch: List[WaterQualityRecord] = []
        station_batch: List[MonitoringStation] = []

        for _, row in df.iterrows():
            d_name = standardize_district(row[dist_col]) if dist_col and pd.notna(row[dist_col]) else None
            t_name = standardize_taluk(row[taluk_col]) if taluk_col and pd.notna(row[taluk_col]) else None

            lat = pd.to_numeric(row[lat_col], errors="coerce") if lat_col else None
            lon = pd.to_numeric(row[lon_col], errors="coerce") if lon_col else None
            lat_val = float(lat) if lat is not None and pd.notna(lat) else None
            lon_val = float(lon) if lon is not None and pd.notna(lon) else None

            if (lat_val is not None or lon_val is not None) and not is_valid_karnataka_coord(lat_val, lon_val):
                invalid_coords_count += 1
                lat_val, lon_val = None, None

            # Spatial join fallback for missing district/taluk
            if (not d_name or not t_name) and lat_val is not None and lon_val is not None and (taluk_polys or dist_polys):
                pt = Point(lon_val, lat_val)
                if not t_name:
                    for tn, dn, poly in taluk_polys:
                        if poly.contains(pt):
                            t_name = tn
                            d_name = d_name or dn
                            break
                if not d_name:
                    for dn, poly in dist_polys:
                        if poly.contains(pt):
                            d_name = dn
                            break

            if not d_name and not t_name:
                unmatched_geo_count += 1

            s_name = str(row[station_col]).strip() if station_col and pd.notna(row[station_col]) else None
            s_code = str(row[code_col]).strip() if code_col and pd.notna(row[code_col]) else None
            if not s_code and s_name:
                s_code = f"STN-{abs(hash((s_name, d_name, t_name))) % 1000000}"

            if s_code and lat_val is not None and lon_val is not None and s_code not in seen_stations:
                seen_stations.add(s_code)
                station_batch.append(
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

            if depth_col and pd.notna(row[depth_col]):
                depth_num = pd.to_numeric(row[depth_col], errors="coerce")
                if pd.notna(depth_num):
                    val = float(depth_num)
                    if sign_convention.startswith("negative") and val < 0:
                        val = abs(val)
                    is_out = val < 0 or val > 300
                    if is_out:
                        outliers_flagged += 1
                    if 0 <= val <= 500:
                        rain_num = pd.to_numeric(row[rain_col], errors="coerce") if rain_col else None
                        obs_batch.append(
                            GroundwaterObservation(
                                station_code=s_code,
                                station_name=s_name,
                                district_name=d_name,
                                taluk_name=t_name,
                                observation_date=obs_date_str,
                                year=year_val,
                                month=month_val,
                                season=season_val,
                                depth_to_water_m=val,
                                unit="m bgl",
                                latitude=lat_val,
                                longitude=lon_val,
                                rainfall_mm=float(rain_num) if rain_num is not None and pd.notna(rain_num) else None,
                                data_type="telemetry_6h" if is_telemetry else "manual_gwl",
                                is_outlier=is_out,
                                source_file=file_path.name,
                            )
                        )
                        imported_obs += 1

            chem_cols = [ph_col, ec_col, tds_col, no3_col, cl_col, ca_col, mg_col, f_col]
            if any(c is not None and pd.notna(row[c]) for c in chem_cols):
                def _num(c):
                    if c is None or pd.isna(row[c]):
                        return None
                    v = pd.to_numeric(row[c], errors="coerce")
                    return float(v) if pd.notna(v) else None

                wq_batch.append(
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

        if station_batch:
            db.bulk_save_objects(station_batch)
        if obs_batch:
            db.bulk_save_objects(obs_batch)
        if wq_batch:
            db.bulk_save_objects(wq_batch)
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
        "outliers_flagged": outliers_flagged,
        "sign_convention": sign_convention,
        "detected_columns": detected_cols,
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
            message=f"Imported {file_path.name}: obs={imported_obs}, wq={imported_wq}, sign={sign_convention}",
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
