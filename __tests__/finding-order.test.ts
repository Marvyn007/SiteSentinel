import { getOverviewFindingNumberMap } from "@/lib/finding-order";

test("assigns one-based numbers across all findings in severity order", () => {
  const map = getOverviewFindingNumberMap([
    { id: "h1", severity: "high" },
    { id: "m1", severity: "medium" },
    { id: "h2", severity: "high" },
    { id: "l1", severity: "low" },
  ]);

  expect(map).toEqual({
    h1: 1,
    h2: 2,
    m1: 3,
    l1: 4,
  });
});
