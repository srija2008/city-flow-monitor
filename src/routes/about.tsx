import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/traffic/primitives";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About the Project | Smart City Traffic Sensor System" },
      {
        name: "description",
        content:
          "Problem statement, objectives, architecture, database schema, DSA, Java and Python ML concepts used in the Smart City Traffic Sensor System.",
      },
      { property: "og:title", content: "About the Smart City Traffic Sensor System" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "Problem statement, architecture, schema, DSA, Java and ML concepts explained simply.",
      },
    ],
  }),
  component: AboutPage,
});

const flow = [
  "Traffic sensors (simulated)",
  "Sensor readings",
  "Java application",
  "Process & aggregate",
  "SQL database",
  "Traffic analysis",
  "Python ML model",
  "Congestion prediction",
  "Smart dashboard",
];

function Section({
  title,
  children,
  delay = 0,
}: {
  title: string;
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <Panel title={title} delay={delay}>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </Panel>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <pre className="overflow-x-auto rounded-md bg-background/70 p-3 font-mono text-[11px] leading-relaxed text-foreground">
      {children}
    </pre>
  );
}

function AboutPage() {
  return (
    <div className="space-y-5">
      <div className="rise border-b border-border pb-6">
        <div className="label-mono text-primary">Project / documentation</div>
        <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">
          SMART CITY TRAFFIC SENSOR SYSTEM
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          A B.Tech level full-stack project: Java collects and processes sensor readings, SQL stores them,
          a graph models the road network, a Python ML model predicts congestion, and this dashboard shows
          everything. Every number on this site is computed live from the stored readings.
        </p>
      </div>

      <Panel title="SYSTEM FLOW" delay={40} bodyClassName="p-4">
        <ol className="flex flex-wrap items-center gap-2">
          {flow.map((step, i) => (
            <li key={step} className="flex items-center gap-2">
              <span className="rounded-md bg-background/70 px-2.5 py-1.5 font-mono text-[11px] ring-1 ring-border">
                {step}
              </span>
              {i < flow.length - 1 ? <span className="text-primary">→</span> : null}
            </li>
          ))}
        </ol>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="PROBLEM STATEMENT" delay={80}>
          <p>
            A city traffic system collects large amounts of sensor data, but without structured storage and
            proper analysis it is difficult to understand current traffic conditions or predict future
            congestion. Readings sit in files, nobody aggregates them, and traffic staff react only after a
            jam has already formed.
          </p>
        </Section>

        <Section title="EXISTING vs PROPOSED SYSTEM" delay={110}>
          <p>
            <span className="text-foreground">Existing:</span> manual counting or isolated CCTV monitoring,
            data kept in spreadsheets, no aggregation, no forecasting, no single view of the city.
          </p>
          <p>
            <span className="text-foreground">Proposed:</span> sensors stream readings, Java processes and
            aggregates them, SQL stores them in normalised tables, a graph models junctions and roads, and a
            regression model forecasts the next peak so action can be taken before congestion happens.
          </p>
        </Section>

        <Section title="OBJECTIVES" delay={140}>
          <ul className="list-disc space-y-1 pl-5">
            <li>Collect (or simulate) traffic sensor readings continuously.</li>
            <li>Store sensors, readings, roads and predictions in a structured SQL schema.</li>
            <li>Process and aggregate volume and speed per road and per hour.</li>
            <li>Classify congestion using a fixed, explainable rule.</li>
            <li>Model the road network as a weighted graph and analyse routes with BFS.</li>
            <li>Predict future vehicle count and congestion with machine learning.</li>
            <li>Present everything in one clear control-room dashboard.</li>
          </ul>
        </Section>

        <Section title="MODULES" delay={170}>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <span className="text-foreground">Sensor module</span> — add / view / update / delete sensors,
              status ONLINE · WARNING · OFFLINE, simulated reading generation.
            </li>
            <li>
              <span className="text-foreground">Java processing module</span> — record readings, aggregate
              volume, compute average speed, classify congestion, write to SQL via JDBC.
            </li>
            <li>
              <span className="text-foreground">Database module</span> — sensors, traffic_readings, roads,
              predictions tables with aggregate queries.
            </li>
            <li>
              <span className="text-foreground">Graph module</span> — junctions as vertices, roads as
              weighted edges, BFS for connectivity and shortest-hop routes.
            </li>
            <li>
              <span className="text-foreground">ML module</span> — per-road regression predicting vehicle
              count and speed; congestion derived from those predictions.
            </li>
            <li>
              <span className="text-foreground">Dashboard module</span> — this UI: live board, sensors,
              graph, forecasts, analytics.
            </li>
          </ul>
        </Section>

        <Section title="DATABASE SCHEMA" delay={200}>
          <Code>{`sensors(sensor_id PK, road_name, location, status)
traffic_readings(reading_id PK, sensor_id FK, road_name,
                 reading_time, vehicle_count,
                 average_speed, congestion_level)
roads(road_id PK, road_name, start_junction,
      end_junction, distance_km, travel_minutes)
predictions(prediction_id PK, road_name, prediction_time,
            predicted_vehicle_count, congestion_level,
            confidence)`}</Code>
          <p>Example aggregate query used by the analytics screen:</p>
          <Code>{`SELECT road_name,
       SUM(vehicle_count) AS total,
       AVG(average_speed) AS avg_speed,
       MAX(vehicle_count) AS peak
FROM traffic_readings
WHERE reading_time >= NOW() - INTERVAL 1 DAY
GROUP BY road_name
ORDER BY total DESC;`}</Code>
        </Section>

        <Section title="CONGESTION RULE (no guessing)" delay={230}>
          <p>Both Java and Python use exactly this formula:</p>
          <Code>{`score = 0.6 × min(vehicle_count / 800, 1)
      + 0.4 × (1 − min(average_speed / 60, 1))

score ≥ 0.62 → HIGH
score ≥ 0.38 → MEDIUM
otherwise    → LOW`}</Code>
          <p>
            The ML model predicts the two <span className="text-foreground">numbers</span> (vehicle count and
            speed). The congestion label is then derived with the rule above, so a prediction can always be
            explained in a viva.
          </p>
        </Section>

        <Section title="DATA STRUCTURES USED & WHY" delay={260}>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <span className="text-foreground">Array / List</span> — readings and sensors are naturally
              ordered collections, scanned and filtered by index.
            </li>
            <li>
              <span className="text-foreground">Queue (FIFO)</span> — incoming readings must be processed in
              arrival order; the collector enqueues, the processor dequeues.
            </li>
            <li>
              <span className="text-foreground">Stack (LIFO)</span> — the activity log shows the newest action
              first, which is exactly stack behaviour (see Recent Activity on the dashboard).
            </li>
            <li>
              <span className="text-foreground">Graph (adjacency list)</span> — junctions connect to a few
              roads only, so an adjacency list is far more memory-efficient than a matrix.
            </li>
            <li>
              <span className="text-foreground">HashMap</span> — O(1) lookup of latest reading per road.
            </li>
            <li>
              <span className="text-foreground">Searching</span> — linear search for text filters, binary
              search for exact sensor-ID lookup on a sorted list (O(log n)).
            </li>
            <li>
              <span className="text-foreground">Sorting</span> — comparator-based sorting to rank roads by
              volume, speed or congestion.
            </li>
            <li>
              <span className="text-foreground">BFS</span> — unweighted shortest path (fewest junctions) and
              connectivity check across the city.
            </li>
          </ul>
        </Section>

        <Section title="JAVA CONCEPTS USED" delay={290}>
          <ul className="list-disc space-y-1 pl-5">
            <li>Classes & objects: Sensor, TrafficReading, Road, Junction, TrafficProcessor.</li>
            <li>Encapsulation with private fields and getters.</li>
            <li>Collections framework: ArrayList, HashMap, LinkedList as Queue, Stack.</li>
            <li>Interfaces & Comparator for sorting.</li>
            <li>JDBC with PreparedStatement for safe INSERT / SELECT / UPDATE / DELETE.</li>
            <li>Exception handling around database and parsing operations.</li>
          </ul>
        </Section>

        <Section title="PYTHON / ML CONCEPTS USED" delay={320}>
          <ul className="list-disc space-y-1 pl-5">
            <li>Pandas for loading readings from CSV or MySQL.</li>
            <li>
              Feature engineering: hour-of-day demand factor, its square, previous vehicle count (lag
              feature), weekend flag.
            </li>
            <li>Two linear/ridge regression targets: vehicle_count and average_speed.</li>
            <li>R² score used as the confidence percentage shown on the dashboard.</li>
            <li>Train/test split to check the model is not just memorising.</li>
            <li>Predictions written back to the predictions table as JSON/SQL.</li>
          </ul>
        </Section>

        <Section title="PROJECT FOLDER (offline VS Code version)" delay={350}>
          <Code>{`Smart-City-Traffic-System/
├── java/
│   ├── Sensor.java
│   ├── TrafficReading.java
│   ├── TrafficProcessor.java
│   ├── Road.java
│   ├── Junction.java
│   ├── Graph.java
│   ├── DatabaseConnection.java
│   └── TrafficApp.java        (menu-driven main)
├── python/
│   ├── train_model.py
│   ├── prediction.py
│   └── predict.py
├── database/
│   └── traffic_database.sql
├── data/
│   └── traffic_data.csv
└── README.md`}</Code>
          <p>
            These files live in the <span className="font-mono text-xs">project-files/</span> folder of this
            project, ready to open in VS Code. The README explains every command.
          </p>
        </Section>

        <Section title="HOW TO RUN (VS Code)" delay={380}>
          <Code>{`# 1. Database
mysql -u root -p < database/traffic_database.sql

# 2. Java (JDK 17+, MySQL connector jar in the folder)
cd java
javac -cp .:mysql-connector-j.jar *.java
java  -cp .:mysql-connector-j.jar TrafficApp

# 3. Python ML
cd ../python
pip install pandas scikit-learn
python train_model.py     # trains and saves the model
python predict.py         # prints + stores predictions

# 4. Dashboard
# this web app: npm install && npm run dev`}</Code>
        </Section>

        <Section title="DEMONSTRATION SCENARIO" delay={410}>
          <Code>{`Sensor S01 → Main Road → 650 vehicles, 21 km/h
   ↓ Java: TrafficProcessor.classify() → HIGH
   ↓ SQL:  INSERT INTO traffic_readings (...)
   ↓ Analysis: SUM/AVG GROUP BY road_name, hour
   ↓ Python ML: predict 09:00 → 850 vehicles, 18 km/h
   ↓ Derived congestion → HIGH, R² confidence 82%
   ↓ Dashboard: Main Road · 09:00 · 850 veh · HIGH · 82%`}</Code>
          <p>
            You can reproduce it here: open Sensors → Generate readings → AI Predictions → Run prediction.
          </p>
        </Section>

        <Section title="ADVANTAGES · LIMITATIONS · FUTURE WORK" delay={440}>
          <p>
            <span className="text-foreground">Advantages:</span> single city-wide view, explainable congestion
            rule, structured storage, forecast before congestion happens, modular code that is easy to defend
            in a viva.
          </p>
          <p>
            <span className="text-foreground">Limitations:</span> readings are simulated, not from physical
            loop detectors; the model is a simple regression, not deep learning; no live camera or GPS feed;
            accuracy depends on how much history is stored.
          </p>
          <p>
            <span className="text-foreground">Future enhancements:</span> real IoT sensors over MQTT, Dijkstra
            and A* for fastest-route guidance, adaptive signal timing, SMS/WhatsApp alerts to traffic police,
            LSTM time-series forecasting, map integration.
          </p>
        </Section>

        <Section title="CONCLUSION" delay={470}>
          <p>
            The system shows the complete journey of one traffic reading: collected by a sensor, processed and
            aggregated by Java, stored in SQL, analysed with data structures and a graph, forecast by a Python
            ML model, and finally presented on a control-room dashboard. It demonstrates DBMS, DSA, OOP,
            machine learning and front-end skills together in one coherent project.
          </p>
        </Section>
      </div>
    </div>
  );
}
