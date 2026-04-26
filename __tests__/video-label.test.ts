import { getSavedVideoDisplayName } from "@/lib/video-label";

test("uses cleaned filename from encoded stream url", () => {
  const label = getSavedVideoDisplayName(
    "/api/stream?s3uri=s3%3A%2F%2Fbucket%2Fuploads%2F1777219290699-WhatsApp_Video_2026-04-26_at_12.25.33_AM.mp4",
    0
  );

  expect(label).toBe("WhatsApp Video 2026-04-26 at 12.25.33 AM.mp4");
});

test("falls back to numbered label when no readable filename exists", () => {
  const label = getSavedVideoDisplayName("/api/stream?s3uri=", 1);

  expect(label).toBe("Video 2");
});

test("keeps mp4 extension in the display name for saved review titles", () => {
  const label = getSavedVideoDisplayName(
    "s3://bucket/uploads/1777219290699-demo-walkthrough.mp4",
    0
  );

  expect(label).toBe("demo-walkthrough.mp4");
});
