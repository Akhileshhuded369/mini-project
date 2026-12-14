# AquaPredict AI 2.0 — Project Status

Last Updated: 2026-12-14

## Completed Upgrades (v2.0 on `upgrade/aquapredict-2.0`)
- **Backup**: Preserved v1.0 on `backup/v1` and `main`.
- **Photorealistic PBR 3D Redesign**:
  - Updated palette (`#061827`, `#244B35`, `#168BC4`, `#F5F9FC`, `#806044`).
  - Procedural PBR texture generator (`pbrTextures.ts`), offline `<Environment>` HDRI lighting, ACES Filmic tone mapping, atmospheric exponential fog.
  - 6 interconnected scroll-controlled scenes: Karnataka from Above (displaced terrain + reflective reservoir), Journey Beneath the Earth (textured strata), Borewell Cross-Section, Rainfall & Recharge, AI & Geographical Intelligence, and Explore the Platform (5 navigation CTAs).
- **GIS Hierarchy & Multi-Layer Ingestion**:
  - Added `StateBoundary`, `Village`, and stable `district_code`/`taluk_code`/`village_code` identifiers + safe SQLite auto-migration.
  - Fixed `/api/geo/taluks` filtering by `district_id` / `district_code` / standardized `district_name` + added on-demand `/api/geo/villages` and simplified `/api/geo/boundaries`.
  - Upgraded `ingestion.py` with `pyogrio` multi-layer `.gpkg` support, chunked CSV (`chunksize=5000`), batch DB insertion, telemetry sign-convention verification, outlier flagging, spatial joins, and `scripts/import_local_data.py`.
- **ML Engine 2.0**: Added `XGBoost` and `LightGBM` alongside `Random Forest` and `Historical Seasonal Baseline` with chronological + geographic holdout evaluation.
- **GIS Map & Analyse My Land**: Cascading District → Taluk → Village dropdowns, OSM/Terrain/Satellite switcher, high-accuracy Geolocation with `accuracy_m` overlap warning, draggable marker, and Nominatim address search.

## Remaining Limitations
- The raw `.gpkg` (`State_Boundaries.gpkg`, `District_Boundaries.gpkg`, `Taluk_Boundaries.gpkg`, `Village_Boundaries.gpkg`) and CGWB `.csv`/`.xlsx` files were not present in the workspace; import them locally via `scripts/import_local_data.py` or `/admin`.
- Automated Chrome DevTools visual inspection was unavailable in this session (`chrome_devtools` MCP not connected).
