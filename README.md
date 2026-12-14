# AquaPredict AI

**Intelligent Groundwater Monitoring and Borewell Decision Support System Using Machine Learning**

AquaPredict AI is a full-stack 3D WebGL, GIS, and Machine Learning platform designed to help farmers, landowners, researchers, and agricultural communities understand groundwater conditions across Karnataka and make informed borewell planning decisions.

## Key Features

- **Cinematic 6-Scene 3D Scroll-Controlled Homepage** (Three.js + React Three Fiber + GSAP ScrollTrigger):
  1. Agricultural Landscape (fields, mountains, village houses, borewell & water tank, swaying crops, clouds).
  2. Journey Beneath the Earth (conceptual topsoil, weathered rock, fractured rock, aquifer, animated water table).
  3. Rainfall & Groundwater Recharge Simulation (interactive intensity, season, play/pause, reset, layer toggles).
  4. Karnataka Digital Twin (3D extruded state & monitoring nodes).
  5. AI & Data Pipeline Visualization.
  6. Flowing Water CTA.
- **Karnataka Interactive GIS & 3D Map**: MapLibre GL JS (OpenStreetMap) + 3D extruded district/taluk meshes, point-in-polygon GPS lookup, 31-district reference.
- **GPS-Based Analyse My Land & 3D Subsurface Model**: GPS validation, nearest monitoring stations, historical & seasonal analysis, ML depth prediction with uncertainty, water quality overview, transparent regional assessment, and interactive 3D subsurface model.
- **Real Data Ingestion Pipeline**: Supports `.csv`, `.xls`, `.xlsx`, `.zip` (with ZipSlip protection), `.geojson`, `.json`, `.kml`, `.shp`, `.gpkg` with WGS84 reprojection and Karnataka district/taluk standardization.
- **Chronological ML Prediction Engine**: Compares Historical Seasonal Baseline, Linear Regression, Random Forest, and Gradient Boosting using MAE, RMSE, and R² (`joblib` serialization).
- **Analytics Dashboard, Water Quality (BIS IS 10500:2012), Historical Explorer, Borewell Decision Support, Aqua Assistant, PDF/CSV Reports, Authentication & Admin Panel**.

## Windows Quick Start

1. Run `setup.bat` to create the Python virtual environment, install backend & frontend dependencies, and initialize the SQLite database.
2. Run `start.bat` to launch the FastAPI backend (`http://localhost:8000`) and React frontend (`http://localhost:5173`).
3. Run `stop.bat` to stop the development servers.

## Manual Setup

### Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### Frontend
```powershell
cd frontend
npm install
npm run dev -- --port 5173
```

## Importing Your Datasets & Geographical Boundaries

Place your Karnataka groundwater datasets (`.csv`, `.xlsx`, `.zip`) and geographical boundary files (`.geojson`, `.shp`, `.kml`, `.gpkg`, `.zip`) in `datasets/` or upload them directly via the **Admin Dashboard** (`/admin`) after registering the first user account (the first registered user automatically receives `admin` role).

