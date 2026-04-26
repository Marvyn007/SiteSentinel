import { NextRequest, NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({ region: process.env.AWS_REGION || "us-east-1" });

const rawBucket = process.env.S3_BUCKET ?? "";
const BUCKET = rawBucket.startsWith("s3://")
  ? rawBucket.replace(/^s3:\/\//, "").split("/")[0]
  : rawBucket;

// Detect YouTube / Shorts / youtu.be URLs
function isYouTube(url: string): boolean {
  return /youtube\.com|youtu\.be/i.test(url);
}

// Extract a short filename from a URL
function urlToFilename(url: string): string {
  try {
    const u = new URL(url);
    const last = u.pathname.split("/").pop() || "video";
    return last.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60) + ".mp4";
  } catch {
    return `video_${Date.now()}.mp4`;
  }
}

export async function POST(request: NextRequest) {
  const { url } = await request.json() as { url?: string };

  if (!url) {
    return NextResponse.json({ error: "url is required" }, { status: 400 });
  }

  // YouTube — we can embed it for preview but Bedrock can't access it.
  // Return embed info and a clear message so the frontend can show it.
  if (isYouTube(url)) {
    return NextResponse.json({
      type: "youtube",
      embedUrl: url,
      canAnalyze: false,
      message:
        "YouTube videos can be previewed here but cannot be sent to Bedrock directly. " +
        "Download the video and use the Upload tab to run full analysis.",
    });
  }

  // For direct video URLs — try to download and re-upload to S3
  if (!BUCKET) {
    // No S3 — can't store it, but we can still try passing the URL to Bedrock directly
    return NextResponse.json({
      type: "direct",
      videoUrl: url,
      s3Uri: null,
      canAnalyze: true,
      message: "S3_BUCKET not set — URL will be passed to Bedrock directly (may fail if not publicly accessible).",
    });
  }

  try {
    // Fetch the remote video
    const response = await fetch(url, { redirect: "follow" });
    if (!response.ok) {
      throw new Error(`Remote server returned ${response.status}`);
    }

    const contentType = response.headers.get("content-type") || "video/mp4";
    if (!contentType.includes("video")) {
      return NextResponse.json(
        { error: `URL does not appear to be a video (Content-Type: ${contentType})` },
        { status: 400 }
      );
    }

    const key = `url-imports/${Date.now()}-${urlToFilename(url)}`;

    // Stream-upload to S3
    const buffer = Buffer.from(await response.arrayBuffer());
    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      })
    );

    const s3Uri = `s3://${BUCKET}/${key}`;
    const streamUrl = `/api/stream?s3uri=${encodeURIComponent(s3Uri)}`;

    // Presigned GET for view URL
    const { GetObjectCommand } = await import("@aws-sdk/client-s3");
    const viewUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: BUCKET, Key: key }),
      { expiresIn: 3600 }
    );

    return NextResponse.json({
      type: "direct",
      videoUrl: streamUrl,
      viewUrl,
      s3Uri,
      canAnalyze: true,
      message: "Video downloaded and uploaded to S3 successfully.",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // If download fails, pass the URL directly and let Bedrock try
    return NextResponse.json({
      type: "direct",
      videoUrl: url,
      s3Uri: null,
      canAnalyze: true,
      message: `Could not mirror to S3 (${msg}) — URL will be passed to Bedrock directly.`,
    });
  }
}
