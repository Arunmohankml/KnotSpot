import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeFcmToken } from "@/lib/db/schema";
import { eq, ne, and } from "drizzle-orm";
import { sendPushToUser } from "@/lib/firebase-admin";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const token = String(body?.token || "").trim();
    const deviceType = String(body?.device_type || "web").slice(0, 20);
    if (!token) {
      return NextResponse.json({ success: false, error: "Token required" }, { status: 400 });
    }

    await db
      .delete(homeFcmToken)
      .where(and(eq(homeFcmToken.token, token), ne(homeFcmToken.userId, user.id)));

    const existing = await db
      .select({ id: homeFcmToken.id })
      .from(homeFcmToken)
      .where(eq(homeFcmToken.token, token))
      .limit(1);

    const now = new Date();
    if (existing.length > 0) {
      await db
        .update(homeFcmToken)
        .set({ userId: user.id, deviceType, isActive: true, updatedAt: now })
        .where(eq(homeFcmToken.id, existing[0].id));
    } else {
      await db.insert(homeFcmToken).values({
        userId: user.id,
        token,
        deviceType,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("save-fcm-token error:", err);
    return NextResponse.json({ success: false, error: "Failed to save token" }, { status: 500 });
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  await sendPushToUser(
    user.id,
    "KnotSpot Test Notification ⚡",
    "Push notifications are working perfectly!",
    "/settings"
  );
  return NextResponse.json({ success: true });
}
