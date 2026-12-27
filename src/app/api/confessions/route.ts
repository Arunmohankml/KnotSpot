import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  getOrCreateAnonSessionKey,
  getProfilePicUrl,
  updateSessionPayload,
} from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeConfession,
  homeConfessionComment,
  homeConfessionLike,
  homeProfile,
} from "@/lib/db/schema";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { formatCampusDisplay, getCampusNamesByOrg } from "@/lib/campus-config";
import { tickAutomatedConfessions } from "@/lib/auto-confessions";

export async function GET(req: NextRequest) {
  void tickAutomatedConfessions();
  const [user, anonKey] = await Promise.all([
    getCurrentUser(),
    getOrCreateAnonSessionKey(),
  ]);

  const params = req.nextUrl.searchParams;
  const sort = params.get("sort") === "top" ? "top" : "latest";
  const page = Math.max(1, Number(params.get("page") || 1));
  const perPage = 20;

  let college = params.get("college") ?? "";
  if (params.has("college") && user) {
    if (college !== (user.session.confessionsFilter ?? "")) {
      await updateSessionPayload({ confessionsFilter: college });
    }
  } else if (!params.has("college") && user?.session.confessionsFilter) {
    college = user.session.confessionsFilter;
  }

  const conditions = [eq(homeConfession.moderationStatus, "approved")];
  if (college) {
    const names = getCampusNamesByOrg(college);
    if (names.length > 0) {
      conditions.push(inArray(homeConfession.campus, names));
    }
  }

  const [countResult, rows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(homeConfession)
      .where(and(...conditions)),
    db
      .select()
      .from(homeConfession)
      .where(and(...conditions))
      .orderBy(
        sort === "top"
          ? desc(homeConfession.likesCount)
          : desc(homeConfession.createdAt),
        desc(homeConfession.createdAt)
      )
      .limit(perPage)
      .offset((page - 1) * perPage),
  ]);
  const total = countResult[0]?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const ids = rows.map((r) => r.id);
  const authorIds = Array.from(
    new Set(rows.map((r) => r.userId).filter((id): id is number => Boolean(id)))
  );

  const [users, profiles, commentCounts, likedRows, reactionCounts] = await Promise.all([
    authorIds.length
      ? db
          .select({ id: authUser.id, email: authUser.email })
          .from(authUser)
          .where(inArray(authUser.id, authorIds))
      : [],
    authorIds.length
      ? db
          .select({
            userId: homeProfile.userId,
            name: homeProfile.name,
            profilePic: homeProfile.profilePic,
          })
          .from(homeProfile)
          .where(inArray(homeProfile.userId, authorIds))
      : [],
    ids.length
      ? db
          .select({
            confessionId: homeConfessionComment.confessionId,
            count: sql<number>`count(*)::int`,
          })
          .from(homeConfessionComment)
          .where(inArray(homeConfessionComment.confessionId, ids))
          .groupBy(homeConfessionComment.confessionId)
      : [],
    ids.length
      ? db
          .select({
            confessionId: homeConfessionLike.confessionId,
            reaction: homeConfessionLike.reaction,
          })
          .from(homeConfessionLike)
          .where(
            and(
              inArray(homeConfessionLike.confessionId, ids),
              eq(homeConfessionLike.sessionKey, anonKey)
            )
          )
      : [],
    ids.length
      ? db
          .select({
            confessionId: homeConfessionLike.confessionId,
            reaction: homeConfessionLike.reaction,
            count: sql<number>`count(*)::int`,
          })
          .from(homeConfessionLike)
          .where(inArray(homeConfessionLike.confessionId, ids))
          .groupBy(homeConfessionLike.confessionId, homeConfessionLike.reaction)
      : [],
  ]);

  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));
  const cCountMap = new Map(commentCounts.map((c) => [c.confessionId, c.count]));
  const userReactionMap = new Map(likedRows.map((l) => [l.confessionId, l.reaction]));
  const reactionsMap = new Map<number, { heart: number; skull: number; eyes: number; cry: number }>();
  for (const row of reactionCounts) {
    const cur = reactionsMap.get(row.confessionId) || { heart: 0, skull: 0, eyes: 0, cry: 0 };
    if (row.reaction in cur) {
      cur[row.reaction as keyof typeof cur] = row.count;
    }
    reactionsMap.set(row.confessionId, cur);
  }

  return NextResponse.json({
    success: true,
    sort,
    college,
    page,
    total_pages: totalPages,
    has_next: page < totalPages,
    has_prev: page > 1,
    confessions: rows.map((c) => {
      const p = c.userId ? pMap.get(c.userId) : null;
      const u = c.userId ? uMap.get(c.userId) : null;
      const displayName = c.isAnonymous
        ? "Anonymous"
        : p?.name || u?.email?.split("@")[0] || "Unknown";
      const displayPic = c.isAnonymous
        ? "https://ui-avatars.com/api/?name=A&background=2b2e29&color=c5eb52&size=128"
        : getProfilePicUrl(p?.profilePic, displayName);
      const reactions = reactionsMap.get(c.id) || { heart: 0, skull: 0, eyes: 0, cry: 0 };
      const sum = reactions.heart + reactions.skull + reactions.eyes + reactions.cry;
      if (c.likesCount > sum) reactions.heart += c.likesCount - sum;
      const userReaction = userReactionMap.get(c.id) || null;
      return {
        id: c.id,
        content: c.content,
        image: c.image,
        campus: c.campus,
        campus_display: formatCampusDisplay(c.campus),
        is_anonymous: c.isAnonymous,
        display_name: displayName,
        display_pic: displayPic,
        likes_count: c.likesCount,
        comments_count: cCountMap.get(c.id) || 0,
        is_liked: Boolean(userReaction),
        user_reaction: userReaction,
        reactions,
        created_at: c.createdAt.toISOString(),
        author_email: user?.isAdmin && u ? u.email : undefined,
        is_bot: user?.isAdmin ? Boolean(c.isBot) : undefined,
        is_owner: Boolean(user && c.userId === user.id),
        has_account: Boolean(c.userId),
        can_edit: Boolean(user && (c.userId === user.id || user.isModerator)),
      };
    }),
  });
}
