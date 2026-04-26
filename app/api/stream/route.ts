import { NextRequest, NextResponse } from "next/server";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { Readable } from "stream";

const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  // SDK auto-reads AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_SESSION_TOKEN
});

export async function GET(request: NextRequest) {
  const s3Uri = request.nextUrl.searchParams.get("s3uri");
  if (!s3Uri) {
    return NextResponse.json({ error: "s3uri parameter required" }, { status: 400 });
  }

  const match = s3Uri.match(/^s3:\/\/([^/]+)\/(.+)$/);
  if (!match) {
    return NextResponse.json({ error: "Invalid s3uri format" }, { status: 400 });
  }
  const [, bucket, key] = match;

  const rangeHeader = request.headers.get("range") ?? undefined;

  try {
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      Range: rangeHeader,
    });
    const s3res = await s3.send(command);

    if (!s3res.Body) {
      return NextResponse.json({ error: "Empty response from S3" }, { status: 500 });
    }

    const contentType = s3res.ContentType ?? "video/mp4";
    const contentLength = s3res.ContentLength;
    const contentRange = s3res.ContentRange;

    // Convert Node.js Readable (SDK v3 body) to a Web ReadableStream
    const nodeStream = s3res.Body as unknown as Readable;
    const webStream = new ReadableStream({
      start(controller) {
        nodeStream.on("data", (chunk: Buffer) => controller.enqueue(chunk));
        nodeStream.on("end", () => controller.close());
        nodeStream.on("error", (err) => controller.error(err));
      },
      cancel() {
        nodeStream.destroy();
      },
    });

    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
    };
    if (contentLength != null) headers["Content-Length"] = String(contentLength);
    if (contentRange) headers["Content-Range"] = contentRange;

    return new NextResponse(webStream, {
      status: rangeHeader ? 206 : 200,
      headers,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[stream] S3 error:", msg);
    return NextResponse.json({ error: `S3 stream failed: ${msg}` }, { status: 500 });
  }
}
