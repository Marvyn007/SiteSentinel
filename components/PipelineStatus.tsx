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
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px 0",
        gap: 0,
      }}
    >
      {STEPS.map((s, i) => {
        const done = currentIndex > i;
        const active = STEP_KEYS[currentIndex] === s.key;
        const isError = step === "error";

        return (
          <div key={s.key} style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "6px",
                width: "120px",
              }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: done
                    ? "#E87722"
                    : active && !isError
                    ? "#0C1C3E"
                    : isError && active
                    ? "#FEF2F2"
                    : "#EDE9E3",
                  border: active && !isError ? "2px solid #E87722" : "none",
                  transition: "all 0.2s ease",
                }}
              >
                {isError && active ? (
                  <AlertCircle style={{ width: "18px", height: "18px", color: "#DC2626" }} />
                ) : done ? (
                  <CheckCircle style={{ width: "18px", height: "18px", color: "#FFFFFF" }} />
                ) : active ? (
                  <Loader2
                    style={{
                      width: "18px",
                      height: "18px",
                      color: "#E87722",
                      animation: "spin 1s linear infinite",
                    }}
                  />
                ) : (
                  <Circle style={{ width: "18px", height: "18px", color: "#D8D3CA" }} />
                )}
              </div>

              <span
                style={{
                  fontFamily: "'Barlow Condensed', sans-serif",
                  fontWeight: 700,
                  fontSize: "0.72rem",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  textAlign: "center",
                  color: done
                    ? "#E87722"
                    : active && !isError
                    ? "#0C1C3E"
                    : "#9AA3B4",
                  lineHeight: 1.2,
                }}
              >
                {s.label}
              </span>
            </div>

            {i < STEPS.length - 1 && (
              <div
                style={{
                  width: "48px",
                  height: "2px",
                  marginBottom: "20px",
                  background: done ? "#E87722" : "#D8D3CA",
                  transition: "background 0.3s ease",
                  flexShrink: 0,
                }}
              />
            )}
          </div>
        );
      })}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
