import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Route as RouteIcon } from "lucide-react";
import { useTraffic } from "@/lib/traffic-store";
import { JUNCTIONS, congestionPercent } from "@/lib/traffic-engine";
import { CongestionBadge, IntensityBar, Panel } from "@/components/traffic/primitives";
import { RoadNetworkMap } from "@/components/traffic/RoadNetworkMap";

export const Route = createFileRoute("/road-network")({
  head: () => ({
    meta: [
      { title: "Road Network Graph | Smart City Traffic Sensor System" },
      {
        name: "description",
        content:
          "City road network as a weighted graph: junctions as vertices, roads as edges, BFS route finding and live traffic intensity.",
      },
      { property: "og:title", content: "Road Network Graph" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "Junctions as vertices, roads as weighted edges, BFS route finding.",
      },
    ],
  }),
  component: RoadNetworkPage,
});

const selectClass =
  "rounded-md border border-border bg-background px-2.5 py-2 text-sm outline-none focus:ring-1 focus:ring-primary";

function RoadNetworkPage() {
  const { roads, stats, graph } = useTraffic();
  const [selectedRoad, setSelectedRoad] = useState<string | null>("Main Road");
  const [selectedJunction, setSelectedJunction] = useState<string | null>(null);
  const [from, setFrom] = useState<string>(JUNCTIONS[0]);
  const [to, setTo] = useState<string>(JUNCTIONS[5]);

  const route = useMemo(() => graph.bfsRoute(from, to), [graph, from, to]);
  const road = roads.find((r) => r.roadName === selectedRoad);
  const stat = stats.find((s) => s.roadName === selectedRoad);
  const junctionEdges = selectedJunction ? graph.neighbours(selectedJunction) : [];
  const reachable = selectedJunction ? graph.reachable(selectedJunction) : [];

  return (
    <div className="space-y-5">
      <div className="rise border-b border-border pb-6">
        <div className="label-mono text-primary">Operations / road network</div>
        <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Road network</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          8 junctions (vertices) connected by 10 roads (edges). Edge weight = travel minutes, edge colour
          = live congestion. Click any road or junction.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Panel
          title="CITY GRAPH"
          delay={60}
          right={
            <span className="flex gap-2 font-mono text-[10px]">
              <span className="text-go">● low</span>
              <span className="text-caution">● medium</span>
              <span className="text-stop">● high</span>
            </span>
          }
        >
          <div className="aspect-[4/3] w-full rounded-md bg-background/60 p-2">
            <RoadNetworkMap
              roads={roads}
              stats={stats}
              selectedRoad={selectedRoad}
              onSelectRoad={(r) => {
                setSelectedRoad(r);
                setSelectedJunction(null);
              }}
              onSelectJunction={(j) => {
                setSelectedJunction(j);
                setSelectedRoad(null);
              }}
            />
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel title="SELECTION DETAILS" delay={120}>
            {road && stat ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xl font-semibold tracking-wide">
                    {road.roadName}
                  </span>
                  <CongestionBadge level={stat.congestionLevel} />
                </div>
                <IntensityBar
                  percent={congestionPercent(stat.vehicles, stat.speed)}
                  level={stat.congestionLevel}
                />
                <dl className="grid grid-cols-2 gap-3 font-mono text-xs">
                  <div>
                    <dt className="label-mono">Connects</dt>
                    <dd>
                      {road.startJunction.replace("Junction ", "")} ↔{" "}
                      {road.endJunction.replace("Junction ", "")}
                    </dd>
                  </div>
                  <div>
                    <dt className="label-mono">Distance</dt>
                    <dd>{road.distanceKm} km</dd>
                  </div>
                  <div>
                    <dt className="label-mono">Current traffic</dt>
                    <dd>{stat.vehicles} vehicles</dd>
                  </div>
                  <div>
                    <dt className="label-mono">Average speed</dt>
                    <dd>{stat.speed} km/h</dd>
                  </div>
                  <div>
                    <dt className="label-mono">Peak recorded</dt>
                    <dd>{stat.peakVehicles} vehicles</dd>
                  </div>
                  <div>
                    <dt className="label-mono">Travel time</dt>
                    <dd>{road.travelMinutes} min</dd>
                  </div>
                </dl>
              </div>
            ) : selectedJunction ? (
              <div className="space-y-3">
                <span className="font-display text-xl font-semibold tracking-wide">
                  {selectedJunction}
                </span>
                <div>
                  <div className="label-mono">Connected roads (adjacency list)</div>
                  <ul className="mt-1.5 space-y-1">
                    {junctionEdges.map((e) => (
                      <li key={`${e.roadName}-${e.to}`} className="font-mono text-xs">
                        {e.roadName} → {e.to.replace("Junction ", "")} · {e.minutes} min
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="label-mono">Reachable via BFS</div>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {reachable.map((j) => j.replace("Junction ", "")).join(" · ")}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Select a road or junction on the graph.</p>
            )}
          </Panel>

          <Panel title="BFS ROUTE FINDER" delay={180}>
            <div className="flex flex-wrap items-center gap-2">
              <select value={from} onChange={(e) => setFrom(e.target.value)} className={selectClass}>
                {JUNCTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
              <RouteIcon className="size-4 text-muted-foreground" />
              <select value={to} onChange={(e) => setTo(e.target.value)} className={selectClass}>
                {JUNCTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>

            {route ? (
              <div className="mt-4 space-y-2">
                <div className="font-mono text-sm text-primary">
                  {route.path.map((p) => p.replace("Junction ", "")).join(" → ")}
                </div>
                <div className="font-mono text-xs text-muted-foreground">
                  {route.roads.join(" · ") || "same junction"}
                </div>
                <div className="font-mono text-xs">
                  {route.path.length - 1} hops · {route.minutes} minutes total
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-stop">No route — these junctions are not connected.</p>
            )}
          </Panel>
        </div>
      </div>

      <Panel title="ADJACENCY TABLE" delay={240} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="label-mono px-4 py-2.5 text-left">Road (edge)</th>
                <th className="label-mono px-4 py-2.5 text-left">From</th>
                <th className="label-mono px-4 py-2.5 text-left">To</th>
                <th className="label-mono px-4 py-2.5 text-right">Distance</th>
                <th className="label-mono px-4 py-2.5 text-right">Weight</th>
                <th className="label-mono px-4 py-2.5 text-right">Congestion</th>
              </tr>
            </thead>
            <tbody>
              {roads.map((r) => {
                const s = stats.find((x) => x.roadName === r.roadName);
                return (
                  <tr
                    key={r.roadId}
                    onClick={() => {
                      setSelectedRoad(r.roadName);
                      setSelectedJunction(null);
                    }}
                    className="cursor-pointer border-b border-border/60 hover:bg-secondary/40"
                  >
                    <td className="px-4 py-3 font-medium">{r.roadName}</td>
                    <td className="px-4 py-3 text-muted-foreground">{r.startJunction}</td>
                    <td className="px-4 py-3 text-muted-foreground">{r.endJunction}</td>
                    <td className="px-4 py-3 text-right font-mono">{r.distanceKm} km</td>
                    <td className="px-4 py-3 text-right font-mono">{r.travelMinutes} min</td>
                    <td className="px-4 py-3 text-right">
                      {s ? <CongestionBadge level={s.congestionLevel} /> : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
