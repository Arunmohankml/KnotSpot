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
    return NextResponse.json({ success: false }, { status: 403 });
  }
  const { partnerId } = await context.params;
  const pid = Number(partnerId);
  if (!pid) {
    return NextResponse.json({ success: false }, { status: 400 });
  }

  await db
    .update(homeMessage)
    .set({ isRead: true })
    .where(
      and(
        eq(homeMessage.senderId, pid),
        eq(homeMessage.receiverId, user.id),
        eq(homeMessage.isRead, false)
      )
    );

  return NextResponse.json({ success: true });
}
