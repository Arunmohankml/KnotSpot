import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeProfileReveal } from "@/lib/db/schema";
import { triggerPusher } from "@/lib/pusher";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const targetUserId = Number(body?.target_user_id);
  if (!targetUserId || targetUserId === user.id) {
    return NextResponse.json({ success: false, error: "Invalid target user" }, { status: 400 });
  }

  await db
    .insert(homeProfileReveal)
    .values({
      userId: user.id,
      viewerId: targetUserId,
      createdAt: new Date(),
    })
    .onConflictDoNothing();

  void triggerPusher(`chat_${targetUserId}`, "profile_revealed", {
    by_user_id: user.id,
  });

  return NextResponse.json({ success: true, revealed: true });
}
