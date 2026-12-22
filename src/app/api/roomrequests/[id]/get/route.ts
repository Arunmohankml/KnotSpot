import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl, parseTags } from "@/lib/auth";
import { db } from "@/lib/db";
import { authUser, homeProfile, homeRoomRequest } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  const { id } = await context.params;
  const reqId = Number(id);

  const [rr] = await db
    .select()
    .from(homeRoomRequest)
    .where(and(eq(homeRoomRequest.id, reqId), eq(homeRoomRequest.isActive, true)))
    .limit(1);

  if (!rr) {
    return NextResponse.json({ success: false, error: "Room request not found" }, { status: 404 });
  }

  const [uRows, pRows] = await Promise.all([
    db.select().from(authUser).where(eq(authUser.id, rr.userId)).limit(1),
    db.select().from(homeProfile).where(eq(homeProfile.userId, rr.userId)).limit(1),
  ]);
  const p = pRows[0];
  const u = uRows[0];
  const name = getDisplayName(p?.name, u?.email);

  return NextResponse.json({
    success: true,
    request: {
      id: rr.id,
      title: rr.title,
      campus: rr.campus,
      campus_display: formatCampusDisplay(rr.campus),
      looking_near: rr.lookingNear,
      min_rent: rr.minRent,
      max_rent: rr.maxRent,
      preferred_room_type: rr.preferredRoomType,
      sharing_preference: rr.sharingPreference,
      needed_amenities: rr.neededAmenities
        ? rr.neededAmenities.split(",").map((a) => a.trim()).filter(Boolean)
        : [],
      move_in_date: rr.moveInDate,
      extra_note: rr.extraNote,
      is_owner: Boolean(user && rr.userId === user.id),
      can_edit: Boolean(user && (rr.userId === user.id || user.isModerator)),
      created_at: rr.createdAt.toISOString(),
      requester: {
        user_id: rr.userId,
        name,
        profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
        campus_display: formatCampusDisplay(p?.campus),
        is_face_verified: Boolean(p?.isFaceVerified),
        mother_tongues: parseTags(p?.motherTongues),
        languages: parseTags(p?.languages),
        native_place: p?.nativePlace || "",
      },
    },
  });
}
