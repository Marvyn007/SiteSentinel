import { NextResponse } from "next/server";

function parseS3Uri(val: string): { bucket: string; key: string } | null {
  const match = val.match(/^s3:\/\/([^/]+)\/(.+)$/);
  if (!match) return null;
  return { bucket: match[1], key: match[2] };
}

export async function GET() {
  const raw = process.env.S3_BUCKET;
  if (!raw) {
    return NextResponse.json({ error: "S3_BUCKET not configured" }, { status: 500 });
  }

  const parsed = parseS3Uri(raw);
  if (!parsed) {
    return NextResponse.json(
      { error: "S3_BUCKET must be a full S3 URI (s3://bucket/key)" },
      { status: 500 }
    );
  }

  const s3Uri = raw;
  // Stream URL: server-side proxy so CORS is never an issue
  const streamUrl = `/api/stream?s3uri=${encodeURIComponent(s3Uri)}`;

  return NextResponse.json({ s3Uri, streamUrl });
}
