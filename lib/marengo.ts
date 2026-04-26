import { invokeModel, startAsyncInvokeAndPoll } from "./bedrock";
import { MarengoHit } from "@/types";

// ── Category-aware query groups ───────────────────────────────────────────────
// Each entry carries: category, query text, per-category cosine threshold,
// and topK — how many fallback hits to keep for that category even if EVERY
// score is below threshold.  This guarantees we never return zero hits due to
// an overly strict threshold on a genuine violation.
interface QueryEntry {
  category: string;
  query: string;
  threshold: number;
  topK: number;
}

const QUERY_GROUPS: QueryEntry[] = [
  // ── hardhat (threshold 0.16, topK 3) ─────────────────────────────────────
  { category: "hardhat", query: "construction worker without hard hat",             threshold: 0.16, topK: 3 },
  { category: "hardhat", query: "worker with bare head on construction site",       threshold: 0.16, topK: 3 },
  { category: "hardhat", query: "person not wearing helmet near machinery",          threshold: 0.16, topK: 3 },
  { category: "hardhat", query: "construction site worker without head protection", threshold: 0.16, topK: 3 },
  { category: "hardhat", query: "worker removing hard hat on job site",             threshold: 0.16, topK: 3 },
  { category: "hardhat", query: "bare headed worker near construction equipment",   threshold: 0.16, topK: 3 },
  { category: "hardhat", query: "construction worker head uncovered near danger",   threshold: 0.16, topK: 3 },

  // ── safetyVest (threshold 0.16, topK 3) ──────────────────────────────────
  { category: "safetyVest", query: "worker without safety vest",                              threshold: 0.16, topK: 3 },
  { category: "safetyVest", query: "construction worker without high visibility vest",        threshold: 0.16, topK: 3 },
  { category: "safetyVest", query: "person without reflective vest on construction site",    threshold: 0.16, topK: 3 },
  { category: "safetyVest", query: "worker wearing dark clothing without hi-vis apparel",    threshold: 0.16, topK: 3 },
  { category: "safetyVest", query: "construction site worker not wearing orange vest",       threshold: 0.16, topK: 3 },
  { category: "safetyVest", query: "worker missing fluorescent yellow high-visibility vest", threshold: 0.16, topK: 3 },

  // ── eyeProtection (threshold 0.11, topK 2) ────────────────────────────────
  { category: "eyeProtection", query: "worker without safety glasses or goggles",              threshold: 0.11, topK: 2 },
  { category: "eyeProtection", query: "construction worker without eye protection",            threshold: 0.11, topK: 2 },
  { category: "eyeProtection", query: "worker grinding or cutting without protective eyewear", threshold: 0.11, topK: 2 },
  { category: "eyeProtection", query: "worker with unprotected eyes near dust or debris",      threshold: 0.11, topK: 2 },

  // ── gloves (threshold 0.10, topK 2) ──────────────────────────────────────
  { category: "gloves", query: "worker without protective gloves handling materials",           threshold: 0.10, topK: 2 },
  { category: "gloves", query: "bare hands handling sharp or heavy construction materials",    threshold: 0.10, topK: 2 },
  { category: "gloves", query: "construction worker no hand protection",                       threshold: 0.10, topK: 2 },

  // ── fallProtection (threshold 0.14, topK 3) ───────────────────────────────
  { category: "fallProtection", query: "worker at height without harness or fall protection",      threshold: 0.14, topK: 3 },
  { category: "fallProtection", query: "person on scaffolding without safety harness",            threshold: 0.14, topK: 3 },
  { category: "fallProtection", query: "construction worker on roof edge without fall protection", threshold: 0.14, topK: 3 },
  { category: "fallProtection", query: "worker on elevated platform without guardrail",           threshold: 0.14, topK: 3 },
  { category: "fallProtection", query: "person climbing structure without fall arrest system",    threshold: 0.14, topK: 3 },
  { category: "fallProtection", query: "worker on ladder without safety tether or harness",       threshold: 0.14, topK: 3 },

  // ── equipmentHazard (threshold 0.15, topK 3) ─────────────────────────────
  { category: "equipmentHazard", query: "person standing near operating excavator or crane",             threshold: 0.15, topK: 3 },
  { category: "equipmentHazard", query: "worker in front of moving construction vehicle",               threshold: 0.15, topK: 3 },
  { category: "equipmentHazard", query: "person too close to operating heavy machinery",                threshold: 0.15, topK: 3 },
  { category: "equipmentHazard", query: "worker near forklift in operation on site",                    threshold: 0.15, topK: 3 },
  { category: "equipmentHazard", query: "worker under crane or suspended load",                         threshold: 0.15, topK: 3 },
  { category: "equipmentHazard", query: "construction worker near moving vehicle without safe distance", threshold: 0.15, topK: 3 },

  // ── restrictedZone (threshold 0.14, topK 2) ───────────────────────────────
  { category: "restrictedZone", query: "unauthorized person crossing safety barrier or tape",    threshold: 0.14, topK: 2 },
  { category: "restrictedZone", query: "worker entering restricted zone without authorization", threshold: 0.14, topK: 2 },
  { category: "restrictedZone", query: "person bypassing safety barrier on construction site",  threshold: 0.14, topK: 2 },
  { category: "restrictedZone", query: "unauthorized access to danger zone or controlled area", threshold: 0.14, topK: 2 },

  // ── excavation (threshold 0.14, topK 2) ───────────────────────────────────
  { category: "excavation", query: "worker in open excavation trench",                    threshold: 0.14, topK: 2 },
  { category: "excavation", query: "person inside construction pit without protection",   threshold: 0.14, topK: 2 },
  { category: "excavation", query: "worker in excavation zone without shoring",           threshold: 0.14, topK: 2 },
  { category: "excavation", query: "person near open trench on construction site",        threshold: 0.14, topK: 2 },
  { category: "excavation", query: "worker in unprotected dig site or excavation",        threshold: 0.14, topK: 2 },

  // ── footProtection (threshold 0.09, topK 2) ──────────────────────────────
  { category: "footProtection", query: "construction worker without steel-toe boots or safety footwear", threshold: 0.09, topK: 2 },
  { category: "footProtection", query: "worker wearing sneakers or open shoes on construction site",     threshold: 0.09, topK: 2 },
  { category: "footProtection", query: "person without protective footwear in hazardous work area",      threshold: 0.09, topK: 2 },

  // ── hearingProtection (threshold 0.09, topK 2) ───────────────────────────
  { category: "hearingProtection", query: "worker near loud machinery without ear protection or earmuffs",     threshold: 0.09, topK: 2 },
  { category: "hearingProtection", query: "construction worker operating jackhammer without hearing protection", threshold: 0.09, topK: 2 },
  { category: "hearingProtection", query: "person without earplugs near generator or compressor",              threshold: 0.09, topK: 2 },

  // ── respiratoryProtection (threshold 0.09, topK 2) ──────────────────────
  { category: "respiratoryProtection", query: "worker without dust mask or respirator in dusty environment",  threshold: 0.09, topK: 2 },
  { category: "respiratoryProtection", query: "construction worker without N95 or respirator near concrete or silica dust", threshold: 0.09, topK: 2 },
  { category: "respiratoryProtection", query: "person cutting concrete or grinding without respiratory protection",         threshold: 0.09, topK: 2 },

  // ── electricalHazard (threshold 0.12, topK 2) ────────────────────────────
  { category: "electricalHazard", query: "worker near exposed electrical wires or live cables on construction site", threshold: 0.12, topK: 2 },
  { category: "electricalHazard", query: "construction site electrical panel without lockout tagout",                threshold: 0.12, topK: 2 },
  { category: "electricalHazard", query: "worker near overhead power lines without safe distance",                   threshold: 0.12, topK: 2 },

  // ── scaffolding (threshold 0.12, topK 2) ─────────────────────────────────
  { category: "scaffolding", query: "worker on unsafe or overloaded scaffolding structure",          threshold: 0.12, topK: 2 },
  { category: "scaffolding", query: "person climbing scaffolding without safety harness or guardrail", threshold: 0.12, topK: 2 },
  { category: "scaffolding", query: "scaffolding missing planks guardrails or base plates",           threshold: 0.12, topK: 2 },

  // ── housekeeping (threshold 0.11, topK 2) ────────────────────────────────
  { category: "housekeeping", query: "construction site with debris tools or materials creating trip hazard", threshold: 0.11, topK: 2 },
  { category: "housekeeping", query: "worker walking through cluttered or obstructed walkway",               threshold: 0.11, topK: 2 },
  { category: "housekeeping", query: "construction site with improperly stacked materials or unstable pile",  threshold: 0.11, topK: 2 },

  // ── general (threshold 0.13, topK 2) ─────────────────────────────────────
  { category: "general", query: "construction site safety violation PPE missing",              threshold: 0.13, topK: 2 },
  { category: "general", query: "worker not wearing required personal protective equipment",  threshold: 0.13, topK: 2 },
  { category: "general", query: "construction worker non-compliant with safety gear",         threshold: 0.13, topK: 2 },
  { category: "general", query: "worker on scaffold or elevated structure without protection", threshold: 0.13, topK: 2 },
  { category: "general", query: "person working at height on construction site",              threshold: 0.13, topK: 2 },
];

// ── Internal types ────────────────────────────────────────────────────────────

type VideoSegment = { startSec: number; endSec: number; embedding: number[] };

interface EmbeddedQueryEntry extends QueryEntry {
  embedding: number[];
}

interface ScoredCandidate {
  timestampSeconds: number;
  startSec: number;
  endSec: number;
  confidence: number;
  query: string;
  category: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

// Notebook distinction:
// - InvokeModel (text/image) → uses INFERENCE PROFILE ID  e.g. us.twelvelabs.marengo-embed-3-0-v1:0
// - StartAsyncInvoke (video) → uses BASE MODEL ID          e.g. twelvelabs.marengo-embed-3-0-v1:0
function getInferenceProfileId(): string {
  return (
    process.env.BEDROCK_MARENGO_MODEL_ID ||
    process.env.MARENGO_INFERENCE_ID ||
    ""
  ).replace(/\s/g, "");
}

function getBaseModelId(): string {
  // Strip the "us." / "eu." / "apac." prefix to get the base model ID for async
  return getInferenceProfileId().replace(/^(us|eu|apac)\./, "");
}

function cosine(a: number[], b: number[]): number {
  const dot = a.reduce((sum, v, i) => sum + v * b[i], 0);
  const magA = Math.sqrt(a.reduce((s, v) => s + v * v, 0));
  const magB = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
  return magA && magB ? dot / (magA * magB) : 0;
}

// ── Video embedding (async, Marengo 3.0) ─────────────────────────────────────

async function getVideoEmbeddings(videoUrl: string): Promise<VideoSegment[]> {
  const modelId = getBaseModelId(); // StartAsyncInvoke requires base model ID (no regional prefix)
  const outputPrefix = (process.env.BEDROCK_OUTPUT_S3_URI || "").replace(/\/$/, "") + "/marengo/";

  if (!outputPrefix || outputPrefix === "/marengo/") {
    throw new Error(
      "BEDROCK_OUTPUT_S3_URI is not set — required for Marengo async video embedding."
    );
  }

  const accountId = (process.env.AWS_ACCOUNT_ID || "").trim();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const response = (await startAsyncInvokeAndPoll(modelId, {
    inputType: "video",
    video: {
      mediaSource: {
        s3Location: {
          uri: videoUrl,
          ...(accountId ? { bucketOwner: accountId } : {}),
        },
      },
      embeddingScope: ["clip"],
      embeddingOption: ["visual"],
    },
  }, outputPrefix)) as any;

  console.log("[marengo] video embed response keys:", Object.keys(response ?? {}));
  console.log("[marengo] response snippet:", JSON.stringify(response).slice(0, 400));

  // Actual Bedrock Marengo 3.0 async output format (from workshop notebook):
  // { "data": [ { "embedding": [...], "startSec": 0, "endSec": 4.2,
  //               "embeddingOption": "visual", "embeddingScope": "clip" } ] }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clips: any[] =
    response?.data ??           // ← correct field per official docs
    response?.clips ??          // legacy fallback
    response?.segments ??
    [];

  return clips.map((c: any) => ({
    startSec:  c.startSec  ?? c.start_offset_sec ?? c.start ?? 0,
    endSec:    c.endSec    ?? c.end_offset_sec   ?? c.end   ?? 0,
    // embedding is a plain float array, NOT nested under .float
    embedding: Array.isArray(c.embedding) ? c.embedding : (c.embedding?.float ?? []),
  }));
}

// ── Text embedding (sync, Marengo 3.0) ───────────────────────────────────────

async function getTextEmbedding(query: string): Promise<number[]> {
  const modelId = getInferenceProfileId(); // InvokeModel requires inference profile ID (with regional prefix)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const response = (await invokeModel(modelId, {
    inputType: "text",
    text: { inputText: query },
  })) as any;

  // Actual Bedrock Marengo 3.0 sync (InvokeModel) response format:
  // { "data": [ { "embedding": [...] } ] }
  const emb =
    response?.data?.[0]?.embedding ??   // ← correct field per official docs + notebook
    response?.text_embedding ??
    response?.embedding ??
    [];
  return Array.isArray(emb) ? emb : (emb?.float ?? []);
}

// ── Category-aware scoring ────────────────────────────────────────────────────
//
// For each category:
//   1. Collect all (query × segment) scores for that category.
//   2. Keep hits whose score ≥ category threshold.
//   3. If nothing passes threshold, take the topK best-scoring hits anyway
//      (minimum score 0.05 to avoid pure noise).
// This guarantees we always surface at least topK candidates per category for
// Pegasus to evaluate — the actual violation determination is Pegasus's job.

function selectHitsForCategory(
  allScores: ScoredCandidate[],
  category: string,
  threshold: number,
  topK: number
): ScoredCandidate[] {
  const catScores = allScores.filter(h => h.category === category);

  const aboveThreshold = catScores.filter(h => h.confidence >= threshold);
  if (aboveThreshold.length > 0) return aboveThreshold;

  // topK fallback — still require a minimum floor of 0.05 to avoid pure noise
  const fallback = [...catScores]
    .filter(h => h.confidence >= 0.05)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, topK);

  if (fallback.length > 0) {
    console.log(
      `[marengo] [${category}] no hits ≥ ${threshold} — ` +
      `topK=${topK} fallback (best: ${fallback[0].confidence.toFixed(3)})`
    );
  }

  return fallback;
}

// ── Category-aware deduplication ─────────────────────────────────────────────
//
// Within the SAME category, keep only the highest-confidence hit inside a
// 7-second window (duplicate queries fired on the same visual moment).
//
// Hits from DIFFERENT categories at the same timestamp are kept separately —
// one worker can simultaneously be missing a hardhat AND a safety vest.

export function deduplicateHits(hits: MarengoHit[]): MarengoHit[] {
  const sorted = [...hits].sort((a, b) => a.timestampSeconds - b.timestampSeconds);
  const result: MarengoHit[] = [];

  for (const hit of sorted) {
    const dupIdx = result.findIndex(
      r =>
        r.category === hit.category &&
        Math.abs(r.timestampSeconds - hit.timestampSeconds) <= 7
    );

    if (dupIdx === -1) {
      result.push(hit);
    } else if (hit.confidence > result[dupIdx].confidence) {
      result[dupIdx] = hit;
    }
  }

  return result;
}

// ── Main export ───────────────────────────────────────────────────────────────

export async function findCandidateSafetyMoments(
  videoUrl: string,
  customConcern?: string
): Promise<MarengoHit[]> {
  const queryGroups = customConcern
    ? [
        ...QUERY_GROUPS,
        { category: "customConcern", query: customConcern, threshold: 0.10, topK: 2 },
      ]
    : QUERY_GROUPS;

  // ── Step 1: embed video ───────────────────────────────────────────────────
  console.log(`[marengo] embedding video: ${videoUrl}`);
  const videoSegments = await getVideoEmbeddings(videoUrl);
  console.log(`[marengo] video segments: ${videoSegments.length}`);

  if (videoSegments.length === 0) {
    console.warn("[marengo] no video segments returned — cannot score queries");
    return [];
  }

  // ── Step 2: embed all text queries (sequentially — Bedrock rate limits) ───
  console.log(`[marengo] embedding ${queryGroups.length} queries…`);
  const embeddedQueries: EmbeddedQueryEntry[] = [];
  for (const entry of queryGroups) {
    const embedding = await getTextEmbedding(entry.query);
    if (embedding.length === 0) {
      console.warn(`[marengo] empty embedding for query: "${entry.query}"`);
    }
    embeddedQueries.push({ ...entry, embedding });
  }

  // ── Step 3: score every (query, segment) pair ─────────────────────────────
  const allScores: ScoredCandidate[] = [];
  for (const eq of embeddedQueries) {
    if (eq.embedding.length === 0) continue;
    for (const seg of videoSegments) {
      if (seg.embedding.length === 0) continue;
      const score = cosine(eq.embedding, seg.embedding);
      const midSec = (seg.startSec + seg.endSec) / 2;
      allScores.push({
        timestampSeconds: midSec,
        startSec: seg.startSec,
        endSec: seg.endSec,
        confidence: score,
        query: eq.query,
        category: eq.category,
      });
    }
  }

  // ── Step 4: per-category selection (threshold or topK fallback) ───────────
  const categories = [...new Set(queryGroups.map(q => q.category))];
  const selectedCandidates: ScoredCandidate[] = [];

  for (const cat of categories) {
    const entry = queryGroups.find(q => q.category === cat)!;
    const hits = selectHitsForCategory(allScores, cat, entry.threshold, entry.topK);
    selectedCandidates.push(...hits);
  }

  console.log(`[marengo] raw candidates after category selection: ${selectedCandidates.length}`);

  // ── Step 5: convert to MarengoHit and category-aware dedup ───────────────
  const rawHits: MarengoHit[] = selectedCandidates.map(c => ({
    timestampSeconds: c.timestampSeconds,
    startSec: c.startSec,
    endSec: c.endSec,
    confidence: c.confidence,
    query: c.query,
    category: c.category,
  }));

  const deduped = deduplicateHits(rawHits);
  console.log(`[marengo] deduped hits: ${deduped.length}`);

  // ── Debug: top 10 hits ────────────────────────────────────────────────────
  const top10 = [...deduped].sort((a, b) => b.confidence - a.confidence).slice(0, 10);
  console.log("[marengo] top 10 hits:");
  top10.forEach((h, i) => {
    console.log(
      `  ${i + 1}. [${h.category}] ${h.timestampSeconds.toFixed(1)}s  ` +
      `conf=${h.confidence.toFixed(3)}  "${h.query}"`
    );
  });

  return deduped;
}

export const searchForViolations = findCandidateSafetyMoments;
