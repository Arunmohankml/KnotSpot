import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeRoomListing } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { id } = await context.params;
  const listingId = Number(id);

  const [listing] = await db
    .select()
    .from(homeRoomListing)
    .where(eq(homeRoomListing.id, listingId))
    .limit(1);

  if (!listing) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  if (listing.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  await db
    .update(homeRoomListing)
    .set({
      campus: body.campus !== undefined ? String(body.campus).slice(0, 100) : listing.campus,
      location: body.location !== undefined ? String(body.location).slice(0, 200) : listing.location,
      distanceFromCampus:
        body.distance_from_campus !== undefined
          ? String(body.distance_from_campus).slice(0, 50)
          : listing.distanceFromCampus,
      rent: body.rent !== undefined ? Number(body.rent) : listing.rent,
      advance: body.advance !== undefined ? Number(body.advance) : listing.advance,
      roomType: body.room_type !== undefined ? String(body.room_type).slice(0, 50) : listing.roomType,
      furnishedStatus:
        body.furnished_status !== undefined
          ? String(body.furnished_status).slice(0, 50)
          : listing.furnishedStatus,
      currentOccupants:
        body.current_occupants !== undefined
          ? Number(body.current_occupants)
          : listing.currentOccupants,
      neededOccupants:
        body.needed_occupants !== undefined
          ? Number(body.needed_occupants)
          : listing.neededOccupants,
      genderPreference:
        body.gender_preference !== undefined
          ? String(body.gender_preference).slice(0, 20)
          : listing.genderPreference,
      customNote: body.custom_note !== undefined ? String(body.custom_note) : listing.customNote,
      contactInfo:
        body.contact_info !== undefined
          ? String(body.contact_info).slice(0, 100)
          : listing.contactInfo,
      updatedAt: new Date(),
    })
    .where(eq(homeRoomListing.id, listingId));

  return NextResponse.json({ success: true });
}
