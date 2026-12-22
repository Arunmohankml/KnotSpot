import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, updateSessionPayload } from "@/lib/auth";
import { reserveMatchAction } from "@/lib/matching";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ receiverId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { receiverId: rawId } = await context.params;
  const receiverId = Number(rawId);
  if (!receiverId || receiverId === user.id) {
    return NextResponse.json({ success: false, error: "Invalid receiver" }, { status: 400 });
  }

  const res = await reserveMatchAction({
    userId: user.id,
    receiverId,
    gender: user.profile?.gender,
    status: "skipped",
  });

  if (res.limitReached) {
    return NextResponse.json(
      {
        success: false,
        error: "Daily match action limit reached.",
        daily_remaining: 0,
        daily_limit: res.dailyLimit,
      },
      { status: 429 }
    );
  }

  await updateSessionPayload({ currentMatchId: null });

  return NextResponse.json({
    success: true,
    status: res.alreadyExists ? "already_acted" : "skipped",
    daily_remaining: res.dailyRemaining,
    daily_limit: res.dailyLimit,
  });
}
