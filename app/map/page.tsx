"use client";

import { useState } from "react";
import SiteMap from "@/components/SiteMap";
import FindingsTable from "@/components/FindingsTable";
import { SafetyFinding, Zone } from "@/types";
import { AlertTriangle } from "lucide-react";

const ZONES: Zone[] = ["Entry Zone", "Equipment Zone", "Restricted Zone", "Excavation Zone", "Elevated Work Zone", "General Site"];

const ZONE_ACCENT: Record<Zone, { text: string; bg: string; border: string }> = {
  "Entry Zone": { text: "#2563EB", bg: "#EFF6FF", border: "#93C5FD" },
  "Equipment Zone": { text: "#C2410C", bg: "#FFF7ED", border: "#FDBA74" },
  "Restricted Zone": { text: "#B91C1C", bg: "#FEF2F2", border: "#FCA5A5" },
  "Excavation Zone": { text: "#C2410C", bg: "#FFF8F1", border: "#F3C59A" },
  "Elevated Work Zone": { text: "#9333EA", bg: "#FAF5FF", border: "#D8B4FE" },
  "General Site": { text: "#059669", bg: "#ECFDF5", border: "#86EFAC" },
};

interface SessionData {
  findings: SafetyFinding[];
  isMockData?: boolean;
}

export default function MapPage() {
  const [data] = useState<SessionData | null>(() => {
    if (typeof window === "undefined") return null;
    const stored = localStorage.getItem("latestSession");
    if (!stored) return null;
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  });
  const [selectedZone, setSelectedZone] = useState<Zone | null>(null);

  function handleZoneClick(zone: Zone) {
    setSelectedZone((prev) => (prev === zone ? null : zone));
  }

  if (!data) {
    return (
      <div style={{ textAlign: "center", padding: "80px 0", display: "flex", flexDirection: "column", gap: 12 }}>
        <p style={{ fontFamily: "'DM Sans', sans-serif", color: "#6B7280", fontSize: "0.95rem" }}>No analysis results found.</p>
        <a href="/analyze" style={{ color: "#E87722", fontFamily: "'Barlow Condensed', sans-serif", fontSize: "0.9rem", letterSpacing: "0.06em", textTransform: "uppercase", textDecoration: "none" }}>
          Run an analysis
        </a>
      </div>
    );
  }

  const { findings, isMockData } = data;
  const visible = selectedZone ? findings.filter((f) => f.zone === selectedZone) : findings;

  const countByZone = Object.fromEntries(
    ZONES.map((z) => [z, findings.filter((f) => f.zone === z).length])
  ) as Record<Zone, number>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div
        style={{
          background: "linear-gradient(135deg, #0C1C3E 0%, #162547 100%)",
          borderRadius: 20,
          padding: "28px 30px",
          color: "#FFFFFF",
          boxShadow: "0 18px 44px rgba(12, 28, 62, 0.14)",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 20, flexWrap: "wrap" }}>
          <div>
            <div className="label-tag" style={{ color: "rgba(232,119,34,0.95)", marginBottom: 10 }}>Zone Review Map</div>
            <h1 style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 900, fontSize: "clamp(2rem, 4vw, 3rem)", lineHeight: 0.95, margin: 0 }}>
              Site Map
            </h1>
            <p style={{ fontFamily: "'DM Sans', sans-serif", color: "rgba(255,255,255,0.72)", marginTop: 12, fontSize: "0.96rem", lineHeight: 1.6, maxWidth: 620 }}>
              Review violations by physical jobsite zone. Select a zone to isolate findings and inspect where the highest-risk incidents are clustering.
            </p>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 999, padding: "8px 14px", fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.82rem", letterSpacing: "0.08em", textTransform: "uppercase", color: "#FFFFFF" }}>
              {findings.length} Total Findings
            </div>
            {selectedZone && (
              <div style={{ background: "rgba(232,119,34,0.14)", border: "1px solid rgba(232,119,34,0.3)", borderRadius: 999, padding: "8px 14px", fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.82rem", letterSpacing: "0.08em", textTransform: "uppercase", color: "#FFD6B3" }}>
                Filtering: {selectedZone}
              </div>
            )}
          </div>
        </div>

        {isMockData && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: 18, background: "rgba(255,248,241,0.12)", border: "1px solid rgba(243,197,154,0.28)", borderRadius: 999, padding: "7px 12px", color: "#FFD6B3", fontFamily: "'DM Sans', sans-serif", fontSize: "0.8rem" }}>
            <AlertTriangle style={{ width: 14, height: 14 }} />
            Demo mode - showing simulated findings
          </div>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(280px, 0.95fr)", gap: 24 }}>
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E8E4DE",
            borderRadius: 20,
            padding: 18,
            boxShadow: "0 14px 36px rgba(12, 28, 62, 0.06)",
          }}
        >
          <SiteMap findings={findings} selectedZone={selectedZone} onZoneClick={handleZoneClick} />
        </div>

        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E8E4DE",
            borderRadius: 20,
            padding: 18,
            boxShadow: "0 14px 36px rgba(12, 28, 62, 0.06)",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div>
            <div className="label-tag" style={{ marginBottom: 8 }}>Zones</div>
            <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.84rem", color: "#6B7280", lineHeight: 1.5 }}>
              Click a zone card to filter the map and the findings table below.
            </div>
          </div>

          {ZONES.map((zone) => {
            const tone = ZONE_ACCENT[zone];
            const active = selectedZone === zone;
            return (
              <button
                key={zone}
                onClick={() => handleZoneClick(zone)}
                style={{
                  width: "100%",
                  textAlign: "left",
                  padding: "14px 16px",
                  borderRadius: 16,
                  border: `1px solid ${active ? tone.border : "#E8E4DE"}`,
                  background: active ? tone.bg : "#FBFBF9",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "1rem", color: tone.text }}>
                    {zone}
                  </div>
                  <div style={{ borderRadius: 999, padding: "4px 9px", background: "#FFFFFF", border: `1px solid ${active ? tone.border : "#D8D3CA"}`, color: tone.text, fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: "0.8rem" }}>
                    {countByZone[zone]}
                  </div>
                </div>
                <div style={{ marginTop: 6, fontFamily: "'DM Sans', sans-serif", fontSize: "0.8rem", color: "#6B7280" }}>
                  {countByZone[zone]} violation{countByZone[zone] !== 1 ? "s" : ""}
                </div>
              </button>
            );
          })}

          {selectedZone && (
            <button
              onClick={() => setSelectedZone(null)}
              style={{
                marginTop: 4,
                width: "100%",
                border: "1px dashed #D8D3CA",
                background: "transparent",
                borderRadius: 12,
                padding: "10px 12px",
                cursor: "pointer",
                color: "#6B7280",
                fontFamily: "'DM Sans', sans-serif",
                fontSize: "0.8rem",
              }}
            >
              Clear filter
            </button>
          )}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div className="label-tag">
            {selectedZone ? `${selectedZone} - ${visible.length} violation${visible.length !== 1 ? "s" : ""}` : `All Violations - ${findings.length}`}
          </div>
          <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.82rem", color: "#8A95A8" }}>
            Zone-filtered review queue
          </div>
        </div>
        <FindingsTable findings={visible} onSelect={() => {}} />
      </div>
    </div>
  );
}
