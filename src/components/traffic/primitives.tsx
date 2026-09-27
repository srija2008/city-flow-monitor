import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { CongestionLevel, SensorStatus } from "@/lib/traffic-engine";

/* ---------- count-up number ---------- */

export function CountUp({
  value,
  duration = 900,
  className,
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(origin + (value - origin) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    // Fallback: if animation frames are throttled, land on the real number anyway.
    const settle = setTimeout(() => {
      cancelAnimationFrame(frame);
      from.current = value;
      setDisplay(value);
    }, duration + 120);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, [value, duration]);

  return <span className={className}>{display.toLocaleString("en-IN")}</span>;
}

/* ---------- congestion badge ---------- */

const congestionClass: Record<CongestionLevel, string> = {
  LOW: "bg-go/15 text-go ring-go/30",
  MEDIUM: "bg-caution/15 text-caution ring-caution/30",
  HIGH: "bg-stop/15 text-stop ring-stop/30",
};

export function CongestionBadge({
  level,
  className,
}: {
  level: CongestionLevel;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 font-mono text-[10px] font-medium ring-1",
        congestionClass[level],
        className,
      )}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current" />
      {level}
    </span>
  );
}

/* ---------- sensor status pill ---------- */

const statusClass: Record<SensorStatus, string> = {
  ONLINE: "bg-go/15 text-go ring-go/30",
  WARNING: "bg-caution/15 text-caution ring-caution/30",
  OFFLINE: "bg-muted text-muted-foreground ring-border",
};

export function StatusPill({ status }: { status: SensorStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 font-mono text-[10px] ring-1",
        statusClass[status],
      )}
    >
      <span
        className={cn("size-1.5 shrink-0 rounded-full bg-current", status !== "OFFLINE" && "pulse-dot")}
      />
      {status}
    </span>
  );
}

/* ---------- panel shell ---------- */

export function Panel({
  title,
  right,
  className,
  bodyClassName,
  delay = 0,
  children,
}: {
  title?: string;
  right?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <section
       className={cn("panel rise overflow-hidden", className)}
      style={{ animationDelay: `${delay}ms` }}
    >
      {title ? (
         <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
           <h2 className="font-display text-sm font-semibold text-foreground">{title}</h2>
          {right}
        </header>
      ) : null}
       <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/* ---------- stat card ---------- */

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  delay = 0,
}: {
  label: string;
  value: number;
  hint?: string;
  tone?: "default" | "go" | "caution" | "stop" | "cyan";
  delay?: number;
}) {
  const toneClass =
    tone === "go"
      ? "text-go"
      : tone === "caution"
        ? "text-caution"
        : tone === "stop"
          ? "text-stop"
          : tone === "cyan"
            ? "text-cyan"
            : "text-foreground";

  return (
     <div className="panel rise flex min-h-32 flex-col justify-between border-t-2 border-t-primary/50 p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="label-mono">{label}</div>
       <div className={cn("mt-3 font-display text-3xl leading-none font-semibold", toneClass)}>
        <CountUp value={value} />
      </div>
      {hint ? <div className="mt-1.5 font-mono text-[10px] text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

/* ---------- intensity bar ---------- */

export function IntensityBar({ percent, level }: { percent: number; level: CongestionLevel }) {
  const fill = level === "HIGH" ? "bg-stop" : level === "MEDIUM" ? "bg-caution" : "bg-go";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn("bar-fill h-full rounded-full", fill)}
        style={{ width: `${Math.min(100, Math.max(3, percent))}%` }}
      />
    </div>
  );
}
