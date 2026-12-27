import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  getOrCreateAnonSessionKey,
  getProfilePicUrl,
} from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeConfession,
  homeConfessionComment,
  homeConfessionLike,
  homeProfile,
} from "@/lib/db/schema";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  const anonKey = await getOrCreateAnonSessionKey();
  const { id } = await context.params;
  const confessionId = Number(id);

  const [confession] = await db
    .select()
    .from(homeConfession)
    .where(eq(homeConfession.id, confessionId))
    .limit(1);

  if (!confession) {
    return NextResponse.json({ success: false, error: "Confession not found" }, { status: 404 });
  }
  if (
    confession.moderationStatus !== "approved" &&
    !user?.isModerator &&
    confession.userId !== user?.id
  ) {
    return NextResponse.json({ success: false, error: "Not available" }, { status: 404 });
  }

  const [comments, likedRows] = await Promise.all([
    db
      .select()
      .from(homeConfessionComment)
      .where(eq(homeConfessionComment.confessionId, confessionId))
      .orderBy(asc(homeConfessionComment.createdAt)),
    db
      .select({ id: homeConfessionLike.id, reaction: homeConfessionLike.reaction })
      .from(homeConfessionLike)
      .where(
        and(
          eq(homeConfessionLike.confessionId, confessionId),
          eq(homeConfessionLike.sessionKey, anonKey)
        )
      )
      .limit(1),
  ]);

  const userIds = Array.from(
    new Set(
      [confession.userId, ...comments.map((c) => c.userId)].filter(
        (x): x is number => Boolean(x)
      )
    )
  );
  const [users, profiles, reactionCounts] = await Promise.all([
    userIds.length ? db.select().from(authUser).where(inArray(authUser.id, userIds)) : [],
    userIds.length ? db.select().from(homeProfile).where(inArray(homeProfile.userId, userIds)) : [],
    db
      .select({
        reaction: homeConfessionLike.reaction,
        count: sql<number>`count(*)::int`,
      })
      .from(homeConfessionLike)
      .where(eq(homeConfessionLike.confessionId, confessionId))
      .groupBy(homeConfessionLike.reaction),
  ]);

  const reactions = { heart: 0, skull: 0, eyes: 0, cry: 0 };
  let sum = 0;
  for (const row of reactionCounts) {
    if (row.reaction in reactions) {
      reactions[row.reaction as keyof typeof reactions] = row.count;
      sum += row.count;
    }
  }
  if (confession.likesCount > sum) reactions.heart += confession.likesCount - sum;

  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  const cProf = confession.userId ? pMap.get(confession.userId) : null;
  const cUser = confession.userId ? uMap.get(confession.userId) : null;
  const displayName = confession.isAnonymous
    ? "Anonymous"
    : cProf?.name || cUser?.email?.split("@")[0] || "Unknown";
  const displayPic = confession.isAnonymous
    ? "https://ui-avatars.com/api/?name=A&background=2b2e29&color=c5eb52&size=128"
    : getProfilePicUrl(cProf?.profilePic, displayName);

  return NextResponse.json({
    success: true,
    confession: {
      id: confession.id,
      content: confession.content,
      image: confession.image,
      campus: confession.campus,
      campus_display: formatCampusDisplay(confession.campus),
      is_anonymous: confession.isAnonymous,
      display_name: displayName,
      display_pic: displayPic,
      likes_count: confession.likesCount,
      is_liked: likedRows.length > 0,
      user_reaction: likedRows[0]?.reaction || null,
      reactions,
      moderation_status: confession.moderationStatus,
      created_at: confession.createdAt.toISOString(),
      author_email: user?.isAdmin && cUser ? cUser.email : undefined,
      is_bot: user?.isAdmin ? Boolean(confession.isBot) : undefined,
      is_owner: Boolean(user && confession.userId === user.id),
      has_account: Boolean(confession.userId),
      can_delete: Boolean(user && (confession.userId === user.id || user.isModerator)),
      can_story: Boolean(user && (confession.userId === user.id || user.isModerator)),
    },
    comments: comments.map((cm) => {
      const p = cm.userId ? pMap.get(cm.userId) : null;
      const u = cm.userId ? uMap.get(cm.userId) : null;
      const name = cm.isAnonymous
        ? "Anonymous"
        : p?.name || u?.email?.split("@")[0] || "Unknown";
      const pic = cm.isAnonymous
        ? "https://ui-avatars.com/api/?name=A&background=2b2e29&color=c5eb52&size=128"
        : getProfilePicUrl(p?.profilePic, name);
      return {
        id: cm.id,
        content: cm.content,
        is_anonymous: cm.isAnonymous,
        display_name: name,
        display_pic: pic,
        created_at: cm.createdAt.toISOString(),
        has_account: Boolean(cm.userId),
        is_self: Boolean(user && cm.userId === user.id),
        can_delete: Boolean(user?.isModerator),
      };
    }),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { id } = await context.params;
  const confessionId = Number(id);
  const [confession] = await db
    .select()
    .from(homeConfession)
    .where(eq(homeConfession.id, confessionId))
    .limit(1);

  if (!confession) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  if (confession.userId !== user.id) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const content = String(body?.content || "").trim();
  if (!content) {
    return NextResponse.json({ success: false, error: "Content cannot be empty" }, { status: 400 });
  }

  await db
    .update(homeConfession)
    .set({ content })
    .where(eq(homeConfession.id, confessionId));

  return NextResponse.json({ success: true });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { id } = await context.params;
  const confessionId = Number(id);
  const [confession] = await db
    .select()
    .from(homeConfession)
    .where(eq(homeConfession.id, confessionId))
    .limit(1);

  if (!confession) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  if (confession.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await db.delete(homeConfession).where(eq(homeConfession.id, confessionId));
  return NextResponse.json({ success: true });
}
