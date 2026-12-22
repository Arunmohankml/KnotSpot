import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeEvent } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const body = await req.json();
  const eventId = Number(body?.event_id);
  const [ev] = await db
    .select()
    .from(homeEvent)
    .where(eq(homeEvent.id, eventId))
    .limit(1);

  if (!ev) {
    return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 });
  }
  if (ev.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await db.delete(homeEvent).where(eq(homeEvent.id, eventId));
  return NextResponse.json({ success: true, message: "Event deleted." });
}
