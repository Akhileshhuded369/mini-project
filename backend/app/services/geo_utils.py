import json
import math
from typing import Optional, Tuple, Dict, Any
from shapely.geometry import shape, Point

# Documented administrative name standardization for Karnataka (31 districts + common historical spellings)
DISTRICT_ALIAS_MAP: Dict[str, str] = {
    "bagalkot": "Bagalkote",
    "bagalkote": "Bagalkote",
    "ballari": "Ballari",
    "bellary": "Ballari",
    "belagavi": "Belagavi",
    "belgaum": "Belagavi",
    "bengaluru": "Bengaluru Urban",
    "bengaluru urban": "Bengaluru Urban",
    "bangalore": "Bengaluru Urban",
    "bangalore urban": "Bengaluru Urban",
    "bengaluru rural": "Bengaluru Rural",
    "bangalore rural": "Bengaluru Rural",
    "bidar": "Bidar",
    "chamarajanagar": "Chamarajanagara",
    "chamarajanagara": "Chamarajanagara",
    "chamrajnagar": "Chamarajanagara",
    "chikkaballapur": "Chikkaballapura",
    "chikkaballapura": "Chikkaballapura",
    "chikballapur": "Chikkaballapura",
    "chikkamagaluru": "Chikkamagaluru",
    "chikmagalur": "Chikkamagaluru",
    "chitradurga": "Chitradurga",
    "dakshina kannada": "Dakshina Kannada",
    "davanagere": "Davanagere",
    "davangere": "Davanagere",
    "dharwad": "Dharwad",
    "gadag": "Gadag",
    "hassan": "Hassan",
    "haveri": "Haveri",
    "kalaburagi": "Kalaburagi",
    "gulbarga": "Kalaburagi",
    "kodagu": "Kodagu",
    "kolar": "Kolar",
    "koppal": "Koppal",
    "mandya": "Mandya",
    "mysuru": "Mysuru",
    "mysore": "Mysuru",
    "raichur": "Raichur",
    "ramanagara": "Ramanagara",
    "ramanagaram": "Ramanagara",
    "shivamogga": "Shivamogga",
    "shimoga": "Shivamogga",
    "tumakuru": "Tumakuru",
    "tumkur": "Tumakuru",
    "udupi": "Udupi",
    "uttara kannada": "Uttara Kannada",
    "vijayanagara": "Vijayanagara",
    "vijayanagar": "Vijayanagara",
    "vijayapura": "Vijayapura",
    "bijapur": "Vijayapura",
    "yadgir": "Yadgir",
    "yadagiri": "Yadgir",
}

TALUK_ALIAS_MAP: Dict[str, str] = {
    "hospet": "Hosapete",
    "hosapete": "Hosapete",
    "davangere": "Davanagere",
    "davanagere": "Davanagere",
    "hubli": "Hubballi",
    "hubballi": "Hubballi",
    "belgaum": "Belagavi",
    "bellary": "Ballari",
    "gulbarga": "Kalaburagi",
    "bijapur": "Vijayapura",
    "mysore": "Mysuru",
    "shimoga": "Shivamogga",
    "tumkur": "Tumakuru",
    "mangalore": "Mangaluru",
    "chickmagalur": "Chikkamagaluru",
}

KARNATAKA_31_DISTRICTS = sorted(set(DISTRICT_ALIAS_MAP.values()))


def standardize_district(name: Optional[str]) -> Optional[str]:
    if not name or not str(name).strip():
        return None
    cleaned = " ".join(str(name).strip().split())
    return DISTRICT_ALIAS_MAP.get(cleaned.lower(), cleaned.title())


def standardize_taluk(name: Optional[str]) -> Optional[str]:
    if not name or not str(name).strip():
        return None
    cleaned = " ".join(str(name).strip().split())
    return TALUK_ALIAS_MAP.get(cleaned.lower(), cleaned.title())


def is_valid_karnataka_coord(lat: Optional[float], lon: Optional[float]) -> bool:
    if lat is None or lon is None:
        return False
    try:
        la = float(lat)
        lo = float(lon)
        if math.isnan(la) or math.isnan(lo):
            return False
        # Karnataka approximate bounding box with small buffer
        return 11.4 <= la <= 18.8 and 73.8 <= lo <= 78.8
    except (TypeError, ValueError):
        return False


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def point_in_geojson(lat: float, lon: float, geom_geojson_str: Optional[str]) -> bool:
    if not geom_geojson_str:
        return False
    try:
        geom_dict: Dict[str, Any] = json.loads(geom_geojson_str)
        geom = shape(geom_dict)
        return geom.contains(Point(lon, lat)) or geom.touches(Point(lon, lat))
    except Exception:
        return False

