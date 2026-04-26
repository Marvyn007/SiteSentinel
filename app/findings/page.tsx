"use client";
import { useEffect, useState, useRef } from "react";
import VideoPlayer, { VideoPlayerHandle } from "@/components/VideoPlayer";
import FindingsTable from "@/components/FindingsTable";
import { SafetyFinding, Zone } from "@/types";
import { Button } from "@/components/ui/button";
import { Download, AlertTriangle, VideoOff, Cpu, Activity, Users, Layers, Zap } from "lucide-react";
import { AnalysisMode } from "@/types";

interface SessionData {
  videoUrl: string;
  findings: SafetyFinding[];
  isMockData?: boolean;
  sessionId?: string;
  analysisMode?: AnalysisMode;
}

function isPlayableUrl(url: string | undefined): boolean {
  if (!url) return false;
  return url.startsWith("https://") || url.startsWith("http://") || url.startsWith("/api/stream");
}

const ZONE_COLORS: Record<Zone, string> = {
  "Entry Zone": "bg-blue-900/40 border-blue-700 text-blue-300",
  "Equipment Zone": "bg-orange-900/40 border-orange-700 text-orange-300",
  "Restricted Zone": "bg-red-900/40 border-red-700 text-red-300",
  "Excavation Zone": "bg-yellow-900/40 border-yellow-700 text-yellow-300",
  "Elevated Work Zone": "bg-purple-900/40 border-purple-700 text-purple-300",
  "General Site": "bg-gray-800/60 border-gray-700 text-gray-300",
};

const MODE_LABELS: Record<AnalysisMode, { label: string; color: string; icon: React.ReactNode }> = {
  marengo_first: {
    label: "Marengo → Pegasus (default)",
    color: "bg-green-900/50 border-green-700 text-green-300",
    icon: <Zap className="w-3 h-3" />,
  },
  ensemble: {
    label: "Ensemble (Marengo + Pegasus concurrent)",
    color: "bg-indigo-900/50 border-indigo-700 text-indigo-300",
    icon: <Layers className="w-3 h-3" />,
  },
  marengo_pegasus: {
    label: "Marengo + Pegasus (clip-only)",
    color: "bg-purple-900/50 border-purple-700 text-purple-300",
    icon: <Cpu className="w-3 h-3" />,
  },
  pegasus_only: {
    label: "Pegasus (full-video)",
    color: "bg-blue-900/50 border-blue-700 text-blue-300",
    icon: <Activity className="w-3 h-3" />,
  },
  mock: {
    label: "Demo mode",
    color: "bg-amber-900/50 border-amber-700 text-amber-300",
    icon: <Users className="w-3 h-3" />,
  },
};

// ── Validation metrics ────────────────────────────────────────────────────────

interface ValidationState {
  tp: number;  // true positives
  fp: number;  // false positives
  fn: number;  // false negatives
}

function calcMetrics(v: ValidationState) {
  const precision = v.tp + v.fp > 0 ? v.tp / (v.tp + v.fp) : 0;
  const recall = v.tp + v.fn > 0 ? v.tp / (v.tp + v.fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return { precision, recall, f1 };
}

function MetricBox({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  const color = pct >= 80 ? "text-green-400" : pct >= 50 ? "text-yellow-400" : "text-red-400";
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 text-center">
      <div className={`text-2xl font-bold font-mono ${color}`}>{pct}%</div>
      <div className="text-gray-500 text-xs mt-1">{label}</div>
    </div>
  );
}

// ── Zone diagram ──────────────────────────────────────────────────────────────

function ZoneDiagram({ findings }: { findings: SafetyFinding[] }) {
  const zones: Zone[] = ["Entry Zone", "Equipment Zone", "Restricted Zone", "General Site"];
  const counts = Object.fromEntries(
    zones.map((z) => [z, findings.filter((f) => f.zone === z).length])
  ) as Record<Zone, number>;

  const highCounts = Object.fromEntries(
    zones.map((z) => [z, findings.filter((f) => f.zone === z && f.severity === "high").length])
  ) as Record<Zone, number>;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {zones.map((zone) => (
        <div
          key={zone}
          className={`border rounded-lg px-4 py-3 text-center ${ZONE_COLORS[zone]}`}
        >
          <div className="text-2xl font-bold font-mono">{counts[zone]}</div>
          <div className="text-xs mt-1 font-medium">{zone}</div>
          {highCounts[zone] > 0 && (
            <div className="text-xs mt-1 text-red-400">{highCounts[zone]} high</div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function FindingsPage() {
  const [data, setData] = useState<SessionData | null>(null);
  const [selected, setSelected] = useState<SafetyFinding | null>(null);
  const [filter, setFilter] = useState<"all" | "high" | "medium" | "low">("all");
  const [validation, setValidation] = useState<ValidationState>({ tp: 0, fp: 0, fn: 0 });
  const videoRef = useRef<VideoPlayerHandle>(null);

  useEffect(() => {
    const stored = localStorage.getItem("latestSession");
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as SessionData;
        setData(parsed);
        // Pre-fill TP with findings count as a starting point
        setValidation((v) => ({ ...v, tp: parsed.findings.length }));
      } catch {
        /* ignore */
      }
    }
  }, []);

  function handleSelect(f: SafetyFinding) {
    setSelected(f);
    videoRef.current?.seekTo(f.clipStartSeconds);
  }

  function handleExport(format: "json" | "csv" | "markdown") {
    const ext = format === "markdown" ? "md" : format;
    const link = document.createElement("a");
    link.href = `/api/export?format=${format}${data?.sessionId ? `&sessionId=${data.sessionId}` : ""}`;
    link.download = `sitesentinel-report.${ext}`;
    link.click();
  }

  if (!data) {
    return (
      <div className="text-center py-20 space-y-4">
        <p className="text-gray-500">No analysis results found.</p>
        <a href="/analyze" className="text-blue-400 hover:underline text-sm">
          Run an analysis →
        </a>
      </div>
    );
  }

  const { findings, videoUrl, isMockData, analysisMode } = data;
  const canPlay = isPlayableUrl(videoUrl);
  const visible = filter === "all" ? findings : findings.filter((f) => f.severity === filter);
  const modeInfo = MODE_LABELS[analysisMode ?? "mock"];
  const metrics = calcMetrics(validation);
  const isCleanVideo = !isMockData && findings.length === 0;

  return (
    <div className="space-y-6">
      {/* Mock data banner — shown prominently so it's never missed */}
      {isMockData && (
        <div className="flex items-start gap-3 bg-amber-950/60 border border-amber-700 rounded-xl px-5 py-4">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-amber-300 font-semibold text-sm">Demo data — Bedrock pipeline did not run</p>
            <p className="text-amber-600 text-xs mt-0.5">
              The findings below are simulated examples. Configure your AWS credentials and model IDs in <span className="font-mono">.env</span> to run real analysis with Marengo + Pegasus.
            </p>
          </div>
        </div>
      )}

      {/* Clean video notice — shown when real Bedrock analysis found nothing */}
      {isCleanVideo && (
        <div className="flex items-start gap-3 bg-green-950/40 border border-green-800 rounded-xl px-5 py-4">
          <AlertTriangle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-green-300 font-semibold text-sm">No violations detected by the AI pipeline</p>
            <p className="text-green-700 text-xs mt-0.5">
              Marengo semantic search and Pegasus video analysis both found no PPE violations or unsafe conditions. If you believe violations exist, try re-uploading with better lighting, a longer clip, or use the "Additional concern" field to guide the search.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-white">Safety Review Queue</h1>
          <p className="text-gray-400 text-sm">
            {findings.length} violation{findings.length !== 1 ? "s" : ""} detected — human-in-the-loop safety review queue.
          </p>

          {/* Mode badge */}
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${modeInfo.color}`}>
            {modeInfo.icon}
            {modeInfo.label}
          </div>
        </div>

        {/* Export buttons */}
        <div className="flex gap-2 flex-shrink-0">
          {(["json", "csv", "markdown"] as const).map((fmt) => (
            <Button
              key={fmt}
              variant="outline"
              size="sm"
              className="border-gray-700 text-gray-300 hover:text-white"
              onClick={() => handleExport(fmt)}
            >
              <Download className="w-3 h-3 mr-1" />
              {fmt === "markdown" ? "MD" : fmt.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>

      {/* Video player */}
      <div className="bg-gray-900 rounded-xl p-4 border border-gray-800 space-y-3">
        {canPlay ? (
          <>
            <VideoPlayer ref={videoRef} src={videoUrl} />
            {selected && (
              <div className="flex items-center gap-4 text-sm text-gray-400 font-mono">
                <span className="text-white font-semibold">{selected.violationType}</span>
                <span>Clip: {selected.clipStart} → {selected.clipEnd}</span>
                <span className="text-gray-600">{selected.zone}</span>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-10 gap-3">
            <VideoOff className="w-8 h-8 text-gray-700" />
            <p className="text-gray-500 text-sm">No video preview available</p>
            {videoUrl && (
              <p className="text-gray-700 text-xs font-mono break-all max-w-lg text-center">{videoUrl}</p>
            )}
          </div>
        )}
      </div>

      {/* Zone diagram */}
      {findings.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Site Zone Summary</h2>
          <ZoneDiagram findings={findings} />
        </div>
      )}

      {/* Severity filter + findings table */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-600 mr-1">Filter:</span>
          {(["all", "high", "medium", "low"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                filter === f
                  ? "bg-blue-600 text-white"
                  : "bg-gray-800 text-gray-400 hover:text-white"
              }`}
            >
              {f === "all"
                ? `All (${findings.length})`
                : `${f.charAt(0).toUpperCase() + f.slice(1)} (${findings.filter((x) => x.severity === f).length})`}
            </button>
          ))}
        </div>

        <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
          <FindingsTable findings={visible} selectedId={selected?.id} onSelect={handleSelect} />
        </div>
      </div>

      {/* Validation metrics */}
      <div className="border border-gray-800 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-gray-300">Detection Validation</h2>
          <p className="text-gray-600 text-xs mt-0.5">
            Adjust counts after manual review to calculate precision, recall, and F1.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { key: "tp", label: "True Positives" },
              { key: "fp", label: "False Positives" },
              { key: "fn", label: "False Negatives" },
            ] as const
          ).map(({ key, label }) => (
            <div key={key} className="space-y-1">
              <label className="text-xs text-gray-500">{label}</label>
              <input
                type="number"
                min={0}
                value={validation[key]}
                onChange={(e) =>
                  setValidation((v) => ({ ...v, [key]: Math.max(0, Number(e.target.value)) }))
                }
                className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-1.5 text-white text-sm font-mono text-center focus:outline-none focus:border-blue-600"
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <MetricBox label="Precision" value={metrics.precision} />
          <MetricBox label="Recall" value={metrics.recall} />
          <MetricBox label="F1 Score" value={metrics.f1} />
        </div>
      </div>

      {/* Safety disclaimer */}
      <p className="text-gray-700 text-xs text-center pb-2">
        SiteSentinel AI is a human-in-the-loop safety review queue and does not make legal OSHA compliance determinations. No worker identification or facial recognition is performed.
      </p>
    </div>
  );
}
