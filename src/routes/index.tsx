import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { RefreshCw, Loader2 } from "lucide-react";
import { useTraffic } from "@/lib/traffic-store";
import {
  congestionPercent,
  formatDateTime,
  formatTime,
  sortRoadStats,
} from "@/lib/traffic-engine";
import {
  CongestionBadge,
  CountUp,
  IntensityBar,
  Panel,
  StatCard,
} from "@/components/traffic/primitives";
import { RoadNetworkMap } from "@/components/traffic/RoadNetworkMap";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Traffic Control Dashboard | Smart City Traffic Sensor System" },
      {
        name: "description",
        content:
          "Live city traffic overview: sensor health, road-wise congestion, AI forecast and predicted hotspots in one control-room view.",
      },
      { property: "og:title", content: "Traffic Control Dashboard" },
       { property: "og:type", content: "website" },
       { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "Sensor health, road-wise congestion, AI forecast and predicted hotspots.",
      },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { sensors, readings, stats, predictions, activity, generateReadings, busy, queueSize, roads } =
    useTraffic();
  const [selectedRoad, setSelectedRoad] = useState<string | null>(null);

  const topRoads = useMemo(() => sortRoadStats(stats, "vehicles").slice(0, 6), [stats]);
  const highCongestion = stats.filter((s) => s.congestionLevel === "HIGH").length;
  const hotspots = predictions.filter((p) => p.congestionLevel !== "LOW").slice(0, 3);
  const lead = predictions[0];
  const activeSensors = sensors.filter((s) => s.status === "ONLINE").length;
  const selected = stats.find((s) => s.roadName === selectedRoad);

  return (
     <div className="space-y-6">
       <div className="rise flex flex-wrap items-end justify-between gap-5 border-b border-border pb-6">
        <div>
           <div className="label-mono text-primary">Operations / overview</div>
           <h2 className="mt-2 font-display text-2xl font-semibold text-foreground sm:text-3xl">City traffic overview</h2>
           <p className="mt-2 text-sm text-muted-foreground">Current sensor readings, road conditions, and upcoming congestion.</p>
        </div>
         <Button
          onClick={() => generateReadings()}
          disabled={busy}
           className="min-w-44"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          {busy ? `Processing queue (${queueSize})` : "Collect new readings"}
         </Button>
      </div>

       <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Total Sensors" value={sensors.length} delay={40} />
        <StatCard
          label="Active Sensors"
          value={activeSensors}
          tone="go"
          hint={`${sensors.length - activeSensors} not reporting`}
          delay={90}
        />
        <StatCard label="Total Readings" value={readings.length} delay={140} />
        <StatCard label="High Congestion" value={highCongestion} tone="stop" delay={190} />
        <div className="col-span-2 md:col-span-1"><StatCard label="Predicted Hotspots" value={hotspots.length} tone="caution" delay={240} /></div>
      </section>

       <div className="grid gap-5 xl:grid-cols-5">
         <div className="space-y-5 xl:col-span-3">
          <Panel
            title="LIVE TRAFFIC"
            delay={280}
            bodyClassName="p-2"
            right={
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                  <span className="pulse-dot size-1.5 rounded-full bg-primary" /> streaming
                </span>
                <Link to="/live-traffic" className="font-mono text-[10px] text-primary hover:underline">
                  VIEW ALL →
                </Link>
              </div>
            }
          >
            {topRoads.map((row) => (
               <Button variant="ghost"
                key={row.roadName}
                onClick={() => setSelectedRoad(row.roadName)}
                 aria-label={`Inspect ${row.roadName}`}
                 aria-pressed={selectedRoad === row.roadName}
                 className="flex h-auto min-h-14 w-full items-center justify-start gap-4 rounded-md px-3 py-3 text-left hover:bg-secondary/60 aria-pressed:bg-primary/10"
              >
                <div className="w-36 shrink-0 sm:w-44">
                  <div className="truncate text-sm font-medium">{row.roadName}</div>
                  <div className="font-mono text-[10px] text-muted-foreground">
                    {row.vehicles} veh · {row.speed} km/h
                  </div>
                </div>
                <div className="hidden flex-1 sm:block">
                  <IntensityBar
                    percent={congestionPercent(row.vehicles, row.speed)}
                    level={row.congestionLevel}
                  />
                </div>
                <CongestionBadge level={row.congestionLevel} className="ml-auto sm:ml-0" />
               </Button>
            ))}
          </Panel>

          <Panel
            title="AI TRAFFIC FORECAST"
            delay={320}
            right={
              <span className="font-mono text-[10px] tracking-[0.15em] text-cyan">
                RIDGE REGRESSION · PER ROAD
              </span>
            }
          >
            {lead ? (
              <div className="grid gap-5 sm:grid-cols-[1.4fr_1fr]">
                <div>
                  <div className="font-display text-2xl font-semibold tracking-wide">
                    {lead.roadName}
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    forecast for {formatDateTime(lead.predictionTime)}
                  </div>
                  <div className="mt-4 flex items-end justify-between font-mono text-xs">
                    <span className="text-muted-foreground">Model confidence (R²)</span>
                    <span className="text-primary">{lead.confidence}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="bar-fill h-full rounded-full bg-primary"
                      style={{ width: `${lead.confidence}%` }}
                    />
                  </div>
                  <ul className="mt-4 space-y-1">
                    {lead.factors.map((f) => (
                      <li key={f} className="font-mono text-[10px] text-muted-foreground">
                        · {f}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-1">
                  <div>
                    <div className="label-mono">Expected vehicles</div>
                    <div className="font-display text-2xl leading-none font-semibold">
                      <CountUp value={lead.predictedVehicleCount} />
                    </div>
                  </div>
                  <div>
                    <div className="label-mono">Expected speed</div>
                    <div className="font-display text-2xl leading-none font-semibold">
                      {lead.predictedSpeed} <span className="text-sm">km/h</span>
                    </div>
                  </div>
                  <div>
                    <div className="label-mono">Congestion</div>
                    <div className="mt-1">
                      <CongestionBadge level={lead.congestionLevel} />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Run a prediction to see the forecast.</p>
            )}
          </Panel>
        </div>

         <div className="space-y-5 xl:col-span-2">
          <Panel
            title="ROAD NETWORK"
            delay={360}
            right={
              <span className="flex gap-2 font-mono text-[10px]">
                <span className="text-go">● low</span>
                <span className="text-caution">● med</span>
                <span className="text-stop">● high</span>
              </span>
            }
          >
             <div className="aspect-[4/3] w-full rounded-md bg-background/60 p-1 sm:aspect-[16/10]">
              <RoadNetworkMap
                roads={roads}
                stats={stats}
                selectedRoad={selectedRoad}
                onSelectRoad={setSelectedRoad}
              />
            </div>
            {selected ? (
              <div className="mt-3 rounded-md bg-background/60 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{selected.roadName}</span>
                  <CongestionBadge level={selected.congestionLevel} />
                </div>
                <div className="mt-1 font-mono text-[10px] text-muted-foreground">
                  {selected.vehicles} veh · {selected.speed} km/h · peak {selected.peakVehicles} veh
                </div>
              </div>
            ) : (
               <p className="mt-3 font-mono text-[11px] text-muted-foreground">
                 Select a road to inspect its current conditions · edge labels show travel minutes
              </p>
            )}
          </Panel>

          <Panel title="PREDICTED HOTSPOTS" delay={400} bodyClassName="p-3 space-y-2">
            {hotspots.map((p, i) => (
              <Link
                key={p.predictionId}
                to="/predictions"
                className="flex items-center gap-3 rounded-md bg-background/60 p-3 transition-colors hover:bg-secondary/60"
              >
                <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
                <span className="flex-1 truncate text-sm">{p.roadName}</span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {formatTime(p.predictionTime)}
                </span>
                <CongestionBadge level={p.congestionLevel} />
              </Link>
            ))}
            {hotspots.length === 0 ? (
              <p className="text-sm text-muted-foreground">No congestion expected in the forecast window.</p>
            ) : null}
          </Panel>

          <Panel title="RECENT ACTIVITY · STACK" delay={440} bodyClassName="p-3 space-y-2">
            {activity.slice(0, 5).map((a) => (
              <div key={a.id} className="rounded-md bg-background/60 p-2.5">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-primary">{a.kind}</span>
                  <span className="text-muted-foreground">{formatTime(a.at)}</span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{a.message}</div>
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  );
}
