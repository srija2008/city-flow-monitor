"""
prediction.py — reusable prediction helpers (imported by predict.py).

It loads model.pkl produced by train_model.py and turns a target time into a
full prediction: vehicle count, average speed, congestion level, confidence
and the factors that influenced the result.

Nothing here invents numbers: the two numeric outputs come from the trained
regression models, and the congestion label is DERIVED from them.
"""

import os
import pickle
from datetime import datetime

import pandas as pd

from train_model import HOUR_FACTOR, congestion_level

MODEL = os.path.join(os.path.dirname(__file__), "model.pkl")
FEATURES = ["hour_factor", "hour_factor_sq", "prev_vehicles", "is_weekend"]


def load_models(path: str = MODEL) -> dict:
    with open(path, "rb") as f:
        return pickle.load(f)


def feature_frame(target: datetime, prev_vehicles: float) -> pd.DataFrame:
    hf = HOUR_FACTOR[target.hour]
    return pd.DataFrame(
        [[hf, hf ** 2, prev_vehicles, 1 if target.weekday() >= 5 else 0]],
        columns=FEATURES,
    )


def predict_road(road: str, model: dict, target: datetime) -> dict:
    X = feature_frame(target, model["last_vehicles"])

    vehicles = max(10, int(round(float(model["volume"].predict(X)[0]))))
    speed = max(6.0, round(float(model["speed"].predict(X)[0]), 1))
    level = congestion_level(vehicles, speed)
    confidence = round(min(97.0, max(45.0, model["r2_volume"] * 100)), 1)

    factors = []
    hf = HOUR_FACTOR[target.hour]
    if hf >= 0.9:
        factors.append("peak-hour demand window")
    elif hf >= 0.6:
        factors.append("moderate hourly demand")
    else:
        factors.append("off-peak hourly demand")

    delta = vehicles - model["last_vehicles"]
    factors.append(f"{delta:+.0f} vehicles vs last stored reading")
    if speed < 22:
        factors.append("low predicted average speed")
    if target.weekday() >= 5:
        factors.append("weekend demand reduction")

    return {
        "road_name": road,
        "prediction_time": target.strftime("%Y-%m-%d %H:%M:%S"),
        "predicted_vehicle_count": vehicles,
        "predicted_speed": speed,
        "congestion_level": level,
        "confidence": confidence,
        "factors": factors,
    }


def predict_all(target: datetime, models: dict | None = None) -> list[dict]:
    models = models or load_models()
    rows = [predict_road(road, m, target) for road, m in models.items()]
    return sorted(rows, key=lambda r: r["predicted_vehicle_count"], reverse=True)


def hotspots(target: datetime, models: dict | None = None, top: int = 3) -> list[dict]:
    """Roads most likely to become traffic hotspots at the target time."""
    rows = [r for r in predict_all(target, models) if r["congestion_level"] != "LOW"]
    return rows[:top]
