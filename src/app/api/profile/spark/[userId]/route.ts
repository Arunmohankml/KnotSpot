import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeProfile, homeSpark } from "@/lib/db/schema";
import { and, eq, sql } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { userId } = await context.params;
  const receiverId = Number(userId);
  if (!receiverId || receiverId === user.id) {
    return NextResponse.json({ success: false, error: "Invalid user" }, { status: 400 });
  }

  const existing = await db
    .select()
    .from(homeSpark)
    .where(and(eq(homeSpark.senderId, user.id), eq(homeSpark.receiverId, receiverId)))
    .limit(1);

  let action: "added" | "removed";
  if (existing.length > 0) {
    await db.delete(homeSpark).where(eq(homeSpark.id, existing[0].id));
    await db
      .update(homeProfile)
      .set({ totalSparks: sql`GREATEST(0, ${homeProfile.totalSparks} - 1)` })
      .where(eq(homeProfile.userId, receiverId));
    action = "removed";
  } else {
    await db.insert(homeSpark).values({
      senderId: user.id,
      receiverId,
      createdAt: new Date(),
    });
    await db
      .update(homeProfile)
      .set({ totalSparks: sql`${homeProfile.totalSparks} + 1` })
      .where(eq(homeProfile.userId, receiverId));
    action = "added";
  }

  const [countRow] = await db
    .select({ totalSparks: homeProfile.totalSparks })
    .from(homeProfile)
    .where(eq(homeProfile.userId, receiverId))
    .limit(1);

  return NextResponse.json({
    success: true,
    action,
    new_count: countRow?.totalSparks ?? 0,
  });
}
