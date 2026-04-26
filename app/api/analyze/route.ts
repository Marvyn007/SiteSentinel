import { NextRequest, NextResponse } from "next/server";
import { findCandidateSafetyMoments } from "@/lib/marengo";
import {
  analyzeClip,
  analyzeFullVideoWithPegasus,
  marengoHitToFinding,
  deduplicateFindings,
} from "@/lib/pegasus";
import { validateBedrockConfig, isBearerTokenExpired } from "@/lib/bedrock";
import { saveSession } from "@/lib/storage";
import { getMockFindings } from "@/lib/mock";
import { SafetyFinding, Session, AnalysisMode, MarengoHit } from "@/types";
import { v4 as uuidv4 } from "uuid";

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { videoUrl, s3Uri, sessionLabel, customConcern, analysisMode, videoDuration } = body as {
    videoUrl?: string;
    s3Uri?: string;
    sessionLabel?: string;
    customConcern?: string;
    analysisMode?: AnalysisMode;
    videoDuration?: number;
  };

  if (!videoUrl && !s3Uri) {
    return NextResponse.json({ error: "videoUrl or s3Uri is required" }, { status: 400 });
  }

  // Validate bearer token on first request — logs expiry/missing warnings
  validateBedrockConfig();

  // Early exit if token is expired or missing (saves 30-60s waiting for API timeouts)
  if (process.env.MOCK_MODE !== "true") {
    const bearerToken = (process.env.AWS_BEARER_TOKEN_BEDROCK || "").trim();
    if (!bearerToken) {
      return NextResponse.json(
        {
          error:
            "AWS_BEARER_TOKEN_BEDROCK is not set. " +
            "TwelveLabs models on Bedrock require your API key as a bearer token. " +
            "Add it to .env and restart the server.",
        },
        { status: 500 }
      );
    }
    if (isBearerTokenExpired()) {
      return NextResponse.json(
        {
          error:
            "Your AWS_BEARER_TOKEN_BEDROCK has expired (pre-signed tokens last 12 hours). " +
            "Get a fresh token from the AWS Bedrock console → TwelveLabs models → Get API key, " +
            "update .env, and restart the server.",
        },
        { status: 401 }
      );
    }
  }

  // STS temporary credential check
  const accessKey = process.env.AWS_ACCESS_KEY_ID ?? "";
  if (accessKey.startsWith("ASIA") && !process.env.AWS_SESSION_TOKEN) {
    return NextResponse.json(
      {
        error:
          "AWS_ACCESS_KEY_ID starts with ASIA (temporary STS credential) but AWS_SESSION_TOKEN is not set. " +
          "Add AWS_SESSION_TOKEN to your .env file and restart the server.",
      },
      { status: 500 }
    );
  }

  const marengoId = (
    process.env.BEDROCK_MARENGO_MODEL_ID ||
    process.env.MARENGO_INFERENCE_ID ||
    ""
  ).replace(/\s/g, "");

  const pegasusId = (
    process.env.BEDROCK_PEGASUS_MODEL_ID ||
    process.env.PEGASUS_MODEL_ID ||
    ""
  ).replace(/\s/g, "");

  const bedrockUrl = s3Uri || process.env.DEMO_VIDEO_S3_URI || videoUrl!;
  const sessionId = uuidv4();

  // Mode resolution: request body > env > default (marengo_first)
  let mode: AnalysisMode =
    analysisMode ||
    (process.env.ANALYSIS_MODE as AnalysisMode | undefined) ||
    "marengo_first";

  // Force mock if MOCK_MODE=true
  if (process.env.MOCK_MODE === "true") mode = "mock";

  // Auto-downgrade when model IDs are missing
  if ((mode === "marengo_first" || mode === "ensemble" || mode === "marengo_pegasus") && !marengoId && !pegasusId) {
    console.warn("[analyze] No model IDs — falling back to mock");
    mode = "mock";
  } else if ((mode === "marengo_first" || mode === "ensemble") && !marengoId) {
    console.warn("[analyze] Marengo ID missing — downgrading to pegasus_only");
    mode = pegasusId ? "pegasus_only" : "mock";
  } else if ((mode === "marengo_first" || mode === "ensemble" || mode === "marengo_pegasus") && !pegasusId) {
    console.warn("[analyze] Pegasus ID missing — downgrading to pegasus_only");
    mode = "mock";
  } else if (mode === "pegasus_only" && !pegasusId) {
    console.warn("[analyze] Pegasus model ID missing — falling back to mock");
    mode = "mock";
  }

  console.log(`[analyze] ─────────────────────────────────`);
  console.log(`[analyze] mode:        ${mode}`);
  console.log(`[analyze] Marengo:     ${marengoId || "(not set)"}`);
  console.log(`[analyze] Pegasus:     ${pegasusId || "(not set)"}`);
  console.log(`[analyze] Video:       ${bedrockUrl}`);
  console.log(`[analyze] Duration:    ${videoDuration ?? "unknown"}s`);
  console.log(`[analyze] ─────────────────────────────────`);

  let findings: SafetyFinding[] = [];
  let usedMode: AnalysisMode = mode;
  let isMockData = false;

  // ── marengo_first ────────────────────────────────────────────────────────────
  // Run Marengo first, send each hit to per-clip Pegasus.
  // Safety floor: if Marengo found hits but Pegasus returned nothing → surface raw hits.
  // Fallback: if Marengo finds nothing → run full-video Pegasus.
  if (mode === "marengo_first") {
    try {
      console.log("[analyze] [marengo_first] starting Marengo semantic search…");
      const hits = await findCandidateSafetyMoments(bedrockUrl, customConcern);
      console.log(`[analyze] [marengo_first] Marengo → ${hits.length} candidate moments`);

      if (hits.length > 0) {
        logTopHits(hits);

        const clipResults = await Promise.allSettled(
          hits.map((h) => analyzeClip(bedrockUrl, h))
        );

        const clipped: SafetyFinding[] = [];
        for (let i = 0; i < clipResults.length; i++) {
          const r = clipResults[i];
          if (r.status === "fulfilled") {
            console.log(
              `[analyze] [marengo_first] clip ${i + 1}/${hits.length} ` +
              `ts=${hits[i].timestampSeconds.toFixed(1)}s → ${r.value.length} findings`
            );
            clipped.push(...r.value);
          } else {
            console.warn(
              `[analyze] [marengo_first] clip ${i + 1} failed, using safety floor:`,
              r.reason
            );
            clipped.push(marengoHitToFinding(hits[i]));
          }
        }

        findings = deduplicateFindings(clipped);
        console.log(`[analyze] [marengo_first] after dedup: ${findings.length} findings`);

        // Safety floor: Marengo found hits but Pegasus returned nothing
        if (findings.length === 0) {
          console.warn(
            "[analyze] [marengo_first] Pegasus returned 0 findings for all clips — " +
            "applying safety floor from top Marengo hits"
          );
          findings = hits.slice(0, 5).map(marengoHitToFinding);
        }
      } else {
        // No Marengo hits — fall back to full-video Pegasus
        console.log("[analyze] [marengo_first] No Marengo hits → full-video Pegasus fallback");
        findings = await analyzeFullVideoWithPegasus(bedrockUrl);
        usedMode = "pegasus_only";
        console.log(`[analyze] [marengo_first] Pegasus full-video → ${findings.length} findings`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[analyze] [marengo_first] failed:", msg, "— trying full-video Pegasus");

      try {
        findings = await analyzeFullVideoWithPegasus(bedrockUrl);
        usedMode = "pegasus_only";
        console.log(`[analyze] Pegasus fallback → ${findings.length} findings`);
      } catch (err2) {
        const msg2 = err2 instanceof Error ? err2.message : String(err2);
        console.error("[analyze] Pegasus also failed:", msg2, "— using mock");
        findings = getMockFindings(videoDuration);
        usedMode = "mock";
        isMockData = true;
      }
    }
  }

  // ── ensemble ─────────────────────────────────────────────────────────────────
  // Run Marengo + full-video Pegasus concurrently.
  // Then run per-clip Pegasus on Marengo hits.
  // Merge all results and deduplicate.
  else if (mode === "ensemble") {
    try {
      console.log("[analyze] [ensemble] starting concurrent Marengo + Pegasus full-video…");

      const [marengoResult, pegasusFullResult] = await Promise.allSettled([
        findCandidateSafetyMoments(bedrockUrl, customConcern),
        analyzeFullVideoWithPegasus(bedrockUrl),
      ]);

      const hits: MarengoHit[] = marengoResult.status === "fulfilled" ? marengoResult.value : [];
      const fullVideoFindings: SafetyFinding[] =
        pegasusFullResult.status === "fulfilled" ? pegasusFullResult.value : [];

      if (marengoResult.status === "rejected") {
        console.error("[analyze] [ensemble] Marengo failed:", marengoResult.reason);
      }
      if (pegasusFullResult.status === "rejected") {
        console.error("[analyze] [ensemble] Pegasus full-video failed:", pegasusFullResult.reason);
      }

      console.log(`[analyze] [ensemble] Marengo → ${hits.length} hits, Pegasus full-video → ${fullVideoFindings.length} findings`);

      if (hits.length > 0) {
        logTopHits(hits);
      }

      // Per-clip Pegasus on Marengo hits
      const clipFindings: SafetyFinding[] = [];
      if (hits.length > 0) {
        const clipResults = await Promise.allSettled(
          hits.map((h) => analyzeClip(bedrockUrl, h))
        );
        for (let i = 0; i < clipResults.length; i++) {
          const r = clipResults[i];
          if (r.status === "fulfilled") {
            console.log(
              `[analyze] [ensemble] clip ${i + 1}/${hits.length} ` +
              `ts=${hits[i].timestampSeconds.toFixed(1)}s → ${r.value.length} findings`
            );
            clipFindings.push(...r.value);
          } else {
            console.warn(`[analyze] [ensemble] clip ${i + 1} failed, using safety floor`);
            clipFindings.push(marengoHitToFinding(hits[i]));
          }
        }
      }

      // Merge full-video + clip results, deduplicate
      findings = deduplicateFindings([...fullVideoFindings, ...clipFindings]);
      console.log(`[analyze] [ensemble] merged → ${findings.length} unique findings`);

      // Safety floor: Marengo found hits but merged result is empty
      if (findings.length === 0 && hits.length > 0) {
        console.warn("[analyze] [ensemble] safety floor — surfacing top Marengo hits");
        findings = hits.slice(0, 5).map(marengoHitToFinding);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[analyze] [ensemble] catastrophic failure:", msg, "— using mock");
      findings = getMockFindings(videoDuration);
      usedMode = "mock";
      isMockData = true;
    }
  }

  // ── marengo_pegasus ──────────────────────────────────────────────────────────
  // Legacy mode: Marengo → per-clip Pegasus only (no full-video pass).
  else if (mode === "marengo_pegasus") {
    try {
      const hits = await findCandidateSafetyMoments(bedrockUrl, customConcern);
      console.log(`[analyze] [marengo_pegasus] Marengo → ${hits.length} candidate moments`);

      if (hits.length > 0) {
        logTopHits(hits);

        const clipResults = await Promise.allSettled(
          hits.map((h) => analyzeClip(bedrockUrl, h))
        );
        const clipped: SafetyFinding[] = [];
        for (let i = 0; i < clipResults.length; i++) {
          const r = clipResults[i];
          if (r.status === "fulfilled") clipped.push(...r.value);
          else clipped.push(marengoHitToFinding(hits[i]));
        }
        findings = deduplicateFindings(clipped);

        // Safety floor
        if (findings.length === 0) {
          findings = hits.slice(0, 5).map(marengoHitToFinding);
        }
        console.log(`[analyze] [marengo_pegasus] ${findings.length} findings`);
      } else {
        console.log("[analyze] [marengo_pegasus] No Marengo hits → Pegasus full-video fallback");
        findings = await analyzeFullVideoWithPegasus(bedrockUrl);
        usedMode = "pegasus_only";
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[analyze] [marengo_pegasus] failed:", msg);

      try {
        findings = await analyzeFullVideoWithPegasus(bedrockUrl);
        usedMode = "pegasus_only";
      } catch (err2) {
        console.error("[analyze] Pegasus also failed:", err2, "— using mock");
        findings = getMockFindings(videoDuration);
        usedMode = "mock";
        isMockData = true;
      }
    }
  }

  // ── pegasus_only ─────────────────────────────────────────────────────────────
  else if (mode === "pegasus_only") {
    try {
      findings = await analyzeFullVideoWithPegasus(bedrockUrl);
      console.log(`[analyze] [pegasus_only] ${findings.length} findings`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[analyze] [pegasus_only] failed:", msg, "— using mock");
      findings = getMockFindings(videoDuration);
      usedMode = "mock";
      isMockData = true;
    }

    // Marengo rescue: Pegasus returned nothing → try Marengo + per-clip Pegasus
    if (!isMockData && findings.length === 0 && marengoId) {
      console.log("[analyze] [pegasus_only] Pegasus returned 0 — running Marengo rescue");
      try {
        const hits = await findCandidateSafetyMoments(bedrockUrl, customConcern);
        console.log(`[analyze] [pegasus_only] Marengo rescue: ${hits.length} candidate moments`);

        if (hits.length > 0) {
          const clipResults = await Promise.allSettled(
            hits.map((h) => analyzeClip(bedrockUrl, h))
          );
          const clipped: SafetyFinding[] = [];
          for (let i = 0; i < clipResults.length; i++) {
            const r = clipResults[i];
            if (r.status === "fulfilled") clipped.push(...r.value);
            else clipped.push(marengoHitToFinding(hits[i]));
          }
          findings = deduplicateFindings(clipped);

          if (findings.length === 0) {
            findings = hits.slice(0, 5).map(marengoHitToFinding);
          }
          usedMode = "marengo_pegasus";
          console.log(`[analyze] [pegasus_only] Marengo rescue → ${findings.length} findings`);
        }
      } catch (rescueErr) {
        const msg = rescueErr instanceof Error ? rescueErr.message : String(rescueErr);
        console.warn("[analyze] Marengo rescue failed:", msg);
      }
    }
  }

  // ── mock ──────────────────────────────────────────────────────────────────────
  else {
    findings = getMockFindings(videoDuration);
    usedMode = "mock";
    isMockData = true;
  }

  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  console.log(`[analyze] ── final: ${findings.length} findings (mode: ${usedMode}, mock: ${isMockData})`);

  const session: Session = {
    id: sessionId,
    createdAt: new Date().toISOString(),
    videoUrl: videoUrl || bedrockUrl,
    sessionLabel: sessionLabel || "Safety Review",
    status: "complete",
    findings,
    isMockData,
    analysisMode: usedMode,
    review: {
      findings: Object.fromEntries(findings.map((finding) => [finding.id, { status: "pending" as const }])),
    },
  };

  await saveSession(session);

  return NextResponse.json({
    sessionId,
    videoUrl: videoUrl || bedrockUrl,
    findings,
    isMockData,
    analysisMode: usedMode,
  });
}

function logTopHits(hits: MarengoHit[]) {
  const top = [...hits].sort((a, b) => b.confidence - a.confidence).slice(0, 5);
  console.log("[analyze] top Marengo hits:");
  top.forEach((h, i) => {
    console.log(
      `  ${i + 1}. [${h.category ?? "?"}] ` +
      `ts=${h.timestampSeconds.toFixed(1)}s conf=${h.confidence.toFixed(3)} "${h.query}"`
    );
  });
}
