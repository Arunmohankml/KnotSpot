import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db, pool } from "@/lib/db";
import {
  homeCommunity,
  homeCommunityMember,
} from "@/lib/db/schema";
import { asc, eq, sql } from "drizzle-orm";
import { applyCloudinaryTransform } from "@/lib/cloudinary";

const SEED_COMMUNITIES = [
  { slug: "knotspot", name: "KnotSpot", description: "Official KnotSpot campus community", isAnonymous: false },
  { slug: "srm", name: "SRM", description: "SRM students across all campuses", isAnonymous: false },
  { slug: "vit", name: "VIT", description: "VIT students across all campuses", isAnonymous: false },
  { slug: "amrita", name: "Amrita", description: "Amrita students across all campuses", isAnonymous: false },
  { slug: "anonymous", name: "Anonymous", description: "Speak freely and anonymously", isAnonymous: true },
];

let seededOnce = false;

export async function ensureSeedCommunities() {
  if (seededOnce) return;
  const existing = await db.select({ slug: homeCommunity.slug }).from(homeCommunity);
  const existingSlugs = new Set(existing.map((e) => e.slug));
  const now = new Date();
  for (const s of SEED_COMMUNITIES) {
    if (!existingSlugs.has(s.slug)) {
      await db.insert(homeCommunity).values({
        name: s.name,
        slug: s.slug,
        description: s.description,
        image: "",
        memberCount: 0,
        isAnonymous: s.isAnonymous,
        createdAt: now,
      });
    }
  }
  seededOnce = true;
}

export function getCommunityImageUrl(image?: string | null, name?: string): string {
  if (image && (image.startsWith("http://") || image.startsWith("https://"))) {
    return applyCloudinaryTransform(image, "f_auto,q_auto,w_400");
  }
  const param = encodeURIComponent(name || "C");
  return `https://ui-avatars.com/api/?name=${param}&background=e8f0d6&color=131512&size=256`;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  await ensureSeedCommunities();

  const [communities, memberRows, countRows] = await Promise.all([
    db.select().from(homeCommunity).orderBy(asc(homeCommunity.name)),
    db
      .select({ communityId: homeCommunityMember.communityId })
      .from(homeCommunityMember)
      .where(eq(homeCommunityMember.userId, user.id)),
    db
      .select({
        communityId: homeCommunityMember.communityId,
        count: sql<number>`count(*)::int`,
      })
      .from(homeCommunityMember)
      .groupBy(homeCommunityMember.communityId),
  ]);

  const joinedSet = new Set(memberRows.map((m) => m.communityId));
  const countMap = new Map(countRows.map((c) => [c.communityId, c.count]));

  const joinedIds = Array.from(joinedSet);
  const unreadByCommunity = new Map<number, number>();
  if (joinedIds.length > 0) {
    const unreadRes = await pool.query(
      `SELECT m.community_id, COUNT(*)::int AS cnt
       FROM home_communitymessage m
       LEFT JOIN home_communityreadstatus r
         ON r.community_id = m.community_id AND r.user_id = $1
       WHERE m.community_id = ANY($2::int[])
         AND m.kind = 'message'
         AND m.sender_id <> $1
         AND (r.last_read_at IS NULL OR m.timestamp > r.last_read_at)
       GROUP BY m.community_id`,
      [user.id, joinedIds]
    );
    for (const row of unreadRes.rows as Array<{ community_id: number; cnt: number }>) {
      if (row.cnt > 0) unreadByCommunity.set(Number(row.community_id), Number(row.cnt));
    }
  }

  let totalUnread = 0;
  const result = communities.map((c) => {
    const isMember = joinedSet.has(c.id);
    const unread = isMember ? unreadByCommunity.get(c.id) || 0 : 0;
    totalUnread += unread;
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      image: c.image ? getCommunityImageUrl(c.image, c.name) : "",
      is_anonymous: c.isAnonymous,
      is_member: isMember,
      member_count: countMap.get(c.id) ?? c.memberCount,
      unread_count: unread,
    };
  });

  result.sort((a, b) => {
    if (a.is_member !== b.is_member) return a.is_member ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return NextResponse.json({
    success: true,
    communities: result,
    total_unread: totalUnread,
  });
}
