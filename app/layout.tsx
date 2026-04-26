import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";
import Image from "next/image";

export const metadata: Metadata = {
  title: "SiteSentinel AI",
  description: "AI safety review queue for construction footage",
};

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/analyze", label: "Analyze" },
  { href: "/findings", label: "Findings" },
  { href: "/map", label: "Site Map" },
  { href: "/validation", label: "Validation" },
];

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen" style={{ background: "#F5F2ED", color: "#0C1C3E" }}>
        {/* ── Navigation ────────────────────────────────────────────────── */}
        <nav
          className="sticky top-0 z-50 flex items-center gap-7 px-6 py-0"
          style={{
            background: "#0C1C3E",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            height: "64px",
          }}
        >
          {/* Logo + wordmark */}
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <Image
              src="/logo.png"
              alt="SiteSentinel AI logo"
              width={44}
              height={44}
              className="object-contain"
              style={{
                filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.32))",
                background: "transparent",
              }}
            />
            <div className="flex items-baseline gap-1">
              <span
                style={{
                  fontFamily: "'Barlow Condensed', sans-serif",
                  fontWeight: 800,
                  fontSize: "1.15rem",
                  color: "#FFFFFF",
                  letterSpacing: "-0.01em",
                  lineHeight: 1,
                }}
              >
                SITE<span style={{ color: "#E87722" }}>SENTINEL</span>
              </span>
              <span
                style={{
                  fontFamily: "'Barlow Condensed', sans-serif",
                  fontWeight: 500,
                  fontSize: "0.75rem",
                  color: "rgba(255,255,255,0.45)",
                  letterSpacing: "0.05em",
                  lineHeight: 1,
                  marginLeft: "2px",
                }}
              >
                AI
              </span>
            </div>
          </Link>

          {/* Divider */}
          <div style={{ width: "1px", height: "20px", background: "rgba(255,255,255,0.12)" }} />

          {/* Nav links */}
          <div className="flex items-center gap-6">
            {NAV.map((l) => (
              <Link key={l.href} href={l.href} className="nav-link">
                {l.label}
              </Link>
            ))}
          </div>

          {/* Right side badge */}
          <div className="ml-auto hidden md:flex items-center gap-2">
            <span
              style={{
                fontFamily: "'Barlow Condensed', sans-serif",
                fontWeight: 600,
                fontSize: "0.65rem",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "#E87722",
                border: "1px solid rgba(232,119,34,0.4)",
                borderRadius: "3px",
                padding: "2px 7px",
              }}
            >
              GeoSTL × TwelveLabs
            </span>
          </div>
        </nav>

        {/* ── Page content ─────────────────────────────────────────────── */}
        <main className="px-6 py-8 max-w-6xl mx-auto">{children}</main>

        {/* ── Footer ───────────────────────────────────────────────────── */}
        <footer
          className="px-6 py-5 text-center"
          style={{ borderTop: "1px solid #D8D3CA" }}
        >
          <p
            style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: "0.72rem",
              color: "#9AA3B4",
            }}
          >
            SiteSentinel AI is a human-in-the-loop safety review queue. Not a substitute for on-site OSHA inspection. No facial recognition is performed.
          </p>
        </footer>
      </body>
    </html>
  );
}
