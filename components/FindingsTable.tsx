"use client";

import { ReactNode } from "react";
import { SafetyFinding, Severity, ReviewStatus } from "@/types";
import { Play, CheckCircle2, AlertTriangle } from "lucide-react";

const SEVERITY_STYLE: Record<Severity, string> = {
  high: "badge-high",
  medium: "badge-medium",
  low: "badge-low",
};

const REVIEW_ACCENT: Record<ReviewStatus, { bg: string; color: string; border: string; label: string }> = {
  pending: {
    bg: "#F5F2ED",
    color: "#8A95A8",
    border: "#D8D3CA",
    label: "Pending",
  },
  done: {
    bg: "#F0FDF4",
    color: "#15803D",
    border: "#BBF7D0",
    label: "Done",
  },
  needs_attention: {
    bg: "#FFF7ED",
    color: "#C2410C",
    border: "#FDBA74",
    label: "Needs Attention",
  },
};

const ZONE_ACCENT: Record<SafetyFinding["zone"], { bg: string; color: string; border: string }> = {
  "Entry Zone": { bg: "#FFF7ED", color: "#9A3412", border: "#FDBA74" },
  "Equipment Zone": { bg: "#FFF1F2", color: "#BE123C", border: "#FDA4AF" },
  "Restricted Zone": { bg: "#FEF2F2", color: "#B91C1C", border: "#FCA5A5" },
  "Excavation Zone": { bg: "#FFF8F1", color: "#C2410C", border: "#FDBA74" },
  "Elevated Work Zone": { bg: "#FFF0E6", color: "#C2410C", border: "#F3C59A" },
  "General Site": { bg: "#F5F2ED", color: "#4A5568", border: "#D8D3CA" },
};

interface Props {
  findings: SafetyFinding[];
  selectedId?: string;
  reviewById?: Record<string, ReviewStatus>;
  onSelect: (f: SafetyFinding) => void;
  onSetReview?: (finding: SafetyFinding, status: ReviewStatus) => void;
}

function ReviewButton({
  active,
  label,
  tone,
  onClick,
  icon,
}: {
  active: boolean;
  label: string;
  tone: "done" | "needs_attention";
  onClick: () => void;
  icon: ReactNode;
}) {
  const palette =
    tone === "done"
      ? { bg: "#F0FDF4", border: "#BBF7D0", color: "#15803D" }
      : { bg: "#FFF7ED", border: "#FDBA74", color: "#C2410C" };

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        width: "100%",
        borderRadius: 6,
        border: `1px solid ${active ? palette.border : "#D8D3CA"}`,
        background: active ? palette.bg : "#FFFFFF",
        color: active ? palette.color : "#6B7280",
        fontFamily: "'Barlow Condensed', sans-serif",
        fontWeight: 700,
        fontSize: "0.74rem",
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        padding: "7px 10px",
        cursor: "pointer",
        transition: "all 0.15s ease",
      }}
    >
      {icon}
      {label}
    </button>
  );
}

export default function FindingsTable({
  findings,
  selectedId,
  reviewById = {},
  onSelect,
  onSetReview = () => {},
}: Props) {
  const safeReviewById = reviewById ?? {};

  if (findings.length === 0) {
    return (
      <div
        style={{
          textAlign: "center",
          padding: "64px 32px",
          fontFamily: "'DM Sans', sans-serif",
          color: "#9AA3B4",
          fontSize: "0.875rem",
        }}
      >
        No violations detected in this footage.
      </div>
    );
  }

  return (
    <div
      style={{
        width: "100%",
        background: "#FFFFFF",
        border: "1px solid #DDD6CC",
        borderRadius: 18,
        boxShadow: "0 18px 45px rgba(12, 28, 62, 0.08)",
        overflow: "hidden",
      }}
    >
      <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0, tableLayout: "fixed", background: "#FFFFFF" }}>
        <colgroup>
          <col style={{ width: "10%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "44%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "12%" }} />
        </colgroup>
        <thead>
          <tr
            style={{
              borderBottom: "1px solid #1E3260",
              background: "linear-gradient(180deg, #162547 0%, #0C1C3E 100%)",
              boxShadow: "inset 0 -1px 0 rgba(255,255,255,0.08)",
            }}
          >
            {["Camera", "Time", "Finding", "Severity", "Review", "Jump"].map((h) => (
              <th
                key={h}
                style={{
                  padding: "14px 14px",
                  fontFamily: "'Barlow Condensed', sans-serif",
                  fontWeight: 700,
                  fontSize: "0.72rem",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: "rgba(255,255,255,0.84)",
                  textAlign: h === "Finding" ? "left" : "center",
                  borderBottom: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {findings.map((f, idx) => {
            const reviewStatus = safeReviewById?.[f.id] ?? "pending";
            const reviewTone = REVIEW_ACCENT[reviewStatus];
            const zoneTone = ZONE_ACCENT[f.zone];

            return (
              <tr
                key={f.id}
                onClick={() => onSelect(f)}
                style={{
                  background:
                    selectedId === f.id ? "#FFF9F4" : idx % 2 === 0 ? "#FFFFFF" : "#FCFBF8",
                  cursor: "pointer",
                  transition: "background 0.12s ease",
                }}
                onMouseOver={(e) => {
                  if (selectedId !== f.id) (e.currentTarget as HTMLTableRowElement).style.background = "#F8F5F0";
                }}
                onMouseOut={(e) => {
                  if (selectedId !== f.id) (e.currentTarget as HTMLTableRowElement).style.background = idx % 2 === 0 ? "#FFFFFF" : "#FCFBF8";
                }}
              >
                <td style={{ padding: "16px 14px", verticalAlign: "top", borderTop: "1px solid #EDE9E3", textAlign: "center" }}>
                  {f.cameraId ? (
                    <span
                      style={{
                        display: "inline-block",
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: "0.7rem",
                        fontWeight: 500,
                        color: "#0C1C3E",
                        background: "#EDE9E3",
                        border: "1px solid #D8D3CA",
                        borderRadius: "4px",
                        padding: "2px 7px",
                      }}
                    >
                      {f.cameraId}
                    </span>
                  ) : (
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.7rem", color: "#C4BDB5" }}>-</span>
                  )}
                </td>

                <td
                  style={{
                    padding: "16px 14px",
                    verticalAlign: "top",
                    borderTop: "1px solid #EDE9E3",
                    textAlign: "center",
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "0.78rem",
                    color: "#4A5568",
                  }}
                >
                  {f.timestamp}
                </td>

                <td style={{ padding: "16px 14px", verticalAlign: "top", borderTop: "1px solid #EDE9E3" }}>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      border: `1px solid ${selectedId === f.id ? "#F3C59A" : "#E8E4DE"}`,
                      borderRadius: 18,
                      background: "#FFFFFF",
                      padding: "16px",
                      boxShadow: "0 10px 28px rgba(12, 28, 62, 0.05)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontFamily: "'Barlow Condensed', sans-serif",
                            fontWeight: 700,
                            fontSize: "1rem",
                            color: "#0C1C3E",
                            lineHeight: 1,
                            marginBottom: 4,
                          }}
                        >
                          {f.violationType}
                        </div>
                        {f.oshaCitation && (
                          <div
                            style={{
                              fontFamily: "'JetBrains Mono', monospace",
                              fontSize: "0.66rem",
                              color: "#9AA3B4",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {f.oshaCitation}
                          </div>
                        )}
                      </div>
                      <span
                        style={{
                          flexShrink: 0,
                          borderRadius: 999,
                          padding: "5px 11px",
                          fontFamily: "'DM Sans', sans-serif",
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          color: zoneTone.color,
                          background: zoneTone.bg,
                          border: `1px solid ${zoneTone.border}`,
                          textAlign: "center",
                        }}
                      >
                        {f.zone}
                      </span>
                    </div>

                    <div
                      style={{
                        border: "1px solid #E8E4DE",
                        borderRadius: 8,
                        background: "#FBFBF9",
                        padding: "10px 12px",
                      }}
                    >
                      <div
                        style={{
                          fontFamily: "'Barlow Condensed', sans-serif",
                          fontWeight: 700,
                          fontSize: "0.68rem",
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                          color: "#9AA3B4",
                          marginBottom: 6,
                        }}
                      >
                        Evidence Summary
                      </div>
                      <div
                        style={{
                          fontFamily: "'DM Sans', sans-serif",
                          fontSize: "0.8rem",
                          color: "#4A5568",
                          lineHeight: 1.5,
                          whiteSpace: "normal",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {f.evidenceSummary}
                      </div>
                    </div>

                    <div
                      style={{
                        border: "1px solid #F1E1CF",
                        borderRadius: 8,
                        background: "#FFF9F3",
                        padding: "10px 12px",
                      }}
                    >
                      <div
                        style={{
                          fontFamily: "'Barlow Condensed', sans-serif",
                          fontWeight: 700,
                          fontSize: "0.68rem",
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                          color: "#C9732E",
                          marginBottom: 6,
                        }}
                      >
                        Recommended Action
                      </div>
                      <div
                        style={{
                          fontFamily: "'DM Sans', sans-serif",
                          fontSize: "0.8rem",
                          color: "#5C4A3B",
                          lineHeight: 1.5,
                          whiteSpace: "normal",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {f.recommendedAction}
                      </div>
                    </div>
                  </div>
                </td>

                <td style={{ padding: "16px 14px", verticalAlign: "top", borderTop: "1px solid #EDE9E3" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                    <span className={`px-2 py-0.5 rounded text-xs ${SEVERITY_STYLE[f.severity]}`}>
                      {f.severity.toUpperCase()}
                    </span>
                    <div
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: "0.82rem",
                        color: "#4A5568",
                      }}
                    >
                      {(f.confidence * 100).toFixed(0)}%
                    </div>
                  </div>
                </td>

                <td style={{ padding: "16px 14px", verticalAlign: "top", borderTop: "1px solid #EDE9E3" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div
                      style={{
                        borderRadius: 8,
                        border: `1px solid ${reviewTone.border}`,
                        background: reviewTone.bg,
                        color: reviewTone.color,
                        padding: "8px 10px",
                        textAlign: "center",
                        fontFamily: "'Barlow Condensed', sans-serif",
                        fontWeight: 700,
                        fontSize: "0.74rem",
                        letterSpacing: "0.06em",
                        textTransform: "uppercase",
                      }}
                    >
                      {reviewTone.label}
                    </div>
                    <ReviewButton
                      active={reviewStatus === "done"}
                      label="Done"
                      tone="done"
                      icon={<CheckCircle2 style={{ width: 12, height: 12 }} />}
                      onClick={() => onSetReview(f, reviewStatus === "done" ? "pending" : "done")}
                    />
                    <ReviewButton
                      active={reviewStatus === "needs_attention"}
                      label="Flag"
                      tone="needs_attention"
                      icon={<AlertTriangle style={{ width: 12, height: 12 }} />}
                      onClick={() => onSetReview(f, reviewStatus === "needs_attention" ? "pending" : "needs_attention")}
                    />
                  </div>
                </td>

                <td style={{ padding: "16px 14px", verticalAlign: "top", borderTop: "1px solid #EDE9E3", textAlign: "center" }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(f);
                    }}
                    style={{
                      fontFamily: "'Barlow Condensed', sans-serif",
                      fontWeight: 700,
                      fontSize: "0.78rem",
                      letterSpacing: "0.04em",
                      textTransform: "uppercase",
                      color: "#E87722",
                      background: "transparent",
                      border: "1px solid rgba(232,119,34,0.35)",
                      borderRadius: "6px",
                      padding: "8px 10px",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      transition: "background 0.12s ease",
                    }}
                  >
                    <Play style={{ width: "10px", height: "10px" }} />
                    Jump
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
