import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeKnotComment,
  homeKnotCommentLike,
  homeProfile,
} from "@/lib/db/schema";
import { asc, eq, inArray } from "drizzle-orm";
import { compactAge } from "@/lib/knots-sanitize";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ commentId: string }> }
) {
  const user = await getCurrentUser();
  const { commentId: rawId } = await context.params;
  const commentId = Number(rawId);

  const [rootComment] = await db
    .select()
    .from(homeKnotComment)
    .where(eq(homeKnotComment.id, commentId))
    .limit(1);

  if (!rootComment) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  const replies = await db
    .select()
    .from(homeKnotComment)
    .where(eq(homeKnotComment.parentId, commentId))
    .orderBy(asc(homeKnotComment.createdAt))
    .limit(50);

  const userIds = Array.from(new Set(replies.map((r) => r.userId)));
  const rIds = replies.map((r) => r.id);

  const [users, profiles, likes, childReplies] = await Promise.all([
    userIds.length ? db.select().from(authUser).where(inArray(authUser.id, userIds)) : [],
    userIds.length ? db.select().from(homeProfile).where(inArray(homeProfile.userId, userIds)) : [],
    rIds.length
      ? db.select().from(homeKnotCommentLike).where(inArray(homeKnotCommentLike.commentId, rIds))
      : [],
    rIds.length
      ? db
          .select({ parentId: homeKnotComment.parentId })
          .from(homeKnotComment)
          .where(inArray(homeKnotComment.parentId, rIds))
      : [],
  ]);

  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));
  const likeCountMap = new Map<number, number>();
  const likedSet = new Set<number>();
  for (const l of likes) {
    likeCountMap.set(l.commentId, (likeCountMap.get(l.commentId) || 0) + 1);
    if (user && l.userId === user.id) likedSet.add(l.commentId);
  }
  const childCountMap = new Map<number, number>();
  for (const ch of childReplies) {
    if (ch.parentId) childCountMap.set(ch.parentId, (childCountMap.get(ch.parentId) || 0) + 1);
  }

  const rootUser = await db
    .select()
    .from(authUser)
    .where(eq(authUser.id, rootComment.userId))
    .limit(1);
  const rootProf = await db
    .select()
    .from(homeProfile)
    .where(eq(homeProfile.userId, rootComment.userId))
    .limit(1);
  const rootAuthorName = getDisplayName(rootProf[0]?.name, rootUser[0]?.email);

  return NextResponse.json({
    success: true,
    root: {
      id: rootComment.id,
      post_id: rootComment.postId,
      content: rootComment.isDeleted ? "" : rootComment.content,
      is_deleted: rootComment.isDeleted,
      created_at: rootComment.createdAt.toISOString(),
      compact_age: compactAge(rootComment.createdAt),
      author_id: rootComment.userId,
      author_name: rootAuthorName,
      author_pic: getProfilePicThumbUrl(rootProf[0]?.profilePic, rootAuthorName),
    },
    data: replies.map((r) => {
      const cu = uMap.get(r.userId);
      const cp = pMap.get(r.userId);
      const name = getDisplayName(cp?.name, cu?.email);
      return {
        id: r.id,
        post_id: r.postId,
        parent_id: r.parentId,
        content: r.isDeleted ? "" : r.content,
        is_deleted: r.isDeleted,
        is_edited: r.updatedAt.getTime() > r.createdAt.getTime() + 2000,
        created_at: r.createdAt.toISOString(),
        compact_age: compactAge(r.createdAt),
        author_id: r.userId,
        author_name: name,
        author_pic: getProfilePicThumbUrl(cp?.profilePic, name),
        like_count: likeCountMap.get(r.id) || 0,
        is_liked: likedSet.has(r.id),
        can_edit: Boolean(user && (r.userId === user.id || user.isModerator)),
        can_force_delete: Boolean(user?.isModerator),
        reply_count: childCountMap.get(r.id) || 0,
      };
    }),
  });
}
