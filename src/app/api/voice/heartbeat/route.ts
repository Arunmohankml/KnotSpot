import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeVoiceParticipant } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import {
  broadcastVoiceCounts,
  cleanStaleVoiceParticipants,
} from "@/app/api/voice/rooms/route";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const [part] = await db
    .update(homeVoiceParticipant)
    .set({ lastHeartbeat: new Date() })
    .where(eq(homeVoiceParticipant.userId, user.id))
    .returning({ roomId: homeVoiceParticipant.roomId });

  const hadStale = await cleanStaleVoiceParticipants();
  if (hadStale) {
    await broadcastVoiceCounts();
  }

  return NextResponse.json({
    success: true,
    in_room: part?.roomId ?? null,
  });
}
