import { SafetyFinding, OSHA_CITATIONS } from "@/types";

function fmt(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

// How many findings to show given video duration.
function desiredCount(duration: number): number {
  if (duration < 15)  return 2;
  if (duration < 60)  return 3;
  if (duration < 180) return 5;
  if (duration < 600) return 7;
  return 10;
}

const BASE_FINDINGS: SafetyFinding[] = [
  {
    id: "mock-001",
    timestamp: "00:01:15",
    timestampSeconds: 75,
    clipStart: "00:01:10",
    clipStartSeconds: 70,
    clipEnd: "00:01:20",
    violationType: "Missing hardhat",
    oshaCitation: OSHA_CITATIONS["Missing hardhat"],
    ppeStatus: { hardhat: "missing", safetyVest: "present" },
    unsafeContext: "near_heavy_equipment",
    severity: "high",
    confidence: 0.91,
    zone: "Equipment Zone",
    evidenceSummary:
      "Worker operating near an active excavator without head protection visible at any point during the clip.",
    recommendedAction:
      "Stop work order for this worker until hardhat is confirmed worn. Check Equipment Zone access log.",
  },
  {
    id: "mock-002",
    timestamp: "00:02:40",
    timestampSeconds: 160,
    clipStart: "00:02:35",
    clipStartSeconds: 155,
    clipEnd: "00:02:45",
    violationType: "Danger zone",
    oshaCitation: OSHA_CITATIONS["Danger zone"],
    ppeStatus: { hardhat: "unclear", safetyVest: "unclear" },
    unsafeContext: "restricted_zone",
    severity: "high",
    confidence: 0.88,
    zone: "Restricted Zone",
    evidenceSummary:
      "Individual enters cordoned restricted zone perimeter without visible authorization or escort.",
    recommendedAction:
      "Review access control for Restricted Zone. Issue immediate verbal warning and document incident.",
  },
  {
    id: "mock-003",
    timestamp: "00:04:32",
    timestampSeconds: 272,
    clipStart: "00:04:27",
    clipStartSeconds: 267,
    clipEnd: "00:04:37",
    violationType: "Missing safety vest",
    oshaCitation: OSHA_CITATIONS["Missing safety vest"],
    ppeStatus: { hardhat: "present", safetyVest: "missing" },
    unsafeContext: "none",
    severity: "high",
    confidence: 0.86,
    zone: "Entry Zone",
    evidenceSummary:
      "Worker entering the site through the main gate without a high-visibility safety vest; hardhat is worn correctly.",
    recommendedAction:
      "Issue safety vest at site entry checkpoint. Remind crew of mandatory PPE policy at gate.",
  },
  {
    id: "mock-004",
    timestamp: "00:06:10",
    timestampSeconds: 370,
    clipStart: "00:06:05",
    clipStartSeconds: 365,
    clipEnd: "00:06:15",
    violationType: "Equipment operation hazard",
    oshaCitation: OSHA_CITATIONS["Equipment operation hazard"],
    ppeStatus: { hardhat: "present", safetyVest: "present" },
    unsafeContext: "near_heavy_equipment",
    severity: "high",
    confidence: 0.84,
    zone: "Equipment Zone",
    evidenceSummary:
      "Two workers standing within the swing radius of an operating crane without maintaining safe distance.",
    recommendedAction:
      "Establish exclusion zone around crane with visible barriers. Brief crew on swing-radius hazards.",
  },
  {
    id: "mock-005",
    timestamp: "00:08:22",
    timestampSeconds: 502,
    clipStart: "00:08:17",
    clipStartSeconds: 497,
    clipEnd: "00:08:27",
    violationType: "Missing hardhat",
    oshaCitation: OSHA_CITATIONS["Missing hardhat"],
    ppeStatus: { hardhat: "missing", safetyVest: "present" },
    unsafeContext: "none",
    severity: "medium",
    confidence: 0.74,
    zone: "General Site",
    evidenceSummary:
      "Worker removing hardhat temporarily in an active construction zone, exposing head during debris-risk period.",
    recommendedAction:
      "Remind worker that hardhats must remain on at all times within the active site boundary.",
  },
  {
    id: "mock-006",
    timestamp: "00:10:05",
    timestampSeconds: 605,
    clipStart: "00:10:00",
    clipStartSeconds: 600,
    clipEnd: "00:10:10",
    violationType: "Missing safety vest",
    oshaCitation: OSHA_CITATIONS["Missing safety vest"],
    ppeStatus: { hardhat: "present", safetyVest: "missing" },
    unsafeContext: "near_heavy_equipment",
    severity: "medium",
    confidence: 0.71,
    zone: "Equipment Zone",
    evidenceSummary:
      "Worker directing vehicle traffic in equipment zone without a high-visibility vest, reducing visibility to operators.",
    recommendedAction:
      "Provide high-visibility vest immediately. Vehicle operators must be notified of spotter location.",
  },
  {
    id: "mock-007",
    timestamp: "00:12:48",
    timestampSeconds: 768,
    clipStart: "00:12:43",
    clipStartSeconds: 763,
    clipEnd: "00:12:53",
    violationType: "Working at height without protection",
    oshaCitation: OSHA_CITATIONS["Working at height without protection"],
    ppeStatus: { hardhat: "missing", safetyVest: "present", fallProtection: "missing" },
    unsafeContext: "working_at_height",
    severity: "medium",
    confidence: 0.68,
    zone: "Elevated Work Zone",
    evidenceSummary:
      "Worker on a ladder at approximately 3-meter height without head protection or fall arrest system.",
    recommendedAction:
      "Halt ladder work until hardhat and fall protection are sourced. Post signage requiring PPE before elevated areas.",
  },
  {
    id: "mock-008",
    timestamp: "00:14:30",
    timestampSeconds: 870,
    clipStart: "00:14:25",
    clipStartSeconds: 865,
    clipEnd: "00:14:35",
    violationType: "Missing safety vest",
    oshaCitation: OSHA_CITATIONS["Missing safety vest"],
    ppeStatus: { hardhat: "unclear", safetyVest: "missing" },
    unsafeContext: "restricted_zone",
    severity: "medium",
    confidence: 0.65,
    zone: "Restricted Zone",
    evidenceSummary:
      "Person in restricted zone wearing dark clothing with no reflective elements, making them difficult to spot by equipment operators.",
    recommendedAction:
      "Issue high-visibility vest. Review restricted zone PPE requirements with all personnel.",
  },
  {
    id: "mock-009",
    timestamp: "00:16:55",
    timestampSeconds: 1015,
    clipStart: "00:16:50",
    clipStartSeconds: 1010,
    clipEnd: "00:17:00",
    violationType: "Excavation zone violation",
    oshaCitation: OSHA_CITATIONS["Excavation zone violation"],
    ppeStatus: { hardhat: "missing", safetyVest: "present" },
    unsafeContext: "excavation_zone",
    severity: "low",
    confidence: 0.54,
    zone: "Excavation Zone",
    evidenceSummary:
      "Worker near open excavation without hardhat and no visible shoring or protective system in place.",
    recommendedAction:
      "Log as PPE non-compliance in excavation zone. Verify shoring compliance and conduct PPE refresher.",
  },
  {
    id: "mock-010",
    timestamp: "00:19:12",
    timestampSeconds: 1152,
    clipStart: "00:19:07",
    clipStartSeconds: 1147,
    clipEnd: "00:19:17",
    violationType: "Danger zone",
    oshaCitation: OSHA_CITATIONS["Danger zone"],
    ppeStatus: { hardhat: "present", safetyVest: "present" },
    unsafeContext: "near_heavy_equipment",
    severity: "low",
    confidence: 0.51,
    zone: "General Site",
    evidenceSummary:
      "Worker walking within 5 meters of a stationary (non-operating) forklift in the general site area; low immediate risk.",
    recommendedAction:
      "Monitor. Ensure forklift operator confirms safe zone before restarting operations.",
  },
];

// Maximum timestamp in BASE_FINDINGS (last finding's timestamp).
const BASE_MAX_SECONDS = BASE_FINDINGS[BASE_FINDINGS.length - 1].timestampSeconds;

export function getMockFindings(videoDuration?: number): SafetyFinding[] {
  if (!videoDuration || videoDuration <= 0 || videoDuration >= BASE_MAX_SECONDS) {
    return BASE_FINDINGS;
  }

  // Select a proportional subset sorted by severity then timestamp.
  const count = desiredCount(videoDuration);
  const sorted = [...BASE_FINDINGS].sort((a, b) => {
    const sevOrder = { high: 0, medium: 1, low: 2 };
    return sevOrder[a.severity] - sevOrder[b.severity];
  });
  const subset = sorted.slice(0, count);

  // Re-sort selected findings by timestamp so we can spread them evenly.
  subset.sort((a, b) => a.timestampSeconds - b.timestampSeconds);

  // Spread N findings evenly across 10%-90% of the video duration.
  const clipHalf = Math.min(2, videoDuration * 0.05);
  return subset.map((f, i) => {
    const ratio = count === 1 ? 0.5 : i / (count - 1);
    const ts = Math.max(
      clipHalf,
      Math.min(videoDuration - clipHalf, Math.floor(0.1 * videoDuration + ratio * 0.8 * videoDuration))
    );
    const start = Math.max(0, ts - clipHalf);
    const end = Math.min(videoDuration, ts + clipHalf);
    return {
      ...f,
      timestamp: fmt(ts),
      timestampSeconds: ts,
      clipStart: fmt(start),
      clipStartSeconds: start,
      clipEnd: fmt(end),
    };
  });
}
