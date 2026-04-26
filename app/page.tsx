import Link from "next/link";
import { Video, Search, Brain, FileCheck, ArrowRight, ShieldAlert } from "lucide-react";
import { getLatestSession } from "@/lib/storage";

const PIPELINE = [
  {
    Icon: Video,
    label: "Video Input",
    desc: "S3 URI or HTTPS video source",
    number: "01",
  },
  {
    Icon: Search,
    label: "Marengo Search",
    desc: "Semantic safety violation search",
    number: "02",
  },
  {
    Icon: Brain,
    label: "Pegasus Analysis",
    desc: "Structured violation extraction",
    number: "03",
  },
  {
    Icon: FileCheck,
    label: "Safety Report",
    desc: "Prioritized human review queue",
    number: "04",
  },
];

export default async function HomePage() {
  const latest = await getLatestSession();

  return (
    <div className="space-y-16">
      <div className="fade-up">
        <div className="mb-5 flex items-center gap-2">
          <span className="label-tag" style={{ color: "#E87722" }}>
            Track 4 - Advanced Manufacturing
          </span>
          <span style={{ color: "#D8D3CA", fontSize: "0.72rem" }}>-</span>
          <span
            style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: "0.72rem",
              color: "#8A95A8",
            }}
          >
            GeoSTL x TwelveLabs Hackathon
          </span>
        </div>

        <h1
          style={{
            fontFamily: "'Barlow Condensed', sans-serif",
            fontWeight: 900,
            fontSize: "clamp(2.85rem, 6.7vw, 5.35rem)",
            lineHeight: 0.9,
            letterSpacing: "-0.025em",
            color: "#0C1C3E",
            maxWidth: "640px",
          }}
        >
          CONSTRUCTION SITE
          <br />
          <span style={{ color: "#E87722" }}>SAFETY REVIEW</span>
          <br />
          POWERED BY AI
        </h1>

        <div className="mt-6 flex flex-col items-start gap-6 sm:flex-row">
          <div style={{ maxWidth: "400px" }}>
            <p
              style={{
                fontFamily: "'DM Sans', sans-serif",
                fontSize: "0.96rem",
                color: "#4A5568",
                lineHeight: 1.55,
                marginBottom: "1rem",
              }}
            >
              Upload construction footage and get an AI-prioritized safety violation queue ready for human inspector review in seconds.
            </p>
            <p
              style={{
                fontFamily: "'DM Sans', sans-serif",
                fontSize: "0.76rem",
                color: "#9AA3B4",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <ShieldAlert style={{ width: "14px", height: "14px", color: "#E87722" }} />
              Assists human review - not a substitute for OSHA inspection
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-0.5">
            <Link href="/analyze" className="btn-primary">
              Start New Review
              <ArrowRight style={{ width: "16px", height: "16px" }} />
            </Link>
            {latest && (
              <Link href="/findings" className="btn-secondary">
                View Latest Findings
              </Link>
            )}
          </div>
        </div>
      </div>

      <div
        className="fade-up fade-up-1"
        style={{ height: "3px", background: "linear-gradient(90deg, #E87722 0%, #F5F2ED 80%)" }}
      />

      <div className="fade-up fade-up-2">
        <div className="mb-6 flex items-center gap-3">
          <span className="label-tag">Analysis Pipeline</span>
          <div style={{ flex: 1, height: "1px", background: "#D8D3CA" }} />
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {PIPELINE.map(({ Icon, label, desc, number }, i) => (
            <div
              key={label}
              className="card-lift"
              style={{
                background: "#FFFFFF",
                border: "1px solid #D8D3CA",
                borderRadius: "8px",
                padding: "20px 18px",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: "12px",
                  right: "14px",
                  fontFamily: "'Barlow Condensed', sans-serif",
                  fontWeight: 800,
                  fontSize: "1.95rem",
                  color: i === 0 ? "rgba(232,119,34,0.12)" : "rgba(12,28,62,0.06)",
                  lineHeight: 1,
                  userSelect: "none",
                }}
              >
                {number}
              </span>

              <div
                style={{
                  width: "40px",
                  height: "40px",
                  background: i === 0 ? "#FFF0E6" : "#EDE9E3",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: "14px",
                }}
              >
                <Icon
                  style={{
                    width: "20px",
                    height: "20px",
                    color: i === 0 ? "#E87722" : "#4A5568",
                  }}
                />
              </div>

              <div
                style={{
                  fontFamily: "'Barlow Condensed', sans-serif",
                  fontWeight: 700,
                  fontSize: "0.96rem",
                  color: "#0C1C3E",
                  marginBottom: "4px",
                  letterSpacing: "0.01em",
                }}
              >
                {label}
              </div>
              <div
                style={{
                  fontFamily: "'DM Sans', sans-serif",
                  fontSize: "0.76rem",
                  color: "#8A95A8",
                  lineHeight: 1.4,
                }}
              >
                {desc}
              </div>
            </div>
          ))}
        </div>
      </div>

      {latest && (
        <div
          className="fade-up fade-up-3"
          style={{
            background: "#0C1C3E",
            borderRadius: "10px",
            padding: "28px",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "4px",
              height: "100%",
              background: "#E87722",
              borderRadius: "10px 0 0 10px",
            }}
          />

          <div className="flex flex-wrap items-start justify-between gap-6" style={{ paddingLeft: "8px" }}>
            <div>
              <span className="label-tag" style={{ color: "rgba(232,119,34,0.9)" }}>
                Latest Analysis
              </span>

              <div className="mt-4 flex gap-8">
                <div>
                  <div
                    style={{
                      fontFamily: "'Barlow Condensed', sans-serif",
                      fontWeight: 800,
                      fontSize: "3rem",
                      color: "#FFFFFF",
                      lineHeight: 1,
                    }}
                  >
                    {latest.findings.length}
                  </div>
                  <div
                    style={{
                      fontFamily: "'DM Sans', sans-serif",
                      fontSize: "0.74rem",
                      color: "rgba(255,255,255,0.45)",
                      marginTop: "4px",
                      letterSpacing: "0.02em",
                    }}
                  >
                    VIOLATIONS FOUND
                  </div>
                </div>

                <div style={{ width: "1px", background: "rgba(255,255,255,0.1)", alignSelf: "stretch" }} />

                <div>
                  <div
                    style={{
                      fontFamily: "'Barlow Condensed', sans-serif",
                      fontWeight: 800,
                      fontSize: "3rem",
                      color: "#E87722",
                      lineHeight: 1,
                    }}
                  >
                    {latest.findings.filter((f) => f.severity === "high").length}
                  </div>
                  <div
                    style={{
                      fontFamily: "'DM Sans', sans-serif",
                      fontSize: "0.74rem",
                      color: "rgba(255,255,255,0.45)",
                      marginTop: "4px",
                      letterSpacing: "0.02em",
                    }}
                  >
                    HIGH SEVERITY
                  </div>
                </div>

                <div style={{ width: "1px", background: "rgba(255,255,255,0.1)", alignSelf: "stretch" }} />

                <div>
                  <div
                    style={{
                      fontFamily: "'Barlow Condensed', sans-serif",
                      fontWeight: 800,
                      fontSize: "3rem",
                      color: "#F5C842",
                      lineHeight: 1,
                    }}
                  >
                    {latest.findings.filter((f) => f.severity === "medium").length}
                  </div>
                  <div
                    style={{
                      fontFamily: "'DM Sans', sans-serif",
                      fontSize: "0.74rem",
                      color: "rgba(255,255,255,0.45)",
                      marginTop: "4px",
                      letterSpacing: "0.02em",
                    }}
                  >
                    MEDIUM SEVERITY
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end gap-3">
              <Link href="/findings" className="btn-ghost-orange">
                Review Queue
                <ArrowRight style={{ width: "14px", height: "14px" }} />
              </Link>

              {latest.isMockData && (
                <span
                  style={{
                    fontFamily: "'DM Sans', sans-serif",
                    fontSize: "0.72rem",
                    color: "rgba(245,200,66,0.7)",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  Demo mode - simulated data
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {!latest && (
        <div
          className="fade-up fade-up-3"
          style={{
            border: "2px dashed #D8D3CA",
            borderRadius: "10px",
            padding: "40px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: "56px",
              height: "56px",
              background: "#EDE9E3",
              borderRadius: "12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            <Video style={{ width: "24px", height: "24px", color: "#9AA3B4" }} />
          </div>
          <p
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              fontWeight: 700,
              fontSize: "1rem",
              color: "#4A5568",
              letterSpacing: "0.01em",
            }}
          >
            No analyses yet
          </p>
          <p
            style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: "0.78rem",
              color: "#9AA3B4",
              marginTop: "6px",
            }}
          >
            Upload construction footage to get started
          </p>
        </div>
      )}
    </div>
  );
}
