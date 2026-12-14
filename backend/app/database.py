from sqlalchemy import create_engine, text, inspect
from sqlalchemy.orm import sessionmaker, declarative_base
from .config import DATABASE_URL

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _safe_add_columns():
    """Migrate existing SQLite tables if new columns were added in v2.0."""
    insp = inspect(engine)
    migrations = {
        "districts": [
            ("district_code", "VARCHAR(64)"),
            ("geom_geojson_simplified", "TEXT"),
        ],
        "taluks": [
            ("taluk_code", "VARCHAR(64)"),
            ("district_code", "VARCHAR(64)"),
            ("geom_geojson_simplified", "TEXT"),
        ],
        "groundwater_observations": [
            ("data_type", "VARCHAR(48)"),
            ("is_outlier", "BOOLEAN DEFAULT 0"),
        ],
    }
    with engine.begin() as conn:
        for table, cols in migrations.items():
            if table in insp.get_table_names():
                existing = {c["name"] for c in insp.get_columns(table)}
                for col_name, col_type in cols:
                    if col_name not in existing:
                        conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_type}"))


def init_db():
    from . import models  # noqa: F401
    Base.metadata.create_all(bind=engine)
    _safe_add_columns()
