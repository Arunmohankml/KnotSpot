import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeBlockedUser, homeMatchRequest } from "@/lib/db/schema";
import { and, eq, or } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { userId } = await context.params;
  const blockedId = Number(userId);
  if (!blockedId || blockedId === user.id) {
    return NextResponse.json({ success: false, error: "Invalid user" }, { status: 400 });
  }

  await db
    .insert(homeBlockedUser)
    .values({ blockerId: user.id, blockedId, createdAt: new Date() })
    .onConflictDoNothing();

  await db
    .delete(homeMatchRequest)
    .where(
      or(
        and(eq(homeMatchRequest.senderId, user.id), eq(homeMatchRequest.receiverId, blockedId)),
        and(eq(homeMatchRequest.senderId, blockedId), eq(homeMatchRequest.receiverId, user.id))
      )
    );

  return NextResponse.json({ success: true });
}
