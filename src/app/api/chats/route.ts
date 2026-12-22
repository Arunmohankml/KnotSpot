import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeBlockedUser,
  homeConversation,
  homeMatchRequest,
  homeMessage,
  homeProfile,
  homeSparkStreak,
} from "@/lib/db/schema";
import { and, desc, eq, inArray, or } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const limitParam = Number(req.nextUrl.searchParams.get("limit"));
  const offsetParam = Number(req.nextUrl.searchParams.get("offset"));
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(50, limitParam) : 10;
  const offset = Number.isFinite(offsetParam) && offsetParam >= 0 ? offsetParam : 0;

  const [blockedRows, acceptedReqs, convRows] = await Promise.all([
    db
      .select()
      .from(homeBlockedUser)
      .where(or(eq(homeBlockedUser.blockerId, user.id), eq(homeBlockedUser.blockedId, user.id))),
    db
      .select()
      .from(homeMatchRequest)
      .where(
        and(
          eq(homeMatchRequest.status, "accepted"),
          or(eq(homeMatchRequest.senderId, user.id), eq(homeMatchRequest.receiverId, user.id))
        )
      ),
    db
      .select()
      .from(homeConversation)
      .where(or(eq(homeConversation.user1Id, user.id), eq(homeConversation.user2Id, user.id))),
  ]);

  const blockedIds = new Set<number>();
  for (const b of blockedRows) {
    blockedIds.add(b.blockerId === user.id ? b.blockedId : b.blockerId);
  }

  const partnerIdSet = new Set<number>();
  for (const r of acceptedReqs) {
    const pid = r.senderId === user.id ? r.receiverId : r.senderId;
    if (!blockedIds.has(pid)) partnerIdSet.add(pid);
  }
  for (const c of convRows) {
    const pid = c.user1Id === user.id ? c.user2Id : c.user1Id;
    if (!blockedIds.has(pid)) partnerIdSet.add(pid);
  }

  const partnerIds = Array.from(partnerIdSet);
  if (partnerIds.length === 0) {
    return NextResponse.json({ success: true, chats: [], total: 0, has_more: false, total_unread: 0 });
  }

  const [users, profiles, messages, streaks] = await Promise.all([
    db
      .select({ id: authUser.id, email: authUser.email })
      .from(authUser)
      .where(inArray(authUser.id, partnerIds)),
    db
      .select({
        userId: homeProfile.userId,
        name: homeProfile.name,
        profilePic: homeProfile.profilePic,
        isFaceVerified: homeProfile.isFaceVerified,
      })
      .from(homeProfile)
      .where(inArray(homeProfile.userId, partnerIds)),
    db
      .select({
        id: homeMessage.id,
        senderId: homeMessage.senderId,
        receiverId: homeMessage.receiverId,
        text: homeMessage.text,
        image: homeMessage.image,
        isRead: homeMessage.isRead,
        timestamp: homeMessage.timestamp,
      })
      .from(homeMessage)
      .where(
        or(
          and(eq(homeMessage.senderId, user.id), inArray(homeMessage.receiverId, partnerIds), eq(homeMessage.senderDeleted, false)),
          and(inArray(homeMessage.senderId, partnerIds), eq(homeMessage.receiverId, user.id), eq(homeMessage.receiverDeleted, false))
        )
      )
      .orderBy(desc(homeMessage.timestamp)),
    db
      .select({
        user1Id: homeSparkStreak.user1Id,
        user2Id: homeSparkStreak.user2Id,
        streak: homeSparkStreak.streak,
      })
      .from(homeSparkStreak)
      .where(or(eq(homeSparkStreak.user1Id, user.id), eq(homeSparkStreak.user2Id, user.id))),
  ]);

  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));
  const streakMap = new Map<number, number>();
  for (const s of streaks) {
    const pid = s.user1Id === user.id ? s.user2Id : s.user1Id;
    streakMap.set(pid, s.streak);
  }

  const lastMsgMap = new Map<number, (typeof messages)[number]>();
  const unreadMap = new Map<number, number>();

  for (const m of messages) {
    const pid = m.senderId === user.id ? m.receiverId : m.senderId;
    if (!lastMsgMap.has(pid)) lastMsgMap.set(pid, m);
    if (m.receiverId === user.id && !m.isRead) {
      unreadMap.set(pid, (unreadMap.get(pid) || 0) + 1);
    }
  }

  const chats = partnerIds.map((pid) => {
    const u = uMap.get(pid);
    const p = pMap.get(pid);
    const name = getDisplayName(p?.name, u?.email);
    const last = lastMsgMap.get(pid);
    return {
      partner_id: pid,
      name,
      profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
      is_face_verified: Boolean(p?.isFaceVerified),
      streak: streakMap.get(pid) || 0,
      unread_count: unreadMap.get(pid) || 0,
      last_message: last
        ? {
            id: last.id,
            text: last.text,
            image: last.image,
            is_mine: last.senderId === user.id,
            timestamp: last.timestamp.toISOString(),
          }
        : null,
      sort_ts: last ? last.timestamp.getTime() : 0,
    };
  });

  chats.sort((a, b) => b.sort_ts - a.sort_ts);
  const totalUnread = chats.reduce((acc, c) => acc + c.unread_count, 0);
  const sliced = chats.slice(offset, offset + limit);
  return NextResponse.json({
    success: true,
    chats: sliced,
    total: chats.length,
    has_more: offset + sliced.length < chats.length,
    total_unread: totalUnread,
  });
}
