import { db, pool } from "./db";
import { parseTags } from "./auth";
import { homeProfile } from "./db/schema";

export async function getAdminAnalytics(period: string = "30d") {
  const [overviewRes] = (
    await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM auth_user) AS total_users,
        (SELECT COUNT(*) FROM auth_user WHERE is_active = true) AS total_verified,
        (SELECT COUNT(*) FROM home_profile WHERE is_face_verified = true) AS total_face_verified,
        (SELECT COUNT(*) FROM home_profile WHERE is_discoverable = true) AS total_active_users,
        (SELECT COUNT(*) FROM auth_user WHERE last_login >= NOW() - INTERVAL '1 day') AS dau,
        (SELECT COUNT(*) FROM auth_user WHERE last_login >= NOW() - INTERVAL '7 days') AS wau,
        (SELECT COUNT(*) FROM auth_user WHERE last_login >= NOW() - INTERVAL '30 days') AS mau,
        (SELECT COUNT(*) FROM auth_user WHERE date_joined >= CURRENT_DATE) AS new_users_today,
        (SELECT COUNT(*) FROM auth_user WHERE date_joined >= NOW() - INTERVAL '7 days') AS new_users_week,
        (SELECT COUNT(*) FROM auth_user WHERE date_joined >= NOW() - INTERVAL '30 days') AS new_users_month,
        (SELECT COUNT(*) FROM auth_user WHERE date_joined >= NOW() - INTERVAL '14 days' AND date_joined < NOW() - INTERVAL '7 days') AS new_users_prev_week,
        (SELECT COUNT(*) FROM home_matchrequest) AS total_matches,
        (SELECT COUNT(*) FROM home_matchrequest WHERE status = 'accepted') AS accepted_matches,
        (SELECT COUNT(*) FROM home_matchrequest WHERE status = 'rejected') AS rejected_matches,
        (SELECT COUNT(*) FROM home_matchrequest WHERE status = 'pending') AS pending_matches,
        (SELECT COUNT(*) FROM home_matchrequest WHERE status = 'skipped') AS skipped_matches,
        (SELECT COUNT(*) FROM home_matchrequest WHERE created_at >= CURRENT_DATE) AS matches_today,
        (SELECT COUNT(*) FROM home_message) AS total_messages,
        (SELECT COUNT(*) FROM home_message WHERE timestamp >= CURRENT_DATE) AS messages_today,
        (SELECT COUNT(*) FROM home_message WHERE timestamp >= NOW() - INTERVAL '7 days') AS messages_week,
        (SELECT COUNT(*) FROM home_message WHERE timestamp >= NOW() - INTERVAL '30 days') AS messages_month,
        (SELECT COUNT(*) FROM home_conversation) AS total_conversations,
        (SELECT COUNT(*) FROM home_confession) AS total_confessions,
        (SELECT COUNT(*) FROM home_confession WHERE created_at >= CURRENT_DATE) AS confessions_today,
        (SELECT COUNT(*) FROM home_confession WHERE created_at >= NOW() - INTERVAL '7 days') AS confessions_week,
        (SELECT COUNT(*) FROM home_confession WHERE created_at >= NOW() - INTERVAL '30 days') AS confessions_month,
        (SELECT COUNT(*) FROM home_confessioncomment) AS total_comments,
        (SELECT COUNT(*) FROM home_confessioncomment WHERE created_at >= CURRENT_DATE) AS comments_today,
        (SELECT COALESCE(SUM(likes_count), 0) FROM home_confession) AS total_confession_likes,
        (SELECT COUNT(*) FROM home_confessionreport) AS confession_reports,
        (SELECT COUNT(*) FROM home_confession WHERE is_flagged = true) AS flagged_confessions,
        (SELECT COUNT(*) FROM home_confession WHERE moderation_status = 'pending_review') AS pending_confessions,
        (SELECT COUNT(*) FROM home_confession WHERE moderation_status = 'rejected') AS rejected_confessions,
        (SELECT COUNT(*) FROM home_voiceparticipant WHERE joined_at >= CURRENT_DATE) AS voice_joins_today,
        (SELECT COUNT(*) FROM home_voiceparticipant WHERE joined_at >= NOW() - INTERVAL '7 days') AS voice_joins_week,
        (SELECT COUNT(*) FROM home_voiceparticipant WHERE joined_at >= NOW() - INTERVAL '30 days') AS voice_joins_month,
        (SELECT COUNT(*) FROM home_voiceroom) AS total_voice_rooms,
        (SELECT COUNT(*) FROM home_voiceparticipant WHERE last_heartbeat >= NOW() - INTERVAL '5 minutes') AS voice_online,
        (SELECT COUNT(*) FROM home_roomlisting) AS total_listings,
        (SELECT COUNT(*) FROM home_roomlisting WHERE is_active = true) AS active_listings,
        (SELECT COUNT(*) FROM home_roomlisting WHERE created_at >= CURRENT_DATE) AS listings_today,
        (SELECT COUNT(*) FROM home_roomlisting WHERE created_at >= NOW() - INTERVAL '7 days') AS listings_week,
        (SELECT COUNT(*) FROM home_roomlisting WHERE created_at >= NOW() - INTERVAL '30 days') AS listings_month,
        (SELECT COUNT(*) FROM home_roomrequest) AS total_requests,
        (SELECT COUNT(*) FROM home_roomrequest WHERE created_at >= CURRENT_DATE) AS requests_today,
        (SELECT COUNT(*) FROM home_savedroomlisting) AS saved_rooms_count,
        (SELECT COUNT(*) FROM home_spark) AS total_sparks,
        (SELECT COUNT(*) FROM home_giveawayentry) AS total_giveaway_entries,
        (SELECT COUNT(*) FROM home_userreport) AS user_reports_total,
        (SELECT COUNT(*) FROM home_userreport WHERE created_at >= CURRENT_DATE) AS user_reports_today,
        (SELECT COUNT(*) FROM home_userreport WHERE created_at >= NOW() - INTERVAL '7 days') AS user_reports_week,
        (SELECT COUNT(*) FROM home_profile WHERE is_banned = true) AS banned_users,
        (SELECT COUNT(*) FROM home_bannedidentifier WHERE is_shadow_ban = true) AS shadow_banned,
        (SELECT COUNT(*) FROM home_blockeduser) AS blocked_users_count,
        (SELECT COUNT(*) FROM home_profileimage) AS image_count,
        (SELECT COUNT(*) FROM home_fcmtoken) AS fcm_tokens,
        (SELECT COUNT(*) FROM home_knotpost) AS total_knots,
        (SELECT COUNT(*) FROM home_community) AS total_communities
    `)
  ).rows;

  const n = (v: unknown) => Number(v || 0);
  const totalUsers = n(overviewRes.total_users);
  const prevWeek = n(overviewRes.new_users_prev_week);
  const thisWeek = n(overviewRes.new_users_week);
  const newUsersChange =
    prevWeek > 0 ? Math.round(((thisWeek - prevWeek) / prevWeek) * 100) : thisWeek > 0 ? 100 : 0;

  // Profile demographics
  const profiles = await db.select().from(homeProfile);
  const genderCounts: Record<string, number> = { male: 0, female: 0, other: 0, unset: 0 };
  const ageGroups: Record<string, number> = { "18-19": 0, "20-21": 0, "22+": 0 };
  const campusMap = new Map<string, number>();
  const courseMap = new Map<string, number>();
  const langMap = new Map<string, number>();
  const lookingForMap: Record<string, number> = {};
  const verifyMap: Record<string, number> = {};
  let ageSum = 0;
  let ageCnt = 0;
  let discoverableCnt = 0;
  let hiddenCnt = 0;
  let missingBio = 0;
  let completeProfiles = 0;

  for (const p of profiles) {
    const g = (p.gender || "").toLowerCase();
    if (g === "male" || g === "female" || g === "other") genderCounts[g]++;
    else genderCounts.unset++;

    if (p.age) {
      ageSum += p.age;
      ageCnt++;
      if (p.age <= 19) ageGroups["18-19"]++;
      else if (p.age <= 21) ageGroups["20-21"]++;
      else ageGroups["22+"]++;
    }
    if (p.campus) campusMap.set(p.campus, (campusMap.get(p.campus) || 0) + 1);
    if (p.course) courseMap.set(p.course, (courseMap.get(p.course) || 0) + 1);
    for (const l of parseTags(p.languages)) {
      langMap.set(l, (langMap.get(l) || 0) + 1);
    }
    const lf = p.lookingFor || "vibe";
    lookingForMap[lf] = (lookingForMap[lf] || 0) + 1;
    const vs = p.verificationStatus || "pending";
    verifyMap[vs] = (verifyMap[vs] || 0) + 1;

    if (p.isDiscoverable) discoverableCnt++;
    else hiddenCnt++;
    if (!p.bio?.trim()) missingBio++;
    if (
      p.name &&
      p.age &&
      p.gender &&
      p.campus &&
      p.nativePlace &&
      p.profilePic &&
      p.bio?.trim() &&
      p.course?.trim() &&
      p.clgYear &&
      p.interestTags?.trim()
    ) {
      completeProfiles++;
    }
  }

  const topN = (m: Map<string, number>, limit = 10) =>
    Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([label, count]) => ({ label, count }));

  // Growth chart
  const growth = await getGrowthSeries(period);

  // Message 30d growth chart
  const msgChartRes = await pool.query(`
    SELECT TO_CHAR(timestamp AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
    FROM home_message
    WHERE timestamp >= NOW() - INTERVAL '30 days'
    GROUP BY day ORDER BY day ASC
  `);

  // Top active senders
  const topSendersRes = await pool.query(`
    SELECT u.id, COALESCE(NULLIF(p.name, ''), u.email) AS name, COUNT(m.id)::int AS count
    FROM home_message m
    JOIN auth_user u ON u.id = m.sender_id
    LEFT JOIN home_profile p ON p.user_id = u.id
    GROUP BY u.id, p.name, u.email
    ORDER BY count DESC
    LIMIT 10
  `);

  // Popular voice rooms
  const voiceRoomsRes = await pool.query(`
    SELECT r.id, r.name, r.slug, r.max_capacity, COUNT(vp.id)::int AS current_count
    FROM home_voiceroom r
    LEFT JOIN home_voiceparticipant vp ON vp.room_id = r.id AND vp.last_heartbeat >= NOW() - INTERVAL '5 minutes'
    GROUP BY r.id ORDER BY current_count DESC
  `);

  // Top liked confessions
  const topConfessionsRes = await pool.query(`
    SELECT id, LEFT(content, 100) AS preview, likes_count, campus
    FROM home_confession
    ORDER BY likes_count DESC
    LIMIT 5
  `);

  // Room listings by campus
  const roomsByCampusRes = await pool.query(`
    SELECT campus, COUNT(*)::int AS count
    FROM home_roomlisting
    WHERE is_active = true
    GROUP BY campus ORDER BY count DESC LIMIT 10
  `);

  // Journey funnel
  const funnelRes = (
    await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM auth_user) AS registered,
        (SELECT COUNT(*) FROM home_profile WHERE name != '' AND age IS NOT NULL) AS profile_started,
        (SELECT COUNT(*) FROM (SELECT profile_id FROM home_profileimage GROUP BY profile_id HAVING COUNT(*) >= 2) sub) AS two_plus_photos,
        (SELECT COUNT(*) FROM home_profile WHERE TRIM(bio) != '') AS has_bio,
        (SELECT COUNT(*) FROM home_profile WHERE is_face_verified = true) AS face_verified,
        (SELECT COUNT(DISTINCT sender_id) FROM home_matchrequest) AS sent_request,
        (SELECT COUNT(DISTINCT sender_id) FROM home_matchrequest WHERE status = 'accepted') AS got_match,
        (SELECT COUNT(DISTINCT sender_id) FROM home_message) AS sent_message,
        (SELECT COUNT(*) FROM home_profile WHERE is_discoverable = true) AS discoverable
    `)
  ).rows[0];

  // Retention cohort (last 30d)
  const retentionRes = (
    await pool.query(`
      SELECT
        COUNT(*) AS cohort_size,
        COUNT(*) FILTER (WHERE last_login >= date_joined + INTERVAL '1 day') AS day1,
        COUNT(*) FILTER (WHERE last_login >= date_joined + INTERVAL '7 days') AS day7,
        COUNT(*) FILTER (WHERE last_login >= date_joined + INTERVAL '30 days') AS day30
      FROM auth_user
      WHERE date_joined >= NOW() - INTERVAL '60 days'
    `)
  ).rows[0];
  const cohortSize = Math.max(1, n(retentionRes.cohort_size));

  const liveActivity = await getLiveActivity();

  const totalMatches = n(overviewRes.total_matches);
  const acceptedMatches = n(overviewRes.accepted_matches);
  const rejectedMatches = n(overviewRes.rejected_matches);

  return {
    overview: {
      total_users: totalUsers,
      total_verified: n(overviewRes.total_verified),
      total_face_verified: n(overviewRes.total_face_verified),
      total_active_users: n(overviewRes.total_active_users),
      dau: n(overviewRes.dau),
      wau: n(overviewRes.wau),
      mau: n(overviewRes.mau),
      new_users_today: n(overviewRes.new_users_today),
      new_users_week: thisWeek,
      new_users_month: n(overviewRes.new_users_month),
      new_users_change: newUsersChange,
      total_matches: totalMatches,
      matches_today: n(overviewRes.matches_today),
      total_messages: n(overviewRes.total_messages),
      messages_today: n(overviewRes.messages_today),
      total_confessions: n(overviewRes.total_confessions),
      confessions_today: n(overviewRes.confessions_today),
      voice_joins_today: n(overviewRes.voice_joins_today),
      total_listings: n(overviewRes.total_listings),
      total_requests: n(overviewRes.total_requests),
      total_knots: n(overviewRes.total_knots),
      total_communities: n(overviewRes.total_communities),
    },
    user_analytics: {
      gender: genderCounts,
      age_groups: ageGroups,
      avg_age: ageCnt ? Number((ageSum / ageCnt).toFixed(1)) : 0,
      top_campuses: topN(campusMap, 12),
      top_courses: topN(courseMap, 10),
      top_languages: topN(langMap, 10),
      looking_for: lookingForMap,
      verification: verifyMap,
      discoverable: { discoverable: discoverableCnt, hidden: hiddenCnt },
    },
    growth,
    engagement: {
      dau: n(overviewRes.dau),
      wau: n(overviewRes.wau),
      mau: n(overviewRes.mau),
      avg_messages_per_user: totalUsers ? Number((n(overviewRes.total_messages) / totalUsers).toFixed(1)) : 0,
      avg_matches_per_user: totalUsers ? Number((totalMatches / totalUsers).toFixed(1)) : 0,
      active_conversations: n(overviewRes.total_conversations),
      completion_pct: profiles.length ? Math.round((completeProfiles / profiles.length) * 100) : 0,
      missing_bio: missingBio,
    },
    feature_usage: [
      { feature: "Chat Messages", total: n(overviewRes.total_messages), today: n(overviewRes.messages_today) },
      { feature: "Match Requests", total: totalMatches, today: n(overviewRes.matches_today) },
      { feature: "Confessions", total: n(overviewRes.total_confessions), today: n(overviewRes.confessions_today) },
      { feature: "Knots", total: n(overviewRes.total_knots), today: 0 },
      { feature: "Room Listings", total: n(overviewRes.total_listings), today: n(overviewRes.listings_today) },
      { feature: "Sparks", total: n(overviewRes.total_sparks), today: 0 },
      { feature: "Giveaway", total: n(overviewRes.total_giveaway_entries), today: 0 },
    ],
    matching_analytics: {
      total: totalMatches,
      accepted: acceptedMatches,
      rejected: rejectedMatches,
      pending: n(overviewRes.pending_matches),
      skipped: n(overviewRes.skipped_matches),
      acceptance_rate: totalMatches ? Math.round((acceptedMatches / totalMatches) * 100) : 0,
      rejection_rate: totalMatches ? Math.round((rejectedMatches / totalMatches) * 100) : 0,
      sparks_sent: n(overviewRes.total_sparks),
    },
    chat_analytics: {
      today: n(overviewRes.messages_today),
      week: n(overviewRes.messages_week),
      month: n(overviewRes.messages_month),
      total: n(overviewRes.total_messages),
      conversations: n(overviewRes.total_conversations),
      avg_per_conversation: n(overviewRes.total_conversations)
        ? Number((n(overviewRes.total_messages) / n(overviewRes.total_conversations)).toFixed(1))
        : 0,
      top_senders: topSendersRes.rows,
      growth_chart: msgChartRes.rows,
    },
    voice_analytics: {
      total_rooms: n(overviewRes.total_voice_rooms),
      voice_online: n(overviewRes.voice_online),
      joins_today: n(overviewRes.voice_joins_today),
      joins_week: n(overviewRes.voice_joins_week),
      joins_month: n(overviewRes.voice_joins_month),
      popular_rooms: voiceRoomsRes.rows,
    },
    confession_analytics: {
      total: n(overviewRes.total_confessions),
      today: n(overviewRes.confessions_today),
      week: n(overviewRes.confessions_week),
      month: n(overviewRes.confessions_month),
      comments_total: n(overviewRes.total_comments),
      comments_today: n(overviewRes.comments_today),
      total_likes: n(overviewRes.total_confession_likes),
      reports: n(overviewRes.confession_reports),
      flagged: n(overviewRes.flagged_confessions),
      pending_review: n(overviewRes.pending_confessions),
      rejected: n(overviewRes.rejected_confessions),
      most_liked: topConfessionsRes.rows,
    },
    room_finder_analytics: {
      total_listings: n(overviewRes.total_listings),
      active_listings: n(overviewRes.active_listings),
      listings_today: n(overviewRes.listings_today),
      listings_week: n(overviewRes.listings_week),
      listings_month: n(overviewRes.listings_month),
      total_requests: n(overviewRes.total_requests),
      requests_today: n(overviewRes.requests_today),
      saved_count: n(overviewRes.saved_rooms_count),
      by_campus: roomsByCampusRes.rows,
    },
    user_journey: [
      { step: "Registered", count: n(funnelRes.registered) },
      { step: "Profile Started", count: n(funnelRes.profile_started) },
      { step: "2+ Photos", count: n(funnelRes.two_plus_photos) },
      { step: "Has Bio", count: n(funnelRes.has_bio) },
      { step: "Face Verified", count: n(funnelRes.face_verified) },
      { step: "Sent Request", count: n(funnelRes.sent_request) },
      { step: "Got Match", count: n(funnelRes.got_match) },
      { step: "Sent Message", count: n(funnelRes.sent_message) },
      { step: "Discoverable", count: n(funnelRes.discoverable) },
    ],
    moderation_analytics: {
      reports_today: n(overviewRes.user_reports_today),
      reports_week: n(overviewRes.user_reports_week),
      reports_total: n(overviewRes.user_reports_total),
      confession_reports: n(overviewRes.confession_reports),
      banned_users: n(overviewRes.banned_users),
      shadow_banned: n(overviewRes.shadow_banned),
      blocked_users: n(overviewRes.blocked_users_count),
      pending_confessions: n(overviewRes.pending_confessions),
    },
    system_health: {
      image_count: n(overviewRes.image_count),
      fcm_tokens: n(overviewRes.fcm_tokens),
      voice_online: n(overviewRes.voice_online),
      total_profiles: profiles.length,
    },
    retention: {
      cohort_size: n(retentionRes.cohort_size),
      day1: Math.round((n(retentionRes.day1) / cohortSize) * 100),
      day7: Math.round((n(retentionRes.day7) / cohortSize) * 100),
      day30: Math.round((n(retentionRes.day30) / cohortSize) * 100),
    },
    live_activity: liveActivity,
    generated_at: new Date().toISOString(),
  };
}

export async function getGrowthSeries(period: string = "30d") {
  let interval = "30 days";
  let format = "YYYY-MM-DD";
  if (period === "today") {
    interval = "1 day";
    format = "HH24:00";
  } else if (period === "7d") {
    interval = "7 days";
  } else if (period === "90d") {
    interval = "90 days";
    format = "IYYY-IW";
  } else if (period === "1y") {
    interval = "365 days";
    format = "YYYY-MM";
  } else if (period === "all") {
    interval = "3650 days";
    format = "YYYY-MM";
  }

  const res = await pool.query(
    `SELECT TO_CHAR(date_joined AT TIME ZONE 'Asia/Kolkata', $1) AS label, COUNT(*)::int AS count
     FROM auth_user
     WHERE date_joined >= NOW() - $2::interval
     GROUP BY label
     ORDER BY label ASC`,
    [format, interval]
  );
  return res.rows;
}

export async function getLiveActivity() {
  const res = await pool.query(`
    (SELECT 'signup' AS kind, COALESCE(NULLIF(p.name, ''), u.email) AS label, 'Joined KnotSpot' AS detail, u.date_joined AS ts
     FROM auth_user u LEFT JOIN home_profile p ON p.user_id = u.id ORDER BY u.date_joined DESC LIMIT 10)
    UNION ALL
    (SELECT 'confession' AS kind, CASE WHEN c.is_anonymous THEN 'Anonymous' ELSE COALESCE(p.name, 'User') END AS label, LEFT(c.content, 60) AS detail, c.created_at AS ts
     FROM home_confession c LEFT JOIN home_profile p ON p.user_id = c.user_id ORDER BY c.created_at DESC LIMIT 10)
    UNION ALL
    (SELECT 'match' AS kind, COALESCE(p.name, 'User') AS label, 'Matched with connection' AS detail, m.created_at AS ts
     FROM home_matchrequest m LEFT JOIN home_profile p ON p.user_id = m.sender_id WHERE m.status = 'accepted' ORDER BY m.created_at DESC LIMIT 10)
    UNION ALL
    (SELECT 'room' AS kind, COALESCE(p.name, 'User') AS label, r.location AS detail, r.created_at AS ts
     FROM home_roomlisting r LEFT JOIN home_profile p ON p.user_id = r.user_id ORDER BY r.created_at DESC LIMIT 10)
    ORDER BY ts DESC LIMIT 30
  `);
  return res.rows;
}
