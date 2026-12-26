import { NextRequest, NextResponse } from "next/server";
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
  homeQuestionSuggestion,
  homeQuestionVote,
  homeVoiceParticipant,
  homeVoiceRoom,
} from "@/lib/db/schema";
import { and, asc, desc, eq, gte, inArray, lt, or, sql } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

// Shared in-memory server cache for public/global Home widgets (30s TTL)
// Keeps pool usage tiny and makes Home load in <50ms on warm hits.
interface GlobalHomeCache {
  ts: number;
  totalUsers: number;
  ads: Array<{ id: number; title: string; image_url: string; link_url: string }>;
  giveaway: {
    is_active: boolean;
    count: number;
    show_timer: boolean;
    timer_end_time: string | null;
  };
  spotlights: Array<{
    id: number;
    user_id: number;
    name: string;
    profile_pic: string;
    instagram_handle: string;
    content_type: string;
    note: string;
    cover_image: string;
  }>;
  upcomingEvents: Array<{
    id: number;
    slug: string;
    title: string;
    poster: string;
    campus: string;
    campus_display: string;
    event_date: string;
    fee_type: string;
    fee_amount: string | null;
    is_past: boolean;
  }>;
  latestConfession: {
    id: number;
    content: string;
    likes_count: number;
    comments_count: number;
    campus_display: string;
    created_at: string;
  } | null;
  latestAnnouncement: {
    id: number;
    text: string;
    created_at: string;
  } | null;
}

let globalHomeCache: GlobalHomeCache | null = null;
let globalHomeInflight: Promise<GlobalHomeCache> | null = null;
const GLOBAL_TTL_MS = 30 * 1000;
let lastAutoQotdDate = "";

const AUTO_QOTD_BANK = [
  {
    questionText: "Best cure for surviving an 8 AM lecture?",
    options: ["Filter coffee ☕", "Backbench nap 😴", "Skipping it 🏃"],
  },
  {
    questionText: "Where is the elite midnight hangout spot on campus?",
    options: ["Night canteen 🍜", "Hostel terrace 🌙", "Friends' room 🃏"],
  },
  {
    questionText: "Internships vs. CGPA — what stresses you out more?",
    options: ["CGPA & attendance 😭", "DSA & placements 💻", "Both equally 💀"],
  },
  {
    questionText: "Ideal weekend plan with your campus gang?",
    options: ["Late-night beach drive 🌊", "Movie marathon in room 🍿", "Street food hopping 🌮"],
  },
];

async function maybeAutoScheduleQotd(todayStr: string) {
  if (lastAutoQotdDate === todayStr) return;
  const istHour = new Date(Date.now() + 5.5 * 3600 * 1000).getUTCHours();
  if (istHour < 9) return;
  lastAutoQotdDate = todayStr;

  try {
    const [existingToday] = await db
      .select({ id: homeDailyQuestion.id })
      .from(homeDailyQuestion)
      .where(eq(homeDailyQuestion.date, todayStr))
      .limit(1);
    if (existingToday) return;

    const [topSuggestion] = await db
      .select()
      .from(homeQuestionSuggestion)
      .where(eq(homeQuestionSuggestion.status, "pending"))
      .orderBy(desc(homeQuestionSuggestion.createdAt))
      .limit(1);

    await db.update(homeDailyQuestion).set({ isActive: false });

    if (topSuggestion && Array.isArray(topSuggestion.options) && topSuggestion.options.length >= 2) {
      await db
        .update(homeQuestionSuggestion)
        .set({ status: "approved" })
        .where(eq(homeQuestionSuggestion.id, topSuggestion.id));
      const [inserted] = await db
        .insert(homeDailyQuestion)
        .values({
          questionText: topSuggestion.questionText,
          isAdminQuestion: false,
          createdById: topSuggestion.suggestedById,
          date: todayStr,
          isActive: true,
          createdAt: new Date(),
        })
        .returning();
      for (let i = 0; i < topSuggestion.options.length; i++) {
        await db.insert(homeQuestionOption).values({
          questionId: inserted.id,
          text: String(topSuggestion.options[i]).slice(0, 200),
          order: i,
        });
      }
    } else {
      const pick = AUTO_QOTD_BANK[Math.floor(Math.random() * AUTO_QOTD_BANK.length)];
      const [inserted] = await db
        .insert(homeDailyQuestion)
        .values({
          questionText: pick.questionText,
          isAdminQuestion: true,
          createdById: null,
          date: todayStr,
          isActive: true,
          createdAt: new Date(),
        })
        .returning();
      for (let i = 0; i < pick.options.length; i++) {
        await db.insert(homeQuestionOption).values({
          questionId: inserted.id,
          text: pick.options[i],
          order: i,
        });
      }
    }
  } catch {
    // ignore auto-schedule errors
  }
}

async function getGlobalHomeData(todayStr: string): Promise<GlobalHomeCache> {
  if (globalHomeCache && Date.now() - globalHomeCache.ts < GLOBAL_TTL_MS) {
    return globalHomeCache;
  }
  if (globalHomeInflight) return globalHomeInflight;

  globalHomeInflight = (async () => {
    try {
      // Run in two small batches so we never exhaust Supabase session pool (max 15)
      const [
        totalUsersRow,
        activeAds,
        giveawayStateRows,
        giveawayCountRow,
        spotlights,
      ] = await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(authUser),
        db
          .select()
          .from(homeAdvertisement)
          .where(eq(homeAdvertisement.isActive, true))
          .orderBy(asc(homeAdvertisement.order), desc(homeAdvertisement.createdAt))
          .limit(6),
        db.select().from(homeGiveawayState).limit(1),
        db.select({ count: sql<number>`count(*)::int` }).from(homeGiveawayEntry),
        db
          .select()
          .from(homeCampusSpotlight)
          .where(eq(homeCampusSpotlight.isActive, true))
          .orderBy(asc(homeCampusSpotlight.order), desc(homeCampusSpotlight.createdAt))
          .limit(4),
      ]);

      const spotUserIds = Array.from(new Set(spotlights.map((s) => s.userId)));
      const [
        upcomingEventsRaw,
        latestConfessions,
        latestAnnouncements,
        spotProfiles,
      ] = await Promise.all([
        db
          .select()
          .from(homeEvent)
          .where(and(eq(homeEvent.status, "approved"), gte(homeEvent.eventDate, todayStr)))
          .orderBy(asc(homeEvent.eventDate), asc(homeEvent.createdAt))
          .limit(6),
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
        spotUserIds.length
          ? db
              .select()
              .from(homeProfile)
              .where(inArray(homeProfile.userId, spotUserIds))
          : Promise.resolve([]),
      ]);

      const eventsFinal =
        upcomingEventsRaw.length > 0
          ? upcomingEventsRaw
          : await db
              .select()
              .from(homeEvent)
              .where(and(eq(homeEvent.status, "approved"), lt(homeEvent.eventDate, todayStr)))
              .orderBy(desc(homeEvent.eventDate), desc(homeEvent.createdAt))
              .limit(3);

      let latestConfession: GlobalHomeCache["latestConfession"] = null;
      if (latestConfessions[0]) {
        const c = latestConfessions[0];
        const [ccRow] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(homeConfessionComment)
          .where(eq(homeConfessionComment.confessionId, c.id));
        latestConfession = {
          id: c.id,
          content: c.content,
          likes_count: c.likesCount,
          comments_count: ccRow?.count ?? 0,
          campus_display: formatCampusDisplay(c.campus),
          created_at: c.createdAt.toISOString(),
        };
      }

      const spotProfileMap = new Map(spotProfiles.map((p) => [p.userId, p]));
      const gw = giveawayStateRows[0];

      const result: GlobalHomeCache = {
        ts: Date.now(),
        totalUsers: (totalUsersRow[0]?.count ?? 0) + 273,
        ads: activeAds.map((a) => ({
          id: a.id,
          title: a.title,
          image_url: a.imageUrl,
          link_url: a.linkUrl,
        })),
        giveaway: {
          is_active: Boolean(gw?.isActive),
          count: (giveawayCountRow[0]?.count ?? 0) + 70,
          show_timer: Boolean(gw?.showTimer),
          timer_end_time: gw?.timerEndTime ? gw.timerEndTime.toISOString() : null,
        },
        spotlights: spotlights.map((s) => {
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
        }),
        upcomingEvents: eventsFinal.map((e) => ({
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
        latestConfession,
        latestAnnouncement: latestAnnouncements[0]
          ? {
              id: latestAnnouncements[0].id,
              text: latestAnnouncements[0].text,
              created_at: latestAnnouncements[0].createdAt.toISOString(),
            }
          : null,
      };
      globalHomeCache = result;
      return result;
    } finally {
      globalHomeInflight = null;
    }
  })();

  return globalHomeInflight;
}

export async function GET(req: NextRequest) {
  const part = req.nextUrl.searchParams.get("part") || "all";
  const todayStr = getTodayISTDateString();

  // Fast global feed-only endpoint (cached 30s on server, no auth bottleneck!)
  if (part === "feed") {
    const g = await getGlobalHomeData(todayStr);
    return NextResponse.json(
      {
        total_users: g.totalUsers,
        ads: g.ads,
        giveaway: g.giveaway,
        spotlights: g.spotlights,
        upcoming_events: g.upcomingEvents,
        latest_confession: g.latestConfession,
        latest_announcement: g.latestAnnouncement,
      },
      {
        headers: { "Cache-Control": "public, max-age=15, stale-while-revalidate=60" },
      }
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  // Non-blocking stale voice cleanup so it never delays response
  const staleCutoff = new Date(Date.now() - 120 * 1000);
  db.delete(homeVoiceParticipant)
    .where(
      or(
        sql`${homeVoiceParticipant.lastHeartbeat} < ${staleCutoff}`,
        and(
          sql`${homeVoiceParticipant.lastHeartbeat} IS NULL`,
          sql`${homeVoiceParticipant.joinedAt} < ${staleCutoff}`
        )
      )
    )
    .catch(() => {});

  // Per-user fast core queries (tiny batch, safe for pooler)
  const [
    sparkRewardEarned,
    voiceRooms,
    voiceParticipants,
    qotdRows,
    unreadFeedbackRow,
    unreadChatRow,
    matchRows,
  ] = await Promise.all([
    checkDailyLoginReward(user.id),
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
          or(
            eq(homeMatchRequest.status, "accepted"),
            eq(homeMatchRequest.status, "pending")
          ),
          or(
            eq(homeMatchRequest.senderId, user.id),
            eq(homeMatchRequest.receiverId, user.id)
          )
        )
      ),
  ]);

  const friendIds = Array.from(
    new Set(
      matchRows
        .filter((m) => m.status === "accepted")
        .map((m) => (m.senderId === user.id ? m.receiverId : m.senderId))
    )
  );
  const pendingSentIds = matchRows
    .filter((m) => m.status === "pending" && m.senderId === user.id)
    .map((m) => m.receiverId);
  const pendingReceivedIds = matchRows
    .filter((m) => m.status === "pending" && m.receiverId === user.id)
    .map((m) => m.senderId);

  const vpUserIds = Array.from(new Set(voiceParticipants.map((p) => p.userId)));

  // Auto-schedule QOTD at/after 9:00 AM IST if none is active & none set for today
  if (!qotdRows[0]) {
    await maybeAutoScheduleQotd(todayStr);
    const refreshed = await db
      .select()
      .from(homeDailyQuestion)
      .where(eq(homeDailyQuestion.isActive, true))
      .orderBy(desc(homeDailyQuestion.date))
      .limit(1);
    if (refreshed[0]) qotdRows.push(refreshed[0]);
  }

  // Hydrate voice profiles + QOTD options in parallel
  const [vpProfiles, qotdOptions] = await Promise.all([
    vpUserIds.length
      ? db.select().from(homeProfile).where(inArray(homeProfile.userId, vpUserIds))
      : Promise.resolve([]),
    qotdRows[0]
      ? db
          .select()
          .from(homeQuestionOption)
          .where(eq(homeQuestionOption.questionId, qotdRows[0].id))
          .orderBy(asc(homeQuestionOption.order))
      : Promise.resolve([]),
  ]);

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

  // Hydrate QOTD votes + questioner in parallel
  let qotdData = null;
  if (qotdRows[0]) {
    const q = qotdRows[0];
    const optIds = qotdOptions.map((o) => o.id);
    const [votes, qpRows] = await Promise.all([
      optIds.length
        ? db
            .select()
            .from(homeQuestionVote)
            .where(inArray(homeQuestionVote.optionId, optIds))
        : Promise.resolve([]),
      !q.isAdminQuestion && q.createdById
        ? db
            .select()
            .from(homeProfile)
            .where(eq(homeProfile.userId, q.createdById))
            .limit(1)
        : Promise.resolve([]),
    ]);

    const totalVotes = votes.length;
    let userVoteOptionId: number | null = null;
    const countMap = new Map<number, number>();
    for (const v of votes) {
      countMap.set(v.optionId, (countMap.get(v.optionId) || 0) + 1);
      if (v.userId === user.id) userVoteOptionId = v.optionId;
    }

    const questioner: {
      type: "knotspot" | "user";
      id?: number;
      name?: string;
      avatar?: string;
    } =
      !q.isAdminQuestion && q.createdById
        ? {
            type: "user",
            id: q.createdById,
            name: qpRows[0]?.name || "Student",
            avatar: getProfilePicThumbUrl(qpRows[0]?.profilePic, qpRows[0]?.name),
          }
        : { type: "knotspot" };

    qotdData = {
      id: q.id,
      text: q.questionText,
      date: q.date,
      questioner,
      total_votes: totalVotes,
      user_vote: userVoteOptionId,
      options: qotdOptions.map((o) => {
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

  const corePayload = {
    spark_reward_earned: sparkRewardEarned,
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
  };

  if (part === "core") {
    return NextResponse.json(corePayload, {
      headers: { "Cache-Control": "private, max-age=5, stale-while-revalidate=20" },
    });
  }

  const g = await getGlobalHomeData(todayStr);
  return NextResponse.json(
    {
      ...corePayload,
      total_users: g.totalUsers,
      ads: g.ads,
      giveaway: g.giveaway,
      spotlights: g.spotlights,
      upcoming_events: g.upcomingEvents,
      latest_confession: g.latestConfession,
      latest_announcement: g.latestAnnouncement,
    },
    {
      headers: { "Cache-Control": "private, max-age=10, stale-while-revalidate=30" },
    }
  );
}
