import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, updateSessionPayload } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeUserAnswer } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getQuizRoundSize } from "@/lib/matching";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const answers = Array.isArray(body?.answers) ? body.answers : [];
    for (const item of answers) {
      const qid = Number(item?.question_id);
      const oid = Number(item?.option_id);
      if (!qid || !oid) continue;
      await db
        .insert(homeUserAnswer)
        .values({ userId: user.id, questionId: qid, optionId: oid })
        .onConflictDoNothing();
    }

    const allAnswers = await db
      .select({ id: homeUserAnswer.id })
      .from(homeUserAnswer)
      .where(eq(homeUserAnswer.userId, user.id));
    const size = getQuizRoundSize(user.profile?.gender);
    const roundsShown = Math.max(0, Math.floor(allAnswers.length / size) - 1);
    await updateSessionPayload({ roundsShown });

    return NextResponse.json({ success: true, total_answered: allAnswers.length });
  } catch (err) {
    console.error("quiz/save error:", err);
    return NextResponse.json({ success: false, error: "Failed to save quiz" }, { status: 400 });
  }
}
