import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeRoomRequest } from "@/lib/db/schema";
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
  const reqId = Number(id);

  const [rr] = await db
    .select()
    .from(homeRoomRequest)
    .where(eq(homeRoomRequest.id, reqId))
    .limit(1);

  if (!rr) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  if (rr.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  await db
    .update(homeRoomRequest)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(homeRoomRequest.id, reqId));

  return NextResponse.json({ success: true });
}
