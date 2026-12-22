import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeKnotComment, homeKnotCommentLike } from "@/lib/db/schema";
import { and, eq, sql } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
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

  if (!comment || comment.isDeleted) {
    return NextResponse.json({ success: false, error: "Comment unavailable" }, { status: 404 });
  }

  const [existing] = await db
    .select()
    .from(homeKnotCommentLike)
    .where(
      and(
        eq(homeKnotCommentLike.commentId, commentId),
        eq(homeKnotCommentLike.userId, user.id)
      )
    )
    .limit(1);

  let active = false;
  if (existing) {
    await db.delete(homeKnotCommentLike).where(eq(homeKnotCommentLike.id, existing.id));
  } else {
    await db.insert(homeKnotCommentLike).values({
      commentId,
      userId: user.id,
      createdAt: new Date(),
    });
    active = true;
  }

  const [cntRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(homeKnotCommentLike)
    .where(eq(homeKnotCommentLike.commentId, commentId));

  return NextResponse.json({
    success: true,
    data: { active, count: cntRow?.count ?? 0 },
  });
}
