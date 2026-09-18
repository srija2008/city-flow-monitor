import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Search, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import { useTraffic } from "@/lib/traffic-store";
import {
  JUNCTIONS,
  ROADS,
  formatDateTime,
  searchSensors,
  type Sensor,
  type SensorStatus,
} from "@/lib/traffic-engine";
import { Panel, StatCard, StatusPill, CongestionBadge } from "@/components/traffic/primitives";

export const Route = createFileRoute("/sensors")({
  head: () => ({
    meta: [
      { title: "Sensor Management | Smart City Traffic Sensor System" },
      {
        name: "description",
        content:
          "Add, edit, delete and monitor traffic sensors across city roads and junctions, and generate simulated readings.",
      },
      { property: "og:title", content: "Sensor Management" },
      {
        property: "og:description",
        content: "Add, edit, delete and monitor city traffic sensors.",
      },
    ],
  }),
  component: SensorsPage,
});

const inputClass =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-primary";
const selectClass =
  "rounded-md border border-border bg-card px-2.5 py-2 font-mono text-[11px] outline-none focus:ring-1 focus:ring-primary";

const emptyForm: Sensor = {
  sensorId: "",
  roadName: ROADS[0]!.roadName,
  junction: JUNCTIONS[0]!,
  status: "ONLINE",
};

function SensorsPage() {
  const {
    sensors,
    latest,
    readings,
    addSensor,
    updateSensor,
    deleteSensor,
    generateReadings,
    busy,
    queueSize,
  } = useTraffic();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | SensorStatus>("ALL");
  const [form, setForm] = useState<Sensor>(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);

  const rows = useMemo(() => {
    const found = searchSensors(sensors, query);
    return found.filter((s) => statusFilter === "ALL" || s.status === statusFilter);
  }, [sensors, query, statusFilter]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const sensorId = form.sensorId.trim().toUpperCase();
    if (!sensorId) {
      toast.error("Sensor ID is required");
      return;
    }
    if (editing) {
      updateSensor(editing, { ...form, sensorId });
      toast.success(`Sensor ${sensorId} updated`);
      setEditing(null);
    } else {
      const error = addSensor({ ...form, sensorId });
      if (error) {
        toast.error(error);
        return;
      }
      toast.success(`Sensor ${sensorId} added — generate readings to see it live`);
    }
    setForm(emptyForm);
  };

  return (
    <div className="space-y-5">
      <div className="rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label-mono">Sensor management</div>
          <p className="mt-1 text-sm text-muted-foreground">
            Every change here behaves like an INSERT / UPDATE / DELETE against the{" "}
            <span className="font-mono text-xs">sensors</span> table.
          </p>
        </div>
        <button
          onClick={() => generateReadings()}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-transform hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4" />}
          {busy ? `Queue ${queueSize}` : "Generate readings"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sensors" value={sensors.length} delay={40} />
        <StatCard
          label="Online"
          value={sensors.filter((s) => s.status === "ONLINE").length}
          tone="go"
          delay={90}
        />
        <StatCard
          label="Warning"
          value={sensors.filter((s) => s.status === "WARNING").length}
          tone="caution"
          delay={140}
        />
        <StatCard label="Readings stored" value={readings.length} delay={190} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <Panel
          title="SENSOR REGISTRY"
          delay={240}
          bodyClassName="p-0"
          right={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5">
                <Search className="size-3.5 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ID, road, junction…"
                  className="w-36 bg-transparent font-mono text-[11px] outline-none placeholder:text-muted-foreground"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className={selectClass}
              >
                <option value="ALL">All status</option>
                <option value="ONLINE">Online</option>
                <option value="WARNING">Warning</option>
                <option value="OFFLINE">Offline</option>
              </select>
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="label-mono px-4 py-2.5 text-left">Sensor</th>
                  <th className="label-mono px-4 py-2.5 text-left">Road</th>
                  <th className="label-mono px-4 py-2.5 text-left">Junction</th>
                  <th className="label-mono px-4 py-2.5 text-left">Last reading</th>
                  <th className="label-mono px-4 py-2.5 text-left">Status</th>
                  <th className="label-mono px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((sensor) => {
                  const reading = latest.get(sensor.roadName);
                  return (
                    <tr key={sensor.sensorId} className="border-b border-border/60 hover:bg-secondary/40">
                      <td className="px-4 py-3 font-mono text-xs text-primary">{sensor.sensorId}</td>
                      <td className="px-4 py-3">{sensor.roadName}</td>
                      <td className="px-4 py-3 text-muted-foreground">{sensor.junction}</td>
                      <td className="px-4 py-3">
                        {reading && sensor.status !== "OFFLINE" ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-muted-foreground">
                              {reading.vehicleCount} veh · {reading.averageSpeed} km/h
                            </span>
                            <CongestionBadge level={reading.congestionLevel} />
                          </div>
                        ) : (
                          <span className="font-mono text-xs text-muted-foreground">no data</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={sensor.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setEditing(sensor.sensorId);
                              setForm(sensor);
                            }}
                            className="rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:text-primary"
                            aria-label={`Edit ${sensor.sensorId}`}
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              deleteSensor(sensor.sensorId);
                              toast.success(`Sensor ${sensor.sensorId} deleted`);
                            }}
                            className="rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:text-stop"
                            aria-label={`Delete ${sensor.sensorId}`}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                      No sensors match this search.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title={editing ? `EDIT ${editing}` : "ADD SENSOR"} delay={300}>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="label-mono" htmlFor="sensorId">
                Sensor ID
              </label>
              <input
                id="sensorId"
                value={form.sensorId}
                onChange={(e) => setForm({ ...form, sensorId: e.target.value })}
                placeholder="S11"
                className={`${inputClass} mt-1 font-mono`}
              />
            </div>
            <div>
              <label className="label-mono" htmlFor="road">
                Road
              </label>
              <select
                id="road"
                value={form.roadName}
                onChange={(e) => setForm({ ...form, roadName: e.target.value })}
                className={`${inputClass} mt-1`}
              >
                {ROADS.map((r) => (
                  <option key={r.roadId} value={r.roadName}>
                    {r.roadName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-mono" htmlFor="junction">
                Junction
              </label>
              <select
                id="junction"
                value={form.junction}
                onChange={(e) => setForm({ ...form, junction: e.target.value })}
                className={`${inputClass} mt-1`}
              >
                {JUNCTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-mono" htmlFor="status">
                Status
              </label>
              <select
                id="status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as SensorStatus })}
                className={`${inputClass} mt-1`}
              >
                <option value="ONLINE">ONLINE</option>
                <option value="WARNING">WARNING</option>
                <option value="OFFLINE">OFFLINE</option>
              </select>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-transform hover:brightness-110 active:scale-[0.98]"
              >
                <Plus className="size-4" />
                {editing ? "Save changes" : "Add sensor"}
              </button>
              {editing ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setForm(emptyForm);
                  }}
                  className="rounded-md border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-secondary"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
          <p className="mt-4 font-mono text-[10px] leading-relaxed text-muted-foreground">
            Offline sensors are skipped by the collector, exactly like a real dead loop detector.
            Data saved in this browser · last change {formatDateTime(new Date().toISOString())}.
          </p>
        </Panel>
      </div>
    </div>
  );
}
