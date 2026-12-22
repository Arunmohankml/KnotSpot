import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, updateSessionPayload } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeMatchRequest, homeProfile } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { reserveMatchAction } from "@/lib/matching";
import { triggerPusher } from "@/lib/pusher";
import { sendPushToUser } from "@/lib/firebase-admin";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ receiverId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { receiverId: rawId } = await context.params;
  const receiverId = Number(rawId);
  if (!receiverId || receiverId === user.id) {
    return NextResponse.json({ success: false, error: "Invalid receiver" }, { status: 400 });
  }

  const res = await reserveMatchAction({
    userId: user.id,
    receiverId,
    gender: user.profile?.gender,
    status: "pending",
  });

  if (res.limitReached) {
    return NextResponse.json(
      {
        success: false,
        error: "Daily match action limit reached.",
        daily_remaining: 0,
        daily_limit: res.dailyLimit,
      },
      { status: 429 }
    );
  }

  await updateSessionPayload({ currentMatchId: null });

  // Check if mutual request already exists
  const [reverseReq] = await db
    .select()
    .from(homeMatchRequest)
    .where(
      and(
        eq(homeMatchRequest.senderId, receiverId),
        eq(homeMatchRequest.receiverId, user.id),
        eq(homeMatchRequest.status, "pending")
      )
    )
    .limit(1);

  if (reverseReq) {
    await db
      .update(homeMatchRequest)
      .set({ status: "accepted" })
      .where(eq(homeMatchRequest.id, reverseReq.id));
    await db
      .update(homeMatchRequest)
      .set({ status: "accepted" })
      .where(
        and(
          eq(homeMatchRequest.senderId, user.id),
          eq(homeMatchRequest.receiverId, receiverId)
        )
      );

    const [receiverProf] = await db
      .select({ name: homeProfile.name })
      .from(homeProfile)
      .where(eq(homeProfile.userId, receiverId))
      .limit(1);

    await Promise.all([
      triggerPusher(`chat_${receiverId}`, "connection_accepted", {
        receiver_id: user.id,
        receiver_name: user.profile?.displayName || "Someone",
      }),
      triggerPusher(`chat_${user.id}`, "connection_accepted", {
        receiver_id: receiverId,
        receiver_name: receiverProf?.name || "Someone",
      }),
      sendPushToUser(
        receiverId,
        "It's a Match! 🎉",
        `${user.profile?.displayName || "Someone"} matched with you!`,
        "/connections"
      ),
    ]);

    return NextResponse.json({
      success: true,
      status: "matched",
      mutual: true,
      daily_remaining: res.dailyRemaining,
      daily_limit: res.dailyLimit,
    });
  }

  if (!res.alreadyExists) {
    await Promise.all([
      triggerPusher(`chat_${receiverId}`, "new_connection", {
        sender_id: user.id,
        sender_name: user.profile?.displayName || "Someone",
      }),
      sendPushToUser(
        receiverId,
        "New Connection Request ⚡",
        `${user.profile?.displayName || "Someone"} wants to connect with you!`,
        "/connections"
      ),
    ]);
  }

  return NextResponse.json({
    success: true,
    status: res.alreadyExists ? "already_sent" : "sent",
    mutual: false,
    daily_remaining: res.dailyRemaining,
    daily_limit: res.dailyLimit,
  });
}
