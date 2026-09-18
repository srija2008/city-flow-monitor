import { Link, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import {
  Activity,
  BarChart3,
  Brain,
  Info,
  LayoutGrid,
  Menu,
  Radio,
  Share2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTraffic } from "@/lib/traffic-store";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutGrid },
  { to: "/live-traffic", label: "Live Traffic", icon: Activity },
  { to: "/sensors", label: "Sensors", icon: Radio },
  { to: "/road-network", label: "Road Network", icon: Share2 },
  { to: "/predictions", label: "AI Predictions", icon: Brain },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/about", label: "About Project", icon: Info },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { sensors, readings, busy } = useTraffic();

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-border bg-sidebar transition-transform duration-300 lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-start justify-between px-5 py-5">
          <div>
            <div className="font-display text-xl leading-none font-bold tracking-wide">
              SIGNAL
              <br />
              <span className="text-primary">BOARD</span>
            </div>
            <div className="label-mono mt-1.5">Traffic Ops · v2.1</div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground lg:hidden"
            aria-label="Close navigation"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex flex-col gap-0.5 px-2">
          {NAV.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-primary/10 font-medium text-primary ring-1 ring-primary/25"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-1 border-t border-border px-5 py-4 font-mono text-[10px] text-muted-foreground">
          <div>SENSORS {sensors.length} · READINGS {readings.length.toLocaleString("en-IN")}</div>
          <div className="flex items-center gap-1.5">
            <span className={cn("size-1.5 rounded-full", busy ? "bg-caution pulse-dot" : "bg-go pulse-dot")} />
            {busy ? "PROCESSING QUEUE" : "IDLE · LISTENING"}
          </div>
        </div>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-30 bg-background/70 lg:hidden" onClick={() => setOpen(false)} />
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-card/80 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setOpen(true)}
              className="rounded-md p-1.5 text-muted-foreground hover:text-foreground lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="size-5" />
            </button>
            <h1 className="font-display truncate text-base font-semibold tracking-wide sm:text-lg">
              SMART CITY TRAFFIC MONITORING
            </h1>
            <span className="hidden font-mono text-[10px] text-muted-foreground lg:inline">
              CITY GRID 04
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-md bg-go/10 px-3 py-1.5 ring-1 ring-go/25">
            <span className="pulse-dot size-2 shrink-0 rounded-full bg-go" />
            <span className="font-mono text-[11px] font-medium text-go">SYSTEM ONLINE</span>
          </div>
        </header>

        <main className="board-grid min-w-0 flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
