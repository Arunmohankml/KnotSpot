import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeCommunity,
  homeCommunityMember,
  homeCommunityMute,
  homeProfile,
} from "@/lib/db/schema";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";
import { getCommunityImageUrl } from "@/app/api/communities/list/route";

export async function GET(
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

  const [muteRow, cntRow] = await Promise.all([
    db
      .select()
      .from(homeCommunityMute)
      .where(
        and(
          eq(homeCommunityMute.communityId, community.id),
          eq(homeCommunityMute.userId, user.id)
        )
      )
      .limit(1),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(homeCommunityMember)
      .where(eq(homeCommunityMember.communityId, community.id)),
  ]);

  let membersList: Array<{
    user_id: number;
    name: string;
    avatar: string;
    student_details: string;
    is_me: boolean;
  }> = [];

  if (!community.isAnonymous) {
    const members = await db
      .select()
      .from(homeCommunityMember)
      .where(eq(homeCommunityMember.communityId, community.id))
      .orderBy(desc(homeCommunityMember.joinedAt));
    const memberIds = members.map((m) => m.userId);
    const [users, profiles] = memberIds.length
      ? await Promise.all([
          db.select().from(authUser).where(inArray(authUser.id, memberIds)),
          db.select().from(homeProfile).where(inArray(homeProfile.userId, memberIds)),
        ])
      : [[], []];
    const uMap = new Map(users.map((u) => [u.id, u]));
    const pMap = new Map(profiles.map((p) => [p.userId, p]));

    membersList = members.map((m) => {
      const p = pMap.get(m.userId);
      const u = uMap.get(m.userId);
      const name = getDisplayName(p?.name, u?.email);
      const campusDisp = formatCampusDisplay(p?.campus);
      const details = [campusDisp, p?.course, p?.clgYear ? `Year ${p.clgYear}` : ""]
        .filter(Boolean)
        .join(" · ");
      return {
        user_id: m.userId,
        name,
        avatar: getProfilePicThumbUrl(p?.profilePic, name),
        student_details: details,
        is_me: m.userId === user.id,
      };
    });
  }

  return NextResponse.json({
    success: true,
    community: {
      id: community.id,
      name: community.name,
      slug: community.slug,
      description: community.description,
      image: community.image ? getCommunityImageUrl(community.image, community.name) : "",
      is_anonymous: community.isAnonymous,
      member_count: cntRow[0]?.count ?? community.memberCount,
      is_muted: Boolean(muteRow[0]?.isMuted),
    },
    members: membersList,
  });
}
