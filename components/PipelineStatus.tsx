import { CheckCircle, Circle, Loader2, AlertCircle } from "lucide-react";
import { AnalysisStep } from "@/types";

const STEPS = [
  { key: "loading", label: "Video Input" },
  { key: "searching", label: "Marengo Search" },
  { key: "analyzing", label: "Pegasus Analysis" },
  { key: "complete", label: "Safety Report" },
] as const;

const STEP_KEYS = ["loading", "searching", "analyzing", "complete"];

export default function PipelineStatus({ step }: { step: AnalysisStep }) {
  const currentIndex = STEP_KEYS.indexOf(step);

  return (
    <div className="flex items-start justify-center gap-1 py-4">
      {STEPS.map((s, i) => {
        const done = currentIndex > i;
        const active = STEP_KEYS[currentIndex] === s.key;
        const isError = step === "error";

        return (
          <div key={s.key} className="flex items-center">
            <div className="flex flex-col items-center gap-1 w-32">
              {isError && active ? (
                <AlertCircle className="w-6 h-6 text-red-400" />
              ) : done ? (
                <CheckCircle className="w-6 h-6 text-green-400" />
              ) : active ? (
                <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
              ) : (
                <Circle className="w-6 h-6 text-gray-700" />
              )}
              <span
                className={`text-xs font-medium text-center leading-tight ${
                  done
                    ? "text-green-400"
                    : active
                    ? "text-blue-400"
                    : "text-gray-600"
                }`}
              >
                {s.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`h-px w-8 mb-4 ${
                  done ? "bg-green-600" : "bg-gray-800"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
