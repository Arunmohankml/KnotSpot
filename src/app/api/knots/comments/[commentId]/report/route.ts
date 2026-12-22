import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeKnotComment, homeKnotReport } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

const VALID_REASONS = new Set(["spam", "harassment", "unsafe", "misinformation", "other"]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ commentId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { commentId: rawId } = await context.params;
  const commentId = Number(rawId);

  const [comment] = await db
    .select()
    .from(homeKnotComment)
    .where(eq(homeKnotComment.id, commentId))
    .limit(1);

  if (!comment) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  if (comment.userId === user.id) {
    return NextResponse.json({ success: false, error: "Cannot report your own comment." }, { status: 400 });
  }

  const existing = await db
    .select({ id: homeKnotReport.id })
    .from(homeKnotReport)
    .where(
      and(eq(homeKnotReport.reporterId, user.id), eq(homeKnotReport.commentId, commentId))
    )
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json({ success: false, error: "Already reported." }, { status: 409 });
  }

  const body = await req.json();
  const reason = VALID_REASONS.has(body?.reason) ? body.reason : "other";
  const details = String(body?.details || "").trim().slice(0, 500);

  await db.insert(homeKnotReport).values({
    reporterId: user.id,
    postId: null,
    commentId,
    reason,
    details,
    createdAt: new Date(),
  });

  return NextResponse.json({ success: true, data: { reported: true } }, { status: 201 });
}
