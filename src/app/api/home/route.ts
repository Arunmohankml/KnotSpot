import { NextResponse } from "next/server";
import {
  checkDailyLoginReward,
  getCurrentUser,
  getProfilePicThumbUrl,
  getProfilePicUrl,
  getTodayISTDateString,
} from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeAnnouncement,
  homeAdvertisement,
  homeCampusSpotlight,
  homeConfession,
  homeConfessionComment,
  homeDailyQuestion,
  homeEvent,
  homeFeedbackNotification,
  homeGiveawayEntry,
  homeGiveawayState,
  homeMatchRequest,
  homeMessage,
  homeProfile,
  homeQuestionOption,
  homeQuestionVote,
  homeVoiceParticipant,
  homeVoiceRoom,
} from "@/lib/db/schema";
import { and, asc, desc, eq, gte, inArray, lt, or, sql } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const sparkRewardEarned = await checkDailyLoginReward(user.id);
  const todayStr = getTodayISTDateString();
  const staleCutoff = new Date(Date.now() - 120 * 1000);

  // Clean stale voice participants
  await db
    .delete(homeVoiceParticipant)
    .where(
      or(
        sql`${homeVoiceParticipant.lastHeartbeat} < ${staleCutoff}`,
        and(
          sql`${homeVoiceParticipant.lastHeartbeat} IS NULL`,
          sql`${homeVoiceParticipant.joinedAt} < ${staleCutoff}`
        )
      )
    );

  const [
    totalUsersRow,
    latestConfessions,
    latestAnnouncements,
    giveawayStateRows,
    giveawayCountRow,
    spotlights,
    upcomingEvents,
    voiceRooms,
    voiceParticipants,
    qotdRows,
    unreadFeedbackRow,
    unreadChatRow,
    acceptedMatchRows,
    pendingMatchRows,
    activeAds,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(authUser),
    db
      .select()
      .from(homeConfession)
      .where(eq(homeConfession.moderationStatus, "approved"))
      .orderBy(desc(homeConfession.createdAt))
      .limit(1),
    db
      .select()
      .from(homeAnnouncement)
      .orderBy(desc(homeAnnouncement.createdAt))
      .limit(1),
    db.select().from(homeGiveawayState).limit(1),
    db.select({ count: sql<number>`count(*)::int` }).from(homeGiveawayEntry),
    db
      .select()
      .from(homeCampusSpotlight)
      .where(eq(homeCampusSpotlight.isActive, true))
      .orderBy(asc(homeCampusSpotlight.order), desc(homeCampusSpotlight.createdAt))
      .limit(10),
    db
      .select()
      .from(homeEvent)
      .where(and(eq(homeEvent.status, "approved"), gte(homeEvent.eventDate, todayStr)))
      .orderBy(asc(homeEvent.eventDate), asc(homeEvent.createdAt))
      .limit(6),
    db.select().from(homeVoiceRoom).orderBy(asc(homeVoiceRoom.id)),
    db.select().from(homeVoiceParticipant),
    db
      .select()
      .from(homeDailyQuestion)
      .where(eq(homeDailyQuestion.isActive, true))
      .orderBy(desc(homeDailyQuestion.date))
      .limit(1),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(homeFeedbackNotification)
      .where(
        and(
          eq(homeFeedbackNotification.userId, user.id),
          eq(homeFeedbackNotification.isRead, false)
        )
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(homeMessage)
      .where(and(eq(homeMessage.receiverId, user.id), eq(homeMessage.isRead, false))),
    db
      .select()
      .from(homeMatchRequest)
      .where(
        and(
          eq(homeMatchRequest.status, "accepted"),
          or(
            eq(homeMatchRequest.senderId, user.id),
            eq(homeMatchRequest.receiverId, user.id)
          )
        )
      ),
    db
      .select()
      .from(homeMatchRequest)
      .where(
        and(
          eq(homeMatchRequest.status, "pending"),
          or(
            eq(homeMatchRequest.senderId, user.id),
            eq(homeMatchRequest.receiverId, user.id)
          )
        )
      ),
    db
      .select()
      .from(homeAdvertisement)
      .where(eq(homeAdvertisement.isActive, true))
      .orderBy(asc(homeAdvertisement.order), desc(homeAdvertisement.createdAt))
      .limit(6),
  ]);

  const friendIds = Array.from(
    new Set(
      acceptedMatchRows.map((m) =>
        m.senderId === user.id ? m.receiverId : m.senderId
      )
    )
  );
  const pendingSentIds = pendingMatchRows
    .filter((m) => m.senderId === user.id)
    .map((m) => m.receiverId);
  const pendingReceivedIds = pendingMatchRows
    .filter((m) => m.receiverId === user.id)
    .map((m) => m.senderId);

  // Hydrate voice rooms & participants
  const vpUserIds = Array.from(new Set(voiceParticipants.map((p) => p.userId)));
  const vpProfiles = vpUserIds.length
    ? await db
        .select()
        .from(homeProfile)
        .where(inArray(homeProfile.userId, vpUserIds))
    : [];
  const vpProfileMap = new Map(vpProfiles.map((p) => [p.userId, p]));

  const roomsHydrated = voiceRooms.map((r) => {
    const parts = voiceParticipants.filter((p) => p.roomId === r.id);
    return {
      id: r.id,
      name: r.name,
      slug: r.slug,
      max: r.maxCapacity,
      count: parts.length,
      is_full: parts.length >= r.maxCapacity,
      avatars: parts.slice(0, 4).map((p) => {
        const prof = vpProfileMap.get(p.userId);
        return {
          user_id: p.userId,
          name: prof?.name || "User",
          pic: getProfilePicThumbUrl(prof?.profilePic, prof?.name),
          is_muted: p.isMuted,
          is_friend: friendIds.includes(p.userId),
        };
      }),
      friends: parts
        .filter((p) => friendIds.includes(p.userId))
        .map((p) => ({
          id: p.userId,
          name: vpProfileMap.get(p.userId)?.name || "Friend",
        })),
    };
  });

  // Hydrate Spotlights with user profiles
  const spotUserIds = Array.from(new Set(spotlights.map((s) => s.userId)));
  const spotProfiles = spotUserIds.length
    ? await db
        .select()
        .from(homeProfile)
        .where(inArray(homeProfile.userId, spotUserIds))
    : [];
  const spotProfileMap = new Map(spotProfiles.map((p) => [p.userId, p]));

  const spotlightsHydrated = spotlights.map((s) => {
    const prof = spotProfileMap.get(s.userId);
    return {
      id: s.id,
      user_id: s.userId,
      name: prof?.name || "Student",
      profile_pic: getProfilePicThumbUrl(prof?.profilePic, prof?.name),
      instagram_handle: s.instagramHandle,
      content_type: s.contentType,
      note: s.note,
      cover_image: s.coverImage,
    };
  });

  // Hydrate Latest Confession comments count
  let latestConfessionData = null;
  if (latestConfessions[0]) {
    const c = latestConfessions[0];
    const [ccRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(homeConfessionComment)
      .where(eq(homeConfessionComment.confessionId, c.id));
    latestConfessionData = {
      id: c.id,
      content: c.content,
      likes_count: c.likesCount,
      comments_count: ccRow?.count ?? 0,
      campus_display: formatCampusDisplay(c.campus),
      created_at: c.createdAt.toISOString(),
    };
  }

  // Hydrate QOTD
  let qotdData = null;
  if (qotdRows[0]) {
    const q = qotdRows[0];
    const options = await db
      .select()
      .from(homeQuestionOption)
      .where(eq(homeQuestionOption.questionId, q.id))
      .orderBy(asc(homeQuestionOption.order));
    const optIds = options.map((o) => o.id);
    const votes = optIds.length
      ? await db
          .select()
          .from(homeQuestionVote)
          .where(inArray(homeQuestionVote.optionId, optIds))
      : [];
    const totalVotes = votes.length;
    let userVoteOptionId: number | null = null;
    const countMap = new Map<number, number>();
    for (const v of votes) {
      countMap.set(v.optionId, (countMap.get(v.optionId) || 0) + 1);
      if (v.userId === user.id) userVoteOptionId = v.optionId;
    }

    let questioner: {
      type: "knotspot" | "user";
      id?: number;
      name?: string;
      avatar?: string;
    } = { type: "knotspot" };
    if (!q.isAdminQuestion && q.createdById) {
      const [qp] = await db
        .select()
        .from(homeProfile)
        .where(eq(homeProfile.userId, q.createdById))
        .limit(1);
      questioner = {
        type: "user",
        id: q.createdById,
        name: qp?.name || "Student",
        avatar: getProfilePicThumbUrl(qp?.profilePic, qp?.name),
      };
    }

    qotdData = {
      id: q.id,
      text: q.questionText,
      date: q.date,
      questioner,
      total_votes: totalVotes,
      user_vote: userVoteOptionId,
      options: options.map((o) => {
        const vc = countMap.get(o.id) || 0;
        return {
          id: o.id,
          text: o.text,
          order: o.order,
          vote_count: vc,
          percentage: totalVotes > 0 ? Math.round((vc / totalVotes) * 100) : 0,
        };
      }),
    };
  }

  const gw = giveawayStateRows[0];

  return NextResponse.json({
    spark_reward_earned: sparkRewardEarned,
    total_users: (totalUsersRow[0]?.count ?? 0) + 273,
    unread_chat_count: unreadChatRow[0]?.count ?? 0,
    feedback_unread_count: unreadFeedbackRow[0]?.count ?? 0,
    qotd: qotdData,
    voice: {
      rooms: roomsHydrated,
      friend_ids: friendIds,
      pending_sent_ids: pendingSentIds,
      pending_received_ids: pendingReceivedIds,
      me: {
        id: user.id,
        name: user.profile?.displayName || user.username,
        profile_pic: user.profile?.profilePicUrl || getProfilePicUrl(null, user.username),
        is_admin: user.isAdmin,
      },
    },
    upcoming_events: (
      upcomingEvents.length > 0
        ? upcomingEvents
        : await db
            .select()
            .from(homeEvent)
            .where(and(eq(homeEvent.status, "approved"), lt(homeEvent.eventDate, todayStr)))
            .orderBy(desc(homeEvent.eventDate), desc(homeEvent.createdAt))
            .limit(3)
    ).map((e) => ({
      id: e.id,
      slug: e.slug,
      title: e.title,
      poster: e.poster,
      campus: e.campus,
      campus_display: formatCampusDisplay(e.campus),
      event_date: e.eventDate,
      fee_type: e.feeType,
      fee_amount: e.feeAmount ? String(e.feeAmount) : null,
      is_past: e.eventDate < todayStr,
    })),
    giveaway: {
      is_active: Boolean(gw?.isActive),
      count: (giveawayCountRow[0]?.count ?? 0) + 70,
      show_timer: Boolean(gw?.showTimer),
      timer_end_time: gw?.timerEndTime ? gw.timerEndTime.toISOString() : null,
    },
    spotlights: spotlightsHydrated,
    ads: activeAds.map((a) => ({
      id: a.id,
      title: a.title,
      image_url: a.imageUrl,
      link_url: a.linkUrl,
    })),
    latest_confession: latestConfessionData,
    latest_announcement: latestAnnouncements[0]
      ? {
          id: latestAnnouncements[0].id,
          text: latestAnnouncements[0].text,
          created_at: latestAnnouncements[0].createdAt.toISOString(),
        }
      : null,
  });
}
