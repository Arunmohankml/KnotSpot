import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeVoiceParticipant } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const body = await req.json();
  const isMuted = Boolean(body?.is_muted);

  const [updated] = await db
    .update(homeVoiceParticipant)
    .set({ isMuted })
    .where(eq(homeVoiceParticipant.userId, user.id))
    .returning({ roomId: homeVoiceParticipant.roomId });

  if (updated) {
    await triggerPusher(`voice_room_${updated.roomId}`, "user_muted", {
      user_id: user.id,
      is_muted: isMuted,
    });
  }

  return NextResponse.json({ success: true });
}
