import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl, parseTags } from "@/lib/auth";
import { db } from "@/lib/db";
import { authUser, homeBlockedUser, homeProfile, homeRoomRequest } from "@/lib/db/schema";
import { and, desc, eq, gte, ilike, inArray, lte, or } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const params = req.nextUrl.searchParams;
  const page = Math.max(1, Number(params.get("page") || 1));
  const perPage = 10;

  const campus = (params.get("campus") || "").trim();
  const search = (params.get("search") || "").trim();
  const minRent = Number(params.get("min_rent") || 0);
  const maxRent = Number(params.get("max_rent") || 0);
  const gender = (params.get("gender") || "").trim();
  const roomType = (params.get("room_type") || "").trim();
  const amenity = (params.get("amenity") || "").trim();
  const motherTongue = (params.get("mother_tongue") || "").trim();

  const conditions = [eq(homeRoomRequest.isActive, true)];
  if (campus) conditions.push(eq(homeRoomRequest.campus, campus));
  if (roomType) conditions.push(eq(homeRoomRequest.preferredRoomType, roomType));
  if (minRent > 0) conditions.push(gte(homeRoomRequest.maxRent, minRent));
  if (maxRent > 0) conditions.push(lte(homeRoomRequest.minRent, maxRent));
  if (amenity) conditions.push(ilike(homeRoomRequest.neededAmenities, `%${amenity}%`));
  if (search) {
    conditions.push(
      or(
        ilike(homeRoomRequest.title, `%${search}%`),
        ilike(homeRoomRequest.lookingNear, `%${search}%`),
        ilike(homeRoomRequest.extraNote, `%${search}%`)
      )!
    );
  }

  const blockedIds = new Set<number>();
  const [blocked, rows] = await Promise.all([
    user
      ? db
          .select({ blockerId: homeBlockedUser.blockerId, blockedId: homeBlockedUser.blockedId })
          .from(homeBlockedUser)
          .where(or(eq(homeBlockedUser.blockerId, user.id), eq(homeBlockedUser.blockedId, user.id)))
      : Promise.resolve([]),
    db
      .select()
      .from(homeRoomRequest)
      .where(and(...conditions))
      .orderBy(desc(homeRoomRequest.createdAt)),
  ]);
  for (const b of blocked) {
    if (user) blockedIds.add(b.blockerId === user.id ? b.blockedId : b.blockerId);
  }

  const uIds = Array.from(new Set(rows.map((r) => r.userId)));
  const [users, profiles] = uIds.length
    ? await Promise.all([
        db
          .select({ id: authUser.id, email: authUser.email })
          .from(authUser)
          .where(inArray(authUser.id, uIds)),
        db
          .select({
            userId: homeProfile.userId,
            name: homeProfile.name,
            profilePic: homeProfile.profilePic,
            isFaceVerified: homeProfile.isFaceVerified,
            gender: homeProfile.gender,
            motherTongues: homeProfile.motherTongues,
            languages: homeProfile.languages,
            nativePlace: homeProfile.nativePlace,
          })
          .from(homeProfile)
          .where(inArray(homeProfile.userId, uIds)),
      ])
    : [[], []];
  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  const filtered = rows.filter((r) => {
    if (blockedIds.has(r.userId)) return false;
    const p = pMap.get(r.userId);
    if (gender && gender !== "any") {
      if (gender === "boys" && p?.gender !== "male") return false;
      if (gender === "girls" && p?.gender !== "female") return false;
    }
    if (motherTongue) {
      const mt = parseTags(p?.motherTongues).map((x) => x.toLowerCase());
      if (!mt.some((x) => x.includes(motherTongue.toLowerCase()))) return false;
    }
    return true;
  });

  const total = filtered.length;
  const start = (page - 1) * perPage;
  const paged = filtered.slice(start, start + perPage);

  return NextResponse.json({
    success: true,
    has_next: start + perPage < total,
    page,
    requests: paged.map((r) => {
      const p = pMap.get(r.userId);
      const u = uMap.get(r.userId);
      const name = getDisplayName(p?.name, u?.email);
      return {
        id: r.id,
        title: r.title,
        campus: r.campus,
        campus_display: formatCampusDisplay(r.campus),
        looking_near: r.lookingNear,
        min_rent: r.minRent,
        max_rent: r.maxRent,
        preferred_room_type: r.preferredRoomType,
        sharing_preference: r.sharingPreference,
        needed_amenities: r.neededAmenities
          ? r.neededAmenities.split(",").map((a) => a.trim()).filter(Boolean)
          : [],
        move_in_date: r.moveInDate,
        extra_note: r.extraNote,
        is_owner: Boolean(user && r.userId === user.id),
        can_edit: Boolean(user && (r.userId === user.id || user.isModerator)),
        created_at: r.createdAt.toISOString(),
        requester: {
          user_id: r.userId,
          name,
          profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
          is_face_verified: Boolean(p?.isFaceVerified),
          mother_tongues: parseTags(p?.motherTongues),
          languages: parseTags(p?.languages),
          native_place: p?.nativePlace || "",
        },
      };
    }),
  });
}
