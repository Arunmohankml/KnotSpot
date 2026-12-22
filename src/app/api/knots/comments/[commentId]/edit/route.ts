import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeKnotComment } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { KNOT_COMMENT_MAX_LENGTH } from "@/lib/knots-sanitize";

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
  if (comment.isDeleted) {
    return NextResponse.json({ success: false, error: "Cannot edit deleted comment" }, { status: 409 });
  }
  if (comment.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const content = String(body?.content || "").trim();
  if (!content || content.length > KNOT_COMMENT_MAX_LENGTH) {
    return NextResponse.json(
      { success: false, error: `Comment must be 1–${KNOT_COMMENT_MAX_LENGTH} characters.` },
      { status: 400 }
    );
  }

  await db
    .update(homeKnotComment)
    .set({ content, updatedAt: new Date() })
    .where(eq(homeKnotComment.id, commentId));

  return NextResponse.json({ success: true, data: { id: commentId, content } });
}
