import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeCommunityMessage } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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
  const [msg] = await db
    .select()
    .from(homeCommunityMessage)
    .where(eq(homeCommunityMessage.id, idNum))
    .limit(1);

  if (!msg) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  const canDelete =
    user.isModerator || (msg.senderId === user.id && msg.kind === "message");
  if (!canDelete) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await db.delete(homeCommunityMessage).where(eq(homeCommunityMessage.id, msg.id));
  return NextResponse.json({ success: true });
}
