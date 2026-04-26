"use client";
import { useEffect, useState } from "react";
import ValidationPanel from "@/components/ValidationPanel";
import { SafetyFinding } from "@/types";
import { AlertTriangle, Info } from "lucide-react";

interface SessionData {
  findings: SafetyFinding[];
  isMockData?: boolean;
}

export default function ValidationPage() {
  const [data, setData] = useState<SessionData | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("latestSession");
    if (stored) {
      try {
        setData(JSON.parse(stored));
      } catch {
        // ignore
      }
    }
  }, []);

  const findings = data?.findings ?? [];
  const high = findings.filter((f) => f.severity === "high").length;
  const medium = findings.filter((f) => f.severity === "medium").length;
  const low = findings.filter((f) => f.severity === "low").length;

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Model Validation</h1>
        <p className="text-gray-400 mt-1 text-sm">
          Compare AI findings against a manual ground-truth review to compute precision, recall, and F1.
        </p>
      </div>

      <div className="flex items-start gap-2 bg-blue-950/40 border border-blue-900/60 rounded-lg px-4 py-3 text-xs text-blue-300">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <span>
          After manually reviewing the footage, enter how many AI-flagged violations were real (TP),
          how many were false alarms (FP), and how many real violations the AI missed (FN).
        </span>
      </div>

      {data?.isMockData && (
        <div className="flex items-center gap-1.5 text-amber-500 text-xs">
          <AlertTriangle className="w-3.5 h-3.5" />
          Demo mode — metrics computed against simulated findings
        </div>
      )}

      {findings.length > 0 && (
        <div className="grid grid-cols-3 gap-4 text-center">
          {[
            { label: "High", count: high, color: "text-red-400" },
            { label: "Medium", count: medium, color: "text-amber-400" },
            { label: "Low", count: low, color: "text-green-400" },
          ].map(({ label, count, color }) => (
            <div key={label} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
              <div className={`text-3xl font-bold ${color}`}>{count}</div>
              <div className="text-xs text-gray-500 mt-1">{label} severity</div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-white mb-4">Enter Ground Truth</h2>
        <ValidationPanel total={findings.length} />
      </div>

      {findings.length === 0 && (
        <div className="text-center py-8 space-y-2">
          <p className="text-gray-500 text-sm">No analysis results to validate.</p>
          <a href="/analyze" className="text-blue-400 hover:underline text-sm">
            Run an analysis first →
          </a>
        </div>
      )}
    </div>
  );
}
