import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeQuestionSuggestion } from "@/lib/db/schema";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const body = await req.json();
  const questionText = String(body?.question_text || "").trim().slice(0, 200);
  const rawOptions = Array.isArray(body?.options) ? body.options : [];
  const options = rawOptions
    .map((o: unknown) => String(o || "").trim().slice(0, 100))
    .filter(Boolean);

  if (!questionText) {
    return NextResponse.json(
      { success: false, error: "Question text is required." },
      { status: 400 }
    );
  }
  if (options.length < 2) {
    return NextResponse.json(
      { success: false, error: "Please provide at least 2 options." },
      { status: 400 }
    );
  }

  await db.insert(homeQuestionSuggestion).values({
    questionText,
    options,
    suggestedById: user.id,
    status: "pending",
    createdAt: new Date(),
  });

  return NextResponse.json({
    success: true,
    message: "Your question suggestion has been submitted for review!",
  });
}
