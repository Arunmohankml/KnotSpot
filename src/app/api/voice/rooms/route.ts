import { NextResponse } from "next/server";
import { getCurrentUser, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeProfile,
  homeVoiceParticipant,
  homeVoiceRoom,
} from "@/lib/db/schema";
import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";

export async function cleanStaleVoiceParticipants() {
  const cutoff = new Date(Date.now() - 120 * 1000);
  const deleted = await db
    .delete(homeVoiceParticipant)
    .where(
      or(
        sql`${homeVoiceParticipant.lastHeartbeat} < ${cutoff}`,
        and(
          sql`${homeVoiceParticipant.lastHeartbeat} IS NULL`,
          sql`${homeVoiceParticipant.joinedAt} < ${cutoff}`
        )
      )
    )
    .returning({ id: homeVoiceParticipant.id });
  return deleted.length > 0;
}

export async function buildVoiceRoomsPayload() {
  const [rooms, participants] = await Promise.all([
    db.select().from(homeVoiceRoom).orderBy(asc(homeVoiceRoom.id)),
    db.select().from(homeVoiceParticipant),
  ]);

  const userIds = Array.from(new Set(participants.map((p) => p.userId)));
  const profiles = userIds.length
    ? await db.select().from(homeProfile).where(inArray(homeProfile.userId, userIds))
    : [];
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  return rooms.map((r) => {
    const parts = participants.filter((p) => p.roomId === r.id);
    return {
      id: r.id,
      name: r.name,
      slug: r.slug,
      count: parts.length,
      max: r.maxCapacity,
      is_full: parts.length >= r.maxCapacity,
      avatars: parts.slice(0, 4).map((p) => {
        const prof = pMap.get(p.userId);
        return {
          user_id: p.userId,
          name: prof?.name || "User",
          pic: getProfilePicThumbUrl(prof?.profilePic, prof?.name),
          is_muted: p.isMuted,
        };
      }),
    };
  });
}

export async function broadcastVoiceCounts(targetRoomId?: number) {
  const rooms = await buildVoiceRoomsPayload();
  await triggerPusher("voice_counts", "update", { rooms });

  if (targetRoomId) {
    const parts = await db
      .select()
      .from(homeVoiceParticipant)
      .where(eq(homeVoiceParticipant.roomId, targetRoomId));
    const userIds = parts.map((p) => p.userId);
    const profiles = userIds.length
      ? await db.select().from(homeProfile).where(inArray(homeProfile.userId, userIds))
      : [];
    const pMap = new Map(profiles.map((p) => [p.userId, p]));
    await triggerPusher(`voice_room_${targetRoomId}`, "participant_list", {
      participants: parts.map((p) => {
        const prof = pMap.get(p.userId);
        return {
          id: p.userId,
          name: prof?.name || "User",
          profile_pic: getProfilePicThumbUrl(prof?.profilePic, prof?.name),
          session_peer_id: p.sessionPeerId,
          is_muted: p.isMuted,
        };
      }),
    });
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  await cleanStaleVoiceParticipants();
  const rooms = await buildVoiceRoomsPayload();
  return NextResponse.json({ rooms });
}
