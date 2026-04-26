import fs from "fs/promises";
import path from "path";
import { Session } from "@/types";

const DATA_FILE = path.join(process.cwd(), "data", "sessions.json");

export async function readSessions(): Promise<Session[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function saveSession(session: Session): Promise<void> {
  const sessions = await readSessions();
  const idx = sessions.findIndex((s) => s.id === session.id);
  if (idx >= 0) {
    sessions[idx] = session;
  } else {
    sessions.unshift(session);
  }
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(sessions, null, 2), "utf-8");
}

export async function getLatestSession(): Promise<Session | null> {
  const sessions = await readSessions();
  return sessions[0] ?? null;
}

export async function getSession(id: string): Promise<Session | null> {
  const sessions = await readSessions();
  return sessions.find((s) => s.id === id) ?? null;
}
