# SMART CITY TRAFFIC SENSOR SYSTEM

A complete college-level project: **Java + SQL + DSA/Graph + Python ML + Web dashboard**.

Traffic sensors (simulated) → Java processing → SQL database → traffic analysis →
Python ML model → congestion prediction → smart dashboard.

---

## 1. Folder structure

```
project-files/
├── java/
│   ├── Sensor.java              sensor model (OOP)
│   ├── TrafficReading.java      one reading
│   ├── Road.java                graph edge
│   ├── Junction.java            graph vertex
│   ├── Graph.java               adjacency list + BFS + Dijkstra
│   ├── TrafficProcessor.java    queue, stack, aggregation, congestion rule
│   ├── DatabaseConnection.java  JDBC: INSERT/SELECT/UPDATE/DELETE + GROUP BY
│   └── TrafficApp.java          menu-driven main class  ← run this
├── python/
│   ├── train_model.py           trains ridge regression per road
│   ├── prediction.py            prediction helpers
│   └── predict.py               runs forecast, prints + stores it
├── database/
│   └── traffic_database.sql     schema + sample data + all queries
├── data/
│   └── traffic_data.csv         960 readings, 10 roads, 4 days (sample data)
└── README.md
```

The **dashboard** is the web app in this Lovable project (`src/`). It is a live
JavaScript twin of the Java + Python logic, so you can demo without a server.

---

## 2. Setup in VS Code

Requirements: JDK 17+, MySQL 8 (optional), Python 3.10+, MySQL Connector/J jar.

### Step 1 — database

```bash
mysql -u root -p < database/traffic_database.sql
```

Creates `traffic_db` with `sensors`, `roads`, `traffic_readings`, `predictions`
plus sample rows. Edit user/password in `java/DatabaseConnection.java` if needed.

### Step 2 — Java module

```bash
cd java
javac -cp .:mysql-connector-j.jar *.java      # Windows: use ; instead of :
java  -cp .:mysql-connector-j.jar TrafficApp
```

Menu:

```
1. View sensors                 6. Store readings in SQL
2. Add sensor                   7. Traffic analysis (SQL GROUP BY)
3. Update sensor status         8. Export readings to CSV (for ML)
4. Delete sensor                9. OFFLINE DEMO (no database needed)
5. Generate simulated readings  10. Road network graph + BFS
11. Search readings             0. Exit
```

**No MySQL? Use option 5 then option 9** — the whole pipeline runs in memory.

Expected output of option 9 (shortened):

```
--- LIVE TRAFFIC (latest reading per road) ---
S01  | Main Road        | 2026-09-18 18:00:00 |  702 vehicles |  19.4 km/h | HIGH
S03  | College Road     | 2026-09-18 18:00:00 |  188 vehicles |  44.8 km/h | LOW

--- HOURLY VOLUME · Main Road (SUM GROUP BY hour) ---
08:00 - 09:00 -> 1900 vehicles

--- ROADS RANKED BY TOTAL VOLUME (sorting) ---
 1. Main Road          9820 vehicles | avg 409.2 veh | avg 28.4 km/h | peak 742

--- ROAD NETWORK GRAPH (adjacency list) ---
Junction A -> Junction B(5m via Main Road) Junction C(7m via Market Road)
BFS Junction A -> Junction F: Junction A -> Junction B -> Junction D -> Junction E -> Junction F
Fastest A -> F: 28 minutes
```

### Step 3 — Python ML module

```bash
cd ../python
pip install pandas scikit-learn            # mysql-connector-python is optional
python train_model.py                      # trains, prints R2, saves model.pkl
python predict.py                          # forecast for next 09:00
python predict.py 18                       # forecast for next 18:00
```

Expected output:

```
Main Road        rows=95  R2(volume)=0.86  R2(speed)=0.81
...
TARGET TIME: 2026-09-19 09:00:00

ROAD              VEHICLES  SPEED  CONGESTION  CONFIDENCE
Main Road              850   18.0  HIGH             82.0%
Ring Road              640   26.4  HIGH             79.1%

PREDICTED HOTSPOTS
1. Main Road        09:00  HIGH
     - peak-hour demand window
     - +148 vehicles vs last stored reading
```

### Step 4 — dashboard

```bash
npm install
npm run dev
```

Open the local URL. Pages: Dashboard, Live Traffic, Sensors, Road Network,
AI Predictions, Analytics, About Project.

---

## 3. The one congestion rule (used everywhere)

```
score = 0.6 × min(vehicle_count / 800, 1)
      + 0.4 × (1 − min(average_speed / 60, 1))

score ≥ 0.62 → HIGH
score ≥ 0.38 → MEDIUM
else         → LOW
```

The ML model predicts the **numbers** (vehicle count, average speed); the
congestion label is derived with this rule. Confidence = R² of the volume model
on unseen test rows. Nothing is faked.

---

## 4. Data structures used and why

| Structure | Where | Why |
|---|---|---|
| Array / List | readings, sensors | ordered collection, index scans, filtering |
| Queue (FIFO) | `TrafficProcessor.incoming` | readings must be processed in arrival order |
| Stack (LIFO) | recent activity log | newest action shown first |
| HashMap | latest reading per road | O(1) lookup |
| Graph (adjacency list) | `Graph.java` | each junction touches few roads — memory efficient |
| BFS | route + connectivity | fewest-junction path in an unweighted sense |
| Dijkstra | fastest route | weighted shortest path (travel minutes) |
| Sorting (Comparator) | roads by volume | ranking busiest roads |
| Linear search | text filters | small dataset, substring match |
| Binary search | sensor-ID lookup | O(log n) on a sorted list |

---

## 5. Demonstration flow (viva script)

1. Java option 5 — generate readings for 24 hours.
2. Java option 9 — show aggregation, ranking, graph, BFS, stack activity.
3. Java option 6 and 7 — store in MySQL and show the GROUP BY analysis.
4. Java option 8 — export CSV for the ML module.
5. `python train_model.py` — show R² scores (this is the real training step).
6. `python predict.py` — show tomorrow 09:00 forecast + hotspots.
7. Dashboard — Sensors → Generate readings → AI Predictions → Run prediction,
   then Road Network and Analytics.

---

## 6. Limitations & future work

Readings are simulated, the model is a simple regression, and there is no live
camera or GPS feed. Future: real IoT sensors over MQTT, adaptive signal timing,
LSTM time-series forecasting, alerts to traffic police, map integration.
