type FindingOrderInput = {
  id: string;
  severity: "high" | "medium" | "low";
};

const SEVERITY_RANK: Record<FindingOrderInput["severity"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function getOverviewFindingNumberMap(findings: FindingOrderInput[]) {
  const ordered = [...findings].sort((a, b) => {
    const severityDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (severityDiff !== 0) {
      return severityDiff;
    }

    return 0;
  });

  return Object.fromEntries(
    ordered.map((finding, index) => [finding.id, index + 1])
  ) as Record<string, number>;
}
