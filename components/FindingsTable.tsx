"use client";
import { SafetyFinding, Severity } from "@/types";
import { Button } from "@/components/ui/button";
import { Play } from "lucide-react";

const SEVERITY_STYLE: Record<Severity, string> = {
  high: "bg-red-950 text-red-300 border border-red-800",
  medium: "bg-amber-950 text-amber-300 border border-amber-800",
  low: "bg-green-950 text-green-300 border border-green-800",
};

interface Props {
  findings: SafetyFinding[];
  selectedId?: string;
  onSelect: (f: SafetyFinding) => void;
}

export default function FindingsTable({ findings, selectedId, onSelect }: Props) {
  if (findings.length === 0) {
    return (
      <div className="text-center py-16 text-gray-600">
        No likely violations detected in this footage.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="text-xs text-gray-500 uppercase border-b border-gray-800">
          <tr>
            {[
              "Timestamp", "Violation", "Severity", "Confidence",
              "Zone", "Evidence", "Action", "",
            ].map((h) => (
              <th key={h} className="py-3 px-4 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {findings.map((f) => (
            <tr
              key={f.id}
              onClick={() => onSelect(f)}
              className={`border-b border-gray-900 cursor-pointer transition-colors ${
                selectedId === f.id
                  ? "bg-gray-800"
                  : "hover:bg-gray-900/60"
              }`}
            >
              <td className="py-3 px-4 font-mono text-gray-300 whitespace-nowrap">
                {f.timestamp}
              </td>
              <td className="py-3 px-4">
                <div className="font-medium text-white whitespace-nowrap">{f.violationType}</div>
                {f.oshaCitation && (
                  <div className="text-xs text-gray-600 mt-0.5 whitespace-nowrap">{f.oshaCitation}</div>
                )}
              </td>
              <td className="py-3 px-4">
                <span
                  className={`px-2 py-0.5 rounded text-xs font-bold ${SEVERITY_STYLE[f.severity]}`}
                >
                  {f.severity.toUpperCase()}
                </span>
              </td>
              <td className="py-3 px-4 text-gray-300 font-mono">
                {(f.confidence * 100).toFixed(0)}%
              </td>
              <td className="py-3 px-4 text-gray-400 whitespace-nowrap">
                {f.zone}
              </td>
              <td
                className="py-3 px-4 text-gray-400 max-w-xs truncate"
                title={f.evidenceSummary}
              >
                {f.evidenceSummary}
              </td>
              <td
                className="py-3 px-4 text-gray-500 max-w-xs truncate"
                title={f.recommendedAction}
              >
                {f.recommendedAction}
              </td>
              <td className="py-3 px-4">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(f);
                  }}
                  className="text-blue-400 hover:text-blue-300 h-7 px-2"
                >
                  <Play className="w-3 h-3 mr-1" />
                  Jump
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
