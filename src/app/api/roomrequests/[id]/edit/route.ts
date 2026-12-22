import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeRoomRequest } from "@/lib/db/schema";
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
  const reqId = Number(id);

  const [rr] = await db
    .select()
    .from(homeRoomRequest)
    .where(eq(homeRoomRequest.id, reqId))
    .limit(1);

  if (!rr) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  if (rr.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  await db
    .update(homeRoomRequest)
    .set({
      title: body.title !== undefined ? String(body.title).slice(0, 70) : rr.title,
      campus: body.campus !== undefined ? String(body.campus).slice(0, 100) : rr.campus,
      lookingNear:
        body.looking_near !== undefined ? String(body.looking_near).slice(0, 200) : rr.lookingNear,
      minRent: body.min_rent !== undefined ? Number(body.min_rent) : rr.minRent,
      maxRent: body.max_rent !== undefined ? Number(body.max_rent) : rr.maxRent,
      preferredRoomType:
        body.preferred_room_type !== undefined
          ? String(body.preferred_room_type).slice(0, 50)
          : rr.preferredRoomType,
      sharingPreference:
        body.sharing_preference !== undefined
          ? String(body.sharing_preference).slice(0, 50)
          : rr.sharingPreference,
      neededAmenities:
        body.needed_amenities !== undefined
          ? Array.isArray(body.needed_amenities)
            ? body.needed_amenities.join(", ").slice(0, 200)
            : String(body.needed_amenities).slice(0, 200)
          : rr.neededAmenities,
      moveInDate: body.move_in_date !== undefined ? String(body.move_in_date) : rr.moveInDate,
      extraNote:
        body.extra_note !== undefined ? String(body.extra_note).slice(0, 110) : rr.extraNote,
      updatedAt: new Date(),
    })
    .where(eq(homeRoomRequest.id, reqId));

  return NextResponse.json({ success: true });
}
