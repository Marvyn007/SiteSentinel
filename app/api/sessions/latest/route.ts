import { NextResponse } from "next/server";
import { getLatestSession } from "@/lib/storage";

export async function GET() {
  const session = await getLatestSession();
  if (!session) return NextResponse.json({ error: "No sessions found" }, { status: 404 });
  return NextResponse.json(session);
}
