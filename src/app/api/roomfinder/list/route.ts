import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeBlockedUser,
  homeProfile,
  homeRoomImage,
  homeRoomListing,
  homeSavedRoomListing,
} from "@/lib/db/schema";
import { and, asc, desc, eq, gte, ilike, inArray, lte, notInArray, or, sql } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const params = req.nextUrl.searchParams;
  const page = Math.max(1, Number(params.get("page") || 1));
  const perPage = 10;

  const campus = (params.get("campus") || "").trim();
  const search = (params.get("search") || "").trim();
  const gender = (params.get("gender") || "").trim();
  const roomType = (params.get("room_type") || "").trim();
  const furnished = (params.get("furnished") || "").trim();
  const minRent = Number(params.get("min_rent") || 0);
  const maxRent = Number(params.get("max_rent") || 0);
  const savedOnly = params.get("saved_only") === "true";

  const conditions = [eq(homeRoomListing.isActive, true)];
  if (campus) conditions.push(eq(homeRoomListing.campus, campus));
  if (gender && gender !== "any") conditions.push(eq(homeRoomListing.genderPreference, gender));
  if (roomType) conditions.push(eq(homeRoomListing.roomType, roomType));
  if (furnished) conditions.push(eq(homeRoomListing.furnishedStatus, furnished));
  if (minRent > 0) conditions.push(gte(homeRoomListing.rent, minRent));
  if (maxRent > 0) conditions.push(lte(homeRoomListing.rent, maxRent));
  if (search) {
    conditions.push(
      or(
        ilike(homeRoomListing.location, `%${search}%`),
        ilike(homeRoomListing.campus, `%${search}%`),
        ilike(homeRoomListing.customNote, `%${search}%`)
      )!
    );
  }

  const [blocked, saved] = user
    ? await Promise.all([
        db
          .select({ blockerId: homeBlockedUser.blockerId, blockedId: homeBlockedUser.blockedId })
          .from(homeBlockedUser)
          .where(or(eq(homeBlockedUser.blockerId, user.id), eq(homeBlockedUser.blockedId, user.id))),
        db
          .select({ listingId: homeSavedRoomListing.listingId })
          .from(homeSavedRoomListing)
          .where(eq(homeSavedRoomListing.userId, user.id)),
      ])
    : [[], []];

  const blockedIds = new Set<number>();
  for (const b of blocked) {
    if (user) blockedIds.add(b.blockerId === user.id ? b.blockedId : b.blockerId);
  }
  const savedSet = new Set(saved.map((s) => s.listingId));

  if (savedOnly && savedSet.size === 0) {
    return NextResponse.json({ success: true, has_next: false, page, listings: [] });
  }

  if (blockedIds.size > 0) {
    conditions.push(notInArray(homeRoomListing.userId, Array.from(blockedIds)));
  }
  if (savedOnly) {
    conditions.push(inArray(homeRoomListing.id, Array.from(savedSet)));
  }

  const offset = (page - 1) * perPage;
  const [countRows, paged] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(homeRoomListing)
      .where(and(...conditions)),
    db
      .select()
      .from(homeRoomListing)
      .where(and(...conditions))
      .orderBy(desc(homeRoomListing.createdAt))
      .limit(perPage)
      .offset(offset),
  ]);
  const total = countRows[0]?.count ?? 0;
  const hasNext = offset + paged.length < total;

  const lIds = paged.map((l) => l.id);
  const uIds = Array.from(new Set(paged.map((l) => l.userId)));

  const [images, users, profiles] = await Promise.all([
    lIds.length
      ? db
          .select()
          .from(homeRoomImage)
          .where(inArray(homeRoomImage.listingId, lIds))
          .orderBy(asc(homeRoomImage.createdAt))
      : [],
    uIds.length
      ? db
          .select({ id: authUser.id, email: authUser.email })
          .from(authUser)
          .where(inArray(authUser.id, uIds))
      : [],
    uIds.length
      ? db
          .select({
            userId: homeProfile.userId,
            name: homeProfile.name,
            profilePic: homeProfile.profilePic,
            isFaceVerified: homeProfile.isFaceVerified,
          })
          .from(homeProfile)
          .where(inArray(homeProfile.userId, uIds))
      : [],
  ]);

  const imgMap = new Map<number, string[]>();
  for (const img of images) {
    const arr = imgMap.get(img.listingId) || [];
    arr.push(img.imageUrl);
    imgMap.set(img.listingId, arr);
  }
  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  return NextResponse.json({
    success: true,
    has_next: hasNext,
    page,
    listings: paged.map((l) => {
      const p = pMap.get(l.userId);
      const u = uMap.get(l.userId);
      const name = getDisplayName(p?.name, u?.email);
      return {
        id: l.id,
        campus: l.campus,
        campus_display: formatCampusDisplay(l.campus),
        location: l.location,
        distance_from_campus: l.distanceFromCampus,
        rent: l.rent,
        advance: l.advance,
        room_type: l.roomType,
        furnished_status: l.furnishedStatus,
        current_occupants: l.currentOccupants,
        needed_occupants: l.neededOccupants,
        gender_preference: l.genderPreference,
        food_preference: l.foodPreference,
        smoking_drinking_preference: l.smokingDrinkingPreference,
        languages_preferred: l.languagesPreferred,
        available_from_date: l.availableFromDate,
        custom_note: l.customNote,
        contact_info: l.contactInfo,
        images: imgMap.get(l.id) || [],
        is_saved: savedSet.has(l.id),
        is_owner: Boolean(user && l.userId === user.id),
        can_edit: Boolean(user && (l.userId === user.id || user.isModerator)),
        compatibility: 85,
        created_at: l.createdAt.toISOString(),
        poster: {
          user_id: l.userId,
          name,
          profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
          is_face_verified: Boolean(p?.isFaceVerified),
        },
      };
    }),
  });
}
