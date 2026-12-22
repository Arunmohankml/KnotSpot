import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeRoomImage, homeRoomListing } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

function validateContactInfo(val: string): boolean {
  const digits = val.replace(/\D/g, "");
  if (digits.length >= 7) return true;
  const cleaned = val.trim();
  if (!cleaned.includes(" ") && (cleaned.startsWith("@") || cleaned.length >= 3)) {
    return true;
  }
  return false;
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const existingActive = await db
    .select({ id: homeRoomListing.id })
    .from(homeRoomListing)
    .where(and(eq(homeRoomListing.userId, user.id), eq(homeRoomListing.isActive, true)));

  if (existingActive.length >= 2) {
    return NextResponse.json(
      { success: false, error: "Maximum 2 active room listings allowed." },
      { status: 400 }
    );
  }

  try {
    const form = await req.formData();
    const campus = String(form.get("campus") || "").trim().slice(0, 100);
    const location = String(form.get("location") || "").trim().slice(0, 200);
    const distanceFromCampus = String(form.get("distance_from_campus") || "").trim().slice(0, 50);
    const rent = Number(form.get("rent") || 0);
    const advance = Number(form.get("advance") || 0);
    const roomType = String(form.get("room_type") || "shared").trim().slice(0, 50);
    const furnishedStatus = String(form.get("furnished_status") || "semi").trim().slice(0, 50);
    const currentOccupants = Number(form.get("current_occupants") || 0);
    const neededOccupants = Math.max(1, Number(form.get("needed_occupants") || 1));
    const genderPreference = String(form.get("gender_preference") || "any").trim().slice(0, 20);
    const foodPreference = String(form.get("food_preference") || "").trim().slice(0, 100);
    const smokingDrinking = String(form.get("smoking_drinking_preference") || "").trim().slice(0, 100);
    const languagesPreferred = String(form.get("languages_preferred") || "").trim().slice(0, 200);
    const availableFromDate = String(form.get("available_from_date") || "").trim() || null;
    const customNote = String(form.get("custom_note") || "").trim();
    const contactInfo = String(form.get("contact_info") || "").trim().slice(0, 100);

    if (!campus || !location || rent <= 0) {
      return NextResponse.json(
        { success: false, error: "Campus, location, and valid rent are required." },
        { status: 400 }
      );
    }
    if (contactInfo && !validateContactInfo(contactInfo)) {
      return NextResponse.json(
        { success: false, error: "Enter a valid phone number or Instagram handle." },
        { status: 400 }
      );
    }

    const now = new Date();
    const [listing] = await db
      .insert(homeRoomListing)
      .values({
        userId: user.id,
        campus,
        location,
        distanceFromCampus,
        rent,
        advance,
        roomType,
        furnishedStatus,
        currentOccupants,
        neededOccupants,
        genderPreference,
        foodPreference,
        smokingDrinkingPreference: smokingDrinking,
        languagesPreferred,
        availableFromDate,
        customNote,
        contactInfo,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    const files = form.getAll("images") as File[];
    for (const file of files.slice(0, 5)) {
      if (file && file.size > 0) {
        const buf = Buffer.from(await file.arrayBuffer());
        const url = await uploadBufferToCloudinary(buf, "srm_match/room_images");
        await db.insert(homeRoomImage).values({
          listingId: listing.id,
          imageUrl: url,
          createdAt: now,
        });
      }
    }

    return NextResponse.json({ success: true, listing_id: listing.id });
  } catch (err) {
    console.error("roomfinder/create error:", err);
    return NextResponse.json({ success: false, error: "Failed to create room listing" }, { status: 500 });
  }
}
