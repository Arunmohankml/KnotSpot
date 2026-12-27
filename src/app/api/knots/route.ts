import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db, pool } from "@/lib/db";
import {
  authUser,
  homeKnotPost,
  homeKnotPreference,
  homeKnotVote,
  homeProfile,
} from "@/lib/db/schema";
import { and, eq, gte, inArray } from "drizzle-orm";
import {
  formatCampusDisplay,
  getCampusByAlias,
  getOrgGroups,
} from "@/lib/campus-config";
import {
  KNOT_MAX_IMAGES,
  KNOT_MAX_PLAIN_LENGTH,
  KNOT_MAX_RAW_LENGTH,
  compactAge,
  sanitizeKnotHtml,
  slugifyKnotTitle,
} from "@/lib/knots-sanitize";

const VALID_SORTS = new Set(["newest", "hot", "top", "oldest"]);
const VALID_CATEGORIES = new Set([
  "doubts",
  "hostel_mess",
  "placements",
  "rants",
  "lost_found",
  "question",
  "advice",
  "information",
  "discussion",
  "resources",
  "other",
  "",
]);

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const params = req.nextUrl.searchParams;
  const q = (params.get("q") || "").trim().slice(0, 120);
  const category = (params.get("category") || "").trim();
  const page = Math.max(1, Number(params.get("page") || 1));
  const perPage = 12;
  const hasFiltersParam = params.get("filters") === "1";

  let sort = params.get("sort") || "";
  let colleges = params.getAll("colleges").flatMap((c) => c.split(",")).map((s) => s.trim()).filter(Boolean);
  let campuses = params.getAll("campuses").flatMap((c) => c.split(",")).map((s) => s.trim()).filter(Boolean);

  const validOrgs = new Set(Object.keys(getOrgGroups()));
  colleges = colleges.filter((c) => validOrgs.has(c));

  if (user && (!sort || hasFiltersParam || sort !== "newest")) {
    const [pref] = await db
      .select()
      .from(homeKnotPreference)
      .where(eq(homeKnotPreference.userId, user.id))
      .limit(1);

    if (!sort && !hasFiltersParam && pref) {
      sort = VALID_SORTS.has(pref.sort) ? pref.sort : "newest";
      colleges = Array.isArray(pref.colleges) ? pref.colleges : [];
      campuses = Array.isArray(pref.campuses) ? pref.campuses : [];
    } else if (sort || hasFiltersParam) {
      const nextSort = VALID_SORTS.has(sort) ? sort : "newest";
      sort = nextSort;
      if (pref) {
        void db
          .update(homeKnotPreference)
          .set({ sort: nextSort, colleges, campuses, updatedAt: new Date() })
          .where(eq(homeKnotPreference.id, pref.id));
      } else {
        void db.insert(homeKnotPreference).values({
          userId: user.id,
          sort: nextSort,
          colleges,
          campuses,
          updatedAt: new Date(),
        });
      }
    }
  }
  if (!VALID_SORTS.has(sort)) sort = "newest";

  // Build SQL query with vote/comment counts & hot recency scoring
  const whereParts: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (q) {
    whereParts.push(`(p.title ILIKE $${idx} OR p.content ILIKE $${idx})`);
    values.push(`%${q}%`);
    idx++;
  }
  if (category && VALID_CATEGORIES.has(category)) {
    whereParts.push(`p.category = $${idx}`);
    values.push(category);
    idx++;
  }
  if (colleges.length > 0) {
    whereParts.push(`p.college = ANY($${idx}::text[])`);
    values.push(colleges);
    idx++;
  }
  if (campuses.length > 0) {
    const expandedNames: string[] = [];
    for (const code of campuses) {
      expandedNames.push(code);
      const entry = getCampusByAlias(code);
      if (entry) expandedNames.push(entry.name);
    }
    whereParts.push(`p.campus = ANY($${idx}::text[])`);
    values.push(expandedNames);
    idx++;
  }

  const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(" AND ")}` : "";

  let orderSql = "p.created_at DESC";
  if (sort === "oldest") orderSql = "p.created_at ASC";
  else if (sort === "top") orderSql = "upvote_count DESC, comment_count DESC, p.created_at DESC";
  else if (sort === "hot") {
    orderSql = `
      (CASE
        WHEN p.created_at >= NOW() - INTERVAL '1 day' THEN 60
        WHEN p.created_at >= NOW() - INTERVAL '7 days' THEN 25
        WHEN p.created_at >= NOW() - INTERVAL '30 days' THEN 8
        ELSE 0
      END) DESC,
      recent_vote_count DESC,
      recent_comment_count DESC,
      upvote_count DESC,
      comment_count DESC,
      p.created_at DESC
    `;
  }

  const offset = (page - 1) * perPage;
  const isHot = sort === "hot";
  const needsFullAgg = sort === "hot" || sort === "top";
  const listSql = needsFullAgg
    ? `
      SELECT
        p.*,
        COALESCE(v.cnt, 0)::int AS upvote_count,
        COALESCE(c.cnt, 0)::int AS comment_count
        ${isHot ? ", COALESCE(rv.cnt, 0)::int AS recent_vote_count, COALESCE(rc.cnt, 0)::int AS recent_comment_count" : ""}
      FROM home_knotpost p
      LEFT JOIN (SELECT post_id, COUNT(*) AS cnt FROM home_knotvote GROUP BY post_id) v ON v.post_id = p.id
      LEFT JOIN (SELECT post_id, COUNT(*) AS cnt FROM home_knotcomment WHERE is_deleted = false GROUP BY post_id) c ON c.post_id = p.id
      ${
        isHot
          ? `LEFT JOIN (SELECT post_id, COUNT(*) AS cnt FROM home_knotvote WHERE created_at >= NOW() - INTERVAL '7 days' GROUP BY post_id) rv ON rv.post_id = p.id
             LEFT JOIN (SELECT post_id, COUNT(*) AS cnt FROM home_knotcomment WHERE is_deleted = false AND created_at >= NOW() - INTERVAL '7 days' GROUP BY post_id) rc ON rc.post_id = p.id`
          : ""
      }
      ${whereSql}
      ORDER BY ${orderSql}
      LIMIT $${idx} OFFSET $${idx + 1}
    `
    : `
      SELECT p.*
      FROM home_knotpost p
      ${whereSql}
      ORDER BY ${orderSql}
      LIMIT $${idx} OFFSET $${idx + 1}
    `;

  const [countRes, rowsRes] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS total FROM home_knotpost p ${whereSql}`,
      values
    ),
    pool.query(listSql, [...values, perPage, offset]),
  ]);
  const total = Number(countRes.rows[0]?.total || 0);
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const posts = rowsRes.rows;

  const userIds = Array.from(new Set(posts.map((p) => Number(p.user_id))));
  const postIds = posts.map((p) => Number(p.id));

  const [users, profiles, userVotes, voteCountsRes, commentCountsRes] = await Promise.all([
    userIds.length
      ? db
          .select({ id: authUser.id, email: authUser.email })
          .from(authUser)
          .where(inArray(authUser.id, userIds))
      : [],
    userIds.length
      ? db
          .select({
            userId: homeProfile.userId,
            name: homeProfile.name,
            hideName: homeProfile.hideName,
            profilePic: homeProfile.profilePic,
          })
          .from(homeProfile)
          .where(inArray(homeProfile.userId, userIds))
      : [],
    user && postIds.length
      ? db
          .select({ postId: homeKnotVote.postId })
          .from(homeKnotVote)
          .where(and(eq(homeKnotVote.userId, user.id), inArray(homeKnotVote.postId, postIds)))
      : [],
    !needsFullAgg && postIds.length
      ? pool.query(
          `SELECT post_id, COUNT(*)::int AS cnt FROM home_knotvote WHERE post_id = ANY($1::int[]) GROUP BY post_id`,
          [postIds]
        )
      : Promise.resolve({ rows: [] }),
    !needsFullAgg && postIds.length
      ? pool.query(
          `SELECT post_id, COUNT(*)::int AS cnt FROM home_knotcomment WHERE is_deleted = false AND post_id = ANY($1::int[]) GROUP BY post_id`,
          [postIds]
        )
      : Promise.resolve({ rows: [] }),
  ]);

  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));
  const votedSet = new Set(userVotes.map((v) => v.postId));
  const voteCountMap = new Map<number, number>(
    (voteCountsRes.rows as Array<{ post_id: number; cnt: number }>).map((r) => [
      Number(r.post_id),
      Number(r.cnt),
    ])
  );
  const commentCountMap = new Map<number, number>(
    (commentCountsRes.rows as Array<{ post_id: number; cnt: number }>).map((r) => [
      Number(r.post_id),
      Number(r.cnt),
    ])
  );

  const hydrated = posts.map((p) => {
    const uid = Number(p.user_id);
    const prof = pMap.get(uid);
    const usr = uMap.get(uid);
    const isAnon = Boolean(p.is_anonymous);
    const displayName = isAnon
      ? "Anonymous"
      : getDisplayName(prof?.name, usr?.email, prof?.hideName);
    const displayPic = isAnon
      ? "https://ui-avatars.com/api/?name=K&background=2b2e29&color=c5eb52&size=128"
      : getProfilePicThumbUrl(prof?.profilePic, displayName);
    const createdAt = new Date(p.created_at);
    const updatedAt = new Date(p.updated_at);
    const pid = Number(p.id);
    return {
      id: pid,
      slug: slugifyKnotTitle(p.title),
      title: p.title,
      content: p.content,
      link: p.link || "",
      category: p.category || "",
      college: p.college || "",
      campus: p.campus || "",
      campus_display: formatCampusDisplay(p.campus),
      is_anonymous: isAnon,
      is_edited: updatedAt.getTime() > createdAt.getTime() + 2000,
      created_at: createdAt.toISOString(),
      compact_age: compactAge(createdAt),
      author_id: isAnon ? null : uid,
      author_email: user?.isModerator ? usr?.email || "" : undefined,
      display_name: displayName,
      display_pic: displayPic,
      upvote_count: needsFullAgg ? Number(p.upvote_count || 0) : voteCountMap.get(pid) || 0,
      comment_count: needsFullAgg ? Number(p.comment_count || 0) : commentCountMap.get(pid) || 0,
      is_voted: votedSet.has(pid),
      solved_comment_id: p.solved_comment_id ? Number(p.solved_comment_id) : null,
      can_edit: Boolean(user && (uid === user.id || user.isModerator)),
    };
  });

  return NextResponse.json({
    success: true,
    sort,
    colleges,
    campuses,
    q,
    page,
    total_pages: totalPages,
    total,
    has_next: page < totalPages,
    has_prev: page > 1,
    posts: hydrated,
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const title = String(body?.title || "").trim();
    const rawContent = String(body?.content_html ?? body?.content ?? "");
    const link = String(body?.link || "").trim().slice(0, 1000);
    const category = String(body?.category || "").trim();
    let college = String(body?.college || "").trim().slice(0, 80);
    let campus = String(body?.campus || "").trim().slice(0, 100);
    const isAnonymous = Boolean(body?.is_anonymous);

    if (!title || title.length > 180) {
      return NextResponse.json(
        { success: false, error: "Title must be between 1 and 180 characters." },
        { status: 400 }
      );
    }
    if (!VALID_CATEGORIES.has(category)) {
      return NextResponse.json({ success: false, error: "Invalid category." }, { status: 400 });
    }
    if (link && !link.startsWith("http://") && !link.startsWith("https://")) {
      return NextResponse.json(
        { success: false, error: "Link must start with http:// or https://." },
        { status: 400 }
      );
    }
    if (rawContent.length > KNOT_MAX_RAW_LENGTH) {
      return NextResponse.json(
        { success: false, error: "Post content is too large." },
        { status: 400 }
      );
    }

    const { html, plainText, imageCount } = sanitizeKnotHtml(rawContent);
    if (!plainText && imageCount === 0) {
      return NextResponse.json(
        { success: false, error: "Content cannot be empty." },
        { status: 400 }
      );
    }
    if (plainText.length > KNOT_MAX_PLAIN_LENGTH) {
      return NextResponse.json(
        { success: false, error: `Content cannot exceed ${KNOT_MAX_PLAIN_LENGTH} characters.` },
        { status: 400 }
      );
    }
    if (imageCount > KNOT_MAX_IMAGES) {
      return NextResponse.json(
        { success: false, error: `Maximum ${KNOT_MAX_IMAGES} images allowed per Knot.` },
        { status: 400 }
      );
    }

    // 5-min cooldown (bypass for moderators/admins)
    if (!user.isModerator) {
      const cooldownSince = new Date(Date.now() - 5 * 60 * 1000);
      const recent = await db
        .select({ id: homeKnotPost.id })
        .from(homeKnotPost)
        .where(
          and(
            eq(homeKnotPost.userId, user.id),
            gte(homeKnotPost.createdAt, cooldownSince)
          )
        )
        .limit(1);
      if (recent.length > 0) {
        return NextResponse.json(
          { success: false, error: "Please wait 5 minutes before posting another Knot." },
          { status: 429 }
        );
      }
    }

    // Duplicate title check within 2 mins
    const dupSince = new Date(Date.now() - 2 * 60 * 1000);
    const recentTitles = await db
      .select({ title: homeKnotPost.title })
      .from(homeKnotPost)
      .where(and(eq(homeKnotPost.userId, user.id), gte(homeKnotPost.createdAt, dupSince)));
    if (recentTitles.some((r) => r.title.toLowerCase() === title.toLowerCase())) {
      return NextResponse.json(
        { success: false, error: "Duplicate Knot title detected." },
        { status: 409 }
      );
    }

    if (!college && !campus && user.profile?.campus) {
      const cEntry = getCampusByAlias(user.profile.campus);
      if (cEntry) {
        college = cEntry.org;
        campus = cEntry.name;
      } else {
        campus = user.profile.campus;
      }
    }

    const now = new Date();
    const [inserted] = await db
      .insert(homeKnotPost)
      .values({
        userId: user.id,
        title,
        content: html,
        link,
        category,
        college,
        campus,
        isAnonymous,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    const slug = slugifyKnotTitle(inserted.title);
    return NextResponse.json(
      {
        success: true,
        data: {
          id: inserted.id,
          url: `/knots/${inserted.id}/${slug}`,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/knots error:", err);
    return NextResponse.json({ success: false, error: "Failed to create Knot" }, { status: 500 });
  }
}
