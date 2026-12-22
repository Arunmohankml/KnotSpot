import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeVoiceParticipant } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  await db.delete(homeVoiceParticipant).where(eq(homeVoiceParticipant.userId, user.id));
  return NextResponse.json({ success: true });
}

export async function GET() {
  return POST();
}
