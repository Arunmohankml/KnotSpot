import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeMatchRequest, homeProfile } from "@/lib/db/schema";
import { and, eq, or } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ success: false, error: "Admin access required" }, { status: 403 });
  }

  const { userId } = await context.params;
  const targetId = Number(userId);
  if (!targetId) {
    return NextResponse.json({ success: false, error: "Invalid user" }, { status: 400 });
  }

  await db
    .delete(homeMatchRequest)
    .where(
      and(
        eq(homeMatchRequest.status, "accepted"),
        or(
          and(eq(homeMatchRequest.senderId, user.id), eq(homeMatchRequest.receiverId, targetId)),
          and(eq(homeMatchRequest.senderId, targetId), eq(homeMatchRequest.receiverId, user.id))
        )
      )
    );

  const [targetProf] = await db
    .select({ name: homeProfile.name })
    .from(homeProfile)
    .where(eq(homeProfile.userId, targetId))
    .limit(1);

  await triggerPusher(`chat_${targetId}`, "connection_removed", {
    user_id: user.id,
    user_name: user.profile?.displayName || "Admin",
  });

  return NextResponse.json({ success: true, target_name: targetProf?.name || "User" });
}
