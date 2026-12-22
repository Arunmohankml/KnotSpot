import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getQuizRoundSize, getUnansweredQuizQuestions } from "@/lib/matching";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const size = getQuizRoundSize(user.profile?.gender);
  const questions = await getUnansweredQuizQuestions(user.id, size);
  return NextResponse.json({ questions });
}
