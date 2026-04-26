export type ViolationType =
  | "Missing hardhat"
  | "Missing safety vest"
  | "Missing eye protection"
  | "Missing fall protection"
  | "Missing gloves"
  | "Working at height without protection"
  | "Excavation zone violation"
  | "Restricted area access"
  | "Equipment operation hazard"
  | "Danger zone"
  | "Unclear";

// OSHA 29 CFR citations mapped to violation types
export const OSHA_CITATIONS: Record<ViolationType, string> = {
  "Missing hardhat":                      "OSHA 29 CFR 1926.100 — Head Protection",
  "Missing safety vest":                  "OSHA 29 CFR 1926.201 — High-Visibility Apparel",
  "Missing eye protection":               "OSHA 29 CFR 1926.102 — Eye and Face Protection",
  "Missing fall protection":              "OSHA 29 CFR 1926.502 — Fall Protection Systems",
  "Missing gloves":                       "OSHA 29 CFR 1926.28 — Personal Protective Equipment",
  "Working at height without protection": "OSHA 29 CFR 1926.502 — Fall Protection (6 ft rule)",
  "Excavation zone violation":            "OSHA 29 CFR 1926.651 — Excavation Safety",
  "Restricted area access":               "OSHA 29 CFR 1926.200 — Accident Prevention Signs",
  "Equipment operation hazard":           "OSHA 29 CFR 1926.602 — Material Handling Equipment",
  "Danger zone":                          "OSHA 29 CFR 1926.200 — Danger Area Controls",
  "Unclear":                              "Review required",
};

export type PPEStatus = "present" | "missing" | "unclear";
export type UnsafeContext =
  | "none"
  | "near_heavy_equipment"
  | "restricted_zone"
  | "working_at_height"
  | "excavation_zone"
  | "equipment_operation"
  | "unclear";

export type Severity = "low" | "medium" | "high";
export type Zone =
  | "Entry Zone"
  | "Equipment Zone"
  | "Restricted Zone"
  | "Excavation Zone"
  | "Elevated Work Zone"
  | "General Site";

export interface PPEStatusObj {
  hardhat: PPEStatus;
  safetyVest: PPEStatus;
  eyeProtection?: PPEStatus;
  fallProtection?: PPEStatus;
  gloves?: PPEStatus;
}

export interface SafetyFinding {
  id: string;
  timestamp: string;
  timestampSeconds: number;
  clipStart: string;
  clipStartSeconds: number;
  clipEnd: string;
  violationType: ViolationType;
  oshaCitation: string;
  ppeStatus: PPEStatusObj;
  unsafeContext: UnsafeContext;
  severity: Severity;
  confidence: number;
  zone: Zone;
  evidenceSummary: string;
  recommendedAction: string;
}

export interface MarengoHit {
  timestampSeconds: number;
  confidence: number;
  query: string;
  category?: string;
  startSec?: number;
  endSec?: number;
}

export interface Session {
  id: string;
  createdAt: string;
  videoUrl: string;
  sessionLabel: string;
  status: "analyzing" | "complete" | "error";
  findings: SafetyFinding[];
  durationSeconds?: number;
  isMockData?: boolean;
  analysisMode?: string;
}

export type AnalysisMode =
  | "marengo_first"
  | "ensemble"
  | "marengo_pegasus"
  | "pegasus_only"
  | "mock";

export type AnalysisStep =
  | "idle"
  | "loading"
  | "searching"
  | "analyzing"
  | "complete"
  | "error";
