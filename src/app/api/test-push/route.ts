import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sendPushToUser } from "@/lib/firebase-admin";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  await sendPushToUser(
    user.id,
    "KnotSpot Test Notification ⚡",
    "Push notifications are working on your device!",
    "/settings"
  );
  return NextResponse.json({ success: true });
}
