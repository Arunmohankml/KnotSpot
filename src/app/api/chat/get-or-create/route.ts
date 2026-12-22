import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeConversation, homeMatchRequest } from "@/lib/db/schema";
import { and, eq, or } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const body = await req.json();
  const otherId = Number(body?.other_user_id);
  const source = String(body?.source || "roomie").slice(0, 50);
  const listingId = body?.listing_id ? Number(body.listing_id) : null;
  const requestId = body?.request_id ? Number(body.request_id) : null;

  if (!otherId || otherId === user.id) {
    return NextResponse.json({ success: false, error: "Invalid user" }, { status: 400 });
  }

  const [u1, u2] = user.id < otherId ? [user.id, otherId] : [otherId, user.id];

  let [conv] = await db
    .select()
    .from(homeConversation)
    .where(and(eq(homeConversation.user1Id, u1), eq(homeConversation.user2Id, u2)))
    .limit(1);

  if (!conv) {
    const [inserted] = await db
      .insert(homeConversation)
      .values({
        user1Id: u1,
        user2Id: u2,
        source,
        listingId,
        requestId,
        createdAt: new Date(),
      })
      .returning();
    conv = inserted;
  }

  // Ensure accepted MatchRequest
  const existingMatch = await db
    .select()
    .from(homeMatchRequest)
    .where(
      or(
        and(eq(homeMatchRequest.senderId, user.id), eq(homeMatchRequest.receiverId, otherId)),
        and(eq(homeMatchRequest.senderId, otherId), eq(homeMatchRequest.receiverId, user.id))
      )
    )
    .limit(1);

  if (existingMatch.length > 0) {
    if (existingMatch[0].status !== "accepted") {
      await db
        .update(homeMatchRequest)
        .set({ status: "accepted" })
        .where(eq(homeMatchRequest.id, existingMatch[0].id));
    }
  } else {
    await db.insert(homeMatchRequest).values({
      senderId: user.id,
      receiverId: otherId,
      status: "accepted",
      createdAt: new Date(),
    });
  }

  return NextResponse.json({
    success: true,
    conversation_id: conv.id,
    partner_id: otherId,
  });
}
