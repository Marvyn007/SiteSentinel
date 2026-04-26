import { getReviewProgressPercent } from "@/lib/review-progress";

test("returns zero when there are no findings", () => {
  expect(getReviewProgressPercent(0, 0)).toBe(0);
});

test("returns rounded completion percentage for reviewed findings", () => {
  expect(getReviewProgressPercent(3, 5)).toBe(60);
});
