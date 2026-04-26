import { NextResponse } from "next/server";
import { getSessions } from "@/lib/storage";

export async function GET() {
  const sessions = await getSessions();
  return NextResponse.json(sessions);
}
