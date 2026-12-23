import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import { authUser, homeCampusSpotlight, homeProfile } from "@/lib/db/schema";
import { asc, desc, eq, inArray } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1));
  const typeFilter = String(req.nextUrl.searchParams.get("type") || "").trim();
  const qFilter = String(req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const perPage = 12;

  const allRows = await db
    .select()
    .from(homeCampusSpotlight)
    .where(eq(homeCampusSpotlight.isActive, true))
    .orderBy(asc(homeCampusSpotlight.order), desc(homeCampusSpotlight.createdAt));

  const userIds = Array.from(new Set(allRows.map((r) => r.userId)));
  const [users, profiles] = userIds.length
    ? await Promise.all([
        db.select().from(authUser).where(inArray(authUser.id, userIds)),
        db.select().from(homeProfile).where(inArray(homeProfile.userId, userIds)),
      ])
    : [[], []];
  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  const filtered = allRows.filter((s) => {
    if (typeFilter && s.contentType !== typeFilter) return false;
    if (qFilter) {
      const p = pMap.get(s.userId);
      const u = uMap.get(s.userId);
      const name = getDisplayName(p?.name, u?.email).toLowerCase();
      const hay = `${name} ${s.instagramHandle} ${s.contentType} ${s.note}`.toLowerCase();
      if (!hay.includes(qFilter)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const rows = filtered.slice((page - 1) * perPage, page * perPage);

  return NextResponse.json({
    success: true,
    page,
    total_pages: totalPages,
    has_next: page < totalPages,
    has_prev: page > 1,
    spotlights: rows.map((s) => {
      const p = pMap.get(s.userId);
      const u = uMap.get(s.userId);
      const name = getDisplayName(p?.name, u?.email);
      return {
        id: s.id,
        user_id: s.userId,
        name,
        profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
        instagram_handle: s.instagramHandle,
        content_type: s.contentType,
        note: s.note,
        cover_image: s.coverImage,
        is_owner: Boolean(user && s.userId === user.id),
        created_at: s.createdAt.toISOString(),
      };
    }),
  });
}
