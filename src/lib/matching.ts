import { db } from "./db";
import {
  authUser,
  homeProfile,
  homeQuestion,
  homeOption,
  homeUserAnswer,
  homeDailyMatchAction,
  homeMatchRequest,
} from "./db/schema";
import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { parseTags } from "./auth";
import { getTodayISTDateString } from "./auth";

export const NEW_USER_PRIORITY_ANSWER_LIMIT = 50;
// Rollout date matching migration 0066
const PRIORITY_ROLLOUT_AT = new Date("2026-07-16T00:00:00+05:30");

export function getQuizRoundSize(gender?: string | null): number {
  return gender === "female" ? 6 : 10;
}

export function getDailyMatchActionLimit(gender?: string | null): number {
  return gender === "female" ? 13 : 8;
}

export async function getDailyMatchRemaining(
  userId: number,
  gender?: string | null
): Promise<{ used: number; limit: number; remaining: number }> {
  const limit = getDailyMatchActionLimit(gender);
  const today = getTodayISTDateString();
  const rows = await db
    .select({ id: homeDailyMatchAction.id })
    .from(homeDailyMatchAction)
    .where(
      and(
        eq(homeDailyMatchAction.userId, userId),
        eq(homeDailyMatchAction.date, today)
      )
    );
  const used = rows.length;
  return { used, limit, remaining: Math.max(0, limit - used) };
}

export async function getUnansweredQuizQuestions(userId: number, limit: number) {
  const [userRow] = await db
    .select({ dateJoined: authUser.dateJoined })
    .from(authUser)
    .where(eq(authUser.id, userId))
    .limit(1);

  const answeredRows = await db
    .select({ questionId: homeUserAnswer.questionId })
    .from(homeUserAnswer)
    .where(eq(homeUserAnswer.userId, userId));

  const answeredIds = answeredRows.map((r) => r.questionId);
  const usePriorityMix =
    userRow &&
    userRow.dateJoined >= PRIORITY_ROLLOUT_AT &&
    answeredIds.length < NEW_USER_PRIORITY_ANSWER_LIMIT;

  let selectedQuestions: Array<typeof homeQuestion.$inferSelect> = [];

  if (usePriorityMix) {
    const priorityTarget = Math.floor(limit / 2);
    const nonPriorityTarget = limit - priorityTarget;

    const pWhere = answeredIds.length
      ? and(eq(homeQuestion.isPriority, true), notInArray(homeQuestion.id, answeredIds))
      : eq(homeQuestion.isPriority, true);
    const pQs = await db
      .select()
      .from(homeQuestion)
      .where(pWhere)
      .orderBy(asc(homeQuestion.id))
      .limit(priorityTarget);

    const npWhere = answeredIds.length
      ? and(eq(homeQuestion.isPriority, false), notInArray(homeQuestion.id, answeredIds))
      : eq(homeQuestion.isPriority, false);
    const npQs = await db
      .select()
      .from(homeQuestion)
      .where(npWhere)
      .orderBy(asc(homeQuestion.id))
      .limit(nonPriorityTarget);

    selectedQuestions = [...pQs, ...npQs];
    if (selectedQuestions.length < limit) {
      const excludeIds = [
        ...answeredIds,
        ...selectedQuestions.map((q) => q.id),
      ];
      const extraWhere = excludeIds.length
        ? notInArray(homeQuestion.id, excludeIds)
        : undefined;
      const extras = await db
        .select()
        .from(homeQuestion)
        .where(extraWhere)
        .orderBy(asc(homeQuestion.id))
        .limit(limit - selectedQuestions.length);
      selectedQuestions = [...selectedQuestions, ...extras];
    }
  } else {
    const whereClause = answeredIds.length
      ? notInArray(homeQuestion.id, answeredIds)
      : undefined;
    selectedQuestions = await db
      .select()
      .from(homeQuestion)
      .where(whereClause)
      .orderBy(asc(homeQuestion.id))
      .limit(limit);
  }

  if (selectedQuestions.length === 0) return [];

  const qIds = selectedQuestions.map((q) => q.id);
  const options = await db
    .select()
    .from(homeOption)
    .where(inArray(homeOption.questionId, qIds))
    .orderBy(asc(homeOption.id));

  const optMap = new Map<number, Array<{ id: number; text: string }>>();
  for (const o of options) {
    const arr = optMap.get(o.questionId) || [];
    arr.push({ id: o.id, text: o.text });
    optMap.set(o.questionId, arr);
  }

  return selectedQuestions.map((q) => ({
    id: q.id,
    text: q.text,
    options: optMap.get(q.id) || [],
  }));
}

export function calculateIntelligentMatch(params: {
  userProfile: typeof homeProfile.$inferSelect;
  candProfile: typeof homeProfile.$inferSelect;
  userAnswers: Map<number, number>;
  candAnswers: Map<number, number>;
}): { score: number; reasons: string[] } {
  const { userProfile, candProfile, userAnswers, candAnswers } = params;
  const reasons: string[] = [];

  // 1. Quiz Score (max 50)
  let commonCount = 0;
  let sameCount = 0;
  for (const [qid, oid] of userAnswers.entries()) {
    const candOid = candAnswers.get(qid);
    if (candOid !== undefined) {
      commonCount++;
      if (candOid === oid) sameCount++;
    }
  }
  let quizScore = 0;
  if (commonCount >= 5) {
    quizScore = Math.min(50, (sameCount / commonCount) * 50);
  } else if (commonCount >= 1) {
    quizScore = Math.min(50, (sameCount / commonCount) * 25);
  }
  reasons.push(`Quiz: ${sameCount}/${commonCount} match -> ${quizScore.toFixed(1)}/50`);

  // 2. Profile Score (max 30)
  let profileScore = 0;
  if (userProfile.age && candProfile.age) {
    const diff = Math.abs(userProfile.age - candProfile.age);
    if (diff === 0) profileScore += 4;
    else if (diff === 1) profileScore += 3;
    else if (diff === 2) profileScore += 2;
  }
  if (userProfile.campus && userProfile.campus === candProfile.campus) {
    profileScore += 6;
    reasons.push(`Same campus (${userProfile.campus}) +6`);
  }

  const userMothers = new Set(parseTags(userProfile.motherTongues));
  const candMothers = new Set(parseTags(candProfile.motherTongues));
  const motherOverlap = [...userMothers].filter((x) => candMothers.has(x));
  if (motherOverlap.length > 0) {
    profileScore += 6;
    reasons.push(`Mother tongue overlap (${motherOverlap.join(", ")}) +6`);
  }

  const userLangs = new Set(parseTags(userProfile.languages));
  const candLangs = new Set(parseTags(candProfile.languages));
  const langOverlap = [...userLangs].filter((x) => candLangs.has(x));
  if (langOverlap.length > 0) {
    profileScore += 4;
    reasons.push(`Shared language (${langOverlap.join(", ")}) +4`);
  }

  const userInts = new Set(parseTags(userProfile.interestTags));
  const candInts = new Set(parseTags(candProfile.interestTags));
  const intOverlap = [...userInts].filter((x) => candInts.has(x));
  const intPts = Math.min(8, intOverlap.length * 2);
  if (intPts > 0) {
    profileScore += intPts;
    reasons.push(`Shared interests (${intOverlap.join(", ")}) +${intPts}`);
  }

  if (userProfile.lookingFor && userProfile.lookingFor === candProfile.lookingFor) {
    profileScore += 2;
    reasons.push(`Same goal (${userProfile.lookingFor}) +2`);
  }
  profileScore = Math.min(30, profileScore);

  // 3. Preference Score (max 20)
  let prefScore = 0;
  if (
    userProfile.prefGender === "any" ||
    userProfile.prefGender === candProfile.gender
  ) {
    prefScore += 8;
  }
  if (
    candProfile.prefGender === "any" ||
    candProfile.prefGender === userProfile.gender
  ) {
    prefScore += 5;
  }
  if (userProfile.prefCampus && userProfile.prefCampus === candProfile.campus) {
    prefScore += 3;
  }
  const userPrefLangs = new Set(parseTags(userProfile.prefLanguages));
  const candAllLangs = new Set([...candLangs, ...candMothers]);
  if (
    userPrefLangs.has("any languages") ||
    userPrefLangs.has("any language") ||
    userPrefLangs.has("any") ||
    [...userPrefLangs].some((l) => candAllLangs.has(l))
  ) {
    prefScore += 4;
  }
  prefScore = Math.min(20, prefScore);

  const finalScore = Math.max(
    0,
    Math.min(100, Math.round(quizScore + profileScore + prefScore))
  );
  reasons.push(`Total compatibility: ${finalScore}%`);
  return { score: finalScore, reasons };
}

export async function reserveMatchAction(params: {
  userId: number;
  receiverId: number;
  gender?: string | null;
  status: "pending" | "skipped";
}): Promise<{
  ok: boolean;
  alreadyExists?: boolean;
  existingStatus?: string;
  limitReached?: boolean;
  dailyRemaining: number;
  dailyLimit: number;
}> {
  const { userId, receiverId, gender, status } = params;
  const limit = getDailyMatchActionLimit(gender);
  const today = getTodayISTDateString();
  const actionType = status === "pending" ? "connect" : "skip";

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM home_profile WHERE user_id = ${userId} FOR UPDATE`
    );

    const existingReq = await tx
      .select()
      .from(homeMatchRequest)
      .where(
        and(
          eq(homeMatchRequest.senderId, userId),
          eq(homeMatchRequest.receiverId, receiverId)
        )
      )
      .limit(1);

    const todayActions = await tx
      .select({ id: homeDailyMatchAction.id })
      .from(homeDailyMatchAction)
      .where(
        and(
          eq(homeDailyMatchAction.userId, userId),
          eq(homeDailyMatchAction.date, today)
        )
      );

    if (existingReq.length > 0) {
      return {
        ok: true,
        alreadyExists: true,
        existingStatus: existingReq[0].status,
        dailyRemaining: Math.max(0, limit - todayActions.length),
        dailyLimit: limit,
      };
    }

    if (todayActions.length >= limit) {
      return {
        ok: false,
        limitReached: true,
        dailyRemaining: 0,
        dailyLimit: limit,
      };
    }

    await tx.insert(homeMatchRequest).values({
      senderId: userId,
      receiverId,
      status,
      createdAt: new Date(),
    });

    await tx
      .insert(homeDailyMatchAction)
      .values({
        userId,
        targetId: receiverId,
        action: actionType,
        date: today,
        createdAt: new Date(),
      })
      .onConflictDoNothing();

    return {
      ok: true,
      alreadyExists: false,
      dailyRemaining: Math.max(0, limit - (todayActions.length + 1)),
      dailyLimit: limit,
    };
  });
}
