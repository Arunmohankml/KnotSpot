import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db, pool } from "@/lib/db";
import {
  authUser,
  homeAnonConversation,
  homeBlockedUser,
  homeConversation,
  homeMatchRequest,
  homeProfile,
  homeSparkStreak,
} from "@/lib/db/schema";
import { ensureAnonChatTables } from "@/lib/anon-chat";
import { and, eq, inArray, or } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const limitParam = Number(req.nextUrl.searchParams.get("limit"));
  const offsetParam = Number(req.nextUrl.searchParams.get("offset"));
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(50, limitParam) : 10;
  const offset = Number.isFinite(offsetParam) && offsetParam >= 0 ? offsetParam : 0;

  await ensureAnonChatTables();

  const [blockedRows, acceptedReqs, convRows, anonConvs] = await Promise.all([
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
    db
      .select()
      .from(homeAnonConversation)
      .where(or(eq(homeAnonConversation.user1Id, user.id), eq(homeAnonConversation.user2Id, user.id))),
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
  const visibleAnonConvs = anonConvs.filter((c) => {
    const pid = c.user1Id === user.id ? c.user2Id : c.user1Id;
    return !blockedIds.has(pid);
  });

  if (partnerIds.length === 0 && visibleAnonConvs.length === 0) {
    return NextResponse.json({ success: true, chats: [], total: 0, has_more: false, total_unread: 0 });
  }

  const revealedAnonPartnerIds = visibleAnonConvs
    .filter((c) => (c.user1Id === user.id ? c.user2Revealed : c.user1Revealed))
    .map((c) => (c.user1Id === user.id ? c.user2Id : c.user1Id));
  const allFetchUserIds = Array.from(new Set([...partnerIds, ...revealedAnonPartnerIds]));
  const anonConvIds = visibleAnonConvs.map((c) => c.id);

  const [users, profiles, latestMsgsRes, unreadMsgsRes, streaks, anonLatestRes, anonUnreadRes] =
    await Promise.all([
      allFetchUserIds.length
        ? db
            .select({ id: authUser.id, email: authUser.email })
            .from(authUser)
            .where(inArray(authUser.id, allFetchUserIds))
        : [],
      allFetchUserIds.length
        ? db
            .select({
              userId: homeProfile.userId,
              name: homeProfile.name,
              hideName: homeProfile.hideName,
              profilePic: homeProfile.profilePic,
              isFaceVerified: homeProfile.isFaceVerified,
            })
            .from(homeProfile)
            .where(inArray(homeProfile.userId, allFetchUserIds))
        : [],
      partnerIds.length
        ? pool.query(
            `SELECT DISTINCT ON (partner_id)
               partner_id, id, sender_id, receiver_id, text, image, is_read, timestamp
             FROM (
               SELECT
                 CASE WHEN sender_id = $1 THEN receiver_id ELSE sender_id END AS partner_id,
                 id, sender_id, receiver_id, text, image, is_read, timestamp
               FROM home_message
               WHERE (sender_id = $1 AND receiver_id = ANY($2::int[]) AND sender_deleted = false)
                  OR (sender_id = ANY($2::int[]) AND receiver_id = $1 AND receiver_deleted = false)
             ) sub
             ORDER BY partner_id, timestamp DESC, id DESC`,
            [user.id, partnerIds]
          )
        : Promise.resolve({ rows: [] }),
      partnerIds.length
        ? pool.query(
            `SELECT sender_id, COUNT(*)::int AS cnt
             FROM home_message
             WHERE receiver_id = $1
               AND sender_id = ANY($2::int[])
               AND is_read = false
               AND receiver_deleted = false
             GROUP BY sender_id`,
            [user.id, partnerIds]
          )
        : Promise.resolve({ rows: [] }),
      partnerIds.length
        ? db
            .select({
              user1Id: homeSparkStreak.user1Id,
              user2Id: homeSparkStreak.user2Id,
              streak: homeSparkStreak.streak,
            })
            .from(homeSparkStreak)
            .where(or(eq(homeSparkStreak.user1Id, user.id), eq(homeSparkStreak.user2Id, user.id)))
        : [],
      anonConvIds.length
        ? pool.query(
            `SELECT DISTINCT ON (conversation_id)
               conversation_id, id, sender_id, text, image, is_read, timestamp
             FROM home_anon_message
             WHERE conversation_id = ANY($1::bigint[])
             ORDER BY conversation_id, timestamp DESC, id DESC`,
            [anonConvIds]
          )
        : Promise.resolve({ rows: [] }),
      anonConvIds.length
        ? pool.query(
            `SELECT conversation_id, COUNT(*)::int AS cnt
             FROM home_anon_message
             WHERE conversation_id = ANY($1::bigint[])
               AND sender_id <> $2
               AND is_read = false
             GROUP BY conversation_id`,
            [anonConvIds, user.id]
          )
        : Promise.resolve({ rows: [] }),
    ]);

  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));
  const streakMap = new Map<number, number>();
  for (const s of streaks) {
    const pid = s.user1Id === user.id ? s.user2Id : s.user1Id;
    streakMap.set(pid, s.streak);
  }

  interface LastMsgRow {
    partner_id: number;
    id: number;
    sender_id: number;
    text: string;
    image: string | null;
    timestamp: Date | string;
  }
  interface AnonLastMsgRow {
    conversation_id: number | string;
    id: number | string;
    sender_id: number;
    text: string;
    image: string | null;
    timestamp: Date | string;
  }

  const lastMsgMap = new Map<number, LastMsgRow>();
  for (const m of latestMsgsRes.rows as LastMsgRow[]) {
    lastMsgMap.set(Number(m.partner_id), m);
  }
  const unreadMap = new Map<number, number>();
  for (const u of unreadMsgsRes.rows as Array<{ sender_id: number; cnt: number }>) {
    unreadMap.set(Number(u.sender_id), Number(u.cnt));
  }

  const anonLastMap = new Map<number, AnonLastMsgRow>();
  for (const am of anonLatestRes.rows as AnonLastMsgRow[]) {
    anonLastMap.set(Number(am.conversation_id), am);
  }
  const anonUnreadMap = new Map<number, number>();
  for (const au of anonUnreadRes.rows as Array<{ conversation_id: number | string; cnt: number }>) {
    anonUnreadMap.set(Number(au.conversation_id), Number(au.cnt));
  }

  const ANON_AVATAR =
    "https://ui-avatars.com/api/?name=A&background=2b2e29&color=c5eb52&size=128";

  const anonChats = visibleAnonConvs.map((c) => {
    const isUser1 = c.user1Id === user.id;
    const pid = isUser1 ? c.user2Id : c.user1Id;
    const partnerRevealed = isUser1 ? c.user2Revealed : c.user1Revealed;
    const myNote = isUser1 ? c.user1Note : c.user2Note;
    const u = partnerRevealed ? uMap.get(pid) : null;
    const p = partnerRevealed ? pMap.get(pid) : null;
    const name = partnerRevealed ? getDisplayName(p?.name, u?.email) : "Anonymous";
    const last = anonLastMap.get(c.id);
    const lastTs = last ? new Date(last.timestamp) : null;
    return {
      partner_id: `anon-${c.id}` as number | string,
      is_anonymous_chat: true,
      is_revealed: partnerRevealed,
      my_note: myNote,
      name,
      profile_pic: partnerRevealed ? getProfilePicThumbUrl(p?.profilePic, name) : ANON_AVATAR,
      is_face_verified: partnerRevealed ? Boolean(p?.isFaceVerified) : false,
      streak: 0,
      unread_count: anonUnreadMap.get(c.id) || 0,
      last_message: last && lastTs
        ? {
            id: Number(last.id),
            text: last.text,
            image: last.image,
            is_mine: Number(last.sender_id) === user.id,
            timestamp: lastTs.toISOString(),
          }
        : null,
      sort_ts: lastTs ? lastTs.getTime() : c.updatedAt.getTime(),
    };
  });

  const normalChats = partnerIds.map((pid) => {
    const u = uMap.get(pid);
    const p = pMap.get(pid);
    const name = getDisplayName(p?.name, u?.email, p?.hideName);
    const last = lastMsgMap.get(pid);
    const lastTs = last ? new Date(last.timestamp) : null;
    return {
      partner_id: pid as number | string,
      is_anonymous_chat: false,
      is_revealed: true,
      name,
      profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
      is_face_verified: Boolean(p?.isFaceVerified),
      streak: streakMap.get(pid) || 0,
      unread_count: unreadMap.get(pid) || 0,
      last_message: last && lastTs
        ? {
            id: Number(last.id),
            text: last.text,
            image: last.image,
            is_mine: Number(last.sender_id) === user.id,
            timestamp: lastTs.toISOString(),
          }
        : null,
      sort_ts: lastTs ? lastTs.getTime() : 0,
    };
  });

  const chats = [...normalChats, ...anonChats];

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
