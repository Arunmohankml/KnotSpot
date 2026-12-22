import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeProfile,
  homeRoomImage,
  homeRoomListing,
  homeSavedRoomListing,
} from "@/lib/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  const { id } = await context.params;
  const listingId = Number(id);

  const [listing] = await db
    .select()
    .from(homeRoomListing)
    .where(and(eq(homeRoomListing.id, listingId), eq(homeRoomListing.isActive, true)))
    .limit(1);

  if (!listing) {
    return NextResponse.json({ success: false, error: "Listing not found" }, { status: 404 });
  }

  const [images, posterUser, posterProf, savedRow] = await Promise.all([
    db
      .select()
      .from(homeRoomImage)
      .where(eq(homeRoomImage.listingId, listing.id))
      .orderBy(asc(homeRoomImage.createdAt)),
    db.select().from(authUser).where(eq(authUser.id, listing.userId)).limit(1),
    db.select().from(homeProfile).where(eq(homeProfile.userId, listing.userId)).limit(1),
    user
      ? db
          .select({ id: homeSavedRoomListing.id })
          .from(homeSavedRoomListing)
          .where(
            and(
              eq(homeSavedRoomListing.listingId, listing.id),
              eq(homeSavedRoomListing.userId, user.id)
            )
          )
          .limit(1)
      : Promise.resolve([]),
  ]);

  const p = posterProf[0];
  const u = posterUser[0];
  const name = getDisplayName(p?.name, u?.email);

  return NextResponse.json({
    success: true,
    listing: {
      id: listing.id,
      campus: listing.campus,
      campus_display: formatCampusDisplay(listing.campus),
      location: listing.location,
      distance_from_campus: listing.distanceFromCampus,
      rent: listing.rent,
      advance: listing.advance,
      room_type: listing.roomType,
      furnished_status: listing.furnishedStatus,
      current_occupants: listing.currentOccupants,
      needed_occupants: listing.neededOccupants,
      gender_preference: listing.genderPreference,
      food_preference: listing.foodPreference,
      smoking_drinking_preference: listing.smokingDrinkingPreference,
      languages_preferred: listing.languagesPreferred,
      available_from_date: listing.availableFromDate,
      custom_note: listing.customNote,
      contact_info: listing.contactInfo,
      images: images.map((i) => ({ id: i.id, url: i.imageUrl })),
      is_saved: savedRow.length > 0,
      is_owner: Boolean(user && listing.userId === user.id),
      can_edit: Boolean(user && (listing.userId === user.id || user.isModerator)),
      created_at: listing.createdAt.toISOString(),
      poster: {
        user_id: listing.userId,
        name,
        profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
        campus_display: formatCampusDisplay(p?.campus),
        is_face_verified: Boolean(p?.isFaceVerified),
      },
    },
  });
}
