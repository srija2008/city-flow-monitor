"""
predict.py — run the forecast and (optionally) store it in MySQL / JSON.

Run:
    python train_model.py          # first, to create model.pkl
    python predict.py              # forecast for tomorrow 09:00
    python predict.py 18           # forecast for today/tomorrow 18:00

Expected output (example):
    TARGET TIME: 2026-09-19 09:00:00

    ROAD             VEHICLES  SPEED  CONGESTION  CONFIDENCE
    Main Road             850   18.0  HIGH              82.0%
    Ring Road             640   26.4  HIGH              79.1%
    ...

    PREDICTED HOTSPOTS
    1. Main Road    09:00  HIGH
    2. Ring Road    09:00  HIGH

    Saved predictions.json  (and MySQL predictions table if available)
"""

import json
import os
import sys
from datetime import datetime, timedelta

from prediction import hotspots, load_models, predict_all

OUT_JSON = os.path.join(os.path.dirname(__file__), "predictions.json")


def target_time(hour: int = 9) -> datetime:
    now = datetime.now()
    target = now.replace(hour=hour, minute=0, second=0, microsecond=0)
    if target <= now:
        target += timedelta(days=1)
    return target


def store_in_mysql(rows: list[dict]) -> None:
    """Optional: writes into the predictions table. Skipped silently if MySQL is not set up."""
    try:
        import mysql.connector  # pip install mysql-connector-python
    except ImportError:
        print("(mysql-connector-python not installed — skipped database write)")
        return

    try:
        conn = mysql.connector.connect(host="localhost", user="root", password="root", database="traffic_db")
        cur = conn.cursor()
        cur.executemany(
            """INSERT INTO predictions
               (road_name, prediction_time, predicted_vehicle_count, predicted_speed,
                congestion_level, confidence)
               VALUES (%s,%s,%s,%s,%s,%s)
               ON DUPLICATE KEY UPDATE
                 predicted_vehicle_count = VALUES(predicted_vehicle_count),
                 predicted_speed        = VALUES(predicted_speed),
                 congestion_level       = VALUES(congestion_level),
                 confidence             = VALUES(confidence)""",
            [
                (r["road_name"], r["prediction_time"], r["predicted_vehicle_count"],
                 r["predicted_speed"], r["congestion_level"], r["confidence"])
                for r in rows
            ],
        )
        conn.commit()
        print(f"Stored {cur.rowcount} rows in MySQL predictions table")
        cur.close()
        conn.close()
    except Exception as exc:  # noqa: BLE001
        print(f"(database write skipped: {exc})")


def main() -> None:
    hour = int(sys.argv[1]) if len(sys.argv) > 1 else 9
    target = target_time(hour)
    models = load_models()
    rows = predict_all(target, models)

    print(f"\nTARGET TIME: {target:%Y-%m-%d %H:%M:%S}\n")
    print(f"{'ROAD':<16}{'VEHICLES':>10}{'SPEED':>7}  {'CONGESTION':<12}{'CONFIDENCE':>11}")
    for r in rows:
        print(f"{r['road_name']:<16}{r['predicted_vehicle_count']:>10}{r['predicted_speed']:>7}  "
              f"{r['congestion_level']:<12}{r['confidence']:>10}%")

    print("\nPREDICTED HOTSPOTS")
    for i, h in enumerate(hotspots(target, models), start=1):
        print(f"{i}. {h['road_name']:<16}{h['prediction_time'][11:16]}  {h['congestion_level']}")
        for f in h["factors"]:
            print(f"     - {f}")

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(rows, f, indent=2)
    print(f"\nSaved {OUT_JSON}")

    store_in_mysql(rows)


if __name__ == "__main__":
    main()
