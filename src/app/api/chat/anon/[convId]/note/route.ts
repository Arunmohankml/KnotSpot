import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeAnonConversation } from "@/lib/db/schema";
import { ensureAnonChatTables } from "@/lib/anon-chat";
import { eq } from "drizzle-orm";

export async function POST(
  req: NextRequest,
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

  const body = await req.json().catch(() => ({}));
  const note = String(body?.note || "").trim().slice(0, 60);
  const isUser1 = conv.user1Id === user.id;

  await db
    .update(homeAnonConversation)
    .set(isUser1 ? { user1Note: note } : { user2Note: note })
    .where(eq(homeAnonConversation.id, conv.id));

  return NextResponse.json({ success: true, my_note: note });
}
