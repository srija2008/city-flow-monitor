import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Brain, Loader2 } from "lucide-react";
import { useTraffic } from "@/lib/traffic-store";
import { congestionPercent, formatDateTime } from "@/lib/traffic-engine";
import { CongestionBadge, CountUp, Panel, StatCard } from "@/components/traffic/primitives";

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
      <div className="rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label-mono">AI traffic forecast</div>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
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
          <button
            onClick={() => runPrediction(hours)}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-transform hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Brain className="size-4" />}
            {busy ? "Training model…" : "Run prediction"}
          </button>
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
              <button
                onClick={() => setOpenId(open ? null : p.predictionId)}
                className="w-full text-left"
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
              </button>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
