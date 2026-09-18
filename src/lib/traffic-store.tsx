import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ROADS,
  RoadGraph,
  SEED_SENSORS,
  latestByRoad,
  makeRng,
  roadStats,
  runPredictions,
  seedReadings,
  simulateReading,
  type Prediction,
  type Sensor,
  type TrafficReading,
} from "./traffic-engine";

const STORAGE_KEY = "smart-city-traffic:v1";

export interface ActivityEntry {
  id: number;
  at: string;
  kind: "INSERT" | "UPDATE" | "DELETE" | "PROCESS" | "PREDICT";
  message: string;
}

interface StoreState {
  sensors: Sensor[];
  readings: TrafficReading[];
  predictions: Prediction[];
  activity: ActivityEntry[]; // STACK: newest on top
  lastUpdated: string;
}

interface TrafficContextValue extends StoreState {
  hydrated: boolean;
  busy: boolean;
  queueSize: number;
  graph: RoadGraph;
  roads: typeof ROADS;
  stats: ReturnType<typeof roadStats>;
  latest: Map<string, TrafficReading>;
  addSensor: (sensor: Sensor) => string | null;
  updateSensor: (sensorId: string, patch: Partial<Sensor>) => void;
  deleteSensor: (sensorId: string) => void;
  generateReadings: () => Promise<void>;
  runPrediction: (hoursAhead: number) => Promise<void>;
  reset: () => void;
}

const TrafficContext = createContext<TrafficContextValue | null>(null);

const SEED_NOW = "2026-09-18T18:00:00";

function seedState(): StoreState {
  const readings = seedReadings(3, new Date(SEED_NOW));
  const predictions = runPredictions(readings, new Date("2026-09-19T09:00:00"));
  return {
    sensors: SEED_SENSORS,
    readings,
    predictions,
    activity: [
      { id: 3, at: SEED_NOW, kind: "PREDICT", message: "ML model trained on 10 roads · predictions generated" },
      { id: 2, at: SEED_NOW, kind: "PROCESS", message: `Aggregated ${readings.length} readings by road and hour` },
      { id: 1, at: SEED_NOW, kind: "INSERT", message: "Loaded 10 sensors · 10 roads · 8 junctions" },
    ],
    lastUpdated: SEED_NOW,
  };
}

export function TrafficProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoreState>(() => seedState());
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [queueSize, setQueueSize] = useState(0);
  const activityId = useRef(1000);

  // Load persisted state after hydration (keeps SSR markup stable).
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed?.sensors?.length) setState(parsed);
      }
    } catch {
      /* corrupted storage — keep seed data */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full / unavailable */
    }
  }, [state, hydrated]);

  const pushActivity = useCallback(
    (kind: ActivityEntry["kind"], message: string) =>
      setState((s) => ({
        ...s,
        activity: [
          { id: ++activityId.current, at: new Date().toISOString(), kind, message },
          ...s.activity,
        ].slice(0, 40),
      })),
    [],
  );

  const addSensor = useCallback<TrafficContextValue["addSensor"]>((sensor) => {
    let error: string | null = null;
    setState((s) => {
      if (s.sensors.some((x) => x.sensorId.toLowerCase() === sensor.sensorId.toLowerCase())) {
        error = `Sensor ${sensor.sensorId} already exists`;
        return s;
      }
      return { ...s, sensors: [...s.sensors, sensor] };
    });
    if (!error) pushActivity("INSERT", `INSERT INTO sensors → ${sensor.sensorId} (${sensor.roadName})`);
    return error;
  }, [pushActivity]);

  const updateSensor = useCallback<TrafficContextValue["updateSensor"]>(
    (sensorId, patch) => {
      setState((s) => ({
        ...s,
        sensors: s.sensors.map((x) => (x.sensorId === sensorId ? { ...x, ...patch } : x)),
      }));
      pushActivity("UPDATE", `UPDATE sensors SET … WHERE sensor_id = '${sensorId}'`);
    },
    [pushActivity],
  );

  const deleteSensor = useCallback<TrafficContextValue["deleteSensor"]>(
    (sensorId) => {
      setState((s) => ({
        ...s,
        sensors: s.sensors.filter((x) => x.sensorId !== sensorId),
        readings: s.readings.filter((r) => r.sensorId !== sensorId),
      }));
      pushActivity("DELETE", `DELETE FROM sensors WHERE sensor_id = '${sensorId}'`);
    },
    [pushActivity],
  );

  /**
   * Generate one fresh reading per ONLINE/WARNING sensor.
   * Readings enter a QUEUE first, then are processed FIFO — exactly like the
   * Java collector handing readings to TrafficProcessor before the SQL insert.
   */
  const generateReadings = useCallback(async () => {
    setBusy(true);
    const rng = makeRng(Date.now() & 0xffff);
    const now = new Date();
    const active = state.sensors.filter((s) => s.status !== "OFFLINE");
    setQueueSize(active.length);

    const baseId = state.readings.reduce((m, r) => Math.max(m, r.readingId), 0);
    const fresh: TrafficReading[] = [];
    for (let i = 0; i < active.length; i++) {
      fresh.push(simulateReading(active[i]!, now, rng, baseId + i + 1));
      setQueueSize(active.length - i - 1);
      await new Promise((r) => setTimeout(r, 40));
    }

    setState((s) => ({
      ...s,
      readings: [...s.readings, ...fresh].slice(-4000),
      lastUpdated: now.toISOString(),
      activity: [
        {
          id: ++activityId.current,
          at: now.toISOString(),
          kind: "PROCESS" as const,
          message: `Queue drained → ${fresh.length} readings processed & stored`,
        },
        ...s.activity,
      ].slice(0, 40),
    }));
    setBusy(false);
  }, [state.sensors, state.readings]);

  const runPrediction = useCallback(
    async (hoursAhead: number) => {
      setBusy(true);
      await new Promise((r) => setTimeout(r, 420));
      const target = new Date(Date.now() + hoursAhead * 3600 * 1000);
      target.setMinutes(0, 0, 0);
      const predictions = runPredictions(state.readings, target);
      setState((s) => ({
        ...s,
        predictions,
        activity: [
          {
            id: ++activityId.current,
            at: new Date().toISOString(),
            kind: "PREDICT" as const,
            message: `Model retrained · forecast for ${target.getHours()}:00 (+${hoursAhead}h)`,
          },
          ...s.activity,
        ].slice(0, 40),
      }));
      setBusy(false);
    },
    [state.readings],
  );

  const reset = useCallback(() => {
    setState(seedState());
    pushActivity("PROCESS", "Database reset to seeded sample data");
  }, [pushActivity]);

  const stats = useMemo(() => roadStats(state.readings), [state.readings]);
  const latest = useMemo(() => latestByRoad(state.readings), [state.readings]);
  const graph = useMemo(() => new RoadGraph(ROADS), []);

  const value: TrafficContextValue = {
    ...state,
    hydrated,
    busy,
    queueSize,
    graph,
    roads: ROADS,
    stats,
    latest,
    addSensor,
    updateSensor,
    deleteSensor,
    generateReadings,
    runPrediction,
    reset,
  };

  return <TrafficContext.Provider value={value}>{children}</TrafficContext.Provider>;
}

export function useTraffic() {
  const ctx = useContext(TrafficContext);
  if (!ctx) throw new Error("useTraffic must be used inside TrafficProvider");
  return ctx;
}
