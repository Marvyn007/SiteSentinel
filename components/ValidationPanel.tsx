"use client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

interface Metrics {
  precision: number;
  recall: number;
  f1: number;
  tp: number;
  fp: number;
  fn: number;
}

function computeMetrics(tp: number, fp: number, fn: number): Metrics {
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 =
    precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return { precision, recall, f1, tp, fp, fn };
}

function MetricBar({ label, value, color }: { label: string; value: number; color: string }) {
  const pct = Math.round(value * 100);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-gray-400">{label}</span>
        <span className={`font-mono font-bold ${color}`}>{pct}%</span>
      </div>
      <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color.replace("text-", "bg-")}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function ValidationPanel({ total }: { total: number }) {
  const [tp, setTp] = useState(String(Math.min(total, 8)));
  const [fp, setFp] = useState("2");
  const [fn, setFn] = useState("1");
  const [metrics, setMetrics] = useState<Metrics | null>(null);

  function handleCompute() {
    const tpN = Math.max(0, parseInt(tp) || 0);
    const fpN = Math.max(0, parseInt(fp) || 0);
    const fnN = Math.max(0, parseInt(fn) || 0);
    setMetrics(computeMetrics(tpN, fpN, fnN));
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        {(
          [
            { label: "True Positives (TP)", key: "tp", value: tp, set: setTp, hint: "AI flagged, actually violated" },
            { label: "False Positives (FP)", key: "fp", value: fp, set: setFp, hint: "AI flagged, actually safe" },
            { label: "False Negatives (FN)", key: "fn", value: fn, set: setFn, hint: "AI missed, actually violated" },
          ] as const
        ).map(({ label, value, set, hint }) => (
          <div key={label} className="space-y-1.5">
            <Label className="text-gray-300 text-xs font-medium">{label}</Label>
            <Input
              type="number"
              min={0}
              value={value}
              onChange={(e) => set(e.target.value)}
              className="bg-gray-900 border-gray-700 text-white font-mono"
            />
            <p className="text-xs text-gray-600">{hint}</p>
          </div>
        ))}
      </div>

      <Button
        onClick={handleCompute}
        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
      >
        Compute Metrics
      </Button>

      {metrics && (
        <div className="space-y-4 pt-2">
          <MetricBar label="Precision" value={metrics.precision} color="text-blue-400" />
          <MetricBar label="Recall" value={metrics.recall} color="text-purple-400" />
          <MetricBar label="F1 Score" value={metrics.f1} color="text-green-400" />

          <div className="border border-gray-800 rounded-lg p-4 text-xs text-gray-500 space-y-1 font-mono">
            <div>TP={metrics.tp} FP={metrics.fp} FN={metrics.fn}</div>
            <div>
              Precision = {metrics.tp}/{metrics.tp + metrics.fp} ={" "}
              {(metrics.precision * 100).toFixed(1)}%
            </div>
            <div>
              Recall = {metrics.tp}/{metrics.tp + metrics.fn} ={" "}
              {(metrics.recall * 100).toFixed(1)}%
            </div>
            <div>F1 = {(metrics.f1 * 100).toFixed(1)}%</div>
          </div>
        </div>
      )}
    </div>
  );
}
