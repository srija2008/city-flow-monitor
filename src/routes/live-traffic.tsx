import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowUpDown, Loader2, RefreshCw, Search } from "lucide-react";
import { useTraffic } from "@/lib/traffic-store";
import {
  congestionPercent,
  formatDateTime,
  sortRoadStats,
  type CongestionLevel,
  type SortKey,
} from "@/lib/traffic-engine";
import { CongestionBadge, IntensityBar, Panel, StatCard } from "@/components/traffic/primitives";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/live-traffic")({
  head: () => ({
    meta: [
      { title: "Live Traffic | Smart City Traffic Sensor System" },
      {
        name: "description",
        content:
          "Current vehicle counts, average speeds and congestion status for every monitored road, with search, filters and sorting.",
      },
      { property: "og:title", content: "Live Traffic Board" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "Current vehicle counts, speeds and congestion for every monitored road.",
      },
    ],
  }),
  component: LiveTrafficPage,
});

const selectClass =
  "rounded-md border border-border bg-card px-2.5 py-2 font-mono text-[11px] text-foreground outline-none focus:ring-1 focus:ring-primary";

function LiveTrafficPage() {
  const { stats, readings, latest, generateReadings, busy, queueSize, lastUpdated } = useTraffic();
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<"ALL" | CongestionLevel>("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("vehicles");
  const [desc, setDesc] = useState(true);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = stats.filter(
      (s) => (level === "ALL" || s.congestionLevel === level) && s.roadName.toLowerCase().includes(q),
    );
    return sortRoadStats(filtered, sortKey, desc);
  }, [stats, query, level, sortKey, desc]);

  const cityVehicles = stats.reduce((s, r) => s + r.vehicles, 0);
  const avgSpeed = stats.length
    ? Math.round(stats.reduce((s, r) => s + r.speed, 0) / stats.length)
    : 0;

  return (
    <div className="space-y-5">
      <div className="rise flex flex-wrap items-end justify-between gap-5 border-b border-border pb-6">
        <div>
          <div className="label-mono text-primary">Operations / live traffic</div>
          <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Live traffic</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Latest reading per road · updated {formatDateTime(lastUpdated)}
          </p>
        </div>
        <Button
          onClick={() => generateReadings()}
          disabled={busy}
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          {busy ? `Queue ${queueSize}` : "Refresh data"}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Roads monitored" value={stats.length} delay={40} />
        <StatCard label="Vehicles on road now" value={cityVehicles} tone="cyan" delay={90} />
        <StatCard label="City average speed" value={avgSpeed} hint="km/h" tone="go" delay={140} />
        <StatCard label="Stored readings" value={readings.length} delay={190} />
      </div>

      <Panel
        title="ROAD STATUS"
        delay={240}
        bodyClassName="p-0"
        right={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5">
              <Search className="size-3.5 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search road…"
                className="w-32 bg-transparent font-mono text-[11px] outline-none placeholder:text-muted-foreground"
              />
            </div>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as typeof level)}
              className={selectClass}
            >
              <option value="ALL">All congestion</option>
              <option value="HIGH">High only</option>
              <option value="MEDIUM">Medium only</option>
              <option value="LOW">Low only</option>
            </select>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className={selectClass}
            >
              <option value="vehicles">Sort: vehicles</option>
              <option value="speed">Sort: speed</option>
              <option value="congestion">Sort: congestion</option>
              <option value="roadName">Sort: road name</option>
            </select>
            <Button variant="outline" size="sm"
              onClick={() => setDesc((d) => !d)}
              className="gap-1 font-mono text-[11px]"
              aria-label="Reverse sort order"
            >
              <ArrowUpDown className="size-3" />
              {desc ? "DESC" : "ASC"}
            </Button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="label-mono px-4 py-2.5 text-left">Road</th>
                <th className="label-mono px-4 py-2.5 text-left">Sensor</th>
                <th className="label-mono px-4 py-2.5 text-right">Vehicles</th>
                <th className="label-mono px-4 py-2.5 text-right">Speed</th>
                <th className="label-mono px-4 py-2.5 text-left">Load</th>
                <th className="label-mono px-4 py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const reading = latest.get(row.roadName);
                return (
                  <tr key={row.roadName} className="border-b border-border/60 hover:bg-secondary/40">
                    <td className="px-4 py-3 font-medium">{row.roadName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      {reading?.sensorId ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{row.vehicles}</td>
                    <td className="px-4 py-3 text-right font-mono text-muted-foreground">
                      {row.speed} km/h
                    </td>
                    <td className="w-40 px-4 py-3">
                      <IntensityBar
                        percent={congestionPercent(row.vehicles, row.speed)}
                        level={row.congestionLevel}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <CongestionBadge level={row.congestionLevel} />
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    No roads match this search or filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
