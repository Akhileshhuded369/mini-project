"""Local CLI importer for Karnataka GeoPackage boundaries and CGWB groundwater datasets.

Usage:
    cd backend
    .\.venv\Scripts\python.exe ..\scripts\import_local_data.py
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.config import DATASETS_DIR, GEODATA_DIR  # noqa: E402
from app.database import SessionLocal, init_db  # noqa: E402
from app.services.ingestion import ALLOWED_EXTENSIONS, process_uploaded_path  # noqa: E402


def main():
    init_db()
    db = SessionLocal()
    try:
        files = []
        for folder in (GEODATA_DIR, DATASETS_DIR):
            for p in sorted(folder.iterdir()):
                if p.is_file() and p.suffix.lower() in ALLOWED_EXTENSIONS:
                    files.append(p)

        if not files:
            print("No supported files found in geodata/ or datasets/.")
            return

        # Import boundaries first so spatial joins work for tabular files
        geo_first = sorted(files, key=lambda x: 0 if x.suffix.lower() in (".gpkg", ".geojson", ".shp", ".kml") else 1)
        for f in geo_first:
            print(f"Importing {f.name} ...")
            res = process_uploaded_path(f, db)
            print(" ->", res)
    finally:
        db.close()


if __name__ == "__main__":
    main()

