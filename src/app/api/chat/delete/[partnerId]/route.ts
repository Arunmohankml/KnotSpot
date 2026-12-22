import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeMessage } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ partnerId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { partnerId } = await context.params;
  const pid = Number(partnerId);
  if (!pid) {
    return NextResponse.json({ success: false, error: "Invalid partner" }, { status: 400 });
  }

  await Promise.all([
    db
      .update(homeMessage)
      .set({ senderDeleted: true })
      .where(and(eq(homeMessage.senderId, user.id), eq(homeMessage.receiverId, pid))),
    db
      .update(homeMessage)
      .set({ receiverDeleted: true })
      .where(and(eq(homeMessage.senderId, pid), eq(homeMessage.receiverId, user.id))),
  ]);

  return NextResponse.json({ success: true });
}
