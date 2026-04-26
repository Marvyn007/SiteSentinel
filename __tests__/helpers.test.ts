import { deduplicateHits } from "@/lib/marengo";
import { MarengoHit } from "@/types";

const hit = (ts: number, conf: number): MarengoHit => ({
  timestampSeconds: ts,
  confidence: conf,
  query: "worker without hardhat",
});

test("deduplicateHits keeps hits more than 10s apart", () => {
  const hits = [hit(10, 0.8), hit(25, 0.7), hit(40, 0.9)];
  const result = deduplicateHits(hits);
  expect(result).toHaveLength(3);
});

test("deduplicateHits deduplicates hits within 10s window", () => {
  const hits = [hit(10, 0.7), hit(15, 0.9), hit(18, 0.6)];
  const result = deduplicateHits(hits);
  expect(result).toHaveLength(1);
  expect(result[0].confidence).toBe(0.9);
});

test("deduplicateHits handles empty input", () => {
  expect(deduplicateHits([])).toEqual([]);
});

test("deduplicateHits sorts by timestamp before deduplication", () => {
  const hits = [hit(18, 0.6), hit(10, 0.7), hit(15, 0.9)];
  const result = deduplicateHits(hits);
  expect(result).toHaveLength(1);
  expect(result[0].confidence).toBe(0.9);
});
