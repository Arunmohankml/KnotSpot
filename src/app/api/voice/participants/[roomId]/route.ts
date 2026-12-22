import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeProfile, homeVoiceParticipant, homeVoiceRoom } from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ roomId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { roomId } = await context.params;
  const rId = Number(roomId);
  const [room] = await db
    .select()
    .from(homeVoiceRoom)
    .where(eq(homeVoiceRoom.id, rId))
    .limit(1);

  if (!room) {
    return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
  }

  const parts = await db
    .select()
    .from(homeVoiceParticipant)
    .where(eq(homeVoiceParticipant.roomId, rId));
  const uIds = parts.map((p) => p.userId);
  const profiles = uIds.length
    ? await db.select().from(homeProfile).where(inArray(homeProfile.userId, uIds))
    : [];
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  return NextResponse.json({
    success: true,
    count: parts.length,
    max: room.maxCapacity,
    participants: parts.map((p) => {
      const prof = pMap.get(p.userId);
      const name = prof?.name || "User";
      return {
        id: p.userId,
        name,
        profile_pic: getProfilePicThumbUrl(prof?.profilePic, name),
        session_peer_id: p.sessionPeerId,
        is_muted: p.isMuted,
      };
    }),
  });
}
