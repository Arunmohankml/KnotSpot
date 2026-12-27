import { NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeBlockedUser,
  homeMatchRequest,
  homeProfile,
  homeSparkStreak,
} from "@/lib/db/schema";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const [blockedRows, pendingRows, acceptedRows] = await Promise.all([
    db
      .select()
      .from(homeBlockedUser)
      .where(or(eq(homeBlockedUser.blockerId, user.id), eq(homeBlockedUser.blockedId, user.id))),
    db
      .select()
      .from(homeMatchRequest)
      .where(and(eq(homeMatchRequest.receiverId, user.id), eq(homeMatchRequest.status, "pending")))
      .orderBy(desc(homeMatchRequest.createdAt)),
    db
      .select()
      .from(homeMatchRequest)
      .where(
        and(
          eq(homeMatchRequest.status, "accepted"),
          or(eq(homeMatchRequest.senderId, user.id), eq(homeMatchRequest.receiverId, user.id))
        )
      )
      .orderBy(desc(homeMatchRequest.createdAt)),
  ]);

  const blockedIds = new Set<number>();
  for (const b of blockedRows) {
    blockedIds.add(b.blockerId === user.id ? b.blockedId : b.blockerId);
  }

  const partnerIdSet = new Set<number>();
  for (const r of pendingRows) partnerIdSet.add(r.senderId);
  for (const r of acceptedRows) {
    const pid = r.senderId === user.id ? r.receiverId : r.senderId;
    if (!blockedIds.has(pid)) partnerIdSet.add(pid);
  }

  const partnerIds = Array.from(partnerIdSet);
  const [users, profiles, streaks] = partnerIds.length
    ? await Promise.all([
        db.select().from(authUser).where(inArray(authUser.id, partnerIds)),
        db.select().from(homeProfile).where(inArray(homeProfile.userId, partnerIds)),
        db
          .select()
          .from(homeSparkStreak)
          .where(or(eq(homeSparkStreak.user1Id, user.id), eq(homeSparkStreak.user2Id, user.id))),
      ])
    : [[], [], []];

  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));
  const streakMap = new Map<number, number>();
  for (const s of streaks) {
    const pid = s.user1Id === user.id ? s.user2Id : s.user1Id;
    streakMap.set(pid, s.streak);
  }

  const requests = pendingRows
    .filter((r) => !blockedIds.has(r.senderId))
    .map((r) => {
      const p = pMap.get(r.senderId);
      const u = uMap.get(r.senderId);
      const name = getDisplayName(p?.name, u?.email, p?.hideName);
      return {
        req_id: r.id,
        user_id: r.senderId,
        name,
        profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
        campus_display: formatCampusDisplay(p?.campus),
        is_face_verified: Boolean(p?.isFaceVerified),
        created_at: r.createdAt.toISOString(),
      };
    });

  const seenMatches = new Set<number>();
  const matches: Array<{
    user_id: number;
    name: string;
    profile_pic: string;
    campus_display: string;
    is_face_verified: boolean;
    streak: number;
  }> = [];

  for (const r of acceptedRows) {
    const pid = r.senderId === user.id ? r.receiverId : r.senderId;
    if (blockedIds.has(pid) || seenMatches.has(pid)) continue;
    seenMatches.add(pid);
    const p = pMap.get(pid);
    const u = uMap.get(pid);
    const name = getDisplayName(p?.name, u?.email);
    matches.push({
      user_id: pid,
      name,
      profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
      campus_display: formatCampusDisplay(p?.campus),
      is_face_verified: Boolean(p?.isFaceVerified),
      streak: streakMap.get(pid) || 0,
    });
  }

  return NextResponse.json({
    success: true,
    requests,
    matches,
  });
}
