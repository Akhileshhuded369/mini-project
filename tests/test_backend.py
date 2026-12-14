import io
import json
import sys
import zipfile
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Add backend to sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.ingestion import safe_extract_zip  # noqa: E402

TEST_DB_PATH = Path(__file__).resolve().parent / "test_aquapredict.db"
TEST_ENGINE = create_engine(
    f"sqlite:///{TEST_DB_PATH.as_posix()}",
    connect_args={"check_same_thread": False},
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=TEST_ENGINE)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="module")
def client():
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()
    Base.metadata.create_all(bind=TEST_ENGINE)
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    TEST_ENGINE.dispose()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()


def test_health_and_districts(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    d = client.get("/api/geo/districts")
    assert d.status_code == 200
    assert d.json()["count"] == 31
    names = [x["name"] for x in d.json()["districts"]]
    assert "Vijayanagara" in names
    assert "Davanagere" in names


def test_zip_slip_prevention(tmp_path):
    bad_zip = tmp_path / "evil.zip"
    with zipfile.ZipFile(bad_zip, "w") as zf:
        zf.writestr("../../evil.txt", "bad")
    with pytest.raises(ValueError, match="Unsafe ZIP path"):
        safe_extract_zip(bad_zip, tmp_path / "out")


def test_auth_upload_ml_land_analysis_and_reports(client):
    # 1. Register first user (becomes admin)
    reg = client.post(
        "/api/auth/register",
        json={"name": "Test Admin", "email": "admin@example.com", "password": "password123"},
    )
    assert reg.status_code == 200
    token = reg.json()["access_token"]
    assert reg.json()["user"]["role"] == "admin"
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Verify /api/auth/me
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "admin@example.com"

    # 3. Upload GeoJSON boundary for Hosapete (Vijayanagara)
    geojson = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"district": "Vijayanagara", "taluk": "Hosapete"},
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [[[76.25, 15.15], [76.55, 15.15], [76.55, 15.40], [76.25, 15.40], [76.25, 15.15]]],
                },
            }
        ],
    }
    up_geo = client.post(
        "/api/admin/upload",
        headers=headers,
        files={"file": ("hosapete.geojson", io.BytesIO(json.dumps(geojson).encode()), "application/geo+json")},
    )
    assert up_geo.status_code == 200
    assert up_geo.json()["reports"][0]["imported_taluks"] == 1

    # 4. Point-in-polygon locate for Hosapete (15.2689, 76.3909)
    loc = client.get("/api/geo/locate?lat=15.2689&lon=76.3909")
    assert loc.status_code == 200
    assert loc.json()["district_name"] == "Vijayanagara"
    assert loc.json()["taluk_name"] == "Hosapete"

    # 5. Upload CSV with 24 groundwater + quality records across years
    csv_lines = ["district,taluk,station_name,latitude,longitude,year,month,depth_to_water_m,ph,tds,nitrate"]
    for i in range(24):
        yr = 2015 + (i // 3)
        mo = [4, 7, 11][i % 3]
        depth = 10.5 + (i % 5) * 0.8
        csv_lines.append(f"Vijayanagara,Hosapete,Hosapete-OBS-1,15.2689,76.3909,{yr},{mo},{depth},7.4,420,18")
    csv_bytes = "\n".join(csv_lines).encode("utf-8")

    up_csv = client.post(
        "/api/admin/upload",
        headers=headers,
        files={"file": ("karnataka_sample.csv", io.BytesIO(csv_bytes), "text/csv")},
    )
    assert up_csv.status_code == 200
    assert up_csv.json()["reports"][0]["imported_observations"] == 24

    # 6. Train ML models
    train_res = client.post("/api/ml/train")
    assert train_res.status_code == 200
    assert train_res.json()["status"] == "trained"
    assert "rmse" in train_res.json()

    # 7. Analyse My Land (Hosapete, Vijayanagara)
    land_payload = {
        "land_name": "Hosapete Farm",
        "latitude": 15.2689,
        "longitude": 76.3909,
        "purpose": "Agricultural",
    }
    analyse = client.post("/api/land/analyse", json=land_payload)
    assert analyse.status_code == 200
    data = analyse.json()
    assert data["district_name"] == "Vijayanagara"
    assert data["taluk_name"] == "Hosapete"
    assert data["data_coverage"]["observation_count"] == 24
    assert data["prediction"]["available"] is True
    assert len(data["nearest_stations"]) >= 1

    # 8. Invalid coordinates rejection
    bad_land = client.post("/api/land/analyse", json={"latitude": 45.0, "longitude": 10.0})
    assert bad_land.status_code == 400

    # 9. PDF & CSV report generation
    pdf = client.post("/api/land/report/pdf", json=land_payload)
    assert pdf.status_code == 200
    assert pdf.content[:4] == b"%PDF"

    csv_resp = client.post("/api/land/report/csv", json=land_payload)
    assert csv_resp.status_code == 200
    assert b"Hosapete Farm" in csv_resp.content

    # 10. Save & Delete Location
    save_r = client.post("/api/user/locations", headers=headers, json=land_payload)
    assert save_r.status_code == 200
    loc_id = save_r.json()["id"]

    list_r = client.get("/api/user/locations", headers=headers)
    assert len(list_r.json()["locations"]) == 1

    del_r = client.delete(f"/api/user/locations/{loc_id}", headers=headers)
    assert del_r.status_code == 200

    # 11. Water quality & Aqua Assistant
    wq = client.get("/api/groundwater/quality?district=Vijayanagara")
    assert wq.status_code == 200
    assert wq.json()["total_records"] == 24
    assert "fluoride" in wq.json()["missing_parameters"]

    ast = client.post("/api/assistant/query", json={"question": "What is the groundwater situation in Hosapete taluk?"})
    assert ast.status_code == 200
    assert "Hosapete" in ast.json()["answer"]


def test_hierarchy_davangere_mysuru_raichur_and_telemetry_sign(client):
    # Login as admin
    login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "password123"},
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # Upload negative-sign telemetry CSV for Davangere, Bengaluru Urban, Mysuru, Raichur
    rows = ["district,taluk,station_name,latitude,longitude,year,month,data_value"]
    samples = [
        ("Davangere", "Davanagere", 14.4644, 75.9218),
        ("Bengaluru Urban", "Bengaluru North", 13.0358, 77.5970),
        ("Mysuru", "Mysuru", 12.2958, 76.6394),
        ("Raichur", "Raichur", 16.2120, 77.3439),
    ]
    for d, t, la, lo in samples:
        for yr in (2023, 2024, 2025):
            rows.append(f"{d},{t},{t}-TEL,{la},{lo},{yr},5,-14.2")
    csv_bytes = "\n".join(rows).encode("utf-8")

    up = client.post(
        "/api/admin/upload",
        headers=headers,
        files={"file": ("gwl_tel_6_hourly_cgwb_ka_2023_2025.csv", io.BytesIO(csv_bytes), "text/csv")},
    )
    assert up.status_code == 200
    rep = up.json()["reports"][0]
    assert rep["sign_convention"] == "negative_below_ground_converted_to_positive_m_bgl"
    assert rep["imported_observations"] == 12

    for d, t, _, _ in samples:
        res = client.get(f"/api/geo/taluks?district={d}")
        assert res.status_code == 200
        taluk_names = [x["name"] for x in res.json()["taluks"]]
        assert t in taluk_names

    # Re-train RF/XGB/LGBM/Baseline and verify all 4 models run
    tr = client.post("/api/ml/train")
    assert tr.status_code == 200
    model_names = [m["model_name"] for m in tr.json()["all_models"]]
    assert "Random Forest Regressor" in model_names
    assert "XGBoost Regressor" in model_names
    assert "LightGBM Regressor" in model_names
    assert "Historical Seasonal Baseline" in model_names


