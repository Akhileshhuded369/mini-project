import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")

DATASETS_DIR = BASE_DIR / "datasets"
GEODATA_DIR = BASE_DIR / "geodata"
MODELS_DIR = BASE_DIR / "models"
DATABASE_DIR = BASE_DIR / "database"
REPORTS_DIR = BASE_DIR / "reports"

for d in (DATASETS_DIR, GEODATA_DIR, MODELS_DIR, DATABASE_DIR, REPORTS_DIR):
    d.mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"sqlite:///{(DATABASE_DIR / 'aquapredict.db').as_posix()}",
)

SECRET_KEY = os.getenv("SECRET_KEY", "aquapredict-dev-secret-change-in-production")
APP_ENV = os.getenv("APP_ENV", "development").lower()
if APP_ENV == "production" and SECRET_KEY in ("", "aquapredict-dev-secret-change-in-production", "change-this-to-a-secure-random-string"):
    raise RuntimeError("Set a strong SECRET_KEY for production")

CORS_ORIGINS = [origin.strip() for origin in os.getenv(
    "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
).split(",") if origin.strip()]
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(100 * 1024 * 1024)))
if MAX_UPLOAD_BYTES <= 0:
    raise RuntimeError("MAX_UPLOAD_BYTES must be positive")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))

EXTERNAL_LLM_API_KEY = os.getenv("EXTERNAL_LLM_API_KEY", "")
EXTERNAL_LLM_MODEL = os.getenv("EXTERNAL_LLM_MODEL", "")
EXTERNAL_LLM_BASE_URL = os.getenv("EXTERNAL_LLM_BASE_URL", "")

