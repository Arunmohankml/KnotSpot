import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeDailyQuestion,
  homeQuestionOption,
  homeQuestionVote,
} from "@/lib/db/schema";
import { and, asc, eq, inArray } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const body = await req.json();
  const optionId = Number(body?.option_id);
  if (!optionId) {
    return NextResponse.json({ success: false, error: "Invalid option" }, { status: 400 });
  }

  const [opt] = await db
    .select()
    .from(homeQuestionOption)
    .where(eq(homeQuestionOption.id, optionId))
    .limit(1);

  if (!opt) {
    return NextResponse.json({ success: false, error: "Option not found" }, { status: 404 });
  }

  const [q] = await db
    .select()
    .from(homeDailyQuestion)
    .where(eq(homeDailyQuestion.id, opt.questionId))
    .limit(1);

  if (!q || !q.isActive) {
    return NextResponse.json({ success: false, error: "Question is not active" }, { status: 400 });
  }

  const allOptions = await db
    .select()
    .from(homeQuestionOption)
    .where(eq(homeQuestionOption.questionId, q.id))
    .orderBy(asc(homeQuestionOption.order));
  const allOptIds = allOptions.map((o) => o.id);

  const existing = await db
    .select()
    .from(homeQuestionVote)
    .where(
      and(
        eq(homeQuestionVote.userId, user.id),
        inArray(homeQuestionVote.optionId, allOptIds)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json({ success: false, error: "Already voted" }, { status: 400 });
  }

  await db.insert(homeQuestionVote).values({
    userId: user.id,
    optionId,
    votedAt: new Date(),
  });

  const votes = await db
    .select()
    .from(homeQuestionVote)
    .where(inArray(homeQuestionVote.optionId, allOptIds));

  const totalVotes = votes.length;
  const countMap = new Map<number, number>();
  for (const v of votes) {
    countMap.set(v.optionId, (countMap.get(v.optionId) || 0) + 1);
  }

  return NextResponse.json({
    success: true,
    total_votes: totalVotes,
    user_vote: optionId,
    options: allOptions.map((o) => {
      const vc = countMap.get(o.id) || 0;
      return {
        id: o.id,
        text: o.text,
        order: o.order,
        vote_count: vc,
        percentage: totalVotes > 0 ? Math.round((vc / totalVotes) * 100) : 0,
      };
    }),
  });
}
