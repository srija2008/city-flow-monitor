import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Brain, Loader2 } from "lucide-react";
import { useTraffic } from "@/lib/traffic-store";
import { congestionPercent, formatDateTime } from "@/lib/traffic-engine";
import { CongestionBadge, CountUp, Panel, StatCard } from "@/components/traffic/primitives";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/predictions")({
  head: () => ({
    meta: [
      { title: "AI Traffic Forecast | Smart City Traffic Sensor System" },
      {
        name: "description",
        content:
          "Machine-learning congestion forecast per road: predicted vehicle count, speed, congestion level, confidence and contributing factors.",
      },
      { property: "og:title", content: "AI Traffic Forecast" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "Predicted vehicle count, congestion level and confidence per road.",
      },
    ],
  }),
  component: PredictionsPage,
});

function PredictionsPage() {
  const { predictions, stats, runPrediction, busy } = useTraffic();
  const [hours, setHours] = useState(3);
  const [openId, setOpenId] = useState<number | null>(predictions[0]?.predictionId ?? null);

  const hotspots = predictions.filter((p) => p.congestionLevel !== "LOW");
  const avgConfidence = predictions.length
    ? Math.round(predictions.reduce((s, p) => s + p.confidence, 0) / predictions.length)
    : 0;

  return (
    <div className="space-y-5">
      <div className="rise flex flex-wrap items-end justify-between gap-5 border-b border-border pb-6">
        <div>
          <div className="label-mono text-primary">Insights / predictions</div>
          <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Traffic forecasts</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            A ridge-regression model is trained per road on the stored readings. It predicts vehicle count
            and average speed; the congestion level is then derived from those two numbers using the same
            rule the Java processor uses — no invented results.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="rounded-md border border-border bg-card px-2.5 py-2 font-mono text-[11px] outline-none focus:ring-1 focus:ring-primary"
          >
            <option value={1}>+1 hour</option>
            <option value={3}>+3 hours</option>
            <option value={6}>+6 hours</option>
            <option value={15}>next morning peak</option>
            <option value={24}>tomorrow, same hour</option>
          </select>
          <Button
            onClick={() => runPrediction(hours)}
            disabled={busy}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Brain className="size-4" />}
            {busy ? "Training model…" : "Run prediction"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Roads forecast" value={predictions.length} delay={40} />
        <StatCard label="Predicted hotspots" value={hotspots.length} tone="stop" delay={90} />
        <StatCard label="Avg confidence (R²)" value={avgConfidence} hint="%" tone="cyan" delay={140} />
        <StatCard
          label="Peak predicted volume"
          value={predictions[0]?.predictedVehicleCount ?? 0}
          tone="caution"
          delay={190}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {predictions.map((p, i) => {
          const current = stats.find((s) => s.roadName === p.roadName);
          const load = congestionPercent(p.predictedVehicleCount, p.predictedSpeed);
          const open = openId === p.predictionId;
          return (
            <Panel
              key={p.predictionId}
              delay={220 + i * 30}
              bodyClassName="p-4"
              className="cursor-pointer"
            >
              <Button variant="ghost"
                onClick={() => setOpenId(open ? null : p.predictionId)}
                aria-expanded={open}
                className="h-auto w-full flex-col items-stretch p-0 text-left hover:bg-transparent"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-display text-lg font-semibold tracking-wide">{p.roadName}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {formatDateTime(p.predictionTime)}
                    </div>
                  </div>
                  <CongestionBadge level={p.congestionLevel} />
                </div>

                <div className="mt-3 flex items-end justify-between font-mono text-[11px]">
                  <span className="text-muted-foreground">Predicted load</span>
                  <span className="text-primary">{load}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="bar-fill h-full rounded-full bg-primary"
                    style={{ width: `${load}%` }}
                  />
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                  <div>
                    <div className="label-mono">Vehicles</div>
                    <div className="font-display text-xl leading-none font-semibold">
                      <CountUp value={p.predictedVehicleCount} />
                    </div>
                  </div>
                  <div>
                    <div className="label-mono">Speed</div>
                    <div className="font-display text-xl leading-none font-semibold">
                      {p.predictedSpeed}
                    </div>
                  </div>
                  <div>
                    <div className="label-mono">Confidence</div>
                    <div className="font-display text-xl leading-none font-semibold text-cyan">
                      {p.confidence}%
                    </div>
                  </div>
                </div>

                {open ? (
                  <div className="mt-3 space-y-1 border-t border-border pt-3">
                    <div className="label-mono">Factors used by the model</div>
                    {p.factors.map((f) => (
                      <div key={f} className="font-mono text-[10px] text-muted-foreground">
                        · {f}
                      </div>
                    ))}
                    {current ? (
                      <div className="mt-2 font-mono text-[10px] text-muted-foreground">
                        current reading: {current.vehicles} veh · {current.speed} km/h ·{" "}
                        {current.congestionLevel}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-3 font-mono text-[10px] text-muted-foreground">
                    tap for factors & comparison
                  </div>
                )}
              </Button>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
