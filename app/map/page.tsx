"use client";
import { useEffect, useState } from "react";
import SiteMap from "@/components/SiteMap";
import FindingsTable from "@/components/FindingsTable";
import { SafetyFinding, Zone } from "@/types";
import { AlertTriangle } from "lucide-react";

const ZONES: Zone[] = ["Entry Zone", "Equipment Zone", "Restricted Zone", "Excavation Zone", "Elevated Work Zone", "General Site"];

const ZONE_BORDER: Record<Zone, string> = {
  "Entry Zone": "border-blue-800",
  "Equipment Zone": "border-amber-800",
  "Restricted Zone": "border-red-800",
  "Excavation Zone": "border-yellow-800",
  "Elevated Work Zone": "border-purple-800",
  "General Site": "border-green-800",
};

const ZONE_TEXT: Record<Zone, string> = {
  "Entry Zone": "text-blue-400",
  "Equipment Zone": "text-amber-400",
  "Restricted Zone": "text-red-400",
  "Excavation Zone": "text-yellow-400",
  "Elevated Work Zone": "text-purple-400",
  "General Site": "text-green-400",
};

interface SessionData {
  findings: SafetyFinding[];
  isMockData?: boolean;
}

export default function MapPage() {
  const [data, setData] = useState<SessionData | null>(null);
  const [selectedZone, setSelectedZone] = useState<Zone | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("latestSession");
    if (stored) {
      try {
        setData(JSON.parse(stored));
      } catch {
        // ignore
      }
    }
  }, []);

  function handleZoneClick(zone: Zone) {
    setSelectedZone((prev) => (prev === zone ? null : zone));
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

  const { findings, isMockData } = data;
  const visible = selectedZone
    ? findings.filter((f) => f.zone === selectedZone)
    : findings;

  const countByZone = Object.fromEntries(
    ZONES.map((z) => [z, findings.filter((f) => f.zone === z).length])
  ) as Record<Zone, number>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Site Map</h1>
        <p className="text-gray-400 mt-1 text-sm">
          Click a zone to filter violations. Pins are colored by severity.
        </p>
        {isMockData && (
          <div className="flex items-center gap-1.5 text-amber-500 text-xs mt-2">
            <AlertTriangle className="w-3.5 h-3.5" />
            Demo mode — showing simulated findings
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <SiteMap
            findings={findings}
            selectedZone={selectedZone}
            onZoneClick={handleZoneClick}
          />
        </div>

        <div className="space-y-3">
          <p className="text-xs text-gray-600 uppercase tracking-widest">Zones</p>
          {ZONES.map((zone) => (
            <button
              key={zone}
              onClick={() => handleZoneClick(zone)}
              className={`w-full text-left px-4 py-3 rounded-lg border transition-colors ${
                selectedZone === zone
                  ? `${ZONE_BORDER[zone]} bg-gray-800`
                  : "border-gray-800 hover:border-gray-700 bg-gray-900"
              }`}
            >
              <div className={`text-sm font-medium ${ZONE_TEXT[zone]}`}>{zone}</div>
              <div className="text-xs text-gray-500 mt-0.5">
                {countByZone[zone]} violation{countByZone[zone] !== 1 ? "s" : ""}
              </div>
            </button>
          ))}
          {selectedZone && (
            <button
              onClick={() => setSelectedZone(null)}
              className="w-full text-xs text-gray-500 hover:text-gray-300 pt-1"
            >
              Clear filter ×
            </button>
          )}
        </div>
      </div>

      <div>
        <p className="text-xs text-gray-600 uppercase tracking-widest mb-3">
          {selectedZone ? `${selectedZone} — ${visible.length} violation${visible.length !== 1 ? "s" : ""}` : `All Violations (${findings.length})`}
        </p>
        <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
          <FindingsTable
            findings={visible}
            onSelect={() => {}}
          />
        </div>
      </div>
    </div>
  );
}
