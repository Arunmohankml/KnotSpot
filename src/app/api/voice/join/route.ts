import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeProfile,
  homeVoiceParticipant,
  homeVoiceRoom,
} from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";
import {
  broadcastVoiceCounts,
  cleanStaleVoiceParticipants,
} from "@/app/api/voice/rooms/route";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const body = await req.json();
  const roomId = Number(body?.room_id);
  const joinMuted = Boolean(body?.join_muted);
  const sessionPeerId = String(body?.session_peer_id || "").slice(0, 50) || null;

  await cleanStaleVoiceParticipants();

  const [room] = await db
    .select()
    .from(homeVoiceRoom)
    .where(eq(homeVoiceRoom.id, roomId))
    .limit(1);

  if (!room) {
    return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
  }

  // Remove user from any existing voice room
  await db.delete(homeVoiceParticipant).where(eq(homeVoiceParticipant.userId, user.id));

  const currentParts = await db
    .select()
    .from(homeVoiceParticipant)
    .where(eq(homeVoiceParticipant.roomId, room.id));

  if (currentParts.length >= room.maxCapacity) {
    return NextResponse.json({ success: false, error: "Room Full" }, { status: 400 });
  }

  const now = new Date();
  await db.insert(homeVoiceParticipant).values({
    userId: user.id,
    roomId: room.id,
    isMuted: joinMuted,
    joinedAt: now,
    lastHeartbeat: now,
    sessionPeerId,
  });

  const allParts = await db
    .select()
    .from(homeVoiceParticipant)
    .where(eq(homeVoiceParticipant.roomId, room.id));
  const uIds = allParts.map((p) => p.userId);
  const profiles = uIds.length
    ? await db.select().from(homeProfile).where(inArray(homeProfile.userId, uIds))
    : [];
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  const myName = user.profile?.displayName || user.username;
  const myPic = getProfilePicThumbUrl(user.profile?.profilePic, myName);

  await Promise.all([
    triggerPusher(`voice_room_${room.id}`, "user_joined", {
      id: user.id,
      name: myName,
      profile_pic: myPic,
      session_peer_id: sessionPeerId,
      is_muted: joinMuted,
    }),
    broadcastVoiceCounts(room.id),
  ]);

  return NextResponse.json({
    success: true,
    room_id: room.id,
    participants: allParts.map((p) => {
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
