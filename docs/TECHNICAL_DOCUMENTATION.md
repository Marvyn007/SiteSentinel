# SiteSentinel AI — Technical Documentation

*GeoSTL x TwelveLabs Hackathon 2026 — Track 4: Advanced Manufacturing / Construction Safety Monitoring*

---

## Table of Contents

1. [Overview](#1-overview)
2. [Challenge Alignment](#2-challenge-alignment)
3. [System Architecture](#3-system-architecture)
4. [Architecture Diagram](#4-architecture-diagram)
5. [Input Data Flow](#5-input-data-flow)
6. [S3 Video URI Handling](#6-s3-video-uri-handling)
7. [Pipeline Execution](#7-pipeline-execution)
8. [TwelveLabs / AWS Bedrock Integration](#8-twelvelabs--aws-bedrock-integration)
9. [Marengo 3.0 Usage](#9-marengo-30-usage)
10. [Pegasus 1.2 Usage](#10-pegasus-12-usage)
11. [Detection Methodology](#11-detection-methodology)
12. [Severity Scoring Logic](#12-severity-scoring-logic)
13. [Output Generation](#13-output-generation)
14. [Output Schema](#14-output-schema)
15. [Performance Notes](#15-performance-notes)
16. [Error Handling](#16-error-handling)
17. [Privacy and Safety Considerations](#17-privacy-and-safety-considerations)
18. [Current Limitations](#18-current-limitations)
19. [Future Improvements](#19-future-improvements)

---

## 1. Overview

SiteSentinel AI is a web-based construction safety monitoring system. It accepts construction site video from AWS S3, runs it through a two-stage AI pipeline using TwelveLabs Marengo 3.0 and Pegasus 1.2 via AWS Bedrock, and produces a ranked, timestamped list of likely safety violations for human safety officer review.

The system is implemented as a Next.js 16 / TypeScript application. The analysis pipeline runs server-side through Next.js API routes. The frontend provides video playback, a sortable findings review queue, a site zone map, an export interface, and a precision/recall/F1 calculator.

**Runtime stack:**

| Layer | Technology |
|---|---|
| Frontend / Backend | Next.js 16, React 19, TypeScript |
| UI components | shadcn/ui, Tailwind CSS v4 |
| AI inference | AWS Bedrock (TwelveLabs Marengo 3.0, Pegasus 1.2) |
| Video storage | AWS S3 |
| Session persistence | Local JSON (`data/sessions.json`) or Supabase PostgreSQL |
| Reference notebook | `twelvelabs-bedrock-workshop.ipynb` |

---

## 2. Challenge Alignment

**Track 4: Advanced Manufacturing — Problem 1: Construction Safety Monitoring**

| Challenge Requirement | Implementation |
|---|---|
| Industrial video processing | Accepts S3-hosted construction site video via `s3://` URI, HTTPS URL, or direct file upload |
| Safety-event detection | 17 violation categories across PPE compliance, zone violations, and behavioral hazards |
| Severity ranking | Every finding is assigned high / medium / low severity; review queue is sorted severity-descending |
| Evidence-based reporting | Each finding includes OSHA citation, clip timestamp window, PPE status per item, natural-language evidence summary, and recommended corrective action |
| Structured data export | JSON, CSV, and Markdown export implemented; HTML and PDF export are planned |

---

## 3. System Architecture

SiteSentinel AI uses a two-stage AI pipeline:

**Stage 1 — Semantic Video Search (Marengo 3.0)**

The full video is embedded asynchronously. Forty-plus natural-language safety queries are embedded and scored against the video embedding using cosine similarity. Category-aware thresholds and topK fallbacks identify candidate violation moments.

**Stage 2 — Structured Visual Reasoning (Pegasus 1.2)**

Each candidate clip is passed to Pegasus 1.2 with a JSON Schema-constrained prompt. Pegasus returns structured findings: violation type, PPE status per item, severity, zone, OSHA citation, evidence summary, and recommended action. Two full-video Pegasus passes run in parallel — one targeting PPE violations (per-worker reasoning), one targeting environmental and behavioral hazards.

**Confidence blending:** Final confidence = 0.65 × Pegasus score + 0.35 × Marengo score.

**Deduplication:**
- Within a category: highest-confidence hit within a 7-second window is kept; others are dropped.
- Across categories: independent findings at the same timestamp are preserved.
- Same violation type: within a 15-second window, only the highest-confidence instance is retained.

**Session persistence:** Merged and deduplicated findings are saved to `data/sessions.json` (or Supabase if configured). The frontend reads from this store for display and export.

### Core Source Files

| File | Role |
|---|---|
| `app/api/analyze/route.ts` | Main orchestration: validates credentials, routes to analysis mode, calls Marengo and Pegasus, saves session |
| `lib/marengo.ts` | Semantic search: async embedding, query scoring, deduplication |
| `lib/pegasus.ts` | Structured analysis: per-clip + two-pass full-video, confidence blending, deduplication |
| `lib/bedrock.ts` | AWS Bedrock client setup, bearer token handling, async polling |
| `lib/storage.ts` | Session CRUD (JSON file or Supabase) |
| `lib/mock.ts` | 20 pre-built demo findings for mock mode |
| `types/index.ts` | All TypeScript interfaces, `OSHA_CITATIONS` constant, `ViolationType` union |

---

## 4. Architecture Diagram

```mermaid
flowchart TD
    A["S3 Video URIs"] --> B["/api/presign\nConvert s3:// to HTTPS presigned URL"]
    B --> C["Video Player\nConfirm playback before analysis"]
    C --> D["/api/analyze\nOrchestration entry point"]

    D --> E["lib/marengo.ts\nMarengo 3.0 — StartAsyncInvoke\nFull-video embedding via Bedrock\nText embedding × 40+ safety queries\nCosine similarity scoring\nCategory-aware threshold + topK fallback\nDeduplication: 7-second window per category"]

    E --> F["Candidate Safety Moments\nTimestamp + category + Marengo confidence"]

    F --> G["lib/pegasus.ts\nPegasus 1.2 — per-clip structured analysis\nJSON Schema-constrained output\nViolation type, PPE status, severity, zone\nOSHA citation, evidence, recommended action"]

    D --> H["lib/pegasus.ts — Pass 1 (PPE)\nPer-worker chain-of-thought\nHardhat, vest, eye, gloves, fall, foot\nhearing, respiratory protection"]

    D --> I["lib/pegasus.ts — Pass 2 (Environmental)\nZone violations, equipment hazards\nElectrical, excavation, scaffolding\nHousekeeping, restricted area"]

    G --> J["Confidence Blend\n65% Pegasus + 35% Marengo"]
    H --> K["Merge and Deduplicate\nSame violation type within 15 seconds\nSort by severity descending"]
    I --> K
    J --> K

    K --> L["lib/storage.ts\nSave to data/sessions.json\nor Supabase if configured"]

    L --> M["/findings\nSortable review queue\nVideo player synced to timestamps\nReview state tracking"]
    L --> N["/map\nSVG site zone visualization\nViolation pins per zone"]
    L --> O["/validation\nTP / FP / FN input\nPrecision / Recall / F1 calculator"]

    M --> P["JSON Export\nsitesentinel-{id}.json"]
    M --> Q["CSV Export\nsitesentinel-{id}.csv"]
    M --> R["Markdown Report\nsitesentinel-{id}.md"]

    P --> S["Safety Officer Review"]
    Q --> S
    R --> S
    N --> S
    O --> S
```

---

## 5. Input Data Flow

1. User provides a video source: `s3://` URI, HTTPS URL, or file upload.
2. `/api/presign` converts `s3://` URIs to HTTPS presigned URLs using the AWS S3 SDK. HTTPS URLs are passed through unchanged.
3. The browser loads the video via the presigned URL for playback confirmation.
4. On analysis trigger, the video URL and metadata are posted to `/api/analyze`.
5. `/api/analyze` validates bearer token expiry and AWS credentials before invoking Bedrock.
6. The pipeline runs (Marengo async embedding → query scoring → Pegasus per-clip and full-video).
7. Findings are merged, deduplicated, and saved to storage.
8. The client is redirected to `/findings` on completion.

**Server-sent events:** `/api/stream` emits pipeline progress events (loading, searching, analyzing, complete, error) during analysis. The frontend progress stepper subscribes to this stream.

---

## 6. S3 Video URI Handling

**Reading input video:**

- Accepts `s3://bucket/key` URIs.
- `/api/presign` uses `@aws-sdk/client-s3` (`GetObjectCommand` with `getSignedUrl`) to generate a time-limited HTTPS presigned URL.
- The presigned URL is used both for browser playback and as the `videoUrl` parameter passed to Marengo.
- Requires `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and optionally `AWS_SESSION_TOKEN` for temporary credentials.

**Marengo async output:**

- `StartAsyncInvoke` writes the video embedding result to an S3 prefix specified in `BEDROCK_OUTPUT_S3_URI`.
- The application polls the output prefix until the embedding job completes, then reads the JSON result from S3.
- Polling is implemented in `lib/bedrock.ts` (`startAsyncInvokeAndPoll`).

**Video upload:**

- `/api/upload` accepts multipart form data and writes to the configured S3 bucket using `PutObjectCommand`.
- The uploaded object key is returned to the client as an `s3://` URI for subsequent analysis.

---

## 7. Pipeline Execution

### Web Application (Primary)

The primary execution mode is the Next.js web application:

```bash
npm install
cp .env.example .env.local
# configure .env.local
npm run dev
```

Navigate to `/analyze`, provide a video source, and trigger analysis. The pipeline runs server-side through `/api/analyze`. No separate script or notebook execution is required.

### Reference Notebook

`twelvelabs-bedrock-workshop.ipynb` is included as a reference for TwelveLabs Bedrock API usage patterns. It demonstrates direct Marengo and Pegasus invocations using the Bedrock Python SDK. It is not part of the production application pipeline; it serves as documentation and a starting point for notebook-based experimentation.

### Mock / Demo Mode

Setting `MOCK_MODE=true` in the environment bypasses Bedrock entirely and returns 20 pre-built findings from `lib/mock.ts`. No AWS credentials are required. Analysis completes instantaneously.

```bash
MOCK_MODE=true npm run dev
```

### Analysis Modes

`/api/analyze` supports multiple analysis mode configurations via the `analysisMode` parameter:

| Mode | Behavior |
|---|---|
| `marengo_first` | Marengo semantic search → Pegasus per-clip analysis |
| `ensemble` | Marengo search + full-video Pegasus two-pass (both run) |
| `pegasus_only` | Full-video Pegasus two-pass only (skips Marengo) |
| `mock` | Returns pre-built findings; no Bedrock calls |

The application auto-downgrades to mock mode if model IDs are missing from the environment.

---

## 8. TwelveLabs / AWS Bedrock Integration

TwelveLabs Marengo 3.0 and Pegasus 1.2 are accessed through the AWS Bedrock API. The integration is implemented in `lib/bedrock.ts`.

**Authentication:**

TwelveLabs models on Bedrock require a bearer token in addition to standard AWS SigV4 signing. `lib/bedrock.ts` intercepts the outgoing Bedrock request and replaces the `Authorization` header with a `Bearer` token:

- The bearer token is read from `AWS_BEARER_TOKEN_BEDROCK`.
- Token expiry is parsed from the base64-encoded token payload before each invocation.
- If the token is expired or missing, the pipeline exits early with a descriptive error message.
- A TTL warning is logged to the console when the token is within a configurable window of expiry.

**Invocation patterns:**

| Pattern | SDK Method | Used For |
|---|---|---|
| Synchronous | `InvokeModelCommand` | Marengo text query embedding, Pegasus per-clip analysis |
| Asynchronous + polling | `StartAsyncInvokeCommand` + S3 output poll | Marengo full-video embedding |

---

## 9. Marengo 3.0 Usage

Implemented in `lib/marengo.ts`.

### Video Embedding

The full video is submitted to Marengo 3.0 via `StartAsyncInvoke`. Marengo processes the video and writes the embedding to an S3 output prefix. The application polls until the job is complete, then reads the embedding from S3.

### Query Embedding and Scoring

For each of 40+ natural-language safety queries, a text embedding is generated using `InvokeModel`. The cosine similarity between each query embedding and the video embedding is computed to produce a per-query similarity score.

### Category-Aware Thresholds and topK Fallback

Each violation category has a calibrated minimum similarity threshold. If no query in a category exceeds the threshold, a topK fallback ensures at least the highest-scoring moments in that category are forwarded to Pegasus for review, preventing systematic misses in low-signal categories.

| Category | Queries | Threshold | topK Fallback |
|---|---:|---:|---:|
| Hardhat | 7 | 0.16 | 3 |
| Safety vest | 6 | 0.16 | 3 |
| Eye protection | 4 | 0.11 | 2 |
| Gloves | 3 | 0.10 | 2 |
| Fall protection | 6 | 0.14 | 3 |
| Equipment hazard | 6 | 0.15 | 3 |
| Restricted zone | 4 | 0.14 | 2 |
| Excavation | 5 | 0.14 | 2 |
| Foot protection | 3 | 0.09 | 2 |
| Hearing protection | 2 | 0.09 | 2 |
| Respiratory protection | 2 | 0.09 | 2 |
| Electrical hazard | 3 | 0.12 | 2 |
| Scaffolding | 3 | 0.12 | 2 |
| Housekeeping | 2 | 0.11 | 2 |

### Deduplication

Within a category, only the highest-confidence hit within a 7-second window is retained. Findings from different categories at the same timestamp are preserved independently.

---

## 10. Pegasus 1.2 Usage

Implemented in `lib/pegasus.ts`.

### Per-Clip Structured Analysis

For each candidate clip identified by Marengo, Pegasus 1.2 receives the clip via `InvokeModel` with a prompt that includes a JSON Schema constraint. The schema enforces a valid, complete JSON response with required fields.

### Two-Pass Full-Video Analysis

Two independent Pegasus invocations are submitted in parallel for the full video:

- **Pass 1 (PPE):** Worker-level chain-of-thought reasoning. Inspects each visible worker and assesses the presence or absence of each required PPE item.
- **Pass 2 (Environmental / Behavioral):** Scene-level reasoning. Assesses zone conditions, equipment activity, spatial hazard proximity, excavation exposure, and similar environmental safety signals.

### Confidence Blending

Per-clip findings blend Pegasus and Marengo confidence scores:

```
Final confidence = 0.65 × Pegasus_confidence + 0.35 × Marengo_similarity
```

Full-video pass findings use only the Pegasus confidence score (no corresponding Marengo score to blend).

### Safety-Critical Bias

Pegasus findings with confidence between 0.40 and 0.60 are preserved as `violationType: "Unclear"` rather than discarded. The design rationale is that false negatives (missed violations) are more costly than false positives (unfounded flags) in a safety context. A reviewer can dismiss a low-confidence finding in seconds; a missed PPE violation cannot be corrected retroactively.

---

## 11. Detection Methodology

| Detection Category | Visual Pattern | Model / Step | Output Field | Severity Logic |
|---|---|---|---|---|
| Missing hardhat | Worker head visible, no hard hat present | Marengo query + Pegasus per-clip | `violationType`, `ppeStatus.hardhat` | High near machinery; medium otherwise |
| Missing safety vest | Worker torso visible, no high-vis vest | Marengo query + Pegasus per-clip | `violationType`, `ppeStatus.safetyVest` | High in active work zone; medium otherwise |
| Missing eye protection | Close-work task, no goggles or face shield | Marengo query + Pegasus per-clip | `violationType`, `ppeStatus.eyeProtection` | Medium / Low |
| Missing gloves | Hand task, no gloves visible | Marengo query + Pegasus per-clip | `violationType`, `ppeStatus.gloves` | Medium / Low |
| Missing fall protection | Worker at elevation, no harness or guardrail | Marengo query + Pegasus two-pass | `violationType`, `ppeStatus.fallProtection` | High |
| Working at height without protection | Elevated position, no visible anchor or harness | Marengo query + Pegasus per-clip | `violationType`, `ppeStatus.fallProtection` | High / Medium |
| Missing foot protection | Active site, no safety boots visible | Marengo query + Pegasus per-clip | `violationType`, `ppeStatus.footProtection` | Medium / Low |
| Missing hearing protection | High-noise context, no earmuffs or plugs visible | Marengo query + Pegasus per-clip | `violationType`, `ppeStatus.hearingProtection` | Low |
| Missing respiratory protection | Dust or fume environment, no respirator visible | Marengo query + Pegasus per-clip | `violationType`, `ppeStatus.respiratoryProtection` | Medium / Low |
| Equipment operation hazard | Worker within strike or crush zone of active machinery | Marengo query + Pegasus two-pass | `violationType`, `unsafeContext` | High |
| Excavation zone violation | Worker in or near open excavation without protection | Marengo query + Pegasus two-pass | `violationType`, `zone` | High / Medium |
| Restricted area access | Entry into marked restricted zone | Marengo query + Pegasus two-pass | `violationType`, `zone` | High / Medium |
| Electrical hazard | Proximity to live electrical equipment | Marengo query + Pegasus two-pass | `violationType` | High |
| Scaffolding violation | Improper scaffold use, missing fall protection on scaffold | Marengo query + Pegasus two-pass | `violationType` | High / Medium |
| Housekeeping hazard | Blocked egress, tripping hazards, improperly stored materials | Marengo query + Pegasus two-pass | `violationType` | Medium / Low |
| Danger zone | Worker in clearly marked danger area | Marengo query + Pegasus two-pass | `violationType`, `zone` | High / Medium |
| Unclear | Marengo candidate could not be confidently classified by Pegasus (confidence 0.40–0.60) | Pegasus (low confidence) | `violationType = "Unclear"` | Medium (safety-critical bias) |

**OSHA citations** are mapped in `types/index.ts` (`OSHA_CITATIONS` constant) and attached to every finding at generation time. Example mappings:

| Violation Type | OSHA Reference |
|---|---|
| Missing hardhat | 29 CFR 1926.100 — Head Protection |
| Missing safety vest | 29 CFR 1926.201 — High-Visibility Apparel |
| Missing fall protection | 29 CFR 1926.502 — Fall Protection Systems |
| Equipment operation hazard | 29 CFR 1926.602 — Material Handling Equipment |
| Excavation zone violation | 29 CFR 1926.651 — Excavation Safety |
| Electrical hazard | 29 CFR 1926.416 — Electrical Safety |

---

## 12. Severity Scoring Logic

Severity is assigned by Pegasus 1.2 as part of its structured JSON output. The Pegasus prompt includes severity guidance derived from OSHA standards:

| Severity | Assigned When |
|---|---|
| High | Missing fall protection; worker within active machinery zone; restricted or excavation zone entry; electrical proximity; scaffolding failure with fall risk |
| Medium | Missing hardhat or vest in standard work area; unclear fall protection; excavation zone without immediate exposure; housekeeping violations that create active tripping or egress risk |
| Low | Missing gloves, hearing, or respiratory protection without confirmed high-exposure context; housekeeping hazards without egress obstruction |

The severity field is included in the `SafetyFinding` interface as `"high" | "medium" | "low"`. The review queue in `/findings` sorts high → medium → low by default.

---

## 13. Output Generation

### Finding Merge and Sort

After Pegasus per-clip analysis and the two full-video passes complete, findings are merged into a single array. Deduplication removes same-violation-type instances within a 15-second window, keeping the highest-confidence instance. The final array is sorted by severity (high → medium → low), then by confidence descending within each severity band.

### Session Persistence

The merged finding list, video URL, analysis mode, and session metadata are written to `data/sessions.json` via `lib/storage.ts`. If Supabase credentials are configured, the session is also upserted to the Supabase `sessions` table.

### Export Formats

`/api/export` accepts `?format=json|csv|markdown` and an optional `sessionId` query parameter:

- **JSON**: `JSON.stringify` of the full `SafetyFinding[]` array. Downloaded as `sitesentinel-{id}.json`.
- **CSV**: Header row followed by one flat row per finding. PPE status fields are expanded to individual columns. Downloaded as `sitesentinel-{id}.csv`.
- **Markdown**: Narrative report generated server-side. Includes: executive summary statistics, top 5 high/medium-priority findings as a prioritized list with evidence summaries, full findings table, and recommended next steps section. Downloaded as `sitesentinel-{id}.md`.
- **HTML / PDF**: Planned. Not implemented in the current version.

---

## 14. Output Schema

Each finding produced by the analysis pipeline conforms to the `SafetyFinding` interface defined in `types/index.ts`:

```json
{
  "id": "3f2a1c8e-...",
  "timestamp": "00:01:15",
  "timestampSeconds": 75,
  "clipStart": "00:01:10",
  "clipStartSeconds": 70,
  "clipEnd": "00:01:20",
  "clipEndSeconds": 80,
  "violationType": "Missing hardhat",
  "oshaCitation": "OSHA 29 CFR 1926.100 — Head Protection",
  "ppeStatus": {
    "hardhat": "missing",
    "safetyVest": "present",
    "eyeProtection": "unclear",
    "fallProtection": "unclear",
    "gloves": "unclear",
    "footProtection": "unclear",
    "hearingProtection": "unclear",
    "respiratoryProtection": "unclear"
  },
  "unsafeContext": "near_heavy_equipment",
  "severity": "high",
  "confidence": 0.87,
  "zone": "Equipment Zone",
  "evidenceSummary": "Worker operating near an active excavator without head protection visible at any point during the clip.",
  "recommendedAction": "Issue stop-work for this worker until hardhat compliance is confirmed. Review Equipment Zone access controls."
}
```

### PPE Status Values

| Value | Meaning |
|---|---|
| `present` | Item is visibly worn and confirmed |
| `missing` | Item is required in this context and not visible |
| `unclear` | Camera angle, distance, or occlusion prevents confirmation |

### Site Zone Values

| Zone |
|---|
| Entry Zone |
| Equipment Zone |
| Restricted Zone |
| Excavation Zone |
| Elevated Work Zone |
| General Site |

---

## 15. Performance Notes

All timing estimates below are based on expected AWS Bedrock API behavior and have not been formally benchmarked.

| Pipeline Stage | Estimated Duration | Scaling Factor |
|---|---|---|
| S3 presign | < 1 second | Constant |
| Marengo async video embedding | 30–120 seconds | Scales with video duration |
| Marengo query scoring (40+ queries) | 10–30 seconds | Roughly constant; parallel invocations |
| Pegasus per-clip analysis | 5–15 seconds per clip | Scales with candidate clip count |
| Pegasus full-video two-pass | 15–45 seconds | Roughly constant |
| Merge, dedup, sort | < 1 second | In-memory |
| Session save | < 1 second | Constant |

**Mock mode** returns results instantaneously with no Bedrock invocations.

**Real-time progress feedback** is provided via server-sent events at `/api/stream`. The four-step progress stepper (Loading → Searching → Analyzing → Complete) updates in the browser as each stage completes.

---

## 16. Error Handling

| Error Condition | Handling |
|---|---|
| Bearer token missing | Pipeline exits early; descriptive error message returned to client |
| Bearer token expired | Expiry is parsed from the token payload before invocation; early exit with remediation message |
| Temporary AWS credentials (ASIA key) without session token | Validated before S3 or Bedrock calls; descriptive error if `AWS_SESSION_TOKEN` is absent |
| Marengo async embedding timeout | Pipeline falls back to full-video Pegasus passes only (no per-clip candidates from Marengo) |
| Pegasus returns malformed JSON | Finding is discarded rather than partially parsed; a warning is logged server-side |
| Missing model IDs in environment | Auto-downgrade to mock mode; logged as a warning |
| S3 access errors | Surfaced as descriptive errors in the API response; shown in the `ErrorModal` component |
| Network or Bedrock service errors | Returned to the client with status code and message; shown in the `ErrorModal` component |

---

## 17. Privacy and Safety Considerations

### No Facial Recognition

SiteSentinel AI does not identify, track, or record individual workers. Workers are not named, uniquely tagged, or correlated across clips or sessions. The system analyzes observable safety compliance signals — PPE presence or absence, zone position, proximity to hazards — and produces findings about those signals only.

This design eliminates biometric data collection, reduces privacy exposure, and focuses the tool on its operational purpose: surfacing safety conditions for corrective action.

### Safety Disclaimer

SiteSentinel AI produces a prioritized candidate list for human safety officer review. It does not make legal compliance determinations. All findings must be reviewed and verified by qualified personnel before any enforcement or corrective action is taken. The system is not a substitute for on-site safety inspection or OSHA-certified compliance processes.

The footer of the application displays this disclaimer on every page.

---

## 18. Current Limitations

| Limitation | Description |
|---|---|
| Occlusion | PPE status reported as `unclear` when a worker is partially occluded; findings are preserved for human review |
| Lighting variance | Poor lighting, backlighting, or low-visibility conditions reduce Marengo embedding quality and Pegasus visual accuracy |
| Camera angle dependency | Overhead or distant cameras may not resolve individual PPE items; confidence scores reflect this uncertainty |
| Low-resolution footage | Compressed or low-resolution video degrades model accuracy; the system does not enhance or upscale input |
| Fall protection visibility | Harnesses and anchor points are difficult to confirm visually; this category is expected to have higher false negative rates |
| Context-dependent PPE rules | Standard OSHA 29 CFR 1926 defaults are applied; site-specific PPE policies are not configurable |
| No real-time processing | Analysis is per-session batch only; live stream monitoring is not implemented |
| Bedrock async latency | Marengo video embedding polling latency scales with video duration |
| Single video per session | Each session processes one video; multi-camera correlation is not automated |
| No facial recognition | Workers are not individually tracked; the same worker may appear across multiple findings |

---

## 19. Future Improvements

| Improvement | Status |
|---|---|
| Evidence clip extraction — trim and export flagged video segments as standalone files | Planned |
| PDF report export — formatted PDF for regulatory documentation | Planned |
| HTML report export — self-contained offline report | Planned |
| OSHA citation drill-down — link findings to CFR standard text and penalty schedule | Planned |
| Multi-camera timeline — correlate findings across concurrent feeds | Planned |
| Human-in-the-loop review — approve/dispute/escalate actions with audit trail | Planned |
| Live stream monitoring — real-time analysis for active RTSP/RTMP feeds | Planned |
| Site-specific PPE profiles — per-site PPE zone requirements overriding OSHA defaults | Planned |
| Persistent multi-session dashboard — violation trends, zone recurrence, improvement tracking | Planned |
| Webhook / alert integration — push high-severity findings to Slack, PagerDuty, or site systems | Planned |
| Confidence calibration — calibrate scores against a labeled validation set | Planned |
| Larger validation set — formal evaluation against 100+ labeled construction safety events | Planned |
