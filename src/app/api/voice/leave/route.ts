import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeVoiceParticipant } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";
import { broadcastVoiceCounts } from "@/app/api/voice/rooms/route";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const deleted = await db
    .delete(homeVoiceParticipant)
    .where(eq(homeVoiceParticipant.userId, user.id))
    .returning({ roomId: homeVoiceParticipant.roomId });

  for (const d of deleted) {
    await triggerPusher(`voice_room_${d.roomId}`, "user_left", {
      user_id: user.id,
    });
    await broadcastVoiceCounts(d.roomId);
  }

  return NextResponse.json({ success: true });
}
