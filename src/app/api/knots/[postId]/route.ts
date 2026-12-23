import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeKnotComment,
  homeKnotCommentLike,
  homeKnotPost,
  homeKnotVote,
  homeProfile,
} from "@/lib/db/schema";
import { asc, eq, inArray } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";
import {
  KNOT_MAX_IMAGES,
  KNOT_MAX_PLAIN_LENGTH,
  KNOT_MAX_RAW_LENGTH,
  compactAge,
  sanitizeKnotHtml,
  slugifyKnotTitle,
} from "@/lib/knots-sanitize";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  const user = await getCurrentUser();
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

  const [votes, allComments] = await Promise.all([
    db.select().from(homeKnotVote).where(eq(homeKnotVote.postId, post.id)),
    db
      .select()
      .from(homeKnotComment)
      .where(eq(homeKnotComment.postId, post.id))
      .orderBy(asc(homeKnotComment.createdAt)),
  ]);

  const userIds = Array.from(
    new Set([post.userId, ...allComments.map((c) => c.userId)])
  );
  const commentIds = allComments.map((c) => c.id);

  const [users, profiles, commentLikes] = await Promise.all([
    db.select().from(authUser).where(inArray(authUser.id, userIds)),
    db.select().from(homeProfile).where(inArray(homeProfile.userId, userIds)),
    commentIds.length
      ? db
          .select()
          .from(homeKnotCommentLike)
          .where(inArray(homeKnotCommentLike.commentId, commentIds))
      : [],
  ]);

  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  const likeCountMap = new Map<number, number>();
  const likedCommentSet = new Set<number>();
  for (const l of commentLikes) {
    likeCountMap.set(l.commentId, (likeCountMap.get(l.commentId) || 0) + 1);
    if (user && l.userId === user.id) likedCommentSet.add(l.commentId);
  }

  const serializeComment = (c: typeof homeKnotComment.$inferSelect) => {
    const cu = uMap.get(c.userId);
    const cp = pMap.get(c.userId);
    const name = getDisplayName(cp?.name, cu?.email);
    return {
      id: c.id,
      post_id: c.postId,
      parent_id: c.parentId,
      content: c.isDeleted ? "" : c.content,
      is_deleted: c.isDeleted,
      is_edited: c.updatedAt.getTime() > c.createdAt.getTime() + 2000,
      created_at: c.createdAt.toISOString(),
      compact_age: compactAge(c.createdAt),
      author_id: c.userId,
      author_name: name,
      author_pic: getProfilePicThumbUrl(cp?.profilePic, name),
      like_count: likeCountMap.get(c.id) || 0,
      is_liked: likedCommentSet.has(c.id),
      can_edit: Boolean(user && (c.userId === user.id || user.isModerator)),
      can_force_delete: Boolean(user?.isModerator),
    };
  };

  // Paginate top-level comments (20 per page)
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1));
  const perPage = 20;
  const topLevel = allComments.filter((c) => c.parentId === null);
  const totalTop = topLevel.length;
  const totalPages = Math.max(1, Math.ceil(totalTop / perPage));
  const pagedTop = topLevel.slice((page - 1) * perPage, page * perPage);

  // Build reply lookup
  const childrenMap = new Map<number, typeof allComments>();
  for (const c of allComments) {
    if (c.parentId !== null) {
      const arr = childrenMap.get(c.parentId) || [];
      arr.push(c);
      childrenMap.set(c.parentId, arr);
    }
  }

  const buildNode = (c: typeof homeKnotComment.$inferSelect, depth: number): Record<string, unknown> => {
    const directReplies = childrenMap.get(c.id) || [];
    return {
      ...serializeComment(c),
      depth,
      reply_count: directReplies.length,
      replies:
        depth < 3 ? directReplies.map((r) => buildNode(r, depth + 1)) : [],
    };
  };

  const postAuthor = uMap.get(post.userId);
  const postProf = pMap.get(post.userId);
  const displayName = post.isAnonymous
    ? "Anonymous"
    : getDisplayName(postProf?.name, postAuthor?.email);
  const displayPic = post.isAnonymous
    ? "https://ui-avatars.com/api/?name=K&background=2b2e29&color=c5eb52&size=128"
    : getProfilePicThumbUrl(postProf?.profilePic, displayName);

  return NextResponse.json({
    success: true,
    post: {
      id: post.id,
      slug: slugifyKnotTitle(post.title),
      title: post.title,
      content: post.content,
      link: post.link,
      category: post.category,
      college: post.college,
      campus: post.campus,
      campus_display: formatCampusDisplay(post.campus),
      is_anonymous: post.isAnonymous,
      is_edited: post.updatedAt.getTime() > post.createdAt.getTime() + 2000,
      created_at: post.createdAt.toISOString(),
      compact_age: compactAge(post.createdAt),
      author_id: post.isAnonymous ? null : post.userId,
      author_email: user?.isModerator ? postAuthor?.email || "" : undefined,
      display_name: displayName,
      display_pic: displayPic,
      upvote_count: votes.length,
      comment_count: allComments.filter((c) => !c.isDeleted).length,
      is_voted: Boolean(user && votes.some((v) => v.userId === user.id)),
      solved_comment_id: post.solvedCommentId ?? null,
      is_owner: Boolean(user && post.userId === user.id),
      can_edit: Boolean(user && (post.userId === user.id || user.isModerator)),
    },
    comments: pagedTop.map((c) => buildNode(c, 0)),
    page,
    total_pages: totalPages,
    has_next: page < totalPages,
    has_prev: page > 1,
  });
}

export async function PATCH(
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
  if (post.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const title = String(body?.title ?? post.title).trim();
  const rawContent = String(body?.content_html ?? body?.content ?? post.content);
  const link = String(body?.link ?? post.link).trim().slice(0, 1000);
  const category = String(body?.category ?? post.category).trim();
  const college = String(body?.college ?? post.college).trim().slice(0, 80);
  const campus = String(body?.campus ?? post.campus).trim().slice(0, 100);
  const isAnonymous =
    body?.is_anonymous !== undefined ? Boolean(body.is_anonymous) : post.isAnonymous;

  if (!title || title.length > 180) {
    return NextResponse.json({ success: false, error: "Invalid title" }, { status: 400 });
  }
  if (rawContent.length > KNOT_MAX_RAW_LENGTH) {
    return NextResponse.json({ success: false, error: "Content too large" }, { status: 400 });
  }

  const { html, plainText, imageCount } = sanitizeKnotHtml(rawContent);
  if (!plainText && imageCount === 0) {
    return NextResponse.json({ success: false, error: "Content cannot be empty" }, { status: 400 });
  }
  if (plainText.length > KNOT_MAX_PLAIN_LENGTH || imageCount > KNOT_MAX_IMAGES) {
    return NextResponse.json({ success: false, error: "Content limits exceeded" }, { status: 400 });
  }

  await db
    .update(homeKnotPost)
    .set({
      title,
      content: html,
      link,
      category,
      college,
      campus,
      isAnonymous,
      updatedAt: new Date(),
    })
    .where(eq(homeKnotPost.id, post.id));

  return NextResponse.json({
    success: true,
    data: { id: post.id, url: `/knots/${post.id}/${slugifyKnotTitle(title)}` },
  });
}

export async function DELETE(
  _req: NextRequest,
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
  if (post.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await db.delete(homeKnotPost).where(eq(homeKnotPost.id, post.id));
  return NextResponse.json({ success: true, data: { deleted: true } });
}
