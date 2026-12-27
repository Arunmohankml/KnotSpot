import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  getDisplayName,
  getGalleryImageUrl,
  getProfilePicUrl,
  parseTags,
  updateSessionPayload,
} from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeBlockedUser,
  homeFavoriteMovie,
  homeFavoriteSong,
  homeMatchRequest,
  homeProfile,
  homeProfileImage,
  homeUserAnswer,
} from "@/lib/db/schema";
import { and, asc, eq, inArray, or } from "drizzle-orm";
import { formatCampusDisplay, getCampusNamesByOrg } from "@/lib/campus-config";
import { parseProfilePrompts } from "@/lib/profile-visuals";
import { calculateIntelligentMatch, getDailyMatchRemaining } from "@/lib/matching";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.profile) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const isPreview =
    req.nextUrl.searchParams.get("preview") === "1" &&
    user.email.trim().toLowerCase() === "arunmohankml@gmail.com";

  const prof = user.profile;
  const { remaining, limit } = await getDailyMatchRemaining(user.id, prof.gender);
  if (!isPreview && remaining <= 0) {
    return NextResponse.json({
      success: true,
      no_match: true,
      daily_limit_reached: true,
      daily_remaining: 0,
      daily_limit: limit,
    });
  }

  const [blockedRows, sentReqs, recvReqs, allProfiles, allUsers, userAnswers] =
    await Promise.all([
      db
        .select()
        .from(homeBlockedUser)
        .where(
          or(eq(homeBlockedUser.blockerId, user.id), eq(homeBlockedUser.blockedId, user.id))
        ),
      db.select().from(homeMatchRequest).where(eq(homeMatchRequest.senderId, user.id)),
      db.select().from(homeMatchRequest).where(eq(homeMatchRequest.receiverId, user.id)),
      db
        .select()
        .from(homeProfile)
        .where(and(eq(homeProfile.isDiscoverable, true), eq(homeProfile.isFaceVerified, true))),
      db.select().from(authUser),
      db.select().from(homeUserAnswer).where(eq(homeUserAnswer.userId, user.id)),
    ]);

  const excludedIds = new Set<number>([user.id]);
  for (const b of blockedRows) {
    excludedIds.add(b.blockerId);
    excludedIds.add(b.blockedId);
  }
  for (const r of sentReqs) excludedIds.add(r.receiverId);
  for (const r of recvReqs) {
    if (r.status !== "skipped") excludedIds.add(r.senderId);
  }

  const collegePref = user.session.collegePreference || "";
  const allowedCampuses = collegePref ? new Set(getCampusNamesByOrg(collegePref)) : null;

  const eligible = allProfiles.filter((c) => {
    if (excludedIds.has(c.userId)) return false;
    if (c.isBanned) return false;
    if (allowedCampuses && !allowedCampuses.has(c.campus)) return false;
    if (!c.age || c.age < prof.prefAgeMin || c.age > prof.prefAgeMax) return false;
    const userPrefOk = prof.prefGender === "any" || prof.prefGender === c.gender;
    const candPrefOk =
      c.prefGender === "any" || prof.prefGender === "any" || c.prefGender === prof.gender;
    return userPrefOk && candPrefOk;
  });

  const previewPool = eligible.length > 0 ? eligible : allProfiles.filter((c) => c.userId !== user.id);

  if (!isPreview && eligible.length === 0) {
    return NextResponse.json({
      success: true,
      no_match: true,
      daily_remaining: remaining,
      daily_limit: limit,
    });
  }
  if (isPreview && previewPool.length === 0) {
    return NextResponse.json({
      success: true,
      no_match: true,
      daily_remaining: remaining,
      daily_limit: limit,
    });
  }

  let seenIds = user.session.seenMatchIds || [];
  let chosen: typeof homeProfile.$inferSelect | undefined;

  if (isPreview) {
    chosen = previewPool[Math.floor(Math.random() * previewPool.length)];
  } else if (user.session.currentMatchId) {
    chosen = eligible.find((c) => c.userId === user.session.currentMatchId);
  }

  const userAnsMap = new Map(userAnswers.map((a) => [a.questionId, a.optionId]));
  const candIds = (isPreview ? previewPool : eligible).map((c) => c.userId);
  const candAnswersRows = await db
    .select()
    .from(homeUserAnswer)
    .where(inArray(homeUserAnswer.userId, candIds));
  const candAnsByUser = new Map<number, Map<number, number>>();
  for (const a of candAnswersRows) {
    if (!candAnsByUser.has(a.userId)) candAnsByUser.set(a.userId, new Map());
    candAnsByUser.get(a.userId)!.set(a.questionId, a.optionId);
  }

  if (!chosen) {
    let pool = eligible.filter((c) => !seenIds.includes(c.userId));
    if (pool.length === 0) {
      seenIds = [];
      pool = eligible;
    }
    const scored = pool.map((c) => {
      const cMap = candAnsByUser.get(c.userId) || new Map();
      const { score } = calculateIntelligentMatch({
        userProfile: prof,
        candProfile: c,
        userAnswers: userAnsMap,
        candAnswers: cMap,
      });
      return {
        c,
        score,
        ansCount: cMap.size,
        campusMatch: c.campus === prof.campus ? 1 : 0,
      };
    });
    scored.sort(
      (a, b) =>
        b.score - a.score ||
        b.ansCount - a.ansCount ||
        b.campusMatch - a.campusMatch ||
        b.c.createdAt.getTime() - a.c.createdAt.getTime()
    );
    chosen = scored[0].c;
    seenIds = [...seenIds, chosen.userId];
    await updateSessionPayload({
      currentMatchId: chosen.userId,
      seenMatchIds: seenIds,
    });
  }

  const chosenMap = candAnsByUser.get(chosen.userId) || new Map();
  const { score, reasons } = calculateIntelligentMatch({
    userProfile: prof,
    candProfile: chosen,
    userAnswers: userAnsMap,
    candAnswers: chosenMap,
  });

  const [gallery, movies, songs] = await Promise.all([
    db
      .select()
      .from(homeProfileImage)
      .where(eq(homeProfileImage.profileId, chosen.id))
      .orderBy(asc(homeProfileImage.createdAt)),
    db
      .select()
      .from(homeFavoriteMovie)
      .where(eq(homeFavoriteMovie.userId, chosen.userId))
      .orderBy(asc(homeFavoriteMovie.createdAt)),
    db
      .select()
      .from(homeFavoriteSong)
      .where(eq(homeFavoriteSong.userId, chosen.userId))
      .orderBy(asc(homeFavoriteSong.createdAt)),
  ]);

  const userEmail = allUsers.find((u) => u.id === chosen.userId)?.email;
  const isBlurred = Boolean(chosen.privacyMode);
  const displayName = getDisplayName(
    chosen.name,
    userEmail,
    Boolean(chosen.hideName || isBlurred)
  );
  const pfp = getProfilePicUrl(isBlurred ? null : chosen.profilePic, displayName);
  const allPhotos = isBlurred
    ? [pfp]
    : [pfp, ...gallery.map((g) => getGalleryImageUrl(g.image))].filter(Boolean);

  return NextResponse.json({
    success: true,
    no_match: false,
    score,
    reasons: user.isAdmin ? reasons : [],
    daily_remaining: remaining,
    daily_limit: limit,
    candidate: {
      user_id: chosen.userId,
      name: displayName,
      is_blurred: isBlurred,
      age: chosen.age,
      gender: chosen.gender,
      campus: chosen.campus,
      campus_display: formatCampusDisplay(chosen.campus),
      course: chosen.course,
      clg_year: chosen.clgYear,
      living_place: chosen.livingPlace,
      native_place: chosen.nativePlace,
      looking_for: chosen.lookingFor,
      bio: chosen.bio,
      prompts: parseProfilePrompts(chosen.prompts),
      is_face_verified: chosen.isFaceVerified,
      photos: allPhotos,
      interest_tags_list: parseTags(chosen.interestTags),
      languages_list: parseTags(chosen.languages),
      mother_tongues_list: parseTags(chosen.motherTongues),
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
