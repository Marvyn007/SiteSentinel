import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Video,
  Search,
  Brain,
  FileCheck,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import { getLatestSession } from "@/lib/storage";

const PIPELINE = [
  {
    Icon: Video,
    label: "Video Input",
    desc: "S3 URI or HTTPS video source",
    color: "text-blue-400",
  },
  {
    Icon: Search,
    label: "Marengo Search",
    desc: "Semantic safety violation search",
    color: "text-purple-400",
  },
  {
    Icon: Brain,
    label: "Pegasus Analysis",
    desc: "Structured violation extraction",
    color: "text-amber-400",
  },
  {
    Icon: FileCheck,
    label: "Safety Report",
    desc: "Prioritized review queue",
    color: "text-green-400",
  },
];

export default async function HomePage() {
  const latest = await getLatestSession();

  return (
    <div className="space-y-16 pt-4">
      {/* Hero */}
      <div className="text-center space-y-5">
        <div className="inline-flex items-center gap-2 bg-blue-950/60 border border-blue-900 rounded-full px-4 py-1.5 text-blue-400 text-xs font-medium">
          <ShieldAlert className="w-3.5 h-3.5" />
          Track 4: Advanced Manufacturing · GeoSTL × TwelveLabs Hackathon
        </div>
        <h1 className="text-6xl font-bold tracking-tight text-white">
          SiteSentinel <span className="text-blue-400">AI</span>
        </h1>
        <p className="text-xl text-gray-400 max-w-2xl mx-auto">
          AI safety review queue for construction footage.
        </p>
        <p className="text-sm text-gray-600 max-w-lg mx-auto">
          Prioritizes likely violations for human review — not a substitute for
          on-site safety inspection or legal OSHA compliance.
        </p>
        <div className="flex gap-3 justify-center pt-2">
          <Link href="/analyze">
            <Button
              size="lg"
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            >
              Start New Review
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
          {latest && (
            <Link href="/findings">
              <Button
                size="lg"
                variant="outline"
                className="border-gray-700 text-gray-300 hover:text-white"
              >
                View Latest Findings
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Pipeline Diagram */}
      <div>
        <p className="text-center text-xs text-gray-600 uppercase tracking-widest mb-6">
          Analysis Pipeline
        </p>
        <div className="flex items-center justify-center gap-0 flex-wrap">
          {PIPELINE.map(({ Icon, label, desc, color }, i) => (
            <div key={label} className="flex items-center">
              <Card className="bg-gray-900 border-gray-800 w-40">
                <CardContent className="pt-5 pb-4 text-center space-y-2">
                  <Icon className={`w-7 h-7 mx-auto ${color}`} />
                  <div className="font-semibold text-sm text-white">{label}</div>
                  <div className="text-xs text-gray-500 leading-tight">{desc}</div>
                </CardContent>
              </Card>
              {i < PIPELINE.length - 1 && (
                <ArrowRight className="w-4 h-4 text-gray-700 mx-1 flex-shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Stats Strip */}
      {latest && (
        <div className="border border-gray-800 rounded-xl p-6 bg-gray-900/50">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-3">
                Latest Analysis
              </p>
              <div className="flex gap-10">
                <div>
                  <div className="text-4xl font-bold text-white">
                    {latest.findings.length}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    Likely violations
                  </div>
                </div>
                <div>
                  <div className="text-4xl font-bold text-red-400">
                    {latest.findings.filter((f) => f.severity === "high").length}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">High severity</div>
                </div>
                <div>
                  <div className="text-4xl font-bold text-amber-400">
                    {latest.findings.filter((f) => f.severity === "medium").length}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">Medium severity</div>
                </div>
              </div>
            </div>
            <Link href="/findings">
              <Button variant="outline" className="border-gray-700 text-gray-300">
                Review Queue →
              </Button>
            </Link>
          </div>
          {latest.isMockData && (
            <p className="text-xs text-amber-600 mt-4">
              ⚠ Demo mode active — showing simulated data
            </p>
          )}
        </div>
      )}
    </div>
  );
}
