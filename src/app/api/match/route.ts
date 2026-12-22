import { NextResponse } from "next/server";
import {
  getCurrentUser,
  getDisplayName,
  getProfileMissingFields,
  getProfilePicThumbUrl,
  updateSessionPayload,
} from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeBlockedUser,
  homeMatchRequest,
  homeProfile,
  homeUserAnswer,
} from "@/lib/db/schema";
import { and, eq, inArray, or } from "drizzle-orm";
import { formatCampusDisplay, getCampusNamesByOrg } from "@/lib/campus-config";
import {
  calculateIntelligentMatch,
  getDailyMatchRemaining,
  getQuizRoundSize,
  getUnansweredQuizQuestions,
} from "@/lib/matching";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  if (!user.basicComplete || !user.profile) {
    return NextResponse.json({
      success: true,
      needs_basic_profile: true,
    });
  }

  const prof = user.profile;
  const missing = getProfileMissingFields(prof, user.galleryCount);
  const { remaining, limit } = await getDailyMatchRemaining(user.id, prof.gender);

  const pendingReceived = await db
    .select({ id: homeMatchRequest.id })
    .from(homeMatchRequest)
    .where(
      and(eq(homeMatchRequest.receiverId, user.id), eq(homeMatchRequest.status, "pending"))
    );

  if (!prof.isDiscoverable) {
    return NextResponse.json({
      success: true,
      not_discoverable: true,
      is_face_verified: prof.isFaceVerified,
      missing,
      pending_count: pendingReceived.length,
      daily_remaining: remaining,
      daily_limit: limit,
    });
  }

  if (remaining <= 0) {
    return NextResponse.json({
      success: true,
      daily_limit_reached: true,
      pending_count: pendingReceived.length,
      daily_remaining: 0,
      daily_limit: limit,
    });
  }

  const roundSize = getQuizRoundSize(prof.gender);
  const allUserAnswers = await db
    .select()
    .from(homeUserAnswer)
    .where(eq(homeUserAnswer.userId, user.id));
  const currentRound = Math.floor(allUserAnswers.length / roundSize);
  const roundsShown = user.session.roundsShown ?? 0;

  if (currentRound > roundsShown) {
    await updateSessionPayload({ roundsShown: currentRound });
    return NextResponse.json({
      success: true,
      redirect_to_check_match: true,
    });
  }

  const quizQuestions = await getUnansweredQuizQuestions(user.id, roundSize);

  // Build candidate list
  const [blockedRows, sentReqs, recvReqs, allProfiles, allUsers] = await Promise.all([
    db
      .select()
      .from(homeBlockedUser)
      .where(or(eq(homeBlockedUser.blockerId, user.id), eq(homeBlockedUser.blockedId, user.id))),
    db.select().from(homeMatchRequest).where(eq(homeMatchRequest.senderId, user.id)),
    db.select().from(homeMatchRequest).where(eq(homeMatchRequest.receiverId, user.id)),
    db.select().from(homeProfile).where(eq(homeProfile.isDiscoverable, true)),
    db.select().from(authUser),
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
    if (c.isBanned || !c.isFaceVerified) return false;
    if (allowedCampuses && !allowedCampuses.has(c.campus)) return false;
    if (!c.age || c.age < prof.prefAgeMin || c.age > prof.prefAgeMax) return false;
    const userPrefOk = prof.prefGender === "any" || prof.prefGender === c.gender;
    const candPrefOk =
      c.prefGender === "any" || prof.prefGender === "any" || c.prefGender === prof.gender;
    return userPrefOk && candPrefOk;
  });

  const candIds = eligible.map((c) => c.userId);
  const candAnswersRows = candIds.length
    ? await db.select().from(homeUserAnswer).where(inArray(homeUserAnswer.userId, candIds))
    : [];

  const candAnsByUser = new Map<number, Map<number, number>>();
  for (const a of candAnswersRows) {
    if (!candAnsByUser.has(a.userId)) candAnsByUser.set(a.userId, new Map());
    candAnsByUser.get(a.userId)!.set(a.questionId, a.optionId);
  }
  const userAnsMap = new Map(allUserAnswers.map((a) => [a.questionId, a.optionId]));
  const userEmailMap = new Map(allUsers.map((u) => [u.id, u.email]));

  const scored = eligible.map((c) => {
    const cMap = candAnsByUser.get(c.userId) || new Map();
    const { score } = calculateIntelligentMatch({
      userProfile: prof,
      candProfile: c,
      userAnswers: userAnsMap,
      candAnswers: cMap,
    });
    const displayName = getDisplayName(c.name, userEmailMap.get(c.userId));
    return {
      user_id: c.userId,
      name: displayName,
      age: c.age,
      campus: c.campus,
      campus_display: formatCampusDisplay(c.campus),
      course: c.course,
      profile_pic: getProfilePicThumbUrl(c.profilePic, displayName),
      is_face_verified: c.isFaceVerified,
      score,
      cand_ans_count: cMap.size,
      campus_match: c.campus === prof.campus ? 1 : 0,
      created_at: c.createdAt.getTime(),
    };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.cand_ans_count - a.cand_ans_count ||
      b.campus_match - a.campus_match ||
      b.created_at - a.created_at
  );

  return NextResponse.json({
    success: true,
    not_discoverable: false,
    daily_limit_reached: false,
    daily_remaining: remaining,
    daily_limit: limit,
    pending_count: pendingReceived.length,
    round_size: roundSize,
    answered_count: allUserAnswers.length,
    quiz_questions: quizQuestions,
    college_preference: collegePref,
    candidates: scored.slice(0, 20),
  });
}
