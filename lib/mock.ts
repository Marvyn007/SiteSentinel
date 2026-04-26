import { SafetyFinding, OSHA_CITATIONS } from "@/types";

function fmt(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

// How many findings to show given video duration.
function desiredCount(duration: number): number {
  if (duration < 15)  return 3;
  if (duration < 60)  return 5;
  if (duration < 180) return 8;
  if (duration < 600) return 12;
  return 20;
}

// 20 findings covering all violation types + camera IDs, targeting the 15-25 range for 2-hour footage
const BASE_FINDINGS: SafetyFinding[] = [
  {
    id: "mock-001",
    cameraId: "CAM-ENTRY",
    timestamp: "00:01:15",
    timestampSeconds: 75,
    clipStart: "00:01:10",
    clipStartSeconds: 70,
    clipEnd: "00:01:20",
    violationType: "Missing hardhat",
    oshaCitation: OSHA_CITATIONS["Missing hardhat"],
    ppeStatus: { hardhat: "missing", safetyVest: "present", eyeProtection: "unclear", gloves: "unclear", footProtection: "present" },
    unsafeContext: "near_heavy_equipment",
    severity: "high",
    confidence: 0.91,
    zone: "Equipment Zone",
    evidenceSummary:
      "Worker operating near an active excavator at the equipment yard without head protection visible at any point during the clip.",
    recommendedAction:
      "Stop work order for this worker until hardhat is confirmed worn. Check Equipment Zone access log.",
  },
  {
    id: "mock-002",
    cameraId: "CAM-NW",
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
      "Individual crosses cordoned restricted zone perimeter without visible authorization or escort.",
    recommendedAction:
      "Review access control for Restricted Zone. Issue immediate verbal warning and document incident.",
  },
  {
    id: "mock-003",
    cameraId: "CAM-ENTRY",
    timestamp: "00:04:32",
    timestampSeconds: 272,
    clipStart: "00:04:27",
    clipStartSeconds: 267,
    clipEnd: "00:04:37",
    violationType: "Missing safety vest",
    oshaCitation: OSHA_CITATIONS["Missing safety vest"],
    ppeStatus: { hardhat: "present", safetyVest: "missing", eyeProtection: "unclear" },
    unsafeContext: "none",
    severity: "high",
    confidence: 0.86,
    zone: "Entry Zone",
    evidenceSummary:
      "Worker entering main site gate without a high-visibility safety vest; hardhat worn correctly.",
    recommendedAction:
      "Issue safety vest at site entry checkpoint. Enforce mandatory PPE check at gate.",
  },
  {
    id: "mock-004",
    cameraId: "CAM-NE",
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
      "Two workers standing within swing radius of an operating crane without maintaining safe standoff distance.",
    recommendedAction:
      "Establish marked exclusion zone around crane with physical barriers. Brief crew on swing-radius hazards.",
  },
  {
    id: "mock-005",
    cameraId: "CAM-ELEV",
    timestamp: "00:08:22",
    timestampSeconds: 502,
    clipStart: "00:08:17",
    clipStartSeconds: 497,
    clipEnd: "00:08:27",
    violationType: "Working at height without protection",
    oshaCitation: OSHA_CITATIONS["Working at height without protection"],
    ppeStatus: { hardhat: "missing", safetyVest: "present", fallProtection: "missing" },
    unsafeContext: "working_at_height",
    severity: "high",
    confidence: 0.83,
    zone: "Elevated Work Zone",
    evidenceSummary:
      "Worker on scaffolding at approximately 4-meter elevation without fall arrest harness or guardrail.",
    recommendedAction:
      "Halt elevated work immediately. Source fall protection harness before resuming. Inspect scaffolding guardrail.",
  },
  {
    id: "mock-006",
    cameraId: "CAM-ELEV",
    timestamp: "00:09:45",
    timestampSeconds: 585,
    clipStart: "00:09:40",
    clipStartSeconds: 580,
    clipEnd: "00:09:50",
    violationType: "Scaffolding violation",
    oshaCitation: OSHA_CITATIONS["Scaffolding violation"],
    ppeStatus: { hardhat: "present", safetyVest: "present" },
    unsafeContext: "scaffolding",
    severity: "high",
    confidence: 0.80,
    zone: "Elevated Work Zone",
    evidenceSummary:
      "Scaffolding section missing mid-rail guardrail on south-facing side; workers accessing platform via non-designated climb point.",
    recommendedAction:
      "Tag scaffold out-of-service until guardrail is installed. Enforce designated ladder access only.",
  },
  {
    id: "mock-007",
    cameraId: "CAM-SITE",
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
    confidence: 0.79,
    zone: "Equipment Zone",
    evidenceSummary:
      "Worker directing vehicle traffic in equipment zone without high-visibility vest, reducing visibility to equipment operators.",
    recommendedAction:
      "Provide high-visibility vest immediately. Notify vehicle operators of spotter location.",
  },
  {
    id: "mock-008",
    cameraId: "CAM-NE",
    timestamp: "00:11:30",
    timestampSeconds: 690,
    clipStart: "00:11:25",
    clipStartSeconds: 685,
    clipEnd: "00:11:35",
    violationType: "Missing eye protection",
    oshaCitation: OSHA_CITATIONS["Missing eye protection"],
    ppeStatus: { hardhat: "present", safetyVest: "present", eyeProtection: "missing", gloves: "present" },
    unsafeContext: "none",
    severity: "medium",
    confidence: 0.76,
    zone: "General Site",
    evidenceSummary:
      "Worker using an angle grinder to cut rebar without safety glasses or face shield; metal sparks visible in footage.",
    recommendedAction:
      "Stop cutting operation. Issue safety glasses or face shield before resuming. Verify eye protection policy.",
  },
  {
    id: "mock-009",
    cameraId: "CAM-NW",
    timestamp: "00:12:48",
    timestampSeconds: 768,
    clipStart: "00:12:43",
    clipStartSeconds: 763,
    clipEnd: "00:12:53",
    violationType: "Missing hardhat",
    oshaCitation: OSHA_CITATIONS["Missing hardhat"],
    ppeStatus: { hardhat: "missing", safetyVest: "present", fallProtection: "missing" },
    unsafeContext: "working_at_height",
    severity: "medium",
    confidence: 0.74,
    zone: "Elevated Work Zone",
    evidenceSummary:
      "Worker on ladder at approximately 3-meter height without head protection or fall arrest system.",
    recommendedAction:
      "Halt ladder work until hardhat and fall protection are sourced. Post signage requiring PPE before elevated areas.",
  },
  {
    id: "mock-010",
    cameraId: "CAM-ENTRY",
    timestamp: "00:14:20",
    timestampSeconds: 860,
    clipStart: "00:14:15",
    clipStartSeconds: 855,
    clipEnd: "00:14:25",
    violationType: "Missing foot protection",
    oshaCitation: OSHA_CITATIONS["Missing foot protection"],
    ppeStatus: { hardhat: "present", safetyVest: "present", footProtection: "missing" },
    unsafeContext: "none",
    severity: "medium",
    confidence: 0.72,
    zone: "Entry Zone",
    evidenceSummary:
      "Worker in the entry zone visibly wearing athletic sneakers instead of steel-toe safety boots; no other PPE deficiencies noted.",
    recommendedAction:
      "Deny site entry until appropriate safety footwear is worn. Post footwear requirements at gate signage.",
  },
  {
    id: "mock-011",
    cameraId: "CAM-SITE",
    timestamp: "00:15:55",
    timestampSeconds: 955,
    clipStart: "00:15:50",
    clipStartSeconds: 950,
    clipEnd: "00:16:00",
    violationType: "Electrical hazard",
    oshaCitation: OSHA_CITATIONS["Electrical hazard"],
    ppeStatus: { hardhat: "present", safetyVest: "present" },
    unsafeContext: "electrical_hazard",
    severity: "high",
    confidence: 0.79,
    zone: "General Site",
    evidenceSummary:
      "Exposed electrical junction box with open cover and visible live wiring found in a high-foot-traffic area; no lockout/tagout tag present.",
    recommendedAction:
      "Immediately barricade area around exposed junction box. Apply lockout/tagout before any further access. Notify site electrician.",
  },
  {
    id: "mock-012",
    cameraId: "CAM-EXCV",
    timestamp: "00:17:10",
    timestampSeconds: 1030,
    clipStart: "00:17:05",
    clipStartSeconds: 1025,
    clipEnd: "00:17:15",
    violationType: "Excavation zone violation",
    oshaCitation: OSHA_CITATIONS["Excavation zone violation"],
    ppeStatus: { hardhat: "missing", safetyVest: "present" },
    unsafeContext: "excavation_zone",
    severity: "high",
    confidence: 0.82,
    zone: "Excavation Zone",
    evidenceSummary:
      "Worker descends into open trench approximately 6 ft deep with no visible shoring, sloping, or protective system in place.",
    recommendedAction:
      "Evacuate trench immediately. Install shoring or sloping per OSHA 1926.652 before re-entry. Verify competent person on site.",
  },
  {
    id: "mock-013",
    cameraId: "CAM-NE",
    timestamp: "00:19:05",
    timestampSeconds: 1145,
    clipStart: "00:19:00",
    clipStartSeconds: 1140,
    clipEnd: "00:19:10",
    violationType: "Missing hearing protection",
    oshaCitation: OSHA_CITATIONS["Missing hearing protection"],
    ppeStatus: { hardhat: "present", safetyVest: "present", hearingProtection: "missing" },
    unsafeContext: "none",
    severity: "medium",
    confidence: 0.68,
    zone: "Equipment Zone",
    evidenceSummary:
      "Worker operating a jackhammer in the northeast corner without earplugs or earmuffs; sustained noise exceeds OSHA 90 dB action level.",
    recommendedAction:
      "Halt jackhammer operation until hearing protection is provided. Conduct noise level survey and enforce hearing conservation program.",
  },
  {
    id: "mock-014",
    cameraId: "CAM-SITE",
    timestamp: "00:21:30",
    timestampSeconds: 1290,
    clipStart: "00:21:25",
    clipStartSeconds: 1285,
    clipEnd: "00:21:35",
    violationType: "Housekeeping hazard",
    oshaCitation: OSHA_CITATIONS["Housekeeping hazard"],
    ppeStatus: { hardhat: "present", safetyVest: "present" },
    unsafeContext: "housekeeping",
    severity: "low",
    confidence: 0.65,
    zone: "General Site",
    evidenceSummary:
      "Main pedestrian walkway obstructed by lumber offcuts, rebar sections, and discarded packaging; workers routing around debris into active vehicle path.",
    recommendedAction:
      "Clear walkway debris immediately. Designate a material staging area away from pedestrian routes. Brief crew on housekeeping expectations.",
  },
  {
    id: "mock-015",
    cameraId: "CAM-NW",
    timestamp: "00:23:15",
    timestampSeconds: 1395,
    clipStart: "00:23:10",
    clipStartSeconds: 1390,
    clipEnd: "00:23:20",
    violationType: "Missing respiratory protection",
    oshaCitation: OSHA_CITATIONS["Missing respiratory protection"],
    ppeStatus: { hardhat: "present", safetyVest: "present", respiratoryProtection: "missing" },
    unsafeContext: "none",
    severity: "medium",
    confidence: 0.66,
    zone: "General Site",
    evidenceSummary:
      "Worker cutting concrete blocks with a power saw generating heavy silica dust cloud without any respiratory protection.",
    recommendedAction:
      "Stop cutting immediately. Issue N95 or higher respirator before resuming. Implement wet-cutting or vacuum extraction to control dust.",
  },
  {
    id: "mock-016",
    cameraId: "CAM-NW",
    timestamp: "00:25:40",
    timestampSeconds: 1540,
    clipStart: "00:25:35",
    clipStartSeconds: 1535,
    clipEnd: "00:25:45",
    violationType: "Restricted area access",
    oshaCitation: OSHA_CITATIONS["Restricted area access"],
    ppeStatus: { hardhat: "unclear", safetyVest: "missing" },
    unsafeContext: "restricted_zone",
    severity: "medium",
    confidence: 0.70,
    zone: "Restricted Zone",
    evidenceSummary:
      "Person in dark clothing without visible PPE ducks under barrier tape and enters restricted zone adjacent to crane operation.",
    recommendedAction:
      "Remove individual from zone, document incident, and review access control procedures. Add physical barrier if tape is insufficient.",
  },
  {
    id: "mock-017",
    cameraId: "CAM-SITE",
    timestamp: "00:28:00",
    timestampSeconds: 1680,
    clipStart: "00:27:55",
    clipStartSeconds: 1675,
    clipEnd: "00:28:05",
    violationType: "Missing gloves",
    oshaCitation: OSHA_CITATIONS["Missing gloves"],
    ppeStatus: { hardhat: "present", safetyVest: "present", gloves: "missing" },
    unsafeContext: "none",
    severity: "low",
    confidence: 0.60,
    zone: "General Site",
    evidenceSummary:
      "Worker manually handling sharp-edged steel angle iron without protective gloves; potential lacerations visible from camera.",
    recommendedAction:
      "Provide cut-resistant gloves before resuming materials handling. Remind crew of mandatory hand protection policy.",
  },
  {
    id: "mock-018",
    cameraId: "CAM-ELEV",
    timestamp: "00:30:10",
    timestampSeconds: 1810,
    clipStart: "00:30:05",
    clipStartSeconds: 1805,
    clipEnd: "00:30:15",
    violationType: "Missing fall protection",
    oshaCitation: OSHA_CITATIONS["Missing fall protection"],
    ppeStatus: { hardhat: "present", safetyVest: "present", fallProtection: "missing" },
    unsafeContext: "working_at_height",
    severity: "high",
    confidence: 0.81,
    zone: "Elevated Work Zone",
    evidenceSummary:
      "Worker standing on unguarded roof edge at approximately 8 ft elevation with no harness, lanyard, or guardrail system visible.",
    recommendedAction:
      "Immediate stop-work on roof. Install personal fall arrest or guardrail system before any re-access. Document and retrain.",
  },
  {
    id: "mock-019",
    cameraId: "CAM-SITE",
    timestamp: "00:32:45",
    timestampSeconds: 1965,
    clipStart: "00:32:40",
    clipStartSeconds: 1960,
    clipEnd: "00:32:50",
    violationType: "Danger zone",
    oshaCitation: OSHA_CITATIONS["Danger zone"],
    ppeStatus: { hardhat: "present", safetyVest: "present" },
    unsafeContext: "near_heavy_equipment",
    severity: "medium",
    confidence: 0.64,
    zone: "Equipment Zone",
    evidenceSummary:
      "Worker walking beneath a suspended concrete panel being lifted by crane; load is directly overhead with no exclusion zone enforced.",
    recommendedAction:
      "Halt lifting operation. Clear all personnel from beneath suspended load. Re-establish lift exclusion zone before resuming.",
  },
  {
    id: "mock-020",
    cameraId: "CAM-EXCV",
    timestamp: "00:35:20",
    timestampSeconds: 2120,
    clipStart: "00:35:15",
    clipStartSeconds: 2115,
    clipEnd: "00:35:25",
    violationType: "Missing eye protection",
    oshaCitation: OSHA_CITATIONS["Missing eye protection"],
    ppeStatus: { hardhat: "present", safetyVest: "present", eyeProtection: "missing", gloves: "present" },
    unsafeContext: "excavation_zone",
    severity: "low",
    confidence: 0.57,
    zone: "Excavation Zone",
    evidenceSummary:
      "Worker in excavation zone chipping concrete without safety glasses; debris fragments visible leaving the work face.",
    recommendedAction:
      "Pause chipping work. Issue safety glasses or face shield. Verify all workers in excavation zone meet eye protection requirements.",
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
