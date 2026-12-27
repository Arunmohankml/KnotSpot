import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  getDisplayName,
  getGalleryImageUrl,
  getProfilePicUrl,
  getTodayISTDateString,
  parseTags,
} from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeBlockedUser,
  homeDailySpark,
  homeFavoriteMovie,
  homeFavoriteSong,
  homeMatchRequest,
  homeProfile,
  homeProfileImage,
  homeProfileReveal,
  homeSpark,
  homeSparkStreak,
  homeUserAnswer,
} from "@/lib/db/schema";
import { and, asc, eq, or } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";
import { parseProfilePrompts } from "@/lib/profile-visuals";
import { calculateIntelligentMatch } from "@/lib/matching";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const { userId } = await context.params;
  const targetId = Number(userId);
  if (!targetId) {
    return NextResponse.json({ success: false, error: "Invalid user" }, { status: 400 });
  }

  const [targetUser] = await db
    .select()
    .from(authUser)
    .where(eq(authUser.id, targetId))
    .limit(1);
  const [targetProfile] = await db
    .select()
    .from(homeProfile)
    .where(eq(homeProfile.userId, targetId))
    .limit(1);

  if (!targetUser || !targetProfile) {
    return NextResponse.json({ success: false, error: "Profile not found" }, { status: 404 });
  }

  // Block check
  const blocked = await db
    .select({ id: homeBlockedUser.id })
    .from(homeBlockedUser)
    .where(
      or(
        and(eq(homeBlockedUser.blockerId, user.id), eq(homeBlockedUser.blockedId, targetId)),
        and(eq(homeBlockedUser.blockerId, targetId), eq(homeBlockedUser.blockedId, user.id))
      )
    )
    .limit(1);
  if (blocked.length > 0 && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Profile unavailable" }, { status: 403 });
  }

  const todayStr = getTodayISTDateString();
  const [u1, u2] = user.id < targetId ? [user.id, targetId] : [targetId, user.id];

  const [
    gallery,
    movies,
    songs,
    matchReqs,
    userAns,
    candAns,
    dailySparkToday,
    sparkRow,
    streakRow,
  ] = await Promise.all([
    db
      .select()
      .from(homeProfileImage)
      .where(eq(homeProfileImage.profileId, targetProfile.id))
      .orderBy(asc(homeProfileImage.createdAt)),
    db
      .select()
      .from(homeFavoriteMovie)
      .where(eq(homeFavoriteMovie.userId, targetId))
      .orderBy(asc(homeFavoriteMovie.createdAt)),
    db
      .select()
      .from(homeFavoriteSong)
      .where(eq(homeFavoriteSong.userId, targetId))
      .orderBy(asc(homeFavoriteSong.createdAt)),
    db
      .select()
      .from(homeMatchRequest)
      .where(
        or(
          and(eq(homeMatchRequest.senderId, user.id), eq(homeMatchRequest.receiverId, targetId)),
          and(eq(homeMatchRequest.senderId, targetId), eq(homeMatchRequest.receiverId, user.id))
        )
      ),
    db.select().from(homeUserAnswer).where(eq(homeUserAnswer.userId, user.id)),
    db.select().from(homeUserAnswer).where(eq(homeUserAnswer.userId, targetId)),
    db
      .select()
      .from(homeDailySpark)
      .where(
        and(
          eq(homeDailySpark.senderId, user.id),
          eq(homeDailySpark.receiverId, targetId),
          eq(homeDailySpark.date, todayStr)
        )
      )
      .limit(1),
    db
      .select()
      .from(homeSpark)
      .where(and(eq(homeSpark.senderId, user.id), eq(homeSpark.receiverId, targetId)))
      .limit(1),
    db
      .select()
      .from(homeSparkStreak)
      .where(and(eq(homeSparkStreak.user1Id, u1), eq(homeSparkStreak.user2Id, u2)))
      .limit(1),
  ]);

  let score = 0;
  let reasons: string[] = [];
  if (user.profile) {
    const uMap = new Map(userAns.map((a) => [a.questionId, a.optionId]));
    const cMap = new Map(candAns.map((a) => [a.questionId, a.optionId]));
    const res = calculateIntelligentMatch({
      userProfile: user.profile,
      candProfile: targetProfile,
      userAnswers: uMap,
      candAnswers: cMap,
    });
    score = res.score;
    reasons = res.reasons;
  }

  let matchStatus: "self" | "accepted" | "pending_sent" | "pending_received" | "skipped" | "none" =
    user.id === targetId ? "self" : "none";
  let pendingReqId: number | null = null;
  if (user.id !== targetId) {
    const accepted = matchReqs.find((r) => r.status === "accepted");
    const sent = matchReqs.find((r) => r.senderId === user.id && r.status === "pending");
    const recv = matchReqs.find((r) => r.receiverId === user.id && r.status === "pending");
    const skipped = matchReqs.find((r) => r.senderId === user.id && r.status === "skipped");
    if (accepted) matchStatus = "accepted";
    else if (sent) matchStatus = "pending_sent";
    else if (recv) {
      matchStatus = "pending_received";
      pendingReqId = recv.id;
    } else if (skipped) matchStatus = "skipped";
  }

  let revealAllowed = user.id === targetId;
  if (!revealAllowed && targetProfile.privacyMode) {
    const [rev] = await db
      .select({ id: homeProfileReveal.id })
      .from(homeProfileReveal)
      .where(
        and(
          eq(homeProfileReveal.userId, targetId),
          eq(homeProfileReveal.viewerId, user.id)
        )
      )
      .limit(1);
    revealAllowed = Boolean(rev);
  }
  const isBlurred = Boolean(targetProfile.privacyMode && !revealAllowed);

  return NextResponse.json({
    success: true,
    score,
    reasons: user.isAdmin ? reasons : [],
    match_status: matchStatus,
    pending_req_id: pendingReqId,
    sparked_today: dailySparkToday.length > 0,
    is_sparked: sparkRow.length > 0,
    streak: streakRow[0]?.streak ?? 0,
    profile: {
      user_id: targetUser.id,
      name: getDisplayName(
        targetProfile.name,
        targetUser.email,
        Boolean(targetProfile.hideName || isBlurred)
      ),
      is_blurred: isBlurred,
      profile_pic: getProfilePicUrl(isBlurred ? null : targetProfile.profilePic, targetProfile.name),
      age: targetProfile.age,
      gender: targetProfile.gender,
      campus: targetProfile.campus,
      campus_display: formatCampusDisplay(targetProfile.campus),
      course: targetProfile.course,
      clg_year: targetProfile.clgYear,
      living_place: targetProfile.livingPlace,
      native_place: targetProfile.nativePlace,
      bio: targetProfile.bio,
      prompts: parseProfilePrompts(targetProfile.prompts),
      looking_for: targetProfile.lookingFor,
      is_face_verified: targetProfile.isFaceVerified,
      total_sparks: targetProfile.totalSparks,
      interest_tags_list: parseTags(targetProfile.interestTags),
      languages_list: parseTags(targetProfile.languages),
      mother_tongues_list: parseTags(targetProfile.motherTongues),
      images: isBlurred
        ? []
        : gallery.map((i) => ({
            id: i.id,
            url: getGalleryImageUrl(i.image),
          })),
      favorite_movies: movies.map((m) => ({
        id: m.tmdbId,
        title: m.title,
        poster_url: m.posterUrl,
        release_year: m.releaseYear,
      })),
      favorite_songs: songs.map((s) => ({
        id: s.itunesTrackId,
        title: s.title,
        artist: s.artist,
        album: s.album,
        artwork_url: s.artworkUrl,
      })),
    },
  });
}
