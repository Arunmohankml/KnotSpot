import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeBlockedUser, homeConversation, homeMatchRequest } from "@/lib/db/schema";
import { and, eq, or } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";

async function canChat(userId: number, partnerId: number): Promise<boolean> {
  const [blocked] = await db
    .select({ id: homeBlockedUser.id })
    .from(homeBlockedUser)
    .where(
      or(
        and(eq(homeBlockedUser.blockerId, userId), eq(homeBlockedUser.blockedId, partnerId)),
        and(eq(homeBlockedUser.blockerId, partnerId), eq(homeBlockedUser.blockedId, userId))
      )
    )
    .limit(1);
  if (blocked) return false;

  const [matchRow] = await db
    .select({ id: homeMatchRequest.id })
    .from(homeMatchRequest)
    .where(
      and(
        eq(homeMatchRequest.status, "accepted"),
        or(
          and(eq(homeMatchRequest.senderId, userId), eq(homeMatchRequest.receiverId, partnerId)),
          and(eq(homeMatchRequest.senderId, partnerId), eq(homeMatchRequest.receiverId, userId))
        )
      )
    )
    .limit(1);
  if (matchRow) return true;

  const [convRow] = await db
    .select({ id: homeConversation.id })
    .from(homeConversation)
    .where(
      or(
        and(eq(homeConversation.user1Id, userId), eq(homeConversation.user2Id, partnerId)),
        and(eq(homeConversation.user1Id, partnerId), eq(homeConversation.user2Id, userId))
      )
    )
    .limit(1);
  return Boolean(convRow);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ partnerId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 403 });
  }

  const { partnerId } = await context.params;
  const partnerIdNum = Number(partnerId);
  if (!Number.isFinite(partnerIdNum) || partnerIdNum <= 0) {
    return NextResponse.json({ success: false, error: "Invalid partner" }, { status: 400 });
  }

  const allowed = await canChat(user.id, partnerIdNum);
  if (!allowed) {
    return NextResponse.json({ success: false, error: "Not connected" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "move");
  const board = Array.isArray(body.board) ? body.board.slice(0, 9) : undefined;
  const turn = body.turn === "O" ? "O" : "X";
  const index = typeof body.index === "number" ? body.index : undefined;
  const angle = typeof body.angle === "number" ? body.angle : undefined;
  const target_is_sender = typeof body.target_is_sender === "boolean" ? body.target_is_sender : undefined;
  const wyr = body.wyr && typeof body.wyr === "object" ? body.wyr : undefined;

  await triggerPusher(`chat_${partnerIdNum}`, "xox_event", {
    sender_id: user.id,
    action,
    board,
    turn,
    index,
    angle,
    target_is_sender,
    wyr,
    ts: Date.now(),
  });

  return NextResponse.json({ success: true });
}
