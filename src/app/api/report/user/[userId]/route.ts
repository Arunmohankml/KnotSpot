import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeMessage, homeUserReport } from "@/lib/db/schema";
import { and, desc, eq, or } from "drizzle-orm";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { userId } = await context.params;
  const reportedId = Number(userId);
  if (!reportedId || reportedId === user.id) {
    return NextResponse.json({ success: false, error: "Invalid user" }, { status: 400 });
  }

  const body = await req.json();
  const reasons = Array.isArray(body?.reasons) ? body.reasons.map(String) : [];
  const otherReason = String(body?.other_reason || "").trim();

  if (reasons.length === 0 && !otherReason) {
    return NextResponse.json(
      { success: false, error: "Please select at least one reason or describe the issue." },
      { status: 400 }
    );
  }

  const recentMsgs = await db
    .select()
    .from(homeMessage)
    .where(
      or(
        and(eq(homeMessage.senderId, user.id), eq(homeMessage.receiverId, reportedId)),
        and(eq(homeMessage.senderId, reportedId), eq(homeMessage.receiverId, user.id))
      )
    )
    .orderBy(desc(homeMessage.timestamp))
    .limit(50);

  const snapshot = recentMsgs.reverse().map((m) => ({
    sender: m.senderId === user.id ? "Reporter" : "Reported User",
    text: m.text || (m.image ? "[Image]" : ""),
    timestamp: m.timestamp.toISOString(),
  }));

  await db.insert(homeUserReport).values({
    reporterId: user.id,
    reportedUserId: reportedId,
    reasons,
    otherReason,
    chatSnapshot: snapshot,
    createdAt: new Date(),
  });

  return NextResponse.json({ success: true });
}
