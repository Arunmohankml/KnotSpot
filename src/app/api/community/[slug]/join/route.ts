import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeCommunity,
  homeCommunityMember,
  homeCommunityMessage,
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

  const existing = await db
    .select()
    .from(homeCommunityMember)
    .where(
      and(
        eq(homeCommunityMember.communityId, community.id),
        eq(homeCommunityMember.userId, user.id)
      )
    )
    .limit(1);

  const now = new Date();
  let created = false;
  if (existing.length === 0) {
    created = true;
    await db.insert(homeCommunityMember).values({
      communityId: community.id,
      userId: user.id,
      joinedAt: now,
    });
    await db.insert(homeCommunityMessage).values({
      communityId: community.id,
      senderId: user.id,
      kind: "join",
      text: "joined the community",
      timestamp: now,
      senderDeleted: false,
    });
  }

  // Upsert read status
  const readExisting = await db
    .select()
    .from(homeCommunityReadStatus)
    .where(
      and(
        eq(homeCommunityReadStatus.communityId, community.id),
        eq(homeCommunityReadStatus.userId, user.id)
      )
    )
    .limit(1);

  if (readExisting.length > 0) {
    await db
      .update(homeCommunityReadStatus)
      .set({ lastReadAt: now })
      .where(eq(homeCommunityReadStatus.id, readExisting[0].id));
  } else {
    await db.insert(homeCommunityReadStatus).values({
      communityId: community.id,
      userId: user.id,
      lastReadAt: now,
    });
  }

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
    is_member: true,
    created,
    member_count: memberCount,
    chat_url: `/community/${community.slug}`,
  });
}
