import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeMessage } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ messageId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { messageId } = await context.params;
  const idNum = Number(messageId);
  if (!idNum) {
    return NextResponse.json({ success: false, error: "Invalid message" }, { status: 400 });
  }

  const [msg] = await db
    .select()
    .from(homeMessage)
    .where(eq(homeMessage.id, idNum))
    .limit(1);

  if (!msg) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  if (msg.senderId !== user.id) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await db.delete(homeMessage).where(eq(homeMessage.id, msg.id));

  await Promise.all([
    triggerPusher(`chat_${msg.receiverId}`, "message_deleted", { id: msg.id }),
    triggerPusher(`chat_${msg.senderId}`, "message_deleted", { id: msg.id }),
  ]);

  return NextResponse.json({ success: true });
}
