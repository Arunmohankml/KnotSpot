import { NextResponse } from "next/server";
import { getCurrentUser, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeDailyQuestion,
  homeProfile,
  homeQuestionOption,
  homeQuestionVote,
} from "@/lib/db/schema";
import { asc, desc, eq, inArray } from "drizzle-orm";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const [q] = await db
    .select()
    .from(homeDailyQuestion)
    .where(eq(homeDailyQuestion.isActive, true))
    .orderBy(desc(homeDailyQuestion.date))
    .limit(1);

  if (!q) {
    return NextResponse.json({ success: true, question: null });
  }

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
  let userVote: number | null = null;
  const countMap = new Map<number, number>();
  for (const v of votes) {
    countMap.set(v.optionId, (countMap.get(v.optionId) || 0) + 1);
    if (v.userId === user.id) userVote = v.optionId;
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

  return NextResponse.json({
    success: true,
    question: {
      id: q.id,
      text: q.questionText,
      date: q.date,
      questioner,
      total_votes: totalVotes,
      user_vote: userVote,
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
    },
  });
}
