import { NextRequest, NextResponse } from "next/server";
import { getSession, saveSession } from "@/lib/storage";
import { ReviewStatus } from "@/types";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession(id);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  return NextResponse.json(session);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession(id);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const body = await req.json();

  if (body?.action === "setFindingReview") {
    const findingId = body.findingId as string | undefined;
    const status = body.status as ReviewStatus | undefined;

    if (!findingId || !status || !["pending", "done", "needs_attention"].includes(status)) {
      return NextResponse.json({ error: "Invalid finding review payload" }, { status: 400 });
    }

    const nextReview = {
      ...(session.review ?? { findings: {} }),
      findings: {
        ...(session.review?.findings ?? {}),
        [findingId]:
          status === "pending"
            ? { status }
            : { status, reviewedAt: new Date().toISOString() },
      },
      completedAt: undefined as string | undefined,
    };

    const allReviewed = session.findings.every((finding) => {
      const current = nextReview.findings[finding.id];
      return current && current.status !== "pending";
    });

    if (allReviewed && session.review?.completedAt) {
      nextReview.completedAt = session.review.completedAt;
    }

    const updated = { ...session, review: nextReview };
    await saveSession(updated);
    return NextResponse.json(updated);
  }

  if (body?.action === "completeReview") {
    const allReviewed = session.findings.every((finding) => {
      const current = session.review?.findings?.[finding.id];
      return current && current.status !== "pending";
    });

    if (!allReviewed) {
      return NextResponse.json(
        { error: "All findings must be reviewed before completion" },
        { status: 409 }
      );
    }

    const updated = {
      ...session,
      review: {
        ...(session.review ?? { findings: {} }),
        completedAt: new Date().toISOString(),
      },
    };

    await saveSession(updated);
    return NextResponse.json(updated);
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
