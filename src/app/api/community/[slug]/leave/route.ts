import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeCommunity,
  homeCommunityMember,
  homeCommunityMessage,
  homeCommunityMute,
  homeCommunityReadStatus,
} from "@/lib/db/schema";
import { and, eq, sql } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { slug } = await context.params;
  const [community] = await db
    .select()
    .from(homeCommunity)
    .where(eq(homeCommunity.slug, slug))
    .limit(1);

  if (!community) {
    return NextResponse.json({ success: false, error: "Community not found" }, { status: 404 });
  }

  const deleted = await db
    .delete(homeCommunityMember)
    .where(
      and(
        eq(homeCommunityMember.communityId, community.id),
        eq(homeCommunityMember.userId, user.id)
      )
    )
    .returning({ id: homeCommunityMember.id });

  if (deleted.length > 0) {
    await db.insert(homeCommunityMessage).values({
      communityId: community.id,
      senderId: user.id,
      kind: "leave",
      text: "left the community",
      timestamp: new Date(),
      senderDeleted: false,
    });
  }

  await Promise.all([
    db
      .delete(homeCommunityMute)
      .where(
        and(
          eq(homeCommunityMute.communityId, community.id),
          eq(homeCommunityMute.userId, user.id)
        )
      ),
    db
      .delete(homeCommunityReadStatus)
      .where(
        and(
          eq(homeCommunityReadStatus.communityId, community.id),
          eq(homeCommunityReadStatus.userId, user.id)
        )
      ),
  ]);

  const [cntRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(homeCommunityMember)
    .where(eq(homeCommunityMember.communityId, community.id));
  const memberCount = cntRow?.count ?? 0;

  await db
    .update(homeCommunity)
    .set({ memberCount })
    .where(eq(homeCommunity.id, community.id));

  return NextResponse.json({
    success: true,
    is_member: false,
    member_count: memberCount,
  });
}
