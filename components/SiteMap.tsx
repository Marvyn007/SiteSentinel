"use client";
import { SafetyFinding, Zone } from "@/types";

const ZONES: {
  id: Zone;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  stroke: string;
}[] = [
  {
    id: "Entry Zone",
    label: "Entry Zone",
    x: 10,
    y: 10,
    w: 180,
    h: 175,
    fill: "#1e3a5f",
    stroke: "#3b82f6",
  },
  {
    id: "Equipment Zone",
    label: "Equipment Zone",
    x: 210,
    y: 10,
    w: 180,
    h: 175,
    fill: "#3b2200",
    stroke: "#f59e0b",
  },
  {
    id: "Restricted Zone",
    label: "Restricted Zone",
    x: 10,
    y: 205,
    w: 180,
    h: 175,
    fill: "#3b0000",
    stroke: "#ef4444",
  },
  {
    id: "General Site",
    label: "General Site",
    x: 210,
    y: 205,
    w: 180,
    h: 175,
    fill: "#1a2e1a",
    stroke: "#22c55e",
  },
];

const SEVERITY_COLOR: Record<string, string> = {
  high: "#ef4444",
  medium: "#f59e0b",
  low: "#22c55e",
};

interface Props {
  findings: SafetyFinding[];
  selectedZone: Zone | null;
  onZoneClick: (zone: Zone) => void;
}

function pinPosition(zone: (typeof ZONES)[0], index: number, total: number) {
  const cols = Math.ceil(Math.sqrt(total));
  const col = index % cols;
  const row = Math.floor(index / cols);
  const padX = 28;
  const padY = 36;
  const cellW = (zone.w - padX * 2) / Math.max(cols, 1);
  const cellH = (zone.h - padY * 2) / Math.max(Math.ceil(total / cols), 1);
  return {
    cx: zone.x + padX + col * cellW + cellW / 2,
    cy: zone.y + padY + row * cellH + cellH / 2,
  };
}

export default function SiteMap({ findings, selectedZone, onZoneClick }: Props) {
  const byZone = new Map<Zone, SafetyFinding[]>();
  for (const f of findings) {
    if (!byZone.has(f.zone)) byZone.set(f.zone, []);
    byZone.get(f.zone)!.push(f);
  }

  return (
    <svg
      viewBox="0 0 400 390"
      className="w-full h-auto"
      style={{ background: "#111827", borderRadius: "0.75rem" }}
    >
      {ZONES.map((zone) => {
        const zoneFindings = byZone.get(zone.id) ?? [];
        const isSelected = selectedZone === zone.id;
        return (
          <g key={zone.id} onClick={() => onZoneClick(zone.id)} className="cursor-pointer">
            <rect
              x={zone.x}
              y={zone.y}
              width={zone.w}
              height={zone.h}
              rx={8}
              fill={zone.fill}
              stroke={isSelected ? "#ffffff" : zone.stroke}
              strokeWidth={isSelected ? 2.5 : 1.5}
              opacity={isSelected ? 1 : 0.85}
            />
            <text
              x={zone.x + zone.w / 2}
              y={zone.y + 18}
              textAnchor="middle"
              fill={zone.stroke}
              fontSize={10}
              fontWeight="600"
              fontFamily="system-ui"
            >
              {zone.label}
            </text>
            {zoneFindings.length > 0 && (
              <text
                x={zone.x + zone.w - 10}
                y={zone.y + 18}
                textAnchor="end"
                fill={zone.stroke}
                fontSize={9}
                fontFamily="system-ui"
              >
                ×{zoneFindings.length}
              </text>
            )}
            {zoneFindings.map((f, i) => {
              const { cx, cy } = pinPosition(zone, i, zoneFindings.length);
              const color = SEVERITY_COLOR[f.severity];
              return (
                <g key={f.id}>
                  <circle cx={cx} cy={cy} r={7} fill={color} opacity={0.9} />
                  <text
                    x={cx}
                    y={cy + 4}
                    textAnchor="middle"
                    fill="#fff"
                    fontSize={8}
                    fontWeight="bold"
                    fontFamily="system-ui"
                  >
                    !
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}

      {/* Legend */}
      {[
        { color: "#ef4444", label: "High" },
        { color: "#f59e0b", label: "Medium" },
        { color: "#22c55e", label: "Low" },
      ].map(({ color, label }, i) => (
        <g key={label} transform={`translate(${10 + i * 70}, 368)`}>
          <circle cx={7} cy={7} r={6} fill={color} opacity={0.9} />
          <text x={17} y={11} fill="#9ca3af" fontSize={9} fontFamily="system-ui">
            {label}
          </text>
        </g>
      ))}
    </svg>
  );
}
