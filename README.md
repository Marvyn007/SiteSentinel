# SiteSentinel AI

**AI-powered construction safety monitoring — turns raw jobsite footage into a prioritized, timestamped violation queue for human safety officer review.**

---

![Python](https://img.shields.io/badge/Runtime-Next.js%2016%20%2F%20TypeScript-black?style=flat-square&logo=nextdotjs)
![AWS Bedrock](https://img.shields.io/badge/AWS-Bedrock-FF9900?style=flat-square&logo=amazonaws&logoColor=white)
![TwelveLabs](https://img.shields.io/badge/TwelveLabs-Marengo%203.0%20%2B%20Pegasus%201.2-6C47FF?style=flat-square)
![S3](https://img.shields.io/badge/Storage-AWS%20S3-569A31?style=flat-square&logo=amazons3&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)
![Hackathon](https://img.shields.io/badge/GeoSTL%20%C3%97%20TwelveLabs-Hackathon%202026-1a1a2e?style=flat-square)

---

## The Problem

Manual review of construction site video footage does not scale.

A single camera running eight hours produces footage that no safety team can watch in full — yet a single missed PPE violation or unauthorized zone entry can result in a fatality, an OSHA citation, or both. Safety officers need a way to surface only the moments that matter, with enough context to act immediately.

SiteSentinel AI addresses this gap: it ingests job-site video from S3, runs semantic video search and structured visual reasoning through TwelveLabs models on AWS Bedrock, and returns a ranked, timestamped review queue of likely violations — complete with OSHA citation references, evidence summaries, and recommended corrective actions.

The system does not make compliance determinations. It produces a prioritized evidence set for trained safety officers to act on.

---

## What SiteSentinel Does

| Capability | Description |
|---|---|
| **Semantic video search** | Marengo 3.0 embeds the full video and scores 40+ natural-language safety queries across 8 violation categories to find candidate moments |
| **Structured visual reasoning** | Pegasus 1.2 inspects each candidate clip and returns a structured JSON finding: violation type, PPE status per item, severity, zone, OSHA citation, evidence summary, and corrective action |
| **Two-pass full-video analysis** | Parallel Pegasus passes — one for PPE violations, one for environmental/behavioral hazards — merged and deduplicated |
| **Category-aware deduplication** | Within a category, only the highest-confidence hit within a 7-second window is kept; different violations at the same moment are preserved independently |
| **OSHA citation mapping** | Every violation type maps to a specific 29 CFR standard (e.g., 1926.100 — Head Protection) |
| **Site zone classification** | Findings are assigned to zones: Entry Zone, Equipment Zone, Restricted Zone, Excavation Zone, Elevated Work Zone, General Site |
| **Timestamped evidence export** | Findings exported as JSON, CSV, and Markdown with clip start/end times for video jump navigation |
| **Mock mode** | Full demo with 10 realistic pre-built findings — no API credentials required |
| **Precision/recall/F1 calculator** | Built-in validation panel for measuring model accuracy against ground truth |

---

## Architecture

```
S3 Video URI
     │
     ▼
/api/presign ─────────────────────────────────────────────────────────
     │  Converts s3:// URI → HTTPS presigned URL for video playback
     ▼
/api/analyze ─────────────────────────────────────────────────────────
     │
     ├── lib/marengo.ts  ──────────────────────────────────────────────
     │     Async video embedding (Marengo 3.0, StartAsyncInvoke)
     │     Text embedding per query (Marengo 3.0, InvokeModel)
     │     Cosine similarity scoring across 40+ safety queries
     │     Category-aware threshold selection + topK fallback
     │     Category-aware deduplication (7-second window)
     │
     ├── lib/pegasus.ts  ──────────────────────────────────────────────
     │     Per-clip structured analysis (Pegasus 1.2, InvokeModel)
     │     Two-pass full-video analysis (PPE + environmental hazards)
     │     Confidence blending: 65% Pegasus + 35% Marengo
     │     JSON Schema-constrained output (guaranteed valid JSON)
     │     Deduplication (same violation type within 15 seconds)
     │
     └── lib/storage.ts  ──────────────────────────────────────────────
           Session persistence (data/sessions.json)
           Findings sorted by severity
     │
     ▼
/findings ────────────────────────────────────────────────────────────
     Sortable findings table with video player sync
     Click any row → seek video to violation timestamp
     │
     ├── /api/export?format=json      → sitesentinel-{id}.json
     ├── /api/export?format=csv       → sitesentinel-{id}.csv
     └── /api/export?format=markdown  → sitesentinel-{id}.md
```

---

## Workflow

```mermaid
flowchart TD
    A["S3 Video URI"] --> B["/api/presign — Generate HTTPS presigned URL"]
    B --> C["/api/analyze"]
    C --> D["Marengo 3.0 — Async video embedding (StartAsyncInvoke)"]
    D --> E["Marengo 3.0 — Text embedding per query (InvokeModel x40+)"]
    E --> F["Cosine similarity scoring — category-aware threshold and topK"]
    F --> G["Candidate clip list — category-aware dedup"]
    G --> H["Pegasus 1.2 — per-clip structured analysis (JSON Schema output)"]
    H --> I["Confidence blend — 65% Pegasus + 35% Marengo"]
    I --> J["Full-video Pegasus — two parallel passes (PPE + environmental)"]
    J --> K["Merge and deduplicate — sort by severity"]
    K --> L["Session saved to data/sessions.json"]
    L --> M["/findings — Review queue"]
    M --> N["Export: JSON / CSV / Markdown"]
    M --> O["/map — SVG site map"]
    M --> P["/validation — Precision / Recall / F1"]
```

---

## Detection Categories

| Category | OSHA Reference | Severity Range |
|---|---|---|
| Missing hardhat | 29 CFR 1926.100 — Head Protection | High / Medium |
| Missing safety vest | 29 CFR 1926.201 — High-Visibility Apparel | High / Medium |
| Missing eye protection | 29 CFR 1926.102 — Eye and Face Protection | Medium / Low |
| Missing gloves | 29 CFR 1926.28 — Personal Protective Equipment | Medium / Low |
| Missing fall protection | 29 CFR 1926.502 — Fall Protection Systems | High |
| Working at height without protection | 29 CFR 1926.502 — Fall Protection (6 ft rule) | High / Medium |
| Equipment operation hazard | 29 CFR 1926.602 — Material Handling Equipment | High |
| Excavation zone violation | 29 CFR 1926.651 — Excavation Safety | High / Medium |
| Restricted area access | 29 CFR 1926.200 — Accident Prevention Signs | High / Medium |
| Danger zone | 29 CFR 1926.200 — Danger Area Controls | High / Medium |

---

## Output Schema

Each finding returned by the analysis pipeline conforms to this structure:

```json
{
  "id": "3f2a1c8e-...",
  "timestamp": "00:01:15",
  "timestampSeconds": 75,
  "clipStart": "00:01:10",
  "clipStartSeconds": 70,
  "clipEnd": "00:01:20",
  "violationType": "Missing hardhat",
  "oshaCitation": "OSHA 29 CFR 1926.100 — Head Protection",
  "ppeStatus": {
    "hardhat": "missing",
    "safetyVest": "present",
    "eyeProtection": "unclear",
    "fallProtection": "unclear",
    "gloves": "unclear"
  },
  "unsafeContext": "near_heavy_equipment",
  "severity": "high",
  "confidence": 0.91,
  "zone": "Equipment Zone",
  "evidenceSummary": "Worker operating near an active excavator without head protection visible at any point during the clip.",
  "recommendedAction": "Stop work order for this worker until hardhat is confirmed worn. Check Equipment Zone access log."
}
```

---

## Setup

### 1. Clone and install

```bash
git clone <repo-url>
cd sitesentinel-ai
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local`:

| Variable | Description |
|---|---|
| `AWS_ACCESS_KEY_ID` | AWS IAM access key |
| `AWS_SECRET_ACCESS_KEY` | AWS IAM secret key |
| `AWS_REGION` | Bedrock region (default: `us-east-1`) |
| `AWS_ACCOUNT_ID` | AWS account ID (required for S3 bucket owner validation) |
| `AWS_BEARER_TOKEN_BEDROCK` | TwelveLabs bearer token from TwelveLabs dashboard |
| `BEDROCK_MARENGO_MODEL_ID` | Marengo inference profile ID (e.g. `us.twelvelabs.marengo-retrieval-2-7:1`) |
| `BEDROCK_PEGASUS_MODEL_ID` | Pegasus model ID (e.g. `twelvelabs.pegasus-1-1:1`) |
| `BEDROCK_OUTPUT_S3_URI` | S3 URI prefix for Marengo async output (required for video embedding) |
| `S3_BUCKET` | Full `s3://` URI of the video to analyze |
| `MOCK_MODE` | Set `true` to bypass Bedrock and use built-in demo findings |

> **Note on model IDs:** Marengo async video embedding (`StartAsyncInvoke`) requires the base model ID without regional prefix. Marengo text embedding (`InvokeModel`) requires the inference profile ID with regional prefix. The application handles this split automatically.

### 3. Obtain a TwelveLabs bearer token

1. Sign in at [TwelveLabs Dashboard](https://dashboard.twelvelabs.io)
2. Navigate to **API Keys** → **Create API Key**
3. Copy the key into `AWS_BEARER_TOKEN_BEDROCK`

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Usage

### Production analysis (live Bedrock)

1. Navigate to [/analyze](http://localhost:3000/analyze)
2. Paste a full `s3://` URI or HTTPS video URL
3. Click **Load Video** to confirm the video loads
4. Click **Analyze Video** — the pipeline progress stepper shows:
   - **Loading** → presign and validate video source
   - **Searching** → Marengo embedding + semantic scoring
   - **Analyzing** → Pegasus per-clip and full-video passes
   - **Complete** → redirect to findings
5. Review the findings table — click any row to seek the video to that timestamp
6. Export the session via **JSON**, **CSV**, or **Markdown**

### Mock / demo mode (no credentials required)

```bash
MOCK_MODE=true npm run dev
```

Demo findings cover 10 realistic violations across all severity levels and zone types, proportionally distributed across the video duration.

### Run tests

```bash
npm test
# or
npx jest
```

Tests cover: mock data shape validation, storage CRUD, and hit deduplication logic.

---

## Application Routes

| Route | Purpose |
|---|---|
| `/` | Landing page with pipeline diagram and latest session summary |
| `/analyze` | Video input, analysis trigger, pipeline progress stepper |
| `/findings` | Findings review queue synchronized with video player |
| `/map` | SVG 2D site map with violation pins by zone |
| `/validation` | TP/FP/FN input → precision, recall, F1 calculator |

### API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/api/presign` | GET | Converts `s3://` URI to HTTPS presigned URL |
| `/api/analyze` | POST | Main orchestration: Marengo search → Pegasus analysis → save session |
| `/api/export` | GET | Returns session findings as JSON, CSV, or Markdown |
| `/api/stream` | GET | Server-sent events for live analysis progress |
| `/api/demo` | GET | Returns mock session for demo mode |
| `/api/upload` | POST | Uploads video to S3 bucket (configurable) |
| `/api/fetch-video` | GET | Proxies video for playback when presign is unavailable |

---

## Output Artifacts

All exports are generated from the session findings stored in `data/sessions.json`.

| File | Format | Contents |
|---|---|---|
| `sitesentinel-{sessionId}.json` | JSON array | All findings with full schema |
| `sitesentinel-{sessionId}.csv` | CSV | Flat finding rows: id, timestamp, clip window, violation type, severity, confidence, zone, PPE status, evidence, action |
| `sitesentinel-{sessionId}.md` | Markdown | Narrative report: summary, top 5 urgent findings, full findings table, recommended next steps |

---

## Evaluation

The `/validation` route provides a manual precision/recall calculator for measuring model output quality against ground truth annotations.

| Metric | Description |
|---|---|
| **Precision** | True positives / (true positives + false positives) — how many flagged moments are actual violations |
| **Recall** | True positives / (true positives + false negatives) — how many actual violations were caught |
| **F1** | Harmonic mean of precision and recall |
| **Timestamp accuracy** | Whether the violation timestamp falls within ±10 seconds of the ground truth moment |
| **False positive review** | Reviewer examines flagged clips to confirm or dismiss findings |
| **Severity ranking quality** | Whether high-severity violations rank above medium and low in the queue |

---

## Limitations

| Limitation | Description |
|---|---|
| **Occlusion** | PPE status is reported as `unclear` when a worker is partially occluded; findings are still generated for human review |
| **Lighting variance** | Poor lighting, backlighting, or night footage reduces Marengo embedding quality and Pegasus visual accuracy |
| **Camera angle dependency** | Overhead or distant cameras may not resolve individual PPE items; confidence scores reflect this uncertainty |
| **No facial recognition** | Workers are not individually identified; the same worker may appear in multiple findings |
| **Context-dependent PPE rules** | The system applies standard OSHA defaults. Site-specific PPE policies (e.g., gloves not required in all zones) are not configurable in the current version |
| **No real-time processing** | Analysis is triggered per video session; live stream monitoring is planned |
| **Bedrock async latency** | Marengo video embedding via `StartAsyncInvoke` involves polling latency; analysis time scales with video duration |

---

## Hackathon Demo

### Requirements

- AWS credentials with Bedrock access (TwelveLabs Marengo + Pegasus enabled)
- S3 bucket containing at least one construction site video
- `BEDROCK_OUTPUT_S3_URI` pointing to a writable S3 prefix for Marengo async output

### Demo flow (live)

```
1. Open /analyze
2. Paste S3 URI of construction site footage
3. Click "Load Video" → confirm playback
4. Click "Analyze Video"
5. Watch the 4-step pipeline progress in real time
6. /findings opens automatically when analysis completes
7. Review violations by severity — click any row to jump to the timestamp
8. Open /map to see violations plotted by site zone
9. Export findings as JSON or Markdown
10. Open /validation and enter ground truth counts to compute precision/recall/F1
```

### Demo flow (mock — no credentials)

```bash
MOCK_MODE=true npm run dev
```

Follow steps 1–10 above. Analysis completes instantly with 10 pre-built realistic findings across all severity levels, violation types, and site zones.

---

## Future Improvements

| Improvement | Description |
|---|---|
| **Persistent dashboard** | Multi-session analytics view with violation trends over time |
| **Evidence clip extraction** | Automatically trim and export the flagged video segment as a standalone clip |
| **OSHA citation drill-down** | Link each finding directly to the relevant OSHA standard text and penalty schedule |
| **Multi-camera timeline** | Correlate findings across concurrent camera feeds on a unified site timeline |
| **PDF report export** | Formatted PDF safety report for regulatory documentation |
| **Live stream monitoring** | Real-time analysis mode for active camera feeds |
| **Site-specific PPE profiles** | Per-site configuration for which PPE items are required in which zones |
| **Webhook / alert integration** | Push high-severity findings to Slack, PagerDuty, or site management systems |

---

## Project Structure

```
sitesentinel-ai/
├── app/
│   ├── page.tsx              # Landing — pipeline diagram, latest session stats
│   ├── analyze/              # Video input + analysis trigger
│   ├── findings/             # Findings review queue with video sync
│   ├── map/                  # SVG site map with violation pins
│   ├── validation/           # Precision/recall/F1 calculator
│   └── api/
│       ├── analyze/          # Main orchestration endpoint
│       ├── presign/          # S3 URI → presigned HTTPS URL
│       ├── export/           # JSON / CSV / Markdown export
│       ├── stream/           # Server-sent events for pipeline progress
│       ├── demo/             # Mock session endpoint
│       ├── upload/           # S3 video upload
│       └── fetch-video/      # Video proxy fallback
├── components/               # UI components (shadcn/ui + custom)
├── lib/
│   ├── bedrock.ts            # AWS Bedrock client (InvokeModel + StartAsyncInvoke)
│   ├── marengo.ts            # Semantic search: 40+ queries, cosine scoring, dedup
│   ├── pegasus.ts            # Structured clip analysis, two-pass full-video, JSON Schema
│   ├── storage.ts            # Flat JSON session persistence
│   ├── mock.ts               # 10 realistic demo findings
│   └── utils.ts              # Shared utilities
├── types/
│   └── index.ts              # SafetyFinding, Session, ViolationType, OSHA_CITATIONS
├── __tests__/
│   ├── mock.test.ts          # Mock data shape validation
│   ├── storage.test.ts       # Session CRUD tests
│   └── helpers.test.ts       # Deduplication and utility tests
├── twelvelabs-bedrock-workshop.ipynb   # Reference notebook
├── .env.example
└── package.json
```

---

## Disclaimer

SiteSentinel AI generates a prioritized candidate list of likely safety violations for human safety officer review. It does not make legal compliance determinations. All findings must be reviewed and verified by qualified personnel before any enforcement or corrective action is taken. This system is not a substitute for on-site safety inspection or OSHA-certified compliance processes.

---

*GeoSTL x TwelveLabs Hackathon 2026 — Track 4: Advanced Manufacturing / Construction Safety Monitoring*
