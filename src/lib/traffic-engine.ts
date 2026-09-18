/**
 * SMART CITY TRAFFIC SENSOR SYSTEM — core engine (browser twin of the Java + Python modules)
 *
 * This file mirrors, in TypeScript, exactly what the offline deliverables do:
 *  - Sensor / TrafficReading / Road / Junction models  -> java/*.java
 *  - aggregation + congestion rules                    -> java/TrafficProcessor.java
 *  - road-network graph + BFS                          -> java/Graph.java
 *  - least-squares regression + congestion derivation   -> python/train_model.py, python/predict.py
 *
 * DSA used here:
 *  - Array / List  : sensors, readings (indexed scans, filtering)
 *  - Queue (FIFO)  : incoming sensor readings waiting to be processed
 *  - Stack (LIFO)  : recent activity log (latest action on top)
 *  - Graph         : junctions = vertices, roads = weighted edges (travel minutes)
 *  - BFS           : connectivity / shortest hop route between junctions
 *  - Sorting       : roads ranked by traffic volume (comparator based)
 *  - Searching     : linear search on road/sensor text, binary search on sorted ids
 */

export type CongestionLevel = "LOW" | "MEDIUM" | "HIGH";
export type SensorStatus = "ONLINE" | "OFFLINE" | "WARNING";

export interface Sensor {
  sensorId: string;
  roadName: string;
  junction: string;
  status: SensorStatus;
}

export interface TrafficReading {
  readingId: number;
  sensorId: string;
  roadName: string;
  readingTime: string; // ISO timestamp
  vehicleCount: number;
  averageSpeed: number;
  congestionLevel: CongestionLevel;
}

export interface Road {
  roadId: number;
  roadName: string;
  startJunction: string;
  endJunction: string;
  distanceKm: number;
  travelMinutes: number;
}

export interface Prediction {
  predictionId: number;
  roadName: string;
  predictionTime: string;
  predictedVehicleCount: number;
  predictedSpeed: number;
  congestionLevel: CongestionLevel;
  confidence: number; // 0..100, model R² on training rows
  factors: string[];
}

export interface RoadStats {
  roadName: string;
  vehicles: number;
  speed: number;
  congestionLevel: CongestionLevel;
  readings: number;
  peakVehicles: number;
  minSpeed: number;
  totalVehicles: number;
}

/* ------------------------------------------------------------------ *
 * 1. Deterministic RNG (keeps server render and browser render equal)
 * ------------------------------------------------------------------ */

export function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ------------------------------------------------------------------ *
 * 2. Master data: 10 roads, 8 junctions, 10 sensors
 * ------------------------------------------------------------------ */

export const JUNCTIONS = [
  "Junction A",
  "Junction B",
  "Junction C",
  "Junction D",
  "Junction E",
  "Junction F",
  "Junction G",
  "Junction H",
] as const;

export const ROADS: Road[] = [
  { roadId: 1, roadName: "Main Road", startJunction: "Junction A", endJunction: "Junction B", distanceKm: 3.2, travelMinutes: 5 },
  { roadId: 2, roadName: "Market Road", startJunction: "Junction A", endJunction: "Junction C", distanceKm: 4.1, travelMinutes: 7 },
  { roadId: 3, roadName: "College Road", startJunction: "Junction B", endJunction: "Junction D", distanceKm: 5.0, travelMinutes: 8 },
  { roadId: 4, roadName: "Ring Road", startJunction: "Junction C", endJunction: "Junction D", distanceKm: 6.4, travelMinutes: 9 },
  { roadId: 5, roadName: "Station Road", startJunction: "Junction B", endJunction: "Junction C", distanceKm: 2.8, travelMinutes: 4 },
  { roadId: 6, roadName: "Temple Street", startJunction: "Junction D", endJunction: "Junction E", distanceKm: 2.2, travelMinutes: 4 },
  { roadId: 7, roadName: "Industrial Road", startJunction: "Junction E", endJunction: "Junction F", distanceKm: 7.5, travelMinutes: 11 },
  { roadId: 8, roadName: "Lake View Road", startJunction: "Junction C", endJunction: "Junction G", distanceKm: 3.9, travelMinutes: 6 },
  { roadId: 9, roadName: "Airport Highway", startJunction: "Junction F", endJunction: "Junction H", distanceKm: 12.6, travelMinutes: 14 },
  { roadId: 10, roadName: "Hospital Road", startJunction: "Junction G", endJunction: "Junction H", distanceKm: 4.4, travelMinutes: 7 },
];

/** Traffic "personality" per road: base volume at a quiet hour + free-flow speed. */
const ROAD_PROFILE: Record<string, { base: number; freeSpeed: number; peak: number }> = {
  "Main Road": { base: 240, freeSpeed: 48, peak: 1.95 },
  "Market Road": { base: 190, freeSpeed: 45, peak: 1.8 },
  "College Road": { base: 120, freeSpeed: 52, peak: 1.6 },
  "Ring Road": { base: 210, freeSpeed: 62, peak: 1.7 },
  "Station Road": { base: 170, freeSpeed: 42, peak: 1.85 },
  "Temple Street": { base: 95, freeSpeed: 38, peak: 1.5 },
  "Industrial Road": { base: 150, freeSpeed: 55, peak: 1.4 },
  "Lake View Road": { base: 85, freeSpeed: 50, peak: 1.3 },
  "Airport Highway": { base: 200, freeSpeed: 72, peak: 1.45 },
  "Hospital Road": { base: 130, freeSpeed: 44, peak: 1.35 },
};

export const SEED_SENSORS: Sensor[] = ROADS.map((road, i) => ({
  sensorId: `S${String(i + 1).padStart(2, "0")}`,
  roadName: road.roadName,
  junction: road.startJunction,
  status: i === 6 ? "WARNING" : i === 9 ? "OFFLINE" : "ONLINE",
}));

/* ------------------------------------------------------------------ *
 * 3. Congestion rules (same formula as TrafficProcessor.java)
 * ------------------------------------------------------------------ */

/** Congestion score 0..1 — 60% volume pressure, 40% speed drop. */
export function congestionScore(vehicleCount: number, averageSpeed: number): number {
  const volumePressure = Math.min(vehicleCount / 800, 1);
  const speedDrop = 1 - Math.min(averageSpeed / 60, 1);
  return Math.min(0.6 * volumePressure + 0.4 * speedDrop, 1);
}

export function congestionFromScore(score: number): CongestionLevel {
  if (score >= 0.62) return "HIGH";
  if (score >= 0.38) return "MEDIUM";
  return "LOW";
}

export function classifyCongestion(vehicleCount: number, averageSpeed: number): CongestionLevel {
  return congestionFromScore(congestionScore(vehicleCount, averageSpeed));
}

/** Hour-of-day demand multiplier: morning peak 8–10, evening peak 17–20. */
export function hourFactor(hour: number): number {
  const table = [
    0.16, 0.1, 0.08, 0.09, 0.15, 0.3, 0.52, 0.78, 1.0, 0.96, 0.8, 0.7, 0.68, 0.66, 0.64, 0.7, 0.85,
    0.98, 1.0, 0.94, 0.72, 0.5, 0.34, 0.22,
  ];
  return table[((hour % 24) + 24) % 24]!;
}

/* ------------------------------------------------------------------ *
 * 4. Simulated sensor readings
 * ------------------------------------------------------------------ */

export function simulateReading(
  sensor: Sensor,
  date: Date,
  rng: () => number,
  readingId: number,
): TrafficReading {
  const profile = ROAD_PROFILE[sensor.roadName] ?? { base: 150, freeSpeed: 45, peak: 1.5 };
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  const demand = hourFactor(date.getHours()) * (weekend ? 0.72 : 1);
  const noise = 0.88 + rng() * 0.26;

  const vehicleCount = Math.max(
    12,
    Math.round(profile.base * (0.35 + demand * profile.peak) * noise),
  );
  const load = Math.min(vehicleCount / 780, 1.05);
  const averageSpeed = Math.max(
    8,
    Math.round(profile.freeSpeed * (1 - 0.72 * load) * (0.94 + rng() * 0.12)),
  );

  return {
    readingId,
    sensorId: sensor.sensorId,
    roadName: sensor.roadName,
    readingTime: date.toISOString(),
    vehicleCount,
    averageSpeed,
    congestionLevel: classifyCongestion(vehicleCount, averageSpeed),
  };
}

/** Three days of hourly history for every sensor — the "traffic_readings" table. */
export function seedReadings(days = 3, endDate = new Date("2026-09-18T18:00:00")): TrafficReading[] {
  const rng = makeRng(20260918);
  const readings: TrafficReading[] = [];
  let id = 1;
  const start = new Date(endDate.getTime() - days * 24 * 3600 * 1000);
  start.setMinutes(0, 0, 0);

  for (let t = start.getTime(); t <= endDate.getTime(); t += 3600 * 1000) {
    const date = new Date(t);
    for (const sensor of SEED_SENSORS) {
      if (sensor.status === "OFFLINE" && t > endDate.getTime() - 6 * 3600 * 1000) continue;
      readings.push(simulateReading(sensor, date, rng, id++));
    }
  }
  return readings;
}

/* ------------------------------------------------------------------ *
 * 5. Aggregation (TrafficProcessor.java)
 * ------------------------------------------------------------------ */

/** Latest reading per road (SQL: MAX(reading_time) GROUP BY road_name). */
export function latestByRoad(readings: TrafficReading[]): Map<string, TrafficReading> {
  const latest = new Map<string, TrafficReading>();
  for (const r of readings) {
    const cur = latest.get(r.roadName);
    if (!cur || r.readingTime > cur.readingTime) latest.set(r.roadName, r);
  }
  return latest;
}

/** Per-road stats: current + SUM / AVG / MAX / MIN aggregates. */
export function roadStats(readings: TrafficReading[]): RoadStats[] {
  const latest = latestByRoad(readings);
  const groups = new Map<string, TrafficReading[]>();
  for (const r of readings) {
    const list = groups.get(r.roadName);
    if (list) list.push(r);
    else groups.set(r.roadName, [r]);
  }

  const out: RoadStats[] = [];
  for (const [roadName, list] of groups) {
    const current = latest.get(roadName)!;
    out.push({
      roadName,
      vehicles: current.vehicleCount,
      speed: current.averageSpeed,
      congestionLevel: current.congestionLevel,
      readings: list.length,
      peakVehicles: Math.max(...list.map((r) => r.vehicleCount)),
      minSpeed: Math.min(...list.map((r) => r.averageSpeed)),
      totalVehicles: list.reduce((s, r) => s + r.vehicleCount, 0),
    });
  }
  return out;
}

/** Hourly aggregation: 08:00–09:00 -> total vehicles across the city. */
export function hourlyVolume(readings: TrafficReading[], roadName?: string) {
  const buckets = new Map<number, { vehicles: number; speed: number; n: number }>();
  for (const r of readings) {
    if (roadName && r.roadName !== roadName) continue;
    const hour = new Date(r.readingTime).getHours();
    const b = buckets.get(hour) ?? { vehicles: 0, speed: 0, n: 0 };
    b.vehicles += r.vehicleCount;
    b.speed += r.averageSpeed;
    b.n += 1;
    buckets.set(hour, b);
  }
  return Array.from({ length: 24 }, (_, hour) => {
    const b = buckets.get(hour);
    return {
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      vehicles: b ? Math.round(b.vehicles / Math.max(1, b.n / 10)) : 0,
      avgVehicles: b ? Math.round(b.vehicles / Math.max(1, b.n)) : 0,
      speed: b ? Math.round(b.speed / Math.max(1, b.n)) : 0,
    };
  });
}

/** Daily totals (SQL: GROUP BY DATE(reading_time)). */
export function dailyVolume(readings: TrafficReading[]) {
  const buckets = new Map<string, number>();
  for (const r of readings) {
    const day = r.readingTime.slice(0, 10);
    buckets.set(day, (buckets.get(day) ?? 0) + r.vehicleCount);
  }
  return Array.from(buckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, vehicles]) => ({
      day,
      label: day.slice(5),
      vehicles,
    }));
}

/* ------------------------------------------------------------------ *
 * 6. Searching & sorting (DSA)
 * ------------------------------------------------------------------ */

/** Linear search — small datasets, substring match on multiple fields. */
export function searchSensors(sensors: Sensor[], query: string): Sensor[] {
  const q = query.trim().toLowerCase();
  if (!q) return sensors;
  return sensors.filter(
    (s) =>
      s.sensorId.toLowerCase().includes(q) ||
      s.roadName.toLowerCase().includes(q) ||
      s.junction.toLowerCase().includes(q),
  );
}

/** Binary search on a sorted sensor list — O(log n) exact id lookup. */
export function binarySearchSensor(sortedSensors: Sensor[], sensorId: string): Sensor | null {
  let lo = 0;
  let hi = sortedSensors.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const cmp = sortedSensors[mid]!.sensorId.localeCompare(sensorId);
    if (cmp === 0) return sortedSensors[mid]!;
    if (cmp < 0) lo = mid + 1;
    else hi = mid - 1;
  }
  return null;
}

export type SortKey = "vehicles" | "speed" | "roadName" | "congestion";

const CONGESTION_RANK: Record<CongestionLevel, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 };

/** Comparator-based sort (merge sort via Array.prototype.sort). */
export function sortRoadStats(rows: RoadStats[], key: SortKey, desc = true): RoadStats[] {
  const sorted = [...rows].sort((a, b) => {
    switch (key) {
      case "vehicles":
        return a.vehicles - b.vehicles;
      case "speed":
        return a.speed - b.speed;
      case "congestion":
        return CONGESTION_RANK[a.congestionLevel] - CONGESTION_RANK[b.congestionLevel];
      default:
        return a.roadName.localeCompare(b.roadName);
    }
  });
  return desc ? sorted.reverse() : sorted;
}

/* ------------------------------------------------------------------ *
 * 7. Road network graph (Graph.java)
 * ------------------------------------------------------------------ */

export interface GraphEdge {
  to: string;
  roadName: string;
  minutes: number;
}

export class RoadGraph {
  private adjacency = new Map<string, GraphEdge[]>();

  constructor(roads: Road[]) {
    for (const road of roads) {
      this.addEdge(road.startJunction, road.endJunction, road.roadName, road.travelMinutes);
      this.addEdge(road.endJunction, road.startJunction, road.roadName, road.travelMinutes);
    }
  }

  private addEdge(from: string, to: string, roadName: string, minutes: number) {
    const list = this.adjacency.get(from) ?? [];
    list.push({ to, roadName, minutes });
    this.adjacency.set(from, list);
  }

  vertices(): string[] {
    return [...this.adjacency.keys()].sort();
  }

  neighbours(junction: string): GraphEdge[] {
    return this.adjacency.get(junction) ?? [];
  }

  /** BFS — fewest-junction route plus total travel minutes. */
  bfsRoute(from: string, to: string): { path: string[]; roads: string[]; minutes: number } | null {
    if (from === to) return { path: [from], roads: [], minutes: 0 };
    const queue: string[] = [from]; // QUEUE: FIFO frontier
    const visited = new Set([from]);
    const parent = new Map<string, { prev: string; road: string; minutes: number }>();

    while (queue.length) {
      const node = queue.shift()!;
      for (const edge of this.neighbours(node)) {
        if (visited.has(edge.to)) continue;
        visited.add(edge.to);
        parent.set(edge.to, { prev: node, road: edge.roadName, minutes: edge.minutes });
        if (edge.to === to) {
          const path = [to];
          const roads: string[] = [];
          let minutes = 0;
          let cur = to;
          while (cur !== from) {
            const step = parent.get(cur)!;
            roads.unshift(step.road);
            minutes += step.minutes;
            cur = step.prev;
            path.unshift(cur);
          }
          return { path, roads, minutes };
        }
        queue.push(edge.to);
      }
    }
    return null;
  }

  /** BFS reachability from a junction — connectivity analysis. */
  reachable(from: string): string[] {
    const queue = [from];
    const seen = new Set([from]);
    while (queue.length) {
      const node = queue.shift()!;
      for (const edge of this.neighbours(node)) {
        if (!seen.has(edge.to)) {
          seen.add(edge.to);
          queue.push(edge.to);
        }
      }
    }
    seen.delete(from);
    return [...seen].sort();
  }
}

/** Fixed layout coordinates (0-100 viewBox space) so the graph renders identically. */
export const JUNCTION_POSITIONS: Record<string, { x: number; y: number }> = {
  "Junction A": { x: 50, y: 8 },
  "Junction B": { x: 20, y: 34 },
  "Junction C": { x: 78, y: 32 },
  "Junction D": { x: 42, y: 60 },
  "Junction E": { x: 16, y: 82 },
  "Junction F": { x: 50, y: 94 },
  "Junction G": { x: 90, y: 66 },
  "Junction H": { x: 78, y: 92 },
};

/* ------------------------------------------------------------------ *
 * 8. Machine learning — ridge least squares (python/train_model.py twin)
 * ------------------------------------------------------------------ */

/** Solve (XᵀX + λI)w = Xᵀy with Gaussian elimination. */
function solveRidge(X: number[][], y: number[], lambda = 1e-3): number[] {
  const n = X[0]!.length;
  const A: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  const b = new Array(n).fill(0);

  for (let r = 0; r < X.length; r++) {
    for (let i = 0; i < n; i++) {
      b[i] += X[r]![i]! * y[r]!;
      for (let j = 0; j < n; j++) A[i]![j] = A[i]![j]! + X[r]![i]! * X[r]![j]!;
    }
  }
  for (let i = 0; i < n; i++) A[i]![i] = A[i]![i]! + lambda;

  // Gaussian elimination with partial pivoting
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r]![col]!) > Math.abs(A[pivot]![col]!)) pivot = r;
    [A[col], A[pivot]] = [A[pivot]!, A[col]!];
    [b[col], b[pivot]] = [b[pivot], b[col]];
    const p = A[col]![col]! || 1e-9;
    for (let r = col + 1; r < n; r++) {
      const f = A[r]![col]! / p;
      if (!f) continue;
      for (let c = col; c < n; c++) A[r]![c] = A[r]![c]! - f * A[col]![c]!;
      b[r] -= f * b[col];
    }
  }
  const w = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j < n; j++) s -= A[i]![j]! * w[j];
    w[i] = s / (A[i]![i]! || 1e-9);
  }
  return w;
}

/**
 * Features per training row (one per reading, per road):
 *   [1, hourFactor(h), hourFactor(h)², previousVehicleCount, isWeekend]
 * Target: vehicle_count. A second model on the same features predicts average_speed.
 * Congestion is then DERIVED from the two predicted numbers with the same rule the
 * Java processor uses — it is never guessed.
 */
export interface TrainedModel {
  roadName: string;
  volumeWeights: number[];
  speedWeights: number[];
  r2: number;
  rows: number;
}

function featureRow(hour: number, prevVehicles: number, weekend: boolean): number[] {
  const f = hourFactor(hour);
  return [1, f, f * f, prevVehicles / 100, weekend ? 1 : 0];
}

export function trainModels(readings: TrafficReading[]): Map<string, TrainedModel> {
  const byRoad = new Map<string, TrafficReading[]>();
  for (const r of readings) {
    const list = byRoad.get(r.roadName);
    if (list) list.push(r);
    else byRoad.set(r.roadName, [r]);
  }

  const models = new Map<string, TrainedModel>();
  for (const [roadName, list] of byRoad) {
    const rows = [...list].sort((a, b) => a.readingTime.localeCompare(b.readingTime));
    if (rows.length < 8) continue;

    const X: number[][] = [];
    const yVol: number[] = [];
    const ySpeed: number[] = [];
    for (let i = 1; i < rows.length; i++) {
      const d = new Date(rows[i]!.readingTime);
      X.push(featureRow(d.getHours(), rows[i - 1]!.vehicleCount, d.getDay() === 0 || d.getDay() === 6));
      yVol.push(rows[i]!.vehicleCount);
      ySpeed.push(rows[i]!.averageSpeed);
    }

    const volumeWeights = solveRidge(X, yVol);
    const speedWeights = solveRidge(X, ySpeed);

    const mean = yVol.reduce((s, v) => s + v, 0) / yVol.length;
    let ssRes = 0;
    let ssTot = 0;
    for (let i = 0; i < X.length; i++) {
      const pred = X[i]!.reduce((s, x, j) => s + x * volumeWeights[j]!, 0);
      ssRes += (yVol[i]! - pred) ** 2;
      ssTot += (yVol[i]! - mean) ** 2;
    }
    const r2 = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 0;

    models.set(roadName, { roadName, volumeWeights, speedWeights, r2, rows: X.length });
  }
  return models;
}

export function predictForRoad(
  model: TrainedModel,
  readings: TrafficReading[],
  targetTime: Date,
  predictionId: number,
): Prediction {
  const roadRows = readings
    .filter((r) => r.roadName === model.roadName)
    .sort((a, b) => a.readingTime.localeCompare(b.readingTime));
  const prev = roadRows[roadRows.length - 1];
  const weekend = targetTime.getDay() === 0 || targetTime.getDay() === 6;
  const x = featureRow(targetTime.getHours(), prev?.vehicleCount ?? 200, weekend);

  const vehicles = Math.max(10, Math.round(x.reduce((s, v, j) => s + v * model.volumeWeights[j]!, 0)));
  const speed = Math.max(6, Math.round(x.reduce((s, v, j) => s + v * model.speedWeights[j]!, 0)));
  const level = classifyCongestion(vehicles, speed);

  const factors: string[] = [];
  const hf = hourFactor(targetTime.getHours());
  if (hf >= 0.9) factors.push("peak-hour demand window");
  else if (hf >= 0.6) factors.push("moderate hourly demand");
  else factors.push("off-peak hourly demand");
  if (prev) {
    const delta = vehicles - prev.vehicleCount;
    factors.push(
      `${delta >= 0 ? "+" : ""}${delta} vs last reading (${prev.vehicleCount} veh)`,
    );
  }
  if (speed < 22) factors.push("low predicted average speed");
  if (weekend) factors.push("weekend demand reduction applied");

  return {
    predictionId,
    roadName: model.roadName,
    predictionTime: targetTime.toISOString(),
    predictedVehicleCount: vehicles,
    predictedSpeed: speed,
    congestionLevel: level,
    confidence: Math.round(Math.min(97, Math.max(45, model.r2 * 100))),
    factors,
  };
}

export function runPredictions(readings: TrafficReading[], targetTime: Date): Prediction[] {
  const models = trainModels(readings);
  let id = 1;
  const out: Prediction[] = [];
  for (const model of models.values()) out.push(predictForRoad(model, readings, targetTime, id++));
  return out.sort((a, b) => b.predictedVehicleCount - a.predictedVehicleCount);
}

/* ------------------------------------------------------------------ *
 * 9. Helpers
 * ------------------------------------------------------------------ */

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} · ${formatTime(iso)}`;
}

export function congestionPercent(vehicles: number, speed: number): number {
  return Math.round(congestionScore(vehicles, speed) * 100);
}
