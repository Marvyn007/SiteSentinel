import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

const inter = Inter({ subsets: ["latin"] });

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
    <html lang="en" className="dark">
      <body
        className={`${inter.className} bg-gray-950 text-gray-100 min-h-screen`}
      >
        <nav className="border-b border-gray-800 px-6 py-3 flex items-center gap-8 sticky top-0 z-50 bg-gray-950/95 backdrop-blur">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg">
            <ShieldCheck className="w-5 h-5 text-blue-400" />
            <span className="text-white">SiteSentinel</span>
            <span className="text-blue-400">AI</span>
          </Link>
          <div className="flex gap-6">
            {NAV.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-sm text-gray-400 hover:text-white transition-colors"
              >
                {l.label}
              </Link>
            ))}
          </div>
          <div className="ml-auto text-xs text-gray-700 hidden md:block">
            Human-in-the-loop safety review queue
          </div>
        </nav>
        <main className="px-6 py-8 max-w-7xl mx-auto">{children}</main>
      </body>
    </html>
  );
}
