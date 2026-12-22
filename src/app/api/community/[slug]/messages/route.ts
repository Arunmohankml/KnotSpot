import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeCommunity,
  homeCommunityMember,
  homeCommunityMessage,
  homeCommunityMute,
  homeCommunityReadStatus,
  homeProfile,
} from "@/lib/db/schema";
import { and, asc, desc, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { getCommunityImageUrl } from "@/app/api/communities/list/route";
import { sendPushToUsers } from "@/lib/firebase-admin";

export async function GET(
  req: NextRequest,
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
    return NextResponse.json({ success: false, error: "Join community first" }, { status: 403 });
  }

  const afterId = Number(req.nextUrl.searchParams.get("after") || 0);
  const beforeId = Number(req.nextUrl.searchParams.get("before") || 0);
  const limit = Math.min(50, Math.max(10, Number(req.nextUrl.searchParams.get("limit") || 25)));
  const sync = req.nextUrl.searchParams.get("sync") === "1";

  const now = new Date();
  const [readExisting] = await db
    .select()
    .from(homeCommunityReadStatus)
    .where(
      and(
        eq(homeCommunityReadStatus.communityId, community.id),
        eq(homeCommunityReadStatus.userId, user.id)
      )
    )
    .limit(1);

  if (readExisting) {
    await db
      .update(homeCommunityReadStatus)
      .set({ lastReadAt: now })
      .where(eq(homeCommunityReadStatus.id, readExisting.id));
  } else {
    await db.insert(homeCommunityReadStatus).values({
      communityId: community.id,
      userId: user.id,
      lastReadAt: now,
    });
  }

  const conditions = [
    eq(homeCommunityMessage.communityId, community.id),
    eq(homeCommunityMessage.senderDeleted, false),
  ];
  if (community.chatClearedAt) {
    conditions.push(gt(homeCommunityMessage.timestamp, community.chatClearedAt));
  }
  if (afterId > 0) {
    conditions.push(gt(homeCommunityMessage.id, afterId));
  } else if (beforeId > 0) {
    conditions.push(lt(homeCommunityMessage.id, beforeId));
  }

  let msgs: Array<typeof homeCommunityMessage.$inferSelect> = [];
  let hasMore = false;
  if (afterId > 0) {
    msgs = await db
      .select()
      .from(homeCommunityMessage)
      .where(and(...conditions))
      .orderBy(asc(homeCommunityMessage.timestamp), asc(homeCommunityMessage.id));
  } else {
    const msgsDesc = await db
      .select()
      .from(homeCommunityMessage)
      .where(and(...conditions))
      .orderBy(desc(homeCommunityMessage.id))
      .limit(limit + 1);
    hasMore = msgsDesc.length > limit;
    msgs = msgsDesc.slice(0, limit).reverse();
  }

  const senderIds = Array.from(new Set(msgs.map((m) => m.senderId)));
  const replyIds = Array.from(
    new Set(msgs.map((m) => m.replyToId).filter((id): id is number => Boolean(id)))
  );

  const [users, profiles, replyRows, cntRow] = await Promise.all([
    senderIds.length ? db.select().from(authUser).where(inArray(authUser.id, senderIds)) : [],
    senderIds.length ? db.select().from(homeProfile).where(inArray(homeProfile.userId, senderIds)) : [],
    replyIds.length ? db.select().from(homeCommunityMessage).where(inArray(homeCommunityMessage.id, replyIds)) : [],
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(homeCommunityMember)
      .where(eq(homeCommunityMember.communityId, community.id)),
  ]);

  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));
  const replyMap = new Map(replyRows.map((r) => [r.id, r]));

  const getSenderMeta = (uid: number) => {
    if (community.isAnonymous) {
      return {
        name: "Anonymous",
        avatar: "https://ui-avatars.com/api/?name=A&background=2b2e29&color=c5eb52&size=128",
      };
    }
    const p = pMap.get(uid);
    const u = uMap.get(uid);
    const name = getDisplayName(p?.name, u?.email);
    return {
      name,
      avatar: getProfilePicThumbUrl(p?.profilePic, name),
    };
  };

  const serialized = msgs.map((m) => {
    const sm = getSenderMeta(m.senderId);
    const parent = m.replyToId ? replyMap.get(m.replyToId) : null;
    const parentSender = parent ? getSenderMeta(parent.senderId) : null;

    let displayText = m.text;
    if (m.kind === "join") {
      displayText = community.isAnonymous
        ? "A member joined the community"
        : `${sm.name} joined the community`;
    } else if (m.kind === "leave") {
      displayText = community.isAnonymous
        ? "A member left the community"
        : `${sm.name} left the community`;
    }

    return {
      id: m.id,
      text: displayText,
      kind: m.kind,
      sender_id: community.isAnonymous ? null : m.senderId,
      sender_name: sm.name,
      sender_avatar: sm.avatar,
      is_mine: m.senderId === user.id,
      timestamp: m.timestamp.toISOString(),
      reply_to: parent
        ? {
            id: parent.id,
            text: parent.text,
            sender_name: parentSender?.name || "Member",
          }
        : null,
    };
  });

  let allIds: number[] | undefined;
  if (sync) {
    const allRows = await db
      .select({ id: homeCommunityMessage.id })
      .from(homeCommunityMessage)
      .where(
        and(
          eq(homeCommunityMessage.communityId, community.id),
          eq(homeCommunityMessage.senderDeleted, false)
        )
      );
    allIds = allRows.map((r) => r.id);
  }

  return NextResponse.json({
    success: true,
    has_more: hasMore,
    community: {
      id: community.id,
      name: community.name,
      slug: community.slug,
      description: community.description,
      image: community.image ? getCommunityImageUrl(community.image, community.name) : "",
      is_anonymous: community.isAnonymous,
      member_count: cntRow[0]?.count ?? community.memberCount,
    },
    messages: serialized,
    ...(allIds !== undefined ? { all_ids: allIds } : {}),
  });
}

export async function POST(
  req: NextRequest,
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
    return NextResponse.json({ success: false, error: "Join community first" }, { status: 403 });
  }

  const body = await req.json();
  const text = String(body?.text || "").trim();
  const replyToId = body?.reply_to_id ? Number(body.reply_to_id) : null;

  if (!text) {
    return NextResponse.json({ success: false, error: "Message cannot be empty" }, { status: 400 });
  }

  const now = new Date();
  const [inserted] = await db
    .insert(homeCommunityMessage)
    .values({
      communityId: community.id,
      senderId: user.id,
      text,
      kind: "message",
      replyToId,
      senderDeleted: false,
      timestamp: now,
    })
    .returning();

  // Update read status
  await db
    .update(homeCommunityReadStatus)
    .set({ lastReadAt: now })
    .where(
      and(
        eq(homeCommunityReadStatus.communityId, community.id),
        eq(homeCommunityReadStatus.userId, user.id)
      )
    );

  // Multicast FCM push to unmuted members
  const [members, muted] = await Promise.all([
    db
      .select({ userId: homeCommunityMember.userId })
      .from(homeCommunityMember)
      .where(eq(homeCommunityMember.communityId, community.id)),
    db
      .select({ userId: homeCommunityMute.userId })
      .from(homeCommunityMute)
      .where(
        and(
          eq(homeCommunityMute.communityId, community.id),
          eq(homeCommunityMute.isMuted, true)
        )
      ),
  ]);

  const mutedSet = new Set(muted.map((m) => m.userId));
  const targetUserIds = members
    .map((m) => m.userId)
    .filter((id) => !mutedSet.has(id));

  const senderDisplay = community.isAnonymous
    ? "Anonymous"
    : user.profile?.displayName || user.username;
  const pushBody = community.isAnonymous
    ? text.slice(0, 120)
    : `${senderDisplay}: ${text.slice(0, 100)}`;

  sendPushToUsers(
    targetUserIds,
    user.id,
    community.name,
    pushBody,
    `/community/${community.slug}`
  ).catch(() => {});

  return NextResponse.json({
    success: true,
    message: {
      id: inserted.id,
      text: inserted.text,
      kind: inserted.kind,
      sender_id: community.isAnonymous ? null : user.id,
      sender_name: senderDisplay,
      sender_avatar: community.isAnonymous
        ? "https://ui-avatars.com/api/?name=A&background=2b2e29&color=c5eb52&size=128"
        : user.profile?.profilePicThumbUrl || "",
      is_mine: true,
      timestamp: inserted.timestamp.toISOString(),
    },
  });
}
