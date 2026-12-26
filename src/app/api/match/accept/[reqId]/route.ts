import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getProfilePicUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeMatchRequest } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";
import { sendPushToUser } from "@/lib/firebase-admin";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ reqId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { reqId } = await context.params;
  const idNum = Number(reqId);
  if (!idNum) {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 });
  }

  const [matchReq] = await db
    .select()
    .from(homeMatchRequest)
    .where(and(eq(homeMatchRequest.id, idNum), eq(homeMatchRequest.receiverId, user.id)))
    .limit(1);

  if (!matchReq) {
    return NextResponse.json({ success: false, error: "Request not found" }, { status: 404 });
  }

  await db
    .update(homeMatchRequest)
    .set({ status: "accepted" })
    .where(eq(homeMatchRequest.id, matchReq.id));

  const receiverName = user.profile?.displayName || "Someone";
  const receiverPic =
    user.profile?.profilePicUrl || getProfilePicUrl(null, receiverName);

  await Promise.all([
    triggerPusher(`chat_${matchReq.senderId}`, "connection_accepted", {
      req_id: matchReq.id,
      receiver_id: user.id,
      receiver_name: receiverName,
      receiver_pic: receiverPic,
    }),
    sendPushToUser(
      matchReq.senderId,
      "Connection Accepted! 🎉",
      `${receiverName} accepted your request!`,
      `/chat/${user.id}`
    ),
  ]);

  return NextResponse.json({ success: true });
}
