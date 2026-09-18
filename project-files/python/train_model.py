"""
train_model.py — trains the congestion prediction model.

Input : ../data/traffic_data.csv  (exported by the Java app, option 8)
Output: model.pkl  (one regression pair per road) + printed R2 scores

Run:
    pip install pandas scikit-learn
    python train_model.py

Expected output (example):
    Main Road        rows=71  R2(volume)=0.86  R2(speed)=0.81
    Market Road      rows=71  R2(volume)=0.83  R2(speed)=0.79
    ...
    Saved model.pkl
"""

import os
import pickle

import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.metrics import r2_score
from sklearn.model_selection import train_test_split

DATA = os.path.join(os.path.dirname(__file__), "..", "data", "traffic_data.csv")
MODEL = os.path.join(os.path.dirname(__file__), "model.pkl")

# Same hour-of-day demand curve as TrafficProcessor.java — keeps Java and Python consistent.
HOUR_FACTOR = [0.16, 0.10, 0.08, 0.09, 0.15, 0.30, 0.52, 0.78, 1.00, 0.96, 0.80, 0.70,
               0.68, 0.66, 0.64, 0.70, 0.85, 0.98, 1.00, 0.94, 0.72, 0.50, 0.34, 0.22]


def congestion_level(vehicle_count: float, average_speed: float) -> str:
    """The ONE congestion rule used by Java, Python and the dashboard."""
    score = 0.6 * min(vehicle_count / 800.0, 1.0) + 0.4 * (1 - min(average_speed / 60.0, 1.0))
    if score >= 0.62:
        return "HIGH"
    if score >= 0.38:
        return "MEDIUM"
    return "LOW"


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    """Feature engineering: hour demand, its square, lag volume, weekend flag."""
    df = df.copy()
    df["reading_time"] = pd.to_datetime(df["reading_time"])
    df = df.sort_values(["road_name", "reading_time"])
    df["hour"] = df["reading_time"].dt.hour
    df["hour_factor"] = df["hour"].map(lambda h: HOUR_FACTOR[h])
    df["hour_factor_sq"] = df["hour_factor"] ** 2
    df["prev_vehicles"] = df.groupby("road_name")["vehicle_count"].shift(1)
    df["is_weekend"] = (df["reading_time"].dt.dayofweek >= 5).astype(int)
    return df.dropna(subset=["prev_vehicles"])


FEATURES = ["hour_factor", "hour_factor_sq", "prev_vehicles", "is_weekend"]


def train(path: str = DATA):
    df = build_features(pd.read_csv(path))
    models = {}

    for road, group in df.groupby("road_name"):
        if len(group) < 12:
            print(f"{road:<16} skipped (only {len(group)} rows)")
            continue

        X = group[FEATURES]
        y_vol = group["vehicle_count"]
        y_spd = group["average_speed"]

        Xtr, Xte, yv_tr, yv_te, ys_tr, ys_te = train_test_split(
            X, y_vol, y_spd, test_size=0.25, random_state=42
        )

        vol = Ridge(alpha=1.0).fit(Xtr, yv_tr)
        spd = Ridge(alpha=1.0).fit(Xtr, ys_tr)

        r2_vol = max(0.0, r2_score(yv_te, vol.predict(Xte)))
        r2_spd = max(0.0, r2_score(ys_te, spd.predict(Xte)))

        models[road] = {
            "volume": vol,
            "speed": spd,
            "r2_volume": r2_vol,
            "r2_speed": r2_spd,
            "last_vehicles": float(group["vehicle_count"].iloc[-1]),
            "rows": int(len(group)),
        }
        print(f"{road:<16} rows={len(group):<4} R2(volume)={r2_vol:.2f}  R2(speed)={r2_spd:.2f}")

    with open(MODEL, "wb") as f:
        pickle.dump(models, f)
    print(f"\nSaved {MODEL} ({len(models)} road models)")
    return models


if __name__ == "__main__":
    train()
