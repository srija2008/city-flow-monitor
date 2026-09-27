import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTraffic } from "@/lib/traffic-store";
import { dailyVolume, hourlyVolume, sortRoadStats } from "@/lib/traffic-engine";
import { Panel } from "@/components/traffic/primitives";

export const Route = createFileRoute("/analytics")({
  head: () => ({
    meta: [
      { title: "Traffic Analytics | Smart City Traffic Sensor System" },
      {
        name: "description",
        content:
          "Charts for hourly traffic volume, road-wise traffic, average speed, congestion mix, daily totals and predicted vs actual traffic.",
      },
      { property: "og:title", content: "Traffic Analytics" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "Hourly volume, road-wise traffic, speed trends and predicted vs actual charts.",
      },
    ],
  }),
  component: AnalyticsPage,
});

const axis = {
  stroke: "var(--muted-foreground)",
  fontSize: 10,
  fontFamily: "var(--font-mono)",
};

const tooltipStyle = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  fontFamily: "var(--font-mono)",
  fontSize: 11,
  color: "var(--foreground)",
};

function AnalyticsPage() {
  const { readings, stats, predictions, roads } = useTraffic();
  const [roadFilter, setRoadFilter] = useState<string>("ALL");
  const [dayFilter, setDayFilter] = useState<string>("ALL");

  const filtered = useMemo(
    () =>
      readings.filter(
        (r) =>
          (roadFilter === "ALL" || r.roadName === roadFilter) &&
          (dayFilter === "ALL" || r.readingTime.slice(0, 10) === dayFilter),
      ),
    [readings, roadFilter, dayFilter],
  );

  const hourly = useMemo(
    () => hourlyVolume(filtered, roadFilter === "ALL" ? undefined : roadFilter),
    [filtered, roadFilter],
  );
  const daily = useMemo(() => dailyVolume(filtered), [filtered]);
  const days = useMemo(
    () => [...new Set(readings.map((r) => r.readingTime.slice(0, 10)))].sort(),
    [readings],
  );
  const roadwise = useMemo(
    () =>
      sortRoadStats(stats, "vehicles").map((s) => ({
        road: s.roadName.replace(" Road", "").replace(" Street", "").replace(" Highway", " Hwy"),
        vehicles: s.vehicles,
        total: s.totalVehicles,
        speed: s.speed,
      })),
    [stats],
  );
  const congestionMix = useMemo(() => {
    const mix = { LOW: 0, MEDIUM: 0, HIGH: 0 };
    for (const r of filtered) mix[r.congestionLevel] += 1;
    return [
      { name: "LOW", value: mix.LOW, color: "var(--go)" },
      { name: "MEDIUM", value: mix.MEDIUM, color: "var(--caution)" },
      { name: "HIGH", value: mix.HIGH, color: "var(--stop)" },
    ];
  }, [filtered]);
  const predictedVsActual = useMemo(
    () =>
      predictions.slice(0, 8).map((p) => ({
        road: p.roadName.replace(" Road", "").replace(" Street", "").replace(" Highway", " Hwy"),
        predicted: p.predictedVehicleCount,
        actual: stats.find((s) => s.roadName === p.roadName)?.vehicles ?? 0,
      })),
    [predictions, stats],
  );

  const selectClass =
    "rounded-md border border-border bg-card px-2.5 py-2 font-mono text-[11px] outline-none focus:ring-1 focus:ring-primary";

  return (
    <div className="space-y-5">
      <div className="rise flex flex-wrap items-end justify-between gap-5 border-b border-border pb-6">
        <div>
          <div className="label-mono text-primary">Insights / analytics</div>
          <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Traffic analytics</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Aggregated with GROUP BY-style logic over {filtered.length.toLocaleString("en-IN")} stored
            readings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={roadFilter}
            onChange={(e) => setRoadFilter(e.target.value)}
            className={selectClass}
          >
            <option value="ALL">All roads</option>
            {roads.map((r) => (
              <option key={r.roadId} value={r.roadName}>
                {r.roadName}
              </option>
            ))}
          </select>
          <select value={dayFilter} onChange={(e) => setDayFilter(e.target.value)} className={selectClass}>
            <option value="ALL">All dates</option>
            {days.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="TRAFFIC VOLUME BY HOUR" delay={60}>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourly}>
                <defs>
                  <linearGradient id="volume" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" {...axis} interval={2} tickLine={false} />
                <YAxis {...axis} tickLine={false} width={38} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="avgVehicles"
                  name="avg vehicles"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  fill="url(#volume)"
                  animationDuration={900}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 font-mono text-[10px] text-muted-foreground">
            Peaks visible at 08:00–10:00 and 17:00–20:00.
          </p>
        </Panel>

        <Panel title="ROAD-WISE TRAFFIC (CURRENT)" delay={100}>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roadwise}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="road" {...axis} tickLine={false} angle={-25} textAnchor="end" height={54} />
                <YAxis {...axis} tickLine={false} width={38} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="vehicles" name="vehicles" fill="var(--cyan)" radius={[3, 3, 0, 0]} animationDuration={900} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="AVERAGE SPEED BY HOUR" delay={140}>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={hourly}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" {...axis} interval={2} tickLine={false} />
                <YAxis {...axis} tickLine={false} width={38} unit="" />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="speed"
                  name="km/h"
                  stroke="var(--go)"
                  strokeWidth={2}
                  dot={false}
                  animationDuration={900}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="CONGESTION MIX" delay={180}>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={congestionMix}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={54}
                  outerRadius={88}
                  paddingAngle={3}
                  animationDuration={900}
                >
                  {congestionMix.map((slice) => (
                    <Cell key={slice.name} fill={slice.color} stroke="var(--card)" />
                  ))}
                </Pie>
                <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="DAILY TRAFFIC TOTAL" delay={220}>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" {...axis} tickLine={false} />
                <YAxis {...axis} tickLine={false} width={46} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="vehicles" name="vehicles" fill="var(--primary)" radius={[3, 3, 0, 0]} animationDuration={900} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="PREDICTED VS CURRENT" delay={260}>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={predictedVsActual}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="road" {...axis} tickLine={false} angle={-25} textAnchor="end" height={54} />
                <YAxis {...axis} tickLine={false} width={38} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 10 }} />
                <Bar dataKey="actual" name="current" fill="var(--muted-foreground)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="predicted" name="predicted" fill="var(--stop)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </div>
  );
}
