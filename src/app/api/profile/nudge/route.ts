import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { triggerPusher } from "@/lib/pusher";
import { sendPushToUser } from "@/lib/firebase-admin";

// Simple in-memory rate limiter to prevent spam nudges (1 per viewer->target per 10m for views, 30s for likes)
const nudgeCooldown = new Map<string, number>();

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const targetUserId = Number(body?.target_user_id);
  const type = body?.type === "prompt_like" ? "prompt_like" : "profile_view";
  const promptText = String(body?.prompt_text || "").trim().slice(0, 100);

  if (!targetUserId || targetUserId === user.id) {
    return NextResponse.json({ success: true, skipped: true });
  }

  const key = `${user.id}:${targetUserId}:${type}:${promptText}`;
  const now = Date.now();
  const ttl = type === "profile_view" ? 10 * 60 * 1000 : 30 * 1000;
  const last = nudgeCooldown.get(key) || 0;
  if (now - last < ttl) {
    return NextResponse.json({ success: true, rate_limited: true });
  }
  nudgeCooldown.set(key, now);

  const fromName = user.profile?.displayName || user.username || "Someone";
  const title =
    type === "prompt_like"
      ? `${fromName} liked your prompt!`
      : `${fromName} viewed your profile`;
  const msgBody =
    type === "prompt_like" && promptText
      ? `“${promptText}”`
      : "Tap to check out their profile on KnotSpot";
  const url = `/profile/${user.id}`;

  void triggerPusher(`chat_${targetUserId}`, "profile_nudge", {
    from_id: user.id,
    from_name: fromName,
    type,
    prompt_text: promptText,
    url,
  });

  if (type === "prompt_like") {
    void sendPushToUser(targetUserId, title, msgBody, url);
  }

  return NextResponse.json({ success: true });
}
