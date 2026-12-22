import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeRoomRequest } from "@/lib/db/schema";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.profile) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const prof = user.profile;
  if (!prof.languages?.trim() || !prof.motherTongues?.trim() || !prof.nativePlace?.trim()) {
    return NextResponse.json(
      {
        success: false,
        error: "profile_incomplete",
        message: "Please complete your Languages, Mother Tongue, and Native Place in Edit Profile first.",
      },
      { status: 400 }
    );
  }

  const body = await req.json();
  const title = String(body?.title || "").trim().slice(0, 70);
  const campus = String(body?.campus || "").trim().slice(0, 100);
  const lookingNear = String(body?.looking_near || "").trim().slice(0, 200);
  const minRent = Number(body?.min_rent || 0);
  const maxRent = Number(body?.max_rent || 0);
  const preferredRoomType = String(body?.preferred_room_type || "any").trim().slice(0, 50);
  const sharingPreference = String(body?.sharing_preference || "any").trim().slice(0, 50);
  const neededAmenities = Array.isArray(body?.needed_amenities)
    ? body.needed_amenities.join(", ").slice(0, 200)
    : String(body?.needed_amenities || "").slice(0, 200);
  const moveInDate = String(body?.move_in_date || "").trim();
  const extraNote = String(body?.extra_note || "").trim().slice(0, 110);

  if (!title || !campus || !lookingNear || !moveInDate || minRent < 0 || maxRent < minRent) {
    return NextResponse.json(
      { success: false, error: "Please complete all required room request fields." },
      { status: 400 }
    );
  }

  const now = new Date();
  const [inserted] = await db
    .insert(homeRoomRequest)
    .values({
      userId: user.id,
      title,
      campus,
      lookingNear,
      minRent,
      maxRent,
      preferredRoomType,
      sharingPreference,
      neededAmenities,
      moveInDate,
      extraNote,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return NextResponse.json({ success: true, request_id: inserted.id });
}
