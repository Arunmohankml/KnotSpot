import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import { authUser, homeConfession, homeConfessionReport, homeProfile } from "@/lib/db/schema";
import { desc, inArray } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff access required" }, { status: 403 });
  }

  const filter = String(req.nextUrl.searchParams.get("filter") || "held");
  const q = String(req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1));
  const perPage = 30;

  const [allConfessions, reports] = await Promise.all([
    db.select().from(homeConfession).orderBy(desc(homeConfession.createdAt)),
    db.select().from(homeConfessionReport),
  ]);

  const reportMap = new Map<number, number>();
  for (const r of reports) {
    reportMap.set(r.confessionId, (reportMap.get(r.confessionId) || 0) + 1);
  }

  const isHeld = (c: typeof allConfessions[number]) =>
    Boolean(c.isFlagged) ||
    c.moderationStatus === "pending_review" ||
    c.moderationStatus === "rejected";

  const heldCount = allConfessions.filter(isHeld).length;
  const approvedCount = allConfessions.filter((c) => !isHeld(c)).length;

  let filtered = allConfessions.filter((c) => {
    if (filter === "held") return isHeld(c);
    if (filter === "approved") return !isHeld(c);
    return true;
  });

  if (q) {
    filtered = filtered.filter(
      (c) =>
        c.content.toLowerCase().includes(q) ||
        (c.campus || "").toLowerCase().includes(q) ||
        (c.moderationReason || "").toLowerCase().includes(q) ||
        String(c.id).includes(q)
    );
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const slice = filtered.slice((page - 1) * perPage, page * perPage);

  const authorIds = Array.from(
    new Set(slice.map((c) => c.userId).filter((id): id is number => id !== null))
  );
  const [authorUsers, authorProfiles] = authorIds.length
    ? await Promise.all([
        db.select().from(authUser).where(inArray(authUser.id, authorIds)),
        db.select().from(homeProfile).where(inArray(homeProfile.userId, authorIds)),
      ])
    : [[], []];
  const uMap = new Map(authorUsers.map((u) => [u.id, u]));
  const pMap = new Map(authorProfiles.map((p) => [p.userId, p]));

  return NextResponse.json({
    success: true,
    is_full_admin: Boolean(user.isSuperuser),
    held_count: heldCount,
    approved_count: approvedCount,
    total,
    page,
    total_pages: totalPages,
    items: slice.map((c) => {
      const u = c.userId ? uMap.get(c.userId) : undefined;
      const p = c.userId ? pMap.get(c.userId) : undefined;
      const authorName = c.userId ? getDisplayName(p?.name, u?.email) : null;
      return {
        id: c.id,
        content: c.content,
        college: c.campus,
        moderation_status: c.moderationStatus,
        moderation_reason: c.moderationReason,
        is_flagged: c.isFlagged,
        likes_count: c.likesCount,
        report_count: reportMap.get(c.id) || 0,
        created_at: c.createdAt.toISOString(),
        author:
          c.userId && authorName
            ? {
                user_id: c.userId,
                name: authorName,
                profile_pic: getProfilePicThumbUrl(p?.profilePic, authorName),
              }
            : null,
      };
    }),
  });
}
