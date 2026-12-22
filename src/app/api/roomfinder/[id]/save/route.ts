import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeSavedRoomListing } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { id } = await context.params;
  const listingId = Number(id);

  const [existing] = await db
    .select()
    .from(homeSavedRoomListing)
    .where(
      and(
        eq(homeSavedRoomListing.listingId, listingId),
        eq(homeSavedRoomListing.userId, user.id)
      )
    )
    .limit(1);

  if (existing) {
    await db.delete(homeSavedRoomListing).where(eq(homeSavedRoomListing.id, existing.id));
    return NextResponse.json({ success: true, saved: false, message: "Removed from saved" });
  }

  await db.insert(homeSavedRoomListing).values({
    userId: user.id,
    listingId,
    createdAt: new Date(),
  });
  return NextResponse.json({ success: true, saved: true, message: "Room saved!" });
}
