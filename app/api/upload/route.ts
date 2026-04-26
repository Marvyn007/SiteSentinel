import { NextRequest, NextResponse } from "next/server";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
});

const rawBucket = process.env.S3_BUCKET ?? "";
const BUCKET = rawBucket.startsWith("s3://")
  ? rawBucket.replace(/^s3:\/\//, "").split("/")[0]
  : rawBucket;

// POST — accepts multipart/form-data with a "file" field
// Uploads the file server-side to S3 (no browser CORS issues)
export async function POST(request: NextRequest) {
  if (!BUCKET) {
    return NextResponse.json({ error: "S3_BUCKET env var not set" }, { status: 500 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  if (!file.type.startsWith("video/")) {
    return NextResponse.json({ error: "Only video files are accepted" }, { status: 400 });
  }

  const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `uploads/${Date.now()}-${safeFilename}`;

  try {
    const buffer = Buffer.from(await file.arrayBuffer());

    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: buffer,
        ContentType: file.type,
        ContentLength: buffer.length,
      })
    );

    const s3Uri = `s3://${BUCKET}/${key}`;
    const streamUrl = `/api/stream?s3uri=${encodeURIComponent(s3Uri)}`;

    // Presigned GET for optional direct view (expires in 1 hour)
    const viewUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: BUCKET, Key: key }),
      { expiresIn: 3600 }
    );

    return NextResponse.json({ s3Uri, streamUrl, viewUrl, key });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: `Upload failed: ${msg}` }, { status: 500 });
  }
}
