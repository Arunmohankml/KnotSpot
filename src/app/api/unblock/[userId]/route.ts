import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeBlockedUser } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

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
  if (!blockedId) {
    return NextResponse.json({ success: false, error: "Invalid user" }, { status: 400 });
  }

  await db
    .delete(homeBlockedUser)
    .where(
      and(
        eq(homeBlockedUser.blockerId, user.id),
        eq(homeBlockedUser.blockedId, blockedId)
      )
    );

  return NextResponse.json({ success: true });
}
