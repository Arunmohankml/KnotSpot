import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeKnotComment } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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
  if (comment.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  let force = false;
  try {
    const body = await req.json();
    force = Boolean(body?.force);
  } catch {
    // optional body
  }

  if (force) {
    if (!user.isModerator) {
      return NextResponse.json({ success: false, error: "Moderator access required" }, { status: 403 });
    }
    await db.delete(homeKnotComment).where(eq(homeKnotComment.id, commentId));
    return NextResponse.json({
      success: true,
      data: { deleted: true, soft_deleted: false, hard_deleted: true },
    });
  }

  const replies = await db
    .select({ id: homeKnotComment.id })
    .from(homeKnotComment)
    .where(eq(homeKnotComment.parentId, commentId))
    .limit(1);

  if (replies.length > 0) {
    await db
      .update(homeKnotComment)
      .set({ content: "", isDeleted: true, updatedAt: new Date() })
      .where(eq(homeKnotComment.id, commentId));
    return NextResponse.json({
      success: true,
      data: { deleted: true, soft_deleted: true },
    });
  }

  await db.delete(homeKnotComment).where(eq(homeKnotComment.id, commentId));
  return NextResponse.json({
    success: true,
    data: { deleted: true, soft_deleted: false, hard_deleted: true },
  });
}
