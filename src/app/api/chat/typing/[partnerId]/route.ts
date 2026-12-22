import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { triggerPusher } from "@/lib/pusher";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ partnerId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false }, { status: 403 });
  }
  const { partnerId } = await context.params;
  await triggerPusher(`chat_${user.id}`, "typing", {
    user_id: user.id,
    partner_id: Number(partnerId),
  });
  return NextResponse.json({ success: true });
}
