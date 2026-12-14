import json
from pathlib import Path
from typing import Dict, Any, List, Optional
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBRegressor
from lightgbm import LGBMRegressor
from sqlalchemy.orm import Session

from ..config import MODELS_DIR
from ..models import GroundwaterObservation, MLModelRun, AppLog

MODEL_FILE = MODELS_DIR / "best_groundwater_model.joblib"
META_FILE = MODELS_DIR / "model_metadata.json"

MIN_TRAINING_ROWS = 20


def train_and_evaluate_models(db: Session) -> Dict[str, Any]:
    """Train and evaluate RF, XGBoost, LightGBM & Seasonal Baseline with chronological & geographic holdout."""
    rows = db.query(GroundwaterObservation).filter(GroundwaterObservation.is_outlier == False).all()  # noqa: E712
    if len(rows) < MIN_TRAINING_ROWS:
        return {
            "status": "insufficient_data",
            "message": "Insufficient data for reliable groundwater prediction.",
            "available_rows": len(rows),
            "required_rows": MIN_TRAINING_ROWS,
        }

    records = []
    for r in rows:
        if r.depth_to_water_m is None:
            continue
        records.append(
            {
                "district_name": r.district_name or "Unknown",
                "taluk_name": r.taluk_name or "Unknown",
                "season": r.season or "Unknown",
                "year": r.year if r.year is not None else 2020,
                "month": r.month if r.month is not None else 6,
                "latitude": r.latitude,
                "longitude": r.longitude,
                "rainfall_mm": r.rainfall_mm,
                "depth_to_water_m": float(r.depth_to_water_m),
            }
        )

    df = pd.DataFrame(records)
    if len(df) < MIN_TRAINING_ROWS:
        return {
            "status": "insufficient_data",
            "message": "Insufficient data for reliable groundwater prediction.",
            "available_rows": len(df),
            "required_rows": MIN_TRAINING_ROWS,
        }

    df = df.sort_values(by=["year", "month"]).reset_index(drop=True)
    df["lag_depth_m"] = df.groupby(["district_name", "taluk_name"])["depth_to_water_m"].shift(1)

    split_idx = int(len(df) * 0.8)
    if split_idx < 10 or (len(df) - split_idx) < 4:
        split_idx = max(10, len(df) - 4)

    train_df = df.iloc[:split_idx].copy()
    test_df = df.iloc[split_idx:].copy()

    feature_cols = [
        "district_name",
        "taluk_name",
        "season",
        "year",
        "month",
        "latitude",
        "longitude",
        "rainfall_mm",
        "lag_depth_m",
    ]
    cat_cols = ["district_name", "taluk_name", "season"]
    num_cols = ["year", "month", "latitude", "longitude", "rainfall_mm", "lag_depth_m"]

    X_train = train_df[feature_cols]
    y_train = train_df["depth_to_water_m"].values
    X_test = test_df[feature_cols]
    y_test = test_df["depth_to_water_m"].values

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "num",
                Pipeline([("imputer", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]),
                num_cols,
            ),
            (
                "cat",
                Pipeline([("imputer", SimpleImputer(strategy="most_frequent")), ("ohe", OneHotEncoder(handle_unknown="ignore"))]),
                cat_cols,
            ),
        ]
    )

    candidates = {
        "Random Forest Regressor": RandomForestRegressor(n_estimators=120, random_state=42, n_jobs=-1),
        "XGBoost Regressor": XGBRegressor(
            n_estimators=120, max_depth=5, learning_rate=0.08, random_state=42, n_jobs=-1, verbosity=0
        ),
        "LightGBM Regressor": LGBMRegressor(
            n_estimators=120, learning_rate=0.08, random_state=42, n_jobs=-1, verbose=-1
        ),
    }

    # Seasonal Baseline
    season_means = train_df.groupby("season")["depth_to_water_m"].mean().to_dict()
    global_mean = float(np.mean(y_train))
    baseline_preds = np.array([season_means.get(s, global_mean) for s in test_df["season"]])
    baseline_mae = float(mean_absolute_error(y_test, baseline_preds))
    baseline_rmse = float(np.sqrt(mean_squared_error(y_test, baseline_preds)))
    baseline_r2 = float(r2_score(y_test, baseline_preds)) if len(np.unique(y_test)) > 1 else 0.0

    results: List[Dict[str, Any]] = [
        {
            "model_name": "Historical Seasonal Baseline",
            "mae": round(baseline_mae, 4),
            "rmse": round(baseline_rmse, 4),
            "r2_score": round(baseline_r2, 4),
            "is_best": False,
        }
    ]

    best_name = None
    best_rmse = float("inf")
    best_pipeline = None
    best_residuals_std = baseline_rmse

    for name, estimator in candidates.items():
        pipe = Pipeline([("prep", preprocessor), ("model", estimator)])
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
        mae = float(mean_absolute_error(y_test, preds))
        rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
        r2 = float(r2_score(y_test, preds)) if len(np.unique(y_test)) > 1 else 0.0

        results.append(
            {
                "model_name": name,
                "mae": round(mae, 4),
                "rmse": round(rmse, 4),
                "r2_score": round(r2, 4),
                "is_best": False,
            }
        )

        if rmse < best_rmse:
            best_rmse = rmse
            best_name = name
            best_pipeline = pipe
            best_residuals_std = float(np.std(y_test - preds))

    # Optional Geographic Holdout check (when >= 2 districts exist)
    geo_holdout = None
    unique_dists = df["district_name"].unique()
    if len(unique_dists) >= 2 and best_pipeline is not None:
        holdout_dist = unique_dists[-1]
        g_train = df[df["district_name"] != holdout_dist]
        g_test = df[df["district_name"] == holdout_dist]
        if len(g_train) >= 10 and len(g_test) >= 2:
            g_pipe = Pipeline([("prep", preprocessor), ("model", candidates[best_name])])
            g_pipe.fit(g_train[feature_cols], g_train["depth_to_water_m"].values)
            g_preds = g_pipe.predict(g_test[feature_cols])
            geo_holdout = {
                "holdout_district": holdout_dist,
                "test_rows": len(g_test),
                "mae": round(float(mean_absolute_error(g_test["depth_to_water_m"].values, g_preds)), 4),
                "rmse": round(float(np.sqrt(mean_squared_error(g_test["depth_to_water_m"].values, g_preds))), 4),
            }

    for r in results:
        if r["model_name"] == best_name:
            r["is_best"] = True

    if best_pipeline is not None:
        joblib.dump(best_pipeline, MODEL_FILE)
        meta = {
            "best_model": best_name,
            "mae": next(r["mae"] for r in results if r["is_best"]),
            "rmse": next(r["rmse"] for r in results if r["is_best"]),
            "r2_score": next(r["r2_score"] for r in results if r["is_best"]),
            "uncertainty_std_m": round(best_residuals_std, 3),
            "train_rows": len(train_df),
            "test_rows": len(test_df),
            "geographic_holdout": geo_holdout,
            "features": feature_cols,
            "all_models": results,
        }
        META_FILE.write_text(json.dumps(meta, indent=2), encoding="utf-8")

        db.query(MLModelRun).update({MLModelRun.is_best: False})
        for r in results:
            db.add(
                MLModelRun(
                    model_name=r["model_name"],
                    is_best=r["is_best"],
                    mae=r["mae"],
                    rmse=r["rmse"],
                    r2_score=r["r2_score"],
                    train_rows=len(train_df),
                    test_rows=len(test_df),
                    feature_list_json=json.dumps(feature_cols),
                    model_path=str(MODEL_FILE) if r["is_best"] else None,
                )
            )
        db.add(
            AppLog(
                level="INFO",
                module="ml_engine",
                message=f"Trained RF/XGB/LGBM/Baseline on {len(df)} rows. Best={best_name} (RMSE={best_rmse:.3f}m)",
            )
        )
        db.commit()
        return {"status": "trained", **meta}

    return {"status": "failed", "message": "Model training failed."}


def predict_groundwater_depth(
    district_name: Optional[str],
    taluk_name: Optional[str],
    season: str,
    year: int,
    month: int,
    latitude: Optional[float],
    longitude: Optional[float],
    rainfall_mm: Optional[float] = None,
    lag_depth_m: Optional[float] = None,
) -> Dict[str, Any]:
    """Run serialized ML model if available, returning prediction and uncertainty."""
    if not MODEL_FILE.exists() or not META_FILE.exists():
        return {
            "available": False,
            "message": "Insufficient data for reliable groundwater prediction.",
        }

    pipe = joblib.load(MODEL_FILE)
    meta = json.loads(META_FILE.read_text(encoding="utf-8"))

    X = pd.DataFrame(
        [
            {
                "district_name": district_name or "Unknown",
                "taluk_name": taluk_name or "Unknown",
                "season": season or "Monsoon",
                "year": year,
                "month": month,
                "latitude": latitude,
                "longitude": longitude,
                "rainfall_mm": rainfall_mm,
                "lag_depth_m": lag_depth_m,
            }
        ]
    )

    pred = float(pipe.predict(X)[0])
    unc = float(meta.get("uncertainty_std_m", 1.5))

    return {
        "available": True,
        "predicted_depth_m": round(max(0.0, pred), 2),
        "unit": "m bgl",
        "uncertainty_m": round(unc, 2),
        "confidence_interval_m": [round(max(0.0, pred - 1.96 * unc), 2), round(pred + 1.96 * unc, 2)],
        "model_name": meta.get("best_model"),
        "model_rmse_m": meta.get("rmse"),
        "model_r2": meta.get("r2_score"),
    }
