import { NextRequest, NextResponse } from "next/server";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  // SDK auto-reads AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_SESSION_TOKEN
});

export async function GET(request: NextRequest) {
  const uri = request.nextUrl.searchParams.get("uri");
  if (!uri) {
    return NextResponse.json(
      { error: "uri parameter required" },
      { status: 400 }
    );
  }

  if (uri.startsWith("http://") || uri.startsWith("https://")) {
    return NextResponse.json({ url: uri });
  }

  const match = uri.match(/^s3:\/\/([^/]+)\/(.+)$/);
  if (!match) {
    return NextResponse.json(
      { error: "Invalid URI. Use s3://bucket/key or https://..." },
      { status: 400 }
    );
  }

  // In mock mode, skip S3 entirely — return a sentinel so the UI can show a placeholder
  if (process.env.MOCK_MODE === "true") {
    return NextResponse.json({ url: null, mockMode: true });
  }

  const [, bucket, key] = match;
  try {
    const command = new GetObjectCommand({ Bucket: bucket, Key: key });
    const url = await getSignedUrl(s3, command, { expiresIn: 3600 });
    return NextResponse.json({ url });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: `Failed to presign: ${msg}` },
      { status: 500 }
    );
  }
}
