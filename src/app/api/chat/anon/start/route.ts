import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeAnonConversation,
  homeBlockedUser,
  homeConfession,
  homeConfessionComment,
} from "@/lib/db/schema";
import { ensureAnonChatTables } from "@/lib/anon-chat";
import { and, eq, or } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  await ensureAnonChatTables();

  const body = await req.json().catch(() => ({}));
  const confessionId = body?.confession_id ? Number(body.confession_id) : 0;
  const commentId = body?.comment_id ? Number(body.comment_id) : 0;

  let targetUserId: number | null = null;
  let sourceType = "confession";
  let sourceId = confessionId || commentId;

  if (commentId) {
    const [comment] = await db
      .select({ userId: homeConfessionComment.userId })
      .from(homeConfessionComment)
      .where(eq(homeConfessionComment.id, commentId))
      .limit(1);
    if (!comment) {
      return NextResponse.json({ success: false, error: "Reply not found" }, { status: 404 });
    }
    targetUserId = comment.userId;
    sourceType = "comment";
    sourceId = commentId;
  } else if (confessionId) {
    const [conf] = await db
      .select({ userId: homeConfession.userId })
      .from(homeConfession)
      .where(eq(homeConfession.id, confessionId))
      .limit(1);
    if (!conf) {
      return NextResponse.json({ success: false, error: "Confession not found" }, { status: 404 });
    }
    targetUserId = conf.userId;
    sourceType = "confession";
    sourceId = confessionId;
  } else {
    return NextResponse.json({ success: false, error: "Missing target" }, { status: 400 });
  }

  if (!targetUserId) {
    return NextResponse.json(
      {
        success: false,
        no_account: true,
        error: "This person posted without an account, so you can't message them.",
      },
      { status: 400 }
    );
  }

  if (targetUserId === user.id) {
    return NextResponse.json(
      { success: false, error: "You cannot message yourself." },
      { status: 400 }
    );
  }

  const [blocked] = await db
    .select({ id: homeBlockedUser.id })
    .from(homeBlockedUser)
    .where(
      or(
        and(eq(homeBlockedUser.blockerId, user.id), eq(homeBlockedUser.blockedId, targetUserId)),
        and(eq(homeBlockedUser.blockerId, targetUserId), eq(homeBlockedUser.blockedId, user.id))
      )
    )
    .limit(1);

  if (blocked) {
    return NextResponse.json(
      { success: false, error: "Cannot start chat with this user." },
      { status: 403 }
    );
  }

  const [u1, u2] =
    user.id < targetUserId ? [user.id, targetUserId] : [targetUserId, user.id];

  let [conv] = await db
    .select()
    .from(homeAnonConversation)
    .where(and(eq(homeAnonConversation.user1Id, u1), eq(homeAnonConversation.user2Id, u2)))
    .limit(1);

  if (!conv) {
    const [inserted] = await db
      .insert(homeAnonConversation)
      .values({
        user1Id: u1,
        user2Id: u2,
        sourceType,
        sourceId,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    conv = inserted;
  }

  return NextResponse.json({
    success: true,
    anon_conv_id: conv.id,
    chat_url: `/chat/anon-${conv.id}`,
  });
}
