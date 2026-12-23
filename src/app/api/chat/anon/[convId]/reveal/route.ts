import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeAnonConversation } from "@/lib/db/schema";
import { ensureAnonChatTables } from "@/lib/anon-chat";
import { eq } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ convId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  await ensureAnonChatTables();

  const { convId: rawId } = await context.params;
  const convId = Number(rawId);
  const [conv] = await db
    .select()
    .from(homeAnonConversation)
    .where(eq(homeAnonConversation.id, convId))
    .limit(1);

  if (!conv || (conv.user1Id !== user.id && conv.user2Id !== user.id)) {
    return NextResponse.json({ success: false, error: "Not authorized" }, { status: 403 });
  }

  const isUser1 = conv.user1Id === user.id;
  await db
    .update(homeAnonConversation)
    .set(isUser1 ? { user1Revealed: true } : { user2Revealed: true })
    .where(eq(homeAnonConversation.id, conv.id));

  void triggerPusher(`anon-chat-${conv.id}`, "partner-revealed", {
    by: isUser1 ? "u1" : "u2",
  });

  return NextResponse.json({ success: true, i_revealed: true });
}
