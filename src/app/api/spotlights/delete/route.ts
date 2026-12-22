import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeCampusSpotlight } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const body = await req.json();
  const id = Number(body?.spotlight_id);
  const [spot] = await db
    .select()
    .from(homeCampusSpotlight)
    .where(eq(homeCampusSpotlight.id, id))
    .limit(1);

  if (!spot) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  if (spot.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await db.delete(homeCampusSpotlight).where(eq(homeCampusSpotlight.id, id));
  return NextResponse.json({ success: true, message: "Spotlight deleted." });
}
