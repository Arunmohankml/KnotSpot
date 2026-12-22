import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeCommunity,
  homeCommunityMember,
  homeCommunityMute,
} from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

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

  const [member] = await db
    .select()
    .from(homeCommunityMember)
    .where(
      and(
        eq(homeCommunityMember.communityId, community.id),
        eq(homeCommunityMember.userId, user.id)
      )
    )
    .limit(1);

  if (!member) {
    return NextResponse.json({ success: false, error: "Not a member" }, { status: 403 });
  }

  const [existing] = await db
    .select()
    .from(homeCommunityMute)
    .where(
      and(
        eq(homeCommunityMute.communityId, community.id),
        eq(homeCommunityMute.userId, user.id)
      )
    )
    .limit(1);

  let isMuted = true;
  if (existing) {
    isMuted = !existing.isMuted;
    await db
      .update(homeCommunityMute)
      .set({ isMuted })
      .where(eq(homeCommunityMute.id, existing.id));
  } else {
    await db.insert(homeCommunityMute).values({
      communityId: community.id,
      userId: user.id,
      isMuted: true,
      createdAt: new Date(),
    });
  }

  return NextResponse.json({ success: true, is_muted: isMuted });
}
