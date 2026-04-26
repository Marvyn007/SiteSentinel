import fs from "fs/promises";
import path from "path";
import { Session, SessionReviewState } from "@/types";
import {
  getSupabaseAdminClient,
  getSupabaseTableName,
  isSupabaseConfigured,
} from "@/lib/supabase-admin";

const DATA_FILE = path.join(process.cwd(), "data", "sessions.json");

function normalizeReviewState(session: Session): SessionReviewState {
  const existing = session.review?.findings ?? {};
  const findings = Object.fromEntries(
    (session.findings ?? []).map((finding) => [
      finding.id,
      existing[finding.id] ?? { status: "pending" as const },
    ])
  );
  const hasPending = Object.values(findings).some((review) => review.status === "pending");

  return {
    findings,
    completedAt: hasPending ? undefined : session.review?.completedAt,
  };
}

function normalizeSession(session: Session): Session {
  return {
    ...session,
    review: normalizeReviewState(session),
  };
}

async function readSessionsFromFile(): Promise<Session[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    return JSON.parse(raw).map(normalizeSession);
  } catch {
    return [];
  }
}

async function readSessionsFromSupabase(): Promise<Session[]> {
  const supabase = getSupabaseAdminClient();
  const table = getSupabaseTableName();
  const { data, error } = await supabase
    .from(table)
    .select("session")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Supabase readSessions failed: ${error.message}`);
  }

  return (data ?? [])
    .map((row) => normalizeSession(row.session as Session));
}

export async function readSessions(): Promise<Session[]> {
  if (isSupabaseConfigured()) {
    return readSessionsFromSupabase();
  }
  return readSessionsFromFile();
}

export async function saveSession(session: Session): Promise<void> {
  const normalized = normalizeSession(session);

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient();
    const table = getSupabaseTableName();
    const { error } = await supabase.from(table).upsert(
      {
        id: normalized.id,
        created_at: normalized.createdAt,
        updated_at: new Date().toISOString(),
        session: normalized,
      },
      { onConflict: "id" }
    );

    if (error) {
      throw new Error(`Supabase saveSession failed: ${error.message}`);
    }
    return;
  }

  const sessions = await readSessionsFromFile();
  const idx = sessions.findIndex((s) => s.id === session.id);
  if (idx >= 0) {
    sessions[idx] = normalized;
  } else {
    sessions.unshift(normalized);
  }

  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(sessions, null, 2), "utf-8");
}

export async function getLatestSession(): Promise<Session | null> {
  const sessions = await readSessions();
  return sessions[0] ?? null;
}

export async function getSessions(): Promise<Session[]> {
  return readSessions();
}

export async function getSession(id: string): Promise<Session | null> {
  const sessions = await readSessions();
  return sessions.find((s) => s.id === id) ?? null;
}
