import { getMockFindings } from "@/lib/mock";

test("getMockFindings returns 10 findings", () => {
  const findings = getMockFindings();
  expect(findings).toHaveLength(10);
});

test("each finding has required fields", () => {
  const findings = getMockFindings();
  for (const f of findings) {
    expect(f.id).toBeTruthy();
    expect(f.timestamp).toMatch(/^\d{2}:\d{2}:\d{2}$/);
    expect(["Missing hardhat", "Missing safety vest", "Danger zone", "Unclear"]).toContain(f.violationType);
    expect(["low", "medium", "high"]).toContain(f.severity);
    expect(f.confidence).toBeGreaterThanOrEqual(0);
    expect(f.confidence).toBeLessThanOrEqual(1);
    expect(f.evidenceSummary.length).toBeGreaterThan(10);
  }
});

test("findings include each severity level", () => {
  const findings = getMockFindings();
  expect(findings.some(f => f.severity === "high")).toBe(true);
  expect(findings.some(f => f.severity === "medium")).toBe(true);
  expect(findings.some(f => f.severity === "low")).toBe(true);
});
