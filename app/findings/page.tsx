"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  CircleAlert,
  Eye,
} from "lucide-react";
import { ReviewStatus, SafetyFinding, Session, Severity } from "@/types";
import FindingsTable from "@/components/FindingsTable";
import PipelineStatus from "@/components/PipelineStatus";
import { getSavedVideoDisplayName } from "@/lib/video-label";
import { getReviewProgressPercent } from "@/lib/review-progress";
import { getOverviewFindingNumberMap } from "@/lib/finding-order";

type ViewMode = "overview" | "table" | "camera";

const SEV_COLOR: Record<Severity, string> = { high: "#B91C1C", medium: "#C2410C", low: "#16A34A" };
const SEV_BG: Record<Severity, string> = { high: "#FEF2F2", medium: "#FFF7ED", low: "#F0FDF4" };
const SEV_BORDER: Record<Severity, string> = { high: "#FCA5A5", medium: "#FDBA74", low: "#BBF7D0" };
const SEV_ORDER: Severity[] = ["high", "medium", "low"];

const REVIEW_META: Record<ReviewStatus, { label: string; bg: string; color: string; border: string }> = {
  pending: { label: "Pending", bg: "#F5F2ED", color: "#8A95A8", border: "#D8D3CA" },
  done: { label: "Done", bg: "#F0FDF4", color: "#15803D", border: "#BBF7D0" },
  needs_attention: { label: "Needs Attention", bg: "#FFF7ED", color: "#C2410C", border: "#FDBA74" },
};

const ZONE_ACCENT: Record<SafetyFinding["zone"], { bg: string; color: string; border: string }> = {
  "Entry Zone": { bg: "#FFF7ED", color: "#9A3412", border: "#FDBA74" },
  "Equipment Zone": { bg: "#FFF1F2", color: "#BE123C", border: "#FDA4AF" },
  "Restricted Zone": { bg: "#FEF2F2", color: "#B91C1C", border: "#FCA5A5" },
  "Excavation Zone": { bg: "#FFF8F1", color: "#C2410C", border: "#FDBA74" },
  "Elevated Work Zone": { bg: "#FFF0E6", color: "#C2410C", border: "#F3C59A" },
  "General Site": { bg: "#F5F2ED", color: "#4A5568", border: "#D8D3CA" },
};

function getReviewStatus(session: Session | null, findingId: string): ReviewStatus {
  return session?.review?.findings?.[findingId]?.status ?? "pending";
}

function videoSrc(videoUrl: string): string {
  return videoUrl.startsWith("s3://")
    ? `/api/stream?s3uri=${encodeURIComponent(videoUrl)}`
    : videoUrl;
}

function ViolationPlayer({
  src,
  seekTo,
  highlightStart,
  highlightEnd,
}: {
  src: string;
  seekTo: number;
  highlightStart: number;
  highlightEnd: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(seekTo);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const init = () => {
      setDuration(video.duration);
      video.currentTime = seekTo;
    };

    const onTime = () => {
      setCurrentTime(video.currentTime);
      // Stop and loop when we hit the end of the highlight window
      if (video.currentTime >= highlightEnd) {
        video.pause();
        video.currentTime = seekTo;
      }
    };

    // Clamp any manual scrub back into the highlight window
    const onSeeked = () => {
      if (video.currentTime < seekTo) video.currentTime = seekTo;
      if (video.currentTime > highlightEnd) video.currentTime = seekTo;
    };

    video.addEventListener("loadedmetadata", init);
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("seeked", onSeeked);

    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      video.currentTime = seekTo;
      setDuration(video.duration);
    }

    return () => {
      video.removeEventListener("loadedmetadata", init);
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("seeked", onSeeked);
    };
  }, [src, seekTo, highlightEnd]);

  const fmt = (s: number) =>
    `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  const pct = (s: number) =>
    duration > 0 ? `${Math.min(100, (s / duration) * 100).toFixed(2)}%` : "0%";

  const hlLeft = pct(highlightStart);
  const hlWidth =
    duration > 0
      ? `${Math.min(100, ((highlightEnd - highlightStart) / duration) * 100).toFixed(2)}%`
      : "0%";
  const playheadLeft = pct(currentTime);

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    if (videoRef.current && duration > 0) {
      const t = ratio * duration;
      // Clamp to highlight window
      videoRef.current.currentTime = Math.min(highlightEnd, Math.max(seekTo, t));
    }
  };

  return (
    <div style={{ background: "#0a0a0a" }} onClick={(e) => e.stopPropagation()}>
      <video
        ref={videoRef}
        src={src}
        controls
        playsInline
        style={{ width: "100%", display: "block", maxHeight: 240, objectFit: "contain" }}
      />

      {/* Custom violation timeline strip */}
      {duration > 0 && (
        <div style={{ padding: "8px 12px 10px", background: "#111" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.6rem", color: "#666" }}>
              {fmt(0)}
            </span>
            <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: "0.62rem", color: "#E87722", fontWeight: 700, letterSpacing: "0.06em" }}>
              ● VIOLATION AT {fmt(seekTo)}
            </span>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.6rem", color: "#666" }}>
              {fmt(duration)}
            </span>
          </div>

          {/* Track */}
          <div
            onClick={handleTimelineClick}
            style={{ position: "relative", height: 6, background: "#333", borderRadius: 3, cursor: "pointer", overflow: "hidden" }}
          >
            {/* Highlight window */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: hlLeft,
                width: hlWidth,
                height: "100%",
                background: "rgba(232, 119, 34, 0.45)",
                borderRadius: 3,
              }}
            />
            {/* Playhead */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: playheadLeft,
                width: 2,
                height: "100%",
                background: "#FFFFFF",
                borderRadius: 1,
                transform: "translateX(-1px)",
              }}
            />
          </div>

          {/* Tick markers for highlight bounds */}
          <div style={{ position: "relative", height: 12, marginTop: 2 }}>
            <div style={{ position: "absolute", left: hlLeft, transform: "translateX(-50%)", fontFamily: "'JetBrains Mono', monospace", fontSize: "0.55rem", color: "#E87722" }}>
              ▲ {fmt(highlightStart)}
            </div>
            <div style={{ position: "absolute", left: `calc(${hlLeft} + ${hlWidth})`, transform: "translateX(-50%)", fontFamily: "'JetBrains Mono', monospace", fontSize: "0.55rem", color: "#E87722" }}>
              ▲ {fmt(highlightEnd)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ReviewActions({
  status,
  onChange,
}: {
  status: ReviewStatus;
  onChange: (status: ReviewStatus) => void;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onChange(status === "done" ? "pending" : "done");
        }}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          borderRadius: 6,
          border: `1px solid ${status === "done" ? "#BBF7D0" : "#D8D3CA"}`,
          background: status === "done" ? "#F0FDF4" : "#FFFFFF",
          color: status === "done" ? "#15803D" : "#6B7280",
          fontFamily: "'Barlow Condensed', sans-serif",
          fontWeight: 700,
          fontSize: "0.74rem",
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          padding: "7px 10px",
          cursor: "pointer",
        }}
      >
        <CheckCircle2 style={{ width: 12, height: 12 }} />
        Done
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onChange(status === "needs_attention" ? "pending" : "needs_attention");
        }}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          borderRadius: 6,
          border: `1px solid ${status === "needs_attention" ? "#FDBA74" : "#D8D3CA"}`,
          background: status === "needs_attention" ? "#FFF7ED" : "#FFFFFF",
          color: status === "needs_attention" ? "#C2410C" : "#6B7280",
          fontFamily: "'Barlow Condensed', sans-serif",
          fontWeight: 700,
          fontSize: "0.74rem",
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          padding: "7px 10px",
          cursor: "pointer",
        }}
      >
        <AlertTriangle style={{ width: 12, height: 12 }} />
        Flag
      </button>
    </div>
  );
}

function ReviewReminderModal({
  open,
  pendingCount,
  onClose,
}: {
  open: boolean;
  pendingCount: number;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(12, 28, 62, 0.44)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        zIndex: 1000,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 440,
          borderRadius: 14,
          background: "#FFFFFF",
          border: "1px solid #E8E4DE",
          boxShadow: "0 24px 60px rgba(12, 28, 62, 0.18)",
          padding: 24,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 999,
              background: "#FFF7ED",
              border: "1px solid #FDBA74",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <CircleAlert style={{ width: 18, height: 18, color: "#C2410C" }} />
          </div>
          <div
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              fontWeight: 800,
              fontSize: "1.2rem",
              color: "#0C1C3E",
            }}
          >
            Review Still In Progress
          </div>
        </div>
        <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.92rem", lineHeight: 1.6, color: "#4A5568", marginBottom: 18 }}>
          There {pendingCount === 1 ? "is" : "are"} still {pendingCount} finding{pendingCount === 1 ? "" : "s"} without a human decision. Please review each item and mark it either done or needs attention before closing out this footage.
        </p>
        <button
          onClick={onClose}
          style={{
            borderRadius: 8,
            border: "none",
            background: "#0C1C3E",
            color: "#FFFFFF",
            fontFamily: "'Barlow Condensed', sans-serif",
            fontWeight: 700,
            fontSize: "0.82rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "10px 18px",
            cursor: "pointer",
          }}
        >
          Got It
        </button>
      </div>
    </div>
  );
}

function DonutChart({ high, medium, low }: { high: number; medium: number; low: number }) {
  const total = high + medium + low;
  if (total === 0) return null;
  const r = 52;
  const cx = 70;
  const cy = 70;
  const stroke = 16;
  const circum = 2 * Math.PI * r;
  const segs = [
    { value: high, color: "#DC2626", label: "High" },
    { value: medium, color: "#D97706", label: "Medium" },
    { value: low, color: "#16A34A", label: "Low" },
  ];
  let offset = 0;
  const arcs = segs.map((s) => {
    const dash = (s.value / total) * circum;
    const arc = { ...s, dash, gap: circum - dash, offset };
    offset += dash;
    return arc;
  });

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
      <div style={{ position: "relative", width: 140, height: 140, flexShrink: 0 }}>
        <svg width="140" height="140" style={{ transform: "rotate(-90deg)" }}>
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#EDE9E3" strokeWidth={stroke} />
          {arcs.map((a) => (
            <circle
              key={a.label}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={a.color}
              strokeWidth={stroke}
              strokeDasharray={`${a.dash} ${a.gap}`}
              strokeDashoffset={-a.offset}
              strokeLinecap="butt"
            />
          ))}
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 900, fontSize: "2rem", color: "#0C1C3E", lineHeight: 1 }}>{total}</span>
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.65rem", color: "#9AA3B4", textTransform: "uppercase", letterSpacing: "0.08em" }}>Violations</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {segs.map((s) => (
          <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: s.color, flexShrink: 0 }} />
            <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.82rem", color: "#4A5568", minWidth: 52 }}>{s.label}</span>
            <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "1rem", color: "#0C1C3E" }}>{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ViolationBreakdown({ findings }: { findings: SafetyFinding[] }) {
  const counts: Record<string, { count: number; severity: Severity }> = {};
  for (const f of findings) {
    if (!counts[f.violationType]) counts[f.violationType] = { count: 0, severity: f.severity };
    counts[f.violationType].count++;
    if (f.severity === "high") counts[f.violationType].severity = "high";
    else if (f.severity === "medium" && counts[f.violationType].severity !== "high") counts[f.violationType].severity = "medium";
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1].count - a[1].count);
  const max = sorted[0]?.[1].count || 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {sorted.map(([type, { count, severity }]) => (
        <div key={type} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 160, fontFamily: "'DM Sans', sans-serif", fontSize: "0.75rem", color: "#4A5568", textAlign: "right", flexShrink: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={type}>{type}</div>
          <div style={{ flex: 1, height: 10, background: "#EDE9E3", borderRadius: 5, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${(count / max) * 100}%`, background: SEV_COLOR[severity], borderRadius: 5 }} />
          </div>
          <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.9rem", color: SEV_COLOR[severity], minWidth: 20 }}>{count}</span>
        </div>
      ))}
    </div>
  );
}

function FindingCard({
  f,
  videoUrl,
  onSelect,
  isSelected,
  reviewStatus,
  onSetReview,
  displayNumber,
}: {
  f: SafetyFinding;
  videoUrl?: string;
  onSelect: (f: SafetyFinding) => void;
  isSelected: boolean;
  reviewStatus: ReviewStatus;
  onSetReview: (finding: SafetyFinding, status: ReviewStatus) => void;
  displayNumber?: number;
}) {
  const [clipOpen, setClipOpen] = useState(false);
  const seekTo = f.clipStartSeconds ?? Math.max(0, f.timestampSeconds - 2);
  const highlightEnd = seekTo + 5;
  const src = videoUrl ? videoSrc(videoUrl) : null;
  const reviewMeta = REVIEW_META[reviewStatus];
  const zoneMeta = ZONE_ACCENT[f.zone];

  return (
    <div
      onClick={() => onSelect(f)}
      style={{
        background: "#FFFFFF",
        border: `1px solid ${isSelected ? "#F3C59A" : "#E8E4DE"}`,
        borderRadius: 18,
        overflow: "hidden",
        cursor: "pointer",
        boxShadow: isSelected ? "0 16px 36px rgba(232, 119, 34, 0.10)" : "0 10px 28px rgba(12, 28, 62, 0.05)",
      }}
    >
      <div style={{ padding: "18px 20px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {displayNumber !== undefined && (
              <span
                style={{
                  minWidth: 28,
                  height: 28,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 999,
                  background: "#0C1C3E",
                  color: "#FFFFFF",
                  fontFamily: "'Barlow Condensed', sans-serif",
                  fontWeight: 800,
                  fontSize: "0.82rem",
                  letterSpacing: "0.04em",
                }}
              >
                {displayNumber}
              </span>
            )}
            <span style={{ background: SEV_BG[f.severity], color: SEV_COLOR[f.severity], border: `1px solid ${SEV_BORDER[f.severity]}`, borderRadius: 4, padding: "1px 8px", fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.68rem", letterSpacing: "0.08em" }}>
              {f.severity.toUpperCase()}
            </span>
            <span style={{ background: reviewMeta.bg, color: reviewMeta.color, border: `1px solid ${reviewMeta.border}`, borderRadius: 4, padding: "1px 8px", fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.68rem", letterSpacing: "0.08em" }}>
              {reviewMeta.label}
            </span>
            {f.cameraId && (
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.68rem", color: "#0C1C3E", background: "#EDE9E3", border: "1px solid #D8D3CA", borderRadius: 4, padding: "1px 7px" }}>{f.cameraId}</span>
            )}
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.72rem", color: "#6B7280" }}>{f.timestamp}</span>
          </div>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.78rem", color: "#E87722", fontWeight: 600, flexShrink: 0 }}>{(f.confidence * 100).toFixed(0)}%</span>
        </div>

        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 6 }}>
          <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "1rem", color: "#0C1C3E" }}>{f.violationType}</div>
          <span style={{ borderRadius: 999, padding: "4px 11px", fontFamily: "'DM Sans', sans-serif", fontSize: "0.72rem", fontWeight: 600, color: zoneMeta.color, background: zoneMeta.bg, border: `1px solid ${zoneMeta.border}`, whiteSpace: "nowrap" }}>
            {f.zone}
          </span>
        </div>
        {f.oshaCitation && <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.65rem", color: "#9AA3B4", marginBottom: 6 }}>{f.oshaCitation}</div>}
        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.8rem", color: "#4A5568", marginBottom: 10, lineHeight: 1.45 }}>{f.evidenceSummary}</div>

        <div style={{ border: "1px solid #F1E1CF", borderRadius: 10, background: "#FFF9F3", padding: "10px 12px", marginBottom: 12 }}>
          <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.68rem", letterSpacing: "0.08em", textTransform: "uppercase", color: "#C9732E", marginBottom: 6 }}>
            Recommended Action
          </div>
          <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.78rem", lineHeight: 1.45, color: "#5C4A3B" }}>
            {f.recommendedAction}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <ReviewActions status={reviewStatus} onChange={(status) => onSetReview(f, status)} />
          {src && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setClipOpen((o) => !o);
              }}
              style={{
                fontFamily: "'Barlow Condensed', sans-serif",
                fontWeight: 700,
                fontSize: "0.72rem",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: clipOpen ? "#FFFFFF" : "#E87722",
                background: clipOpen ? "#E87722" : "transparent",
                border: "1px solid rgba(232,119,34,0.4)",
                borderRadius: 4,
                padding: "5px 10px",
                cursor: "pointer",
              }}
            >
              {clipOpen ? "Hide Clip" : "Show Clip"}
            </button>
          )}
        </div>
      </div>

      {clipOpen && src && (
        <div onClick={(e) => e.stopPropagation()} style={{ borderTop: `1px solid ${SEV_BORDER[f.severity]}` }}>
          <div style={{ width: "min(100%, 640px)", margin: "0 auto", borderRadius: "0 0 18px 18px", overflow: "hidden" }}>
            <ViolationPlayer src={src} seekTo={seekTo} highlightStart={seekTo} highlightEnd={highlightEnd} />
          </div>
        </div>
      )}
    </div>
  );
}

function SeveritySection({
  severity,
  findings,
  selected,
  onSelect,
  defaultOpen,
  videoUrl,
  reviewById,
  onSetReview,
  findingNumberById,
}: {
  severity: Severity;
  findings: SafetyFinding[];
  selected?: string;
  onSelect: (f: SafetyFinding) => void;
  defaultOpen: boolean;
  videoUrl?: string;
  reviewById: Record<string, ReviewStatus>;
  onSetReview: (finding: SafetyFinding, status: ReviewStatus) => void;
  findingNumberById?: Record<string, number>;
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (findings.length === 0) return null;
  return (
    <div style={{ marginBottom: 16 }}>
      <button onClick={() => setOpen((o) => !o)} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: SEV_BG[severity], border: `1px solid ${SEV_BORDER[severity]}`, borderRadius: open ? "8px 8px 0 0" : 8, padding: "10px 16px", cursor: "pointer" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: SEV_COLOR[severity] }} />
          <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.85rem", letterSpacing: "0.1em", textTransform: "uppercase", color: SEV_COLOR[severity] }}>{severity} severity</span>
          <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.85rem", color: SEV_COLOR[severity], background: "white", borderRadius: 20, padding: "0 8px", border: `1px solid ${SEV_BORDER[severity]}` }}>{findings.length}</span>
        </div>
        <span style={{ color: SEV_COLOR[severity], fontSize: "0.8rem" }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{ border: `1px solid ${SEV_BORDER[severity]}`, borderTop: "none", borderRadius: "0 0 8px 8px", padding: 12, display: "flex", flexDirection: "column", gap: 8, background: "#FAFAF8" }}>
          {findings.map((f) => (
            <FindingCard
              key={f.id}
              f={f}
              videoUrl={videoUrl}
              onSelect={onSelect}
              isSelected={selected === f.id}
              reviewStatus={reviewById[f.id] ?? "pending"}
              onSetReview={onSetReview}
              displayNumber={findingNumberById?.[f.id]}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CameraView({
  findings,
  selected,
  onSelect,
  videoUrl,
  reviewById,
  onSetReview,
}: {
  findings: SafetyFinding[];
  selected?: string;
  onSelect: (f: SafetyFinding) => void;
  videoUrl?: string;
  reviewById: Record<string, ReviewStatus>;
  onSetReview: (finding: SafetyFinding, status: ReviewStatus) => void;
}) {
  const grouped: Record<string, SafetyFinding[]> = {};
  for (const f of findings) {
    const key = f.cameraId || "Unknown Camera";
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(f);
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {Object.entries(grouped).sort((a, b) => b[1].length - a[1].length).map(([cam, cf]) => {
        const hi = cf.filter((f) => f.severity === "high").length;
        const me = cf.filter((f) => f.severity === "medium").length;
        const lo = cf.filter((f) => f.severity === "low").length;
        const reviewed = cf.filter((f) => reviewById[f.id] !== "pending").length;
        return (
          <div key={cam} style={{ border: "1px solid #D8D3CA", borderRadius: 10, overflow: "hidden" }}>
            <div style={{ background: "#0C1C3E", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.85rem", fontWeight: 600, color: "#FFFFFF" }}>{cam}</span>
                <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.75rem", color: "#9AA3B4", letterSpacing: "0.08em" }}>{cf.length} findings</span>
                <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.75rem", color: "#E87722", letterSpacing: "0.08em" }}>{reviewed}/{cf.length} reviewed</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {hi > 0 && <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.8rem", color: "#B91C1C" }}>{hi} HIGH</span>}
                {me > 0 && <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.8rem", color: "#C2410C" }}>{me} MED</span>}
                {lo > 0 && <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.8rem", color: "#6EE7B7" }}>{lo} LOW</span>}
              </div>
            </div>
            <div style={{ height: 4, display: "flex" }}>
              {hi > 0 && <div style={{ flex: hi, background: "#DC2626" }} />}
              {me > 0 && <div style={{ flex: me, background: "#D97706" }} />}
              {lo > 0 && <div style={{ flex: lo, background: "#16A34A" }} />}
            </div>
            <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8, background: "#FAFAF8" }}>
              {cf.map((f) => (
                <FindingCard
                  key={f.id}
                  f={f}
                  videoUrl={videoUrl}
                  onSelect={onSelect}
                  isSelected={selected === f.id}
                  reviewStatus={reviewById[f.id] ?? "pending"}
                  onSetReview={onSetReview}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function StatCard({ label, value, accent, sub }: { label: string; value: number | string; accent: string; sub?: string }) {
  return (
    <div style={{ background: "#FFFFFF", border: "1px solid #EDE9E3", borderTop: `3px solid ${accent}`, borderRadius: 8, padding: "16px 20px", flex: 1, minWidth: 120 }}>
      <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 900, fontSize: "2rem", color: accent, lineHeight: 1, marginBottom: 4 }}>{value}</div>
      <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.7rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "#8A95A8" }}>{label}</div>
      {sub && <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.72rem", color: "#9AA3B4", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function getSessionReviewSummary(session: Session) {
  const findings = session.findings ?? [];
  const reviewed = findings.filter((finding) => getReviewStatus(session, finding.id) !== "pending").length;
  const completed = findings.length === 0
    ? !!session.review?.completedAt
    : reviewed === findings.length && !!session.review?.completedAt;
  return { reviewed, completed, total: findings.length };
}

function SessionHistoryCard({ session, index }: { session: Session; index: number }) {
  const summary = getSessionReviewSummary(session);
  const videoName = getSavedVideoDisplayName(session.videoUrl, index);
  const progressPercent = getReviewProgressPercent(summary.reviewed, summary.total);
  const statusTone = summary.completed
    ? { bg: "#F0FDF4", color: "#15803D", border: "#BBF7D0", label: "Completed" }
    : { bg: "#FFF7ED", color: "#C2410C", border: "#FDBA74", label: "In Review" };
  const highCount = session.findings.filter((finding) => finding.severity === "high").length;
  const mediumCount = session.findings.filter((finding) => finding.severity === "medium").length;
  const lowCount = session.findings.filter((finding) => finding.severity === "low").length;

  return (
    <a
      href={`/findings?session=${session.id}`}
      style={{
        display: "grid",
        gridTemplateColumns: "120px minmax(0, 1fr)",
        gap: 0,
        textDecoration: "none",
        background: "#FFFFFF",
        border: "1px solid #E8E4DE",
        borderRadius: 18,
        overflow: "hidden",
        boxShadow: "0 12px 30px rgba(12, 28, 62, 0.05)",
      }}
    >
      <div
        style={{
          background: statusTone.bg,
          borderRight: `1px solid ${statusTone.border}`,
          padding: "18px 14px",
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          justifyContent: "space-between",
          gap: 14,
        }}
      >
        <span
          style={{
            borderRadius: 999,
            border: `1px solid ${statusTone.border}`,
            background: "#FFFFFF",
            color: statusTone.color,
            padding: "6px 12px",
            fontFamily: "'Barlow Condensed', sans-serif",
            fontWeight: 700,
            fontSize: "0.76rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            textAlign: "center",
            alignSelf: "center",
          }}
        >
          {statusTone.label}
        </span>

        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 8,
            }}
          >
            <span
              style={{
                fontFamily: "'DM Sans', sans-serif",
                fontSize: "0.7rem",
                fontWeight: 700,
                color: statusTone.color,
              }}
            >
              Progress
            </span>
            <span
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: "0.68rem",
                color: statusTone.color,
              }}
            >
              {summary.reviewed}/{summary.total}
            </span>
          </div>

          <div
            style={{
              height: 8,
              borderRadius: 999,
              background: "#FFFFFF",
              border: `1px solid ${statusTone.border}`,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${progressPercent}%`,
                height: "100%",
                background: statusTone.color,
                transition: "width 0.2s ease",
              }}
            />
          </div>

          <div
            style={{
              marginTop: 8,
              fontFamily: "'DM Sans', sans-serif",
              fontSize: "0.72rem",
              color: statusTone.color,
              lineHeight: 1.4,
              textAlign: "center",
            }}
          >
            findings reviewed
          </div>
        </div>
      </div>

      <div style={{ padding: "18px 20px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, marginBottom: 8, flexWrap: "wrap" }}>
          <div style={{ minWidth: 0 }}>
            <div className="label-tag" style={{ marginBottom: 8 }}>Saved Analysis</div>
            <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: "1.35rem", color: "#0C1C3E", lineHeight: 1 }}>
              {videoName}
            </div>
            <div style={{ marginTop: 8, fontFamily: "'DM Sans', sans-serif", fontSize: "0.84rem", color: "#6B7280", lineHeight: 1.5 }}>
              {new Date(session.createdAt).toLocaleString()}
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <span style={{ borderRadius: 999, padding: "4px 10px", background: "#FEF2F2", border: "1px solid #FCA5A5", color: "#B91C1C", fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.78rem" }}>
              {highCount} high
            </span>
            <span style={{ borderRadius: 999, padding: "4px 10px", background: "#FFF7ED", border: "1px solid #FDBA74", color: "#C2410C", fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.78rem" }}>
              {mediumCount} medium
            </span>
            <span style={{ borderRadius: 999, padding: "4px 10px", background: "#F0FDF4", border: "1px solid #BBF7D0", color: "#15803D", fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.78rem" }}>
              {lowCount} low
            </span>
          </div>
        </div>
      </div>
    </a>
  );
}

function FindingsPageContent() {
  const params = useSearchParams();
  const sessionId = params.get("session");

  const [sessions, setSessions] = useState<Session[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFinding, setSelectedFinding] = useState<SafetyFinding | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("overview");
  const [severityFilter, setSeverityFilter] = useState<Severity | "all">("all");
  const [videoExpanded, setVideoExpanded] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [pendingNavigationHref, setPendingNavigationHref] = useState<string | null>(null);
  const [savingReview, setSavingReview] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const url = sessionId ? `/api/sessions/${sessionId}` : "/api/sessions";
        const res = await fetch(url);
        if (res.ok) {
          const payload = await res.json();
          if (sessionId) {
            setSession(payload);
            setSessions([]);
          } else {
            setSessions(payload);
            setSession(null);
          }
        }
      } catch {
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [sessionId]);

  const handleSelect = useCallback((f: SafetyFinding) => {
    setSelectedFinding((prev) => (prev?.id === f.id ? null : f));
    setVideoExpanded(true);
  }, []);

  const findings = session?.findings ?? [];

  const reviewById = Object.fromEntries(
    findings.map((finding) => [finding.id, getReviewStatus(session, finding.id)])
  );

  const pendingCount = findings.filter((finding) => reviewById[finding.id] === "pending").length;
  const doneCount = findings.filter((finding) => reviewById[finding.id] === "done").length;
  const flaggedCount = findings.filter((finding) => reviewById[finding.id] === "needs_attention").length;
  const allReviewed = pendingCount === 0;
  const reviewCompleted = !!session?.review?.completedAt && allReviewed;

  useEffect(() => {
    if (!sessionId || !session) return;

    const onDocumentClick = (event: MouseEvent) => {
      if (pendingCount === 0) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("/findings")) return;
      event.preventDefault();
      setPendingNavigationHref(href);
      setReminderOpen(true);
    };

    document.addEventListener("click", onDocumentClick, true);
    return () => document.removeEventListener("click", onDocumentClick, true);
  }, [pendingCount, session, sessionId]);

  const handleReminderClose = useCallback(() => {
    const targetHref = pendingNavigationHref;
    setReminderOpen(false);
    setPendingNavigationHref(null);
    if (targetHref) {
      window.location.href = targetHref;
    }
  }, [pendingNavigationHref]);

  const persistFindingReview = useCallback(
    async (finding: SafetyFinding, status: ReviewStatus) => {
      if (!session || savingReview) return;
      setSavingReview(true);
      try {
        const res = await fetch(`/api/sessions/${session.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "setFindingReview",
            findingId: finding.id,
            status,
          }),
        });
        if (res.ok) {
          setSession(await res.json());
        }
      } finally {
        setSavingReview(false);
      }
    },
    [session, savingReview]
  );

  const completeReview = useCallback(async () => {
    if (!session) return;
    if (!allReviewed) {
      setPendingNavigationHref(null);
      setReminderOpen(true);
      return;
    }

    setSavingReview(true);
    try {
      const res = await fetch(`/api/sessions/${session.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "completeReview" }),
      });
      if (res.ok) {
        setSession(await res.json());
      } else if (res.status === 409) {
        setPendingNavigationHref(null);
        setReminderOpen(true);
      }
    } finally {
      setSavingReview(false);
    }
  }, [allReviewed, session]);

  if (loading) {
    return (
      <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ width: 40, height: 40, border: "3px solid #EDE9E3", borderTopColor: "#E87722", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 16px" }} />
          <p style={{ fontFamily: "'DM Sans', sans-serif", color: "#9AA3B4", fontSize: "0.875rem" }}>Loading analysis report...</p>
        </div>
      </div>
    );
  }

  if (!sessionId) {
    return (
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "32px 24px 64px", fontFamily: "'DM Sans', sans-serif" }}>
        <div style={{ marginBottom: 24 }}>
          <span className="label-tag">Analysis History</span>
          <h1 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 900, fontSize: "clamp(2rem, 4vw, 3rem)", color: "#0C1C3E", lineHeight: 0.95, marginTop: 8 }}>
            Saved Findings Reviews
          </h1>
          <p style={{ fontSize: "0.92rem", color: "#6B7280", marginTop: 10, lineHeight: 1.6, maxWidth: 640 }}>
            Open any prior analysis to continue review, check completion status, or inspect findings for a specific uploaded video.
          </p>
        </div>

        {sessions.length === 0 ? (
          <div style={{ minHeight: "40vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ textAlign: "center", maxWidth: 420 }}>
              <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: "1.5rem", color: "#0C1C3E", marginBottom: 8 }}>No Analysis Found</h2>
              <p style={{ fontFamily: "'DM Sans', sans-serif", color: "#6B7280", fontSize: "0.875rem" }}>Upload and analyze footage from the dashboard to start building your review history.</p>
              <a href="/analyze" style={{ display: "inline-block", marginTop: 20, background: "#E87722", color: "#FFFFFF", fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.85rem", letterSpacing: "0.06em", textTransform: "uppercase", padding: "10px 24px", borderRadius: 6, textDecoration: "none" }}>
                Analyze Footage
              </a>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {sessions.map((savedSession, index) => (
              <SessionHistoryCard key={savedSession.id} session={savedSession} index={index} />
            ))}
          </div>
        )}
      </div>
    );
  }

  if (!session) {
    return (
      <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", maxWidth: 380 }}>
          <div style={{ fontSize: "3rem", marginBottom: 16 }}>[]</div>
          <h2 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: "1.5rem", color: "#0C1C3E", marginBottom: 8 }}>No Analysis Found</h2>
          <p style={{ fontFamily: "'DM Sans', sans-serif", color: "#6B7280", fontSize: "0.875rem" }}>Upload and analyze footage from the dashboard to see safety findings here.</p>
          <a href="/analyze" style={{ display: "inline-block", marginTop: 20, background: "#E87722", color: "#FFFFFF", fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.85rem", letterSpacing: "0.06em", textTransform: "uppercase", padding: "10px 24px", borderRadius: 6, textDecoration: "none" }}>
            Analyze Footage
          </a>
        </div>
      </div>
    );
  }

  const high = findings.filter((f) => f.severity === "high");
  const medium = findings.filter((f) => f.severity === "medium");
  const low = findings.filter((f) => f.severity === "low");
  const filtered = severityFilter === "all" ? findings : findings.filter((f) => f.severity === severityFilter);
  const cameras = [...new Set(findings.map((f) => f.cameraId).filter(Boolean))];
  const overviewFindingNumberById = getOverviewFindingNumberMap(
    findings.map((finding) => ({ id: finding.id, severity: finding.severity }))
  );

  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px 64px", fontFamily: "'DM Sans', sans-serif" }}>
      <ReviewReminderModal open={reminderOpen} pendingCount={pendingCount} onClose={handleReminderClose} />

      <div style={{ marginBottom: 28 }}>
        <a
          href="/findings"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 14,
            textDecoration: "none",
            color: "#6B7280",
            fontFamily: "'Barlow Condensed', sans-serif",
            fontWeight: 700,
            fontSize: "0.82rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          ← Back to all analyses
        </a>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
          <span className="label-tag">Analysis Report</span>
          {session.isMockData && (
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.65rem", background: "#FFF0E6", color: "#E87722", border: "1px solid rgba(232,119,34,0.3)", borderRadius: 4, padding: "1px 6px" }}>DEMO DATA</span>
          )}
        </div>
        <h1 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 900, fontSize: "clamp(1.8rem, 4vw, 2.8rem)", color: "#0C1C3E", lineHeight: 1, marginBottom: 8 }}>{session.sessionLabel}</h1>
        <p style={{ color: "#6B7280", fontSize: "0.85rem" }}>
          {new Date(session.createdAt).toLocaleString()} - {cameras.length} camera{cameras.length !== 1 ? "s" : ""} - {session.analysisMode ?? "standard"} analysis
        </p>
      </div>

      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <StatCard label="Total Violations" value={findings.length} accent="#E87722" />
        <StatCard label="Reviewed Done" value={doneCount} accent="#15803D" sub="Analyst verified and cleared" />
        <StatCard label="Needs Attention" value={flaggedCount} accent="#C2410C" sub="Requires follow-up action" />
        <StatCard label="Still Pending" value={pendingCount} accent="#8A95A8" sub="Human decision still required" />
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          marginBottom: 28,
          background: reviewCompleted ? "#F0FDF4" : "#FFF8F1",
          border: `1px solid ${reviewCompleted ? "#BBF7D0" : "#F3E5D6"}`,
          borderRadius: 12,
          padding: "16px 18px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 999,
              background: reviewCompleted ? "#DCFCE7" : "#FFF0E6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {reviewCompleted ? (
              <CheckCircle2 style={{ width: 18, height: 18, color: "#15803D" }} />
            ) : (
              <Eye style={{ width: 18, height: 18, color: "#E87722" }} />
            )}
          </div>
          <div>
            <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 800, fontSize: "1rem", color: "#0C1C3E", marginBottom: 4 }}>
              {reviewCompleted ? "Human Review Completed" : "Human Review Required"}
            </div>
            <div style={{ fontSize: "0.85rem", color: "#5C4A3B", lineHeight: 1.5 }}>
              {reviewCompleted
                ? `All findings have been reviewed and this footage was marked complete${session.review?.completedAt ? ` on ${new Date(session.review.completedAt).toLocaleString()}` : ""}.`
                : `Each finding must be marked either done or needs attention before this footage can be completed. ${pendingCount} still pending.`}
            </div>
          </div>
        </div>
        <button
          onClick={completeReview}
          disabled={savingReview}
          style={{
            borderRadius: 8,
            border: "none",
            background: reviewCompleted ? "#15803D" : "#0C1C3E",
            color: "#FFFFFF",
            fontFamily: "'Barlow Condensed', sans-serif",
            fontWeight: 700,
            fontSize: "0.8rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "11px 16px",
            cursor: "pointer",
            opacity: savingReview ? 0.7 : 1,
          }}
        >
          {findings.length === 0 ? "Mark Footage Reviewed" : reviewCompleted ? "Review Complete" : "Mark Review Complete"}
        </button>
      </div>

      {session.videoUrl && (
        <div style={{ border: "1px solid #EDE9E3", borderRadius: 10, marginBottom: 24, overflow: "hidden", background: "#FFFFFF" }}>
          <button onClick={() => setVideoExpanded((v) => !v)} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#F5F2ED", border: "none", borderBottom: videoExpanded ? "1px solid #EDE9E3" : "none", padding: "12px 16px", cursor: "pointer" }}>
            <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.8rem", letterSpacing: "0.08em", textTransform: "uppercase", color: "#4A5568" }}>
              {videoExpanded ? "▲" : "▼"} Video Playback{selectedFinding ? ` - ${selectedFinding.timestamp}` : ""}
            </span>
            {selectedFinding && <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.8rem", color: "#E87722" }}>{selectedFinding.violationType}</span>}
          </button>
          {videoExpanded && (
            <div style={{ padding: 16 }}>
              <div style={{ width: "min(100%, 720px)", margin: "0 auto" }}>
                <video key={selectedFinding?.timestampSeconds ?? 0} src={`${session.videoUrl}#t=${selectedFinding?.clipStartSeconds ?? 0}`} controls autoPlay={!!selectedFinding} style={{ width: "100%", height: 360, borderRadius: 12, background: "#000", objectFit: "contain" }} />
              </div>
            </div>
          )}
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 20, background: "#F5F2ED", padding: 4, borderRadius: 8, width: "fit-content" }}>
        {(["overview", "table", "camera"] as ViewMode[]).map((mode) => {
          const labels: Record<ViewMode, string> = { overview: "Overview", table: "Detail Table", camera: "By Camera" };
          return (
            <button key={mode} onClick={() => setViewMode(mode)} style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.8rem", letterSpacing: "0.06em", textTransform: "uppercase", padding: "7px 18px", borderRadius: 6, border: "none", cursor: "pointer", background: viewMode === mode ? "#0C1C3E" : "transparent", color: viewMode === mode ? "#FFFFFF" : "#6B7280" }}>
              {labels[mode]}
            </button>
          );
        })}
      </div>

      {viewMode === "overview" && (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 28 }}>
            <div style={{ background: "#FFFFFF", border: "1px solid #EDE9E3", borderRadius: 10, padding: "20px 24px" }}>
              <div className="label-tag" style={{ marginBottom: 16 }}>Severity Distribution</div>
              <DonutChart high={high.length} medium={medium.length} low={low.length} />
            </div>
            <div style={{ background: "#FFFFFF", border: "1px solid #EDE9E3", borderRadius: 10, padding: "20px 24px" }}>
              <div className="label-tag" style={{ marginBottom: 16 }}>Violations by Type</div>
              <ViolationBreakdown findings={findings} />
            </div>
          </div>

          <div className="label-tag" style={{ marginBottom: 12 }}>Findings by Severity</div>
          {findings.length === 0 ? (
            <div style={{ textAlign: "center", padding: "48px 32px", background: "#F5F2ED", borderRadius: 10, color: "#9AA3B4", fontFamily: "'DM Sans', sans-serif", fontSize: "0.875rem" }}>
              No violations detected in this footage.
            </div>
          ) : (
            SEV_ORDER.map((sev) => (
              <SeveritySection
                key={sev}
                severity={sev}
                findings={findings.filter((f) => f.severity === sev)}
                selected={selectedFinding?.id}
                onSelect={handleSelect}
                defaultOpen={sev === "high"}
                videoUrl={session.videoUrl}
                reviewById={reviewById}
                onSetReview={persistFindingReview}
                findingNumberById={overviewFindingNumberById}
              />
            ))
          )}
        </div>
      )}

      {viewMode === "table" && (
        <div>
          <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            {(["all", "high", "medium", "low"] as const).map((s) => {
              const color = s === "all" ? "#0C1C3E" : SEV_COLOR[s];
              const isActive = severityFilter === s;
              return (
                <button key={s} onClick={() => setSeverityFilter(s)} style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.75rem", letterSpacing: "0.08em", textTransform: "uppercase", padding: "5px 14px", borderRadius: 20, border: `1px solid ${isActive ? color : "#D8D3CA"}`, background: isActive ? (s === "all" ? "#0C1C3E" : SEV_BG[s]) : "transparent", color: isActive ? (s === "all" ? "#FFFFFF" : color) : "#9AA3B4", cursor: "pointer" }}>
                  {s === "all" ? `All (${findings.length})` : `${s} (${findings.filter((f) => f.severity === s).length})`}
                </button>
              );
            })}
          </div>
          <div style={{ background: "#FFFFFF", border: "1px solid #EDE9E3", borderRadius: 10, overflow: "hidden" }}>
            <FindingsTable findings={filtered} selectedId={selectedFinding?.id} reviewById={reviewById} onSelect={handleSelect} onSetReview={persistFindingReview} />
          </div>
          {session.status !== "complete" && <div style={{ marginTop: 24 }}><PipelineStatus step={session.status} /></div>}
        </div>
      )}

      {viewMode === "camera" && (
        <CameraView findings={findings} selected={selectedFinding?.id} onSelect={handleSelect} videoUrl={session.videoUrl} reviewById={reviewById} onSetReview={persistFindingReview} />
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export default function FindingsPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ textAlign: "center", fontFamily: "'DM Sans', sans-serif", color: "#9AA3B4", fontSize: "0.875rem" }}>
            Loading analysis report...
          </div>
        </div>
      }
    >
      <FindingsPageContent />
    </Suspense>
  );
}
