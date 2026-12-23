import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeKnotComment, homeKnotPost } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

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
  if (!postId) {
    return NextResponse.json({ success: false, error: "Invalid Knot ID" }, { status: 400 });
  }

  const [post] = await db
    .select()
    .from(homeKnotPost)
    .where(eq(homeKnotPost.id, postId))
    .limit(1);

  if (!post) {
    return NextResponse.json({ success: false, error: "Knot not found" }, { status: 404 });
  }

  if (post.userId !== user.id && !user.isAdmin) {
    return NextResponse.json(
      { success: false, error: "Only the thread author can mark Best Answer." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const rawCommentId = body?.comment_id;
  const commentId = rawCommentId ? Number(rawCommentId) : null;

  if (commentId) {
    const [comment] = await db
      .select({ id: homeKnotComment.id })
      .from(homeKnotComment)
      .where(
        and(
          eq(homeKnotComment.id, commentId),
          eq(homeKnotComment.postId, postId),
          eq(homeKnotComment.isDeleted, false)
        )
      )
      .limit(1);
    if (!comment) {
      return NextResponse.json({ success: false, error: "Comment not found" }, { status: 404 });
    }
  }

  const nextSolvedId = post.solvedCommentId === commentId ? null : commentId;

  await db
    .update(homeKnotPost)
    .set({ solvedCommentId: nextSolvedId })
    .where(eq(homeKnotPost.id, postId));

  return NextResponse.json({
    success: true,
    solved_comment_id: nextSolvedId,
  });
}
