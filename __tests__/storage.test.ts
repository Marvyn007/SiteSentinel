import fs from "fs/promises";
import path from "path";
import { saveSession, readSessions, getLatestSession, getSession } from "@/lib/storage";
import { Session } from "@/types";

const TEST_FILE = path.join(process.cwd(), "data", "sessions.json");

const mockSession: Session = {
  id: "test-session-1",
  createdAt: "2026-04-25T12:00:00Z",
  videoUrl: "https://example.com/video.mp4",
  sessionLabel: "Test Review",
  status: "complete",
  findings: [],
  isMockData: false,
};

beforeEach(async () => {
  await fs.writeFile(TEST_FILE, "[]", "utf-8");
});

afterAll(async () => {
  await fs.writeFile(TEST_FILE, "[]", "utf-8");
});

test("readSessions returns empty array when file is empty", async () => {
  const sessions = await readSessions();
  expect(sessions).toEqual([]);
});

test("saveSession persists a session", async () => {
  await saveSession(mockSession);
  const sessions = await readSessions();
  expect(sessions).toHaveLength(1);
  expect(sessions[0].id).toBe("test-session-1");
});

test("getLatestSession returns most recent", async () => {
  await saveSession({ ...mockSession, id: "older" });
  await saveSession({ ...mockSession, id: "newer" });
  const latest = await getLatestSession();
  expect(latest?.id).toBe("newer");
});

test("getSession finds by id", async () => {
  await saveSession(mockSession);
  const found = await getSession("test-session-1");
  expect(found?.id).toBe("test-session-1");
});

test("getSession returns null for unknown id", async () => {
  const found = await getSession("does-not-exist");
  expect(found).toBeNull();
});
