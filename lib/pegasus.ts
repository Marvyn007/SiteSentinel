import { invokeModel } from "./bedrock";
import {
  SafetyFinding,
  MarengoHit,
  ViolationType,
  Severity,
  Zone,
  UnsafeContext,
  OSHA_CITATIONS,
} from "@/types";
import { v4 as uuidv4 } from "uuid";

// ── Constants ─────────────────────────────────────────────────────────────────

const VIOLATION_TYPES: ViolationType[] = [
  "Missing hardhat",
  "Missing safety vest",
  "Missing eye protection",
  "Missing fall protection",
  "Missing gloves",
  "Missing foot protection",
  "Missing hearing protection",
  "Missing respiratory protection",
  "Working at height without protection",
  "Excavation zone violation",
  "Restricted area access",
  "Equipment operation hazard",
  "Electrical hazard",
  "Scaffolding violation",
  "Housekeeping hazard",
  "Danger zone",
  "Unclear",
];
const SEVERITIES: Severity[] = ["low", "medium", "high"];
const ZONES: Zone[] = [
  "Entry Zone",
  "Equipment Zone",
  "Restricted Zone",
  "Excavation Zone",
  "Elevated Work Zone",
  "General Site",
];
const UNSAFE_CONTEXTS: UnsafeContext[] = [
  "none",
  "near_heavy_equipment",
  "restricted_zone",
  "working_at_height",
  "excavation_zone",
  "equipment_operation",
  "electrical_hazard",
  "scaffolding",
  "housekeeping",
  "unclear",
];

const VIOLATION_TYPE_LIST =
  '"Missing hardhat" | "Missing safety vest" | "Missing eye protection" | ' +
  '"Missing fall protection" | "Missing gloves" | "Missing foot protection" | ' +
  '"Missing hearing protection" | "Missing respiratory protection" | ' +
  '"Working at height without protection" | "Excavation zone violation" | ' +
  '"Restricted area access" | "Equipment operation hazard" | ' +
  '"Electrical hazard" | "Scaffolding violation" | "Housekeeping hazard" | ' +
  '"Danger zone" | "Unclear"';

const FINDING_SCHEMA = `{
      "cameraId": "CAM-01 | CAM-02 | CAM-NE | CAM-SW | CAM-ENTRY | CAM-SITE (infer from scene or use CAM-01)",
      "timestamp": "HH:MM:SS",
      "clipStart": "HH:MM:SS",
      "clipEnd": "HH:MM:SS",
      "violationType": ${VIOLATION_TYPE_LIST},
      "ppeStatus": {
        "hardhat": "present | missing | unclear",
        "safetyVest": "present | missing | unclear",
        "eyeProtection": "present | missing | unclear",
        "fallProtection": "present | missing | unclear",
        "gloves": "present | missing | unclear",
        "footProtection": "present | missing | unclear",
        "hearingProtection": "present | missing | unclear",
        "respiratoryProtection": "present | missing | unclear"
      },
      "unsafeContext": "none | near_heavy_equipment | restricted_zone | working_at_height | excavation_zone | equipment_operation | electrical_hazard | scaffolding | housekeeping | unclear",
      "severity": "low | medium | high",
      "confidence": 0.0,
      "zone": "Entry Zone | Equipment Zone | Restricted Zone | Excavation Zone | Elevated Work Zone | General Site",
      "evidenceSummary": "one precise sentence describing what is visible",
      "recommendedAction": "specific corrective action for the safety officer"
    }`;

// ── Prompt templates ──────────────────────────────────────────────────────────

// Pass 1 — PPE violations (worker-by-worker chain-of-thought)
const PPE_VIOLATIONS_PROMPT = `You are a strict construction site safety AI trained on OSHA standards.

⚠️ SAFETY-CRITICAL BIAS: A MISSED violation is always more dangerous than a false alarm.
- Include a finding whenever a worker is visible and ANY PPE item is missing OR unclear.
- Mark uncertain items as "unclear" and set confidence 0.4–0.6 — do NOT omit the finding.
- ONLY return { "findings": [] } if the video shows NO workers, or every visible worker is unambiguously wearing ALL required PPE.

Analyze this construction site video for ALL PPE violations.

STEP 1 — Scan the video chronologically. Note every worker and their PPE status.
         If you can infer the camera angle or position (e.g., entry gate, northeast corner, equipment yard),
         assign a cameraId like "CAM-ENTRY", "CAM-NE", "CAM-EQUIP", "CAM-01" etc.

STEP 2 — For each worker, evaluate ALL EIGHT items:
  1. Hard hat                  (OSHA 29 CFR 1926.100)
  2. High-visibility safety vest (OSHA 29 CFR 1926.201)
  3. Eye protection — safety glasses or goggles (OSHA 29 CFR 1926.102)
  4. Fall protection — harness + lanyard if at height >6 ft (OSHA 29 CFR 1926.502)
  5. Protective gloves if handling materials (OSHA 29 CFR 1926.28)
  6. Foot protection — steel-toe boots or safety footwear (OSHA 29 CFR 1926.96)
  7. Hearing protection — earplugs/earmuffs near loud equipment (OSHA 29 CFR 1926.101)
  8. Respiratory protection — dust mask/respirator in dusty or chemical environments (OSHA 29 CFR 1926.103)

STEP 3 — Report EACH missing/unclear item as a SEPARATE finding.
One worker missing hardhat AND vest = TWO findings.

Severity:
  high   — immediate life-safety risk (heights, moving equipment, electrical)
  medium — clear PPE violation in active work area
  low    — minor gap in lower-risk area

Return ONLY valid JSON:
{ "findings": [${FINDING_SCHEMA}] }

If no PPE violations found, return { "findings": [] }.`;

// Pass 2 — Environmental / behavioral hazards
const ENVIRONMENTAL_HAZARDS_PROMPT = `You are a strict construction site safety AI trained on OSHA standards.

⚠️ SAFETY-CRITICAL BIAS: A missed hazard costs lives. Err on inclusion — only return
{ "findings": [] } if there are clearly no hazardous conditions.

Scan this video for ENVIRONMENTAL HAZARDS and BEHAVIORAL VIOLATIONS.
If you can infer the camera position from the scene, assign a cameraId like "CAM-ENTRY", "CAM-NE", "CAM-EQUIP", "CAM-01" etc.

Check each of these hazard categories:

1. EQUIPMENT OPERATION HAZARD — worker within operating radius of crane/excavator/forklift (OSHA 29 CFR 1926.602)
2. EXCAVATION ZONE VIOLATION — worker in unprotected trench ≥5 ft deep without shoring/sloping (OSHA 29 CFR 1926.651/652)
3. RESTRICTED AREA ACCESS — person crossing safety tape or barriers without authorization (OSHA 29 CFR 1926.200)
4. WORKING AT HEIGHT WITHOUT PROTECTION — worker >6 ft up with no fall arrest/guardrail/net (OSHA 29 CFR 1926.502)
5. ELECTRICAL HAZARD — exposed wires, unguarded panels, work near overhead power lines, missing lockout/tagout (OSHA 29 CFR 1926.416)
6. SCAFFOLDING VIOLATION — missing guardrails, planks, base plates; overloaded scaffold; climbing outside designated access (OSHA 29 CFR 1926.451)
7. HOUSEKEEPING HAZARD — debris, tools, materials blocking walkways; improperly stacked materials; trip hazards in high-traffic areas (OSHA 29 CFR 1926.25)
8. DANGER ZONE — suspended load over workers, unstable structure, live electrical proximity (OSHA 29 CFR 1926.416/753/451)

Return ONLY valid JSON:
{ "findings": [${FINDING_SCHEMA}] }

If no environmental hazards found, return { "findings": [] }.`;

// ── Per-clip prompt (multi-finding) ───────────────────────────────────────────
//
// Pegasus must return { "findings": [...] } — not a single object.
// Multiple violations at the same moment → multiple findings.
function buildClipPrompt(hit: MarengoHit): string {
  const ts      = formatTime(hit.timestampSeconds);
  const startTs = formatTime(hit.startSec ?? Math.max(0, hit.timestampSeconds - 5));
  const endTs   = formatTime(hit.endSec   ?? hit.timestampSeconds + 10);
  const catNote = hit.category ? ` [category: ${hit.category}]` : "";

  return `You are a strict construction site safety AI trained on OSHA standards.

Marengo video search retrieved this segment: ${startTs} → ${endTs} (center: ${ts})
Query: "${hit.query}"${catNote}
Marengo match confidence: ${(hit.confidence * 100).toFixed(0)}%

⚠️ IMPORTANT: Marengo's visual-semantic search already identified this moment as a
probable safety violation. Your role is to INSPECT every visible worker, CLASSIFY
all violations, and REPORT them — not to dismiss the segment.

If you can infer the camera angle or position from the scene, assign a cameraId (e.g., "CAM-01", "CAM-ENTRY", "CAM-NE", "CAM-EQUIP").

INSPECT every visible worker in the clip for ALL EIGHT PPE items:
  1. Hard hat                    (OSHA 29 CFR 1926.100)
  2. High-visibility safety vest (OSHA 29 CFR 1926.201)
  3. Eye protection              (OSHA 29 CFR 1926.102)
  4. Protective gloves           (OSHA 29 CFR 1926.28)
  5. Fall protection             (OSHA 29 CFR 1926.502) — required if at height >6 ft
  6. Foot protection — steel-toe boots or safety footwear (OSHA 29 CFR 1926.96)
  7. Hearing protection — earplugs/earmuffs near loud machinery (OSHA 29 CFR 1926.101)
  8. Respiratory protection — dust mask or respirator in dusty environments (OSHA 29 CFR 1926.103)

ALSO check for environmental hazards:
  - Worker within operating radius of heavy machinery (crane, excavator, forklift)
  - Worker in open trench / excavation without shoring or cave-in protection
  - Worker crossing safety tape or entering restricted zone without authorization
  - Suspended loads above workers
  - Exposed electrical wiring, open panels, or work near overhead power lines
  - Scaffolding missing guardrails, planks, or base plates
  - Debris, tools, or materials blocking walkways or creating trip hazards
  - Any other immediately dangerous condition

RULES:
  - Report EACH missing/unclear PPE item as a SEPARATE finding.
  - One worker missing hardhat AND vest = TWO findings.
  - If a PPE item is unclear or partially obscured → mark "unclear" and include the finding.
  - If workers are visible but PPE cannot be determined → return violationType "Unclear".
  - Only return { "findings": [] } if no workers and no hazards are visible.

Return ONLY valid JSON — no markdown fences, no explanation:
{
  "findings": [
    {
      "timestamp": "${ts}",
      "clipStart": "${startTs}",
      "clipEnd": "${endTs}",
      "violationType": ${VIOLATION_TYPE_LIST},
      "ppeStatus": {
        "hardhat": "present | missing | unclear",
        "safetyVest": "present | missing | unclear",
        "eyeProtection": "present | missing | unclear",
        "fallProtection": "present | missing | unclear",
        "gloves": "present | missing | unclear"
      },
      "unsafeContext": "none | near_heavy_equipment | restricted_zone | working_at_height | excavation_zone | equipment_operation | unclear",
      "severity": "low | medium | high",
      "confidence": 0.0,
      "zone": "Entry Zone | Equipment Zone | Restricted Zone | Excavation Zone | Elevated Work Zone | General Site",
      "evidenceSummary": "precise one sentence describing exactly what is visible",
      "recommendedAction": "specific corrective action for the safety officer"
    }
  ]
}`;
}

// ── Utilities ─────────────────────────────────────────────────────────────────

export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

function timeToSeconds(ts: string): number {
  if (!ts) return 0;
  const parts = ts.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return Number(ts) || 0;
}

function getModelId(): string {
  return (
    process.env.BEDROCK_PEGASUS_MODEL_ID ||
    process.env.PEGASUS_MODEL_ID ||
    ""
  ).replace(/\s/g, "");
}

function getAccountId(): string {
  return process.env.AWS_ACCOUNT_ID || "";
}

// JSON Schema for Pegasus structured output — guarantees valid JSON response
// without regex parsing. Per the workshop notebook, responseFormat.jsonSchema
// causes Pegasus to return the findings as a JSON string in response.message.
const FINDINGS_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          cameraId:          { type: "string" },
          timestamp:         { type: "string" },
          clipStart:         { type: "string" },
          clipEnd:           { type: "string" },
          violationType:     { type: "string" },
          ppeStatus: {
            type: "object",
            properties: {
              hardhat:               { type: "string" },
              safetyVest:            { type: "string" },
              eyeProtection:         { type: "string" },
              fallProtection:        { type: "string" },
              gloves:                { type: "string" },
              footProtection:        { type: "string" },
              hearingProtection:     { type: "string" },
              respiratoryProtection: { type: "string" },
            },
            required: ["hardhat", "safetyVest", "eyeProtection", "fallProtection", "gloves"],
          },
          unsafeContext:     { type: "string" },
          severity:          { type: "string" },
          confidence:        { type: "number" },
          zone:              { type: "string" },
          evidenceSummary:   { type: "string" },
          recommendedAction: { type: "string" },
        },
        required: [
          "timestamp", "clipStart", "clipEnd", "violationType", "ppeStatus",
          "unsafeContext", "severity", "confidence", "zone",
          "evidenceSummary", "recommendedAction",
        ],
      },
    },
  },
  required: ["findings"],
};

function buildPegasusBody(s3Uri: string, prompt: string) {
  const accountId = getAccountId();
  return {
    inputPrompt: prompt,
    mediaSource: {
      s3Location: {
        uri: s3Uri,
        ...(accountId ? { bucketOwner: accountId } : {}),
      },
    },
    temperature: 0.1,
    // Structured output: Pegasus returns guaranteed-valid JSON matching our schema.
    // response.message will be a JSON string — parseFindingsArray handles the rest.
    responseFormat: { jsonSchema: FINDINGS_RESPONSE_SCHEMA },
  };
}

function extractRawText(response: unknown): string {
  const r = response as Record<string, unknown>;
  // Pegasus 1.2 on Bedrock always returns { "message": "..." }
  // (confirmed by workshop notebook: response_body["message"])
  return String(
    r?.message ?? r?.text ?? r?.output ?? r?.completion ?? r?.response ?? r?.body ?? ""
  );
}

// ── JSON parsers ──────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function hydrateFinding(f: any, fallbackTs: number, fallbackStart: number, fallbackEnd: number): SafetyFinding {
  const tsSeconds  = timeToSeconds(f.timestamp  ?? "") || fallbackTs;
  const startSec   = timeToSeconds(f.clipStart  ?? "") || fallbackStart;
  const endSec     = timeToSeconds(f.clipEnd    ?? "") || fallbackEnd;
  const vt: ViolationType = VIOLATION_TYPES.includes(f.violationType) ? f.violationType : "Unclear";

  return {
    id:               uuidv4(),
    cameraId:         typeof f.cameraId === "string" && f.cameraId ? f.cameraId : undefined,
    timestamp:        f.timestamp  ?? formatTime(tsSeconds),
    timestampSeconds: tsSeconds,
    clipStart:        f.clipStart  ?? formatTime(startSec),
    clipStartSeconds: startSec,
    clipEnd:          f.clipEnd    ?? formatTime(endSec),
    violationType:    vt,
    oshaCitation:     OSHA_CITATIONS[vt],
    ppeStatus:        f.ppeStatus ?? { hardhat: "unclear", safetyVest: "unclear" },
    unsafeContext:    UNSAFE_CONTEXTS.includes(f.unsafeContext) ? f.unsafeContext : "unclear",
    severity:         SEVERITIES.includes(f.severity) ? f.severity : "low",
    confidence:       typeof f.confidence === "number" ? Math.min(1, Math.max(0, f.confidence)) : 0.5,
    zone:             ZONES.includes(f.zone) ? f.zone : "General Site",
    evidenceSummary:  typeof f.evidenceSummary  === "string" ? f.evidenceSummary  : "Potential violation detected.",
    recommendedAction: typeof f.recommendedAction === "string" ? f.recommendedAction : "Review this clip.",
  };
}

export function parseFindingsArray(
  rawText: string,
  label: string,
  fallbackTs = 0,
  fallbackStart = 0,
  fallbackEnd = 10,
): SafetyFinding[] {
  try {
    const stripped = rawText.replace(/```json|```/g, "").trim();
    const match = stripped.match(/\{[\s\S]*\}/);
    if (!match) return [];
    const obj = JSON.parse(match[0]);
    const rawArr: unknown[] = Array.isArray(obj.findings) ? obj.findings : [];
    return rawArr.map((f: any) => hydrateFinding(f, fallbackTs, fallbackStart, fallbackEnd));
  } catch (e) {
    console.error(`[pegasus-${label}] JSON parse error:`, e);
    return [];
  }
}

// Kept as a fallback for when Pegasus returns a single bare JSON object
// instead of { "findings": [...] }.
function parseSingleFinding(rawText: string): SafetyFinding | null {
  try {
    const stripped = rawText.replace(/```json|```/g, "").trim();
    const match = stripped.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const obj = JSON.parse(match[0]);
    if (!VIOLATION_TYPES.includes(obj.violationType)) return null;
    return hydrateFinding(obj, 0, 0, 10);
  } catch {
    return null;
  }
}

// ── Deduplication (full-video merge) ─────────────────────────────────────────
//
// Same violationType within 15 seconds = duplicate; keep higher confidence.
// Different violationTypes at the same timestamp = keep both.
export function deduplicateFindings(findings: SafetyFinding[]): SafetyFinding[] {
  const sorted = [...findings].sort((a, b) => a.timestampSeconds - b.timestampSeconds);
  const result: SafetyFinding[] = [];

  for (const f of sorted) {
    const dupIdx = result.findIndex(
      r =>
        r.violationType === f.violationType &&
        Math.abs(r.timestampSeconds - f.timestampSeconds) <= 15
    );
    if (dupIdx === -1) {
      result.push(f);
    } else if (f.confidence > result[dupIdx].confidence) {
      result[dupIdx] = f;
    }
  }

  return result;
}

// ── Safety floor ──────────────────────────────────────────────────────────────
//
// When Pegasus returns nothing for a Marengo-flagged clip, this creates a
// timestamped "Unclear" finding so the user still gets a Jump button at the
// exact moment Marengo identified as suspicious.
export function marengoHitToFinding(hit: MarengoHit): SafetyFinding {
  const clipStart = hit.startSec ?? Math.max(0, hit.timestampSeconds - 5);
  const clipEnd   = hit.endSec   ?? hit.timestampSeconds + 10;
  return {
    id:               uuidv4(),
    timestamp:        formatTime(hit.timestampSeconds),
    timestampSeconds: hit.timestampSeconds,
    clipStart:        formatTime(clipStart),
    clipStartSeconds: clipStart,
    clipEnd:          formatTime(clipEnd),
    violationType:    "Unclear",
    oshaCitation:     OSHA_CITATIONS["Unclear"],
    ppeStatus:        { hardhat: "unclear", safetyVest: "unclear" },
    unsafeContext:    "unclear",
    severity:         "medium",
    confidence:       hit.confidence,
    zone:             "General Site",
    evidenceSummary:
      `Marengo flagged this moment for: "${hit.query}". ` +
      `Pegasus could not confidently classify the violation. Manual review required.`,
    recommendedAction:
      "Review this clip manually and assess all visible workers for PPE compliance.",
  };
}

// ── Full-video analysis: two concurrent Pegasus passes ────────────────────────

export async function analyzeFullVideoWithPegasus(s3Uri: string): Promise<SafetyFinding[]> {
  const modelId = getModelId();
  console.log(`[pegasus] two-pass full-video analysis: ${s3Uri}`);

  const [ppeRaw, hazardRaw] = await Promise.allSettled([
    invokeModel(modelId, buildPegasusBody(s3Uri, PPE_VIOLATIONS_PROMPT)),
    invokeModel(modelId, buildPegasusBody(s3Uri, ENVIRONMENTAL_HAZARDS_PROMPT)),
  ]);

  let ppeFindings: SafetyFinding[] = [];
  let hazardFindings: SafetyFinding[] = [];

  if (ppeRaw.status === "fulfilled") {
    const text = extractRawText(ppeRaw.value);
    console.log("[pegasus-ppe] snippet:", text.slice(0, 400));
    ppeFindings = parseFindingsArray(text, "ppe");
    console.log(`[pegasus-ppe] ${ppeFindings.length} findings`);
  } else {
    console.error("[pegasus-ppe] failed:", ppeRaw.reason);
  }

  if (hazardRaw.status === "fulfilled") {
    const text = extractRawText(hazardRaw.value);
    console.log("[pegasus-hazard] snippet:", text.slice(0, 400));
    hazardFindings = parseFindingsArray(text, "hazard");
    console.log(`[pegasus-hazard] ${hazardFindings.length} findings`);
  } else {
    console.error("[pegasus-hazard] failed:", hazardRaw.reason);
  }

  const merged = deduplicateFindings([...ppeFindings, ...hazardFindings]);
  console.log(`[pegasus] full-video merged: ${merged.length} unique findings`);
  return merged;
}

// ── Per-clip analysis ─────────────────────────────────────────────────────────
//
// Returns SafetyFinding[] (multiple violations possible per clip).
// Confidence is blended: 65% Pegasus visual confidence + 35% Marengo semantic score.
// Timestamps are anchored to the Marengo hit window if Pegasus omits them.

export async function analyzeClip(s3Uri: string, hit: MarengoHit): Promise<SafetyFinding[]> {
  const modelId        = getModelId();
  const clipStartSec   = hit.startSec ?? Math.max(0, hit.timestampSeconds - 5);
  const clipEndSec     = hit.endSec   ?? hit.timestampSeconds + 10;

  const response = await invokeModel(modelId, buildPegasusBody(s3Uri, buildClipPrompt(hit)));
  const rawText  = extractRawText(response);

  console.log(
    `[pegasus-clip] ts=${hit.timestampSeconds.toFixed(1)}s ` +
    `cat=${hit.category ?? "?"} conf=${hit.confidence.toFixed(2)} ` +
    `snippet: ${rawText.slice(0, 250)}`
  );

  // Primary: try multi-finding parse
  let findings = parseFindingsArray(
    rawText, `clip-${Math.round(hit.timestampSeconds)}`,
    hit.timestampSeconds, clipStartSec, clipEndSec,
  );

  // Fallback: Pegasus returned a single bare JSON object
  if (findings.length === 0) {
    const single = parseSingleFinding(rawText);
    if (single) {
      findings = [single];
      console.log(`[pegasus-clip] single-object fallback parsed for ts=${hit.timestampSeconds.toFixed(1)}s`);
    }
  }

  // Blend confidence and anchor timestamps to Marengo hit window
  return findings.map(f => {
    const ts    = f.timestampSeconds > 0 ? f.timestampSeconds : hit.timestampSeconds;
    const start = f.clipStartSeconds > 0 ? f.clipStartSeconds : clipStartSec;
    const end   = f.clipStartSeconds > 0
      ? Math.max(f.clipStartSeconds + 5, timeToSeconds(f.clipEnd))
      : clipEndSec;

    return {
      ...f,
      timestampSeconds: ts,
      timestamp:        formatTime(ts),
      clipStartSeconds: start,
      clipStart:        formatTime(start),
      clipEnd:          formatTime(end),
      // 65% Pegasus visual confidence + 35% Marengo semantic confidence
      confidence: Math.min(1, 0.65 * f.confidence + 0.35 * hit.confidence),
    };
  });
}
