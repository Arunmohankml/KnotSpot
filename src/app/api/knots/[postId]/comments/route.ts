import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeKnotComment, homeKnotPost } from "@/lib/db/schema";
import { and, eq, gte } from "drizzle-orm";
import { KNOT_COMMENT_MAX_LENGTH, compactAge, slugifyKnotTitle } from "@/lib/knots-sanitize";
import { triggerPusher } from "@/lib/pusher";
import { sendPushToUser } from "@/lib/firebase-admin";
import { clampConsecutiveNewlines } from "@/lib/knots-suggestion";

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
    return NextResponse.json({ success: false, error: "Knot not found" }, { status: 404 });
  }

  const body = await req.json();
  const content = clampConsecutiveNewlines(String(body?.content || ""), 4).trim();
  const parentId = body?.parent_id ? Number(body.parent_id) : null;

  if (!content || content.length > KNOT_COMMENT_MAX_LENGTH) {
    return NextResponse.json(
      { success: false, error: `Comment must be 1–${KNOT_COMMENT_MAX_LENGTH} characters.` },
      { status: 400 }
    );
  }

  // Cooldown: max 10 comments per 1 minute
  if (!user.isModerator) {
    const oneMinAgo = new Date(Date.now() - 60 * 1000);
    const recent = await db
      .select({ id: homeKnotComment.id })
      .from(homeKnotComment)
      .where(and(eq(homeKnotComment.userId, user.id), gte(homeKnotComment.createdAt, oneMinAgo)));
    if (recent.length >= 10) {
      return NextResponse.json(
        { success: false, error: "You are commenting too fast. Please wait a moment." },
        { status: 429 }
      );
    }
  }

  // Duplicate comment check within 30s
  const thirtySecAgo = new Date(Date.now() - 30 * 1000);
  const recentSame = await db
    .select({ content: homeKnotComment.content })
    .from(homeKnotComment)
    .where(
      and(
        eq(homeKnotComment.userId, user.id),
        eq(homeKnotComment.postId, postId),
        gte(homeKnotComment.createdAt, thirtySecAgo)
      )
    );
  if (recentSame.some((r) => r.content === content)) {
    return NextResponse.json({ success: false, error: "Duplicate comment detected." }, { status: 409 });
  }

  let parentComment: typeof homeKnotComment.$inferSelect | null = null;
  if (parentId) {
    const [pc] = await db
      .select()
      .from(homeKnotComment)
      .where(and(eq(homeKnotComment.id, parentId), eq(homeKnotComment.postId, postId)))
      .limit(1);
    if (!pc) {
      return NextResponse.json({ success: false, error: "Parent comment not found." }, { status: 400 });
    }
    parentComment = pc;
  }

  const now = new Date();
  const [inserted] = await db
    .insert(homeKnotComment)
    .values({
      postId,
      userId: user.id,
      parentId: parentComment?.id ?? null,
      content,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const actorName = user.profile?.displayName || user.username;
  const targetUserId = parentComment ? parentComment.userId : post.userId;
  if (targetUserId && targetUserId !== user.id) {
    const url = `/knots/${post.id}/${slugifyKnotTitle(post.title)}`;
    const title = parentComment
      ? `${actorName} replied to your comment`
      : `${actorName} commented on your Knot`;
    const snippet = content.slice(0, 90);
    await Promise.all([
      triggerPusher(`chat_${targetUserId}`, "knot_activity", {
        title,
        body: snippet,
        url,
        kind: parentComment ? "reply" : "comment",
        post_id: post.id,
        comment_id: inserted.id,
        actor_id: user.id,
        actor_name: actorName,
      }),
      sendPushToUser(targetUserId, title, snippet, url),
    ]);
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        id: inserted.id,
        post_id: inserted.postId,
        parent_id: inserted.parentId,
        content: inserted.content,
        is_deleted: false,
        is_edited: false,
        created_at: inserted.createdAt.toISOString(),
        compact_age: compactAge(inserted.createdAt),
        author_id: user.id,
        author_name: actorName,
        author_pic: getProfilePicThumbUrl(user.profile?.profilePic, actorName),
        like_count: 0,
        is_liked: false,
        can_edit: true,
        can_force_delete: user.isModerator,
        reply_count: 0,
        replies: [],
      },
    },
    { status: 201 }
  );
}
