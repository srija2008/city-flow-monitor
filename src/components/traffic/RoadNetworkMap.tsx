import { useMemo } from "react";
import {
  JUNCTION_POSITIONS,
  congestionPercent,
  type Road,
  type RoadStats,
} from "@/lib/traffic-engine";
import { cn } from "@/lib/utils";

interface Props {
  roads: Road[];
  stats: RoadStats[];
  selectedRoad?: string | null;
  onSelectRoad?: (roadName: string) => void;
  onSelectJunction?: (junction: string) => void;
  className?: string;
}

const levelStroke = {
  LOW: "var(--go)",
  MEDIUM: "var(--caution)",
  HIGH: "var(--stop)",
} as const;

export function RoadNetworkMap({
  roads,
  stats,
  selectedRoad,
  onSelectRoad,
  onSelectJunction,
  className,
}: Props) {
  const statByRoad = useMemo(() => new Map(stats.map((s) => [s.roadName, s])), [stats]);

  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-full", className)} role="img" aria-label="City road network graph">
      {roads.map((road) => {
        const a = JUNCTION_POSITIONS[road.startJunction];
        const b = JUNCTION_POSITIONS[road.endJunction];
        if (!a || !b) return null;
        const stat = statByRoad.get(road.roadName);
        const level = stat?.congestionLevel ?? "LOW";
        const active = selectedRoad === road.roadName;
        const intensity = stat ? congestionPercent(stat.vehicles, stat.speed) : 20;

        return (
          <g key={road.roadId} className="cursor-pointer" onClick={() => onSelectRoad?.(road.roadName)}>
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={levelStroke[level]}
              strokeWidth={active ? 2.2 : 1.1}
              strokeOpacity={active ? 0.9 : 0.35}
              strokeLinecap="round"
            />
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={levelStroke[level]}
              strokeWidth={active ? 1.2 : 0.7}
              className="flow-line"
              style={{ animationDuration: `${Math.max(0.6, 2.4 - intensity / 60)}s` }}
              strokeLinecap="round"
            />
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={4} />
            <text
              x={(a.x + b.x) / 2}
              y={(a.y + b.y) / 2 - 1.4}
              textAnchor="middle"
              className="fill-muted-foreground font-mono"
              style={{ fontSize: 2.1 }}
            >
              {road.travelMinutes}m
            </text>
          </g>
        );
      })}

      {Object.entries(JUNCTION_POSITIONS).map(([junction, p]) => {
        const letter = junction.replace("Junction ", "");
        return (
          <g key={junction} className="cursor-pointer" onClick={() => onSelectJunction?.(junction)}>
            <circle cx={p.x} cy={p.y} r={3.6} fill="var(--card)" stroke="var(--primary)" strokeWidth={0.7} />
            <text
              x={p.x}
              y={p.y + 1.2}
              textAnchor="middle"
              className="fill-foreground font-mono font-medium"
              style={{ fontSize: 3 }}
            >
              {letter}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
