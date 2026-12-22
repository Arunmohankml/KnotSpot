import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeRoomListing } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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

  const [listing] = await db
    .select()
    .from(homeRoomListing)
    .where(eq(homeRoomListing.id, listingId))
    .limit(1);

  if (!listing) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  if (listing.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await db
    .update(homeRoomListing)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(homeRoomListing.id, listingId));

  return NextResponse.json({ success: true });
}
