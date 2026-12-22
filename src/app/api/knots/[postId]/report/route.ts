import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeKnotPost, homeKnotReport } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

const VALID_REASONS = new Set(["spam", "harassment", "unsafe", "misinformation", "other"]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { postId: rawId } = await context.params;
  const postId = Number(rawId);

  const [post] = await db
    .select()
    .from(homeKnotPost)
    .where(eq(homeKnotPost.id, postId))
    .limit(1);
  if (!post) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  if (post.userId === user.id) {
    return NextResponse.json({ success: false, error: "Cannot report your own Knot." }, { status: 400 });
  }

  const existing = await db
    .select({ id: homeKnotReport.id })
    .from(homeKnotReport)
    .where(and(eq(homeKnotReport.reporterId, user.id), eq(homeKnotReport.postId, postId)))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json({ success: false, error: "Already reported." }, { status: 409 });
  }

  const body = await req.json();
  const reason = VALID_REASONS.has(body?.reason) ? body.reason : "other";
  const details = String(body?.details || "").trim().slice(0, 500);

  await db.insert(homeKnotReport).values({
    reporterId: user.id,
    postId,
    commentId: null,
    reason,
    details,
    createdAt: new Date(),
  });

  return NextResponse.json({ success: true, data: { reported: true } }, { status: 201 });
}
