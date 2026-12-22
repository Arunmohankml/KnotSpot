import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeGiveawayEntry } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  if (!user.basicComplete) {
    return NextResponse.json(
      { success: false, error: "Please complete your basic profile first.", error_code: "profile_incomplete" },
      { status: 400 }
    );
  }

  const existing = await db
    .select({ id: homeGiveawayEntry.id })
    .from(homeGiveawayEntry)
    .where(eq(homeGiveawayEntry.userId, user.id))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json(
      { success: false, error: "You have already entered this giveaway." },
      { status: 400 }
    );
  }

  const body = await req.json();
  const ig = String(body?.instagram_username || "").trim().replace(/^@/, "");
  const followed = Boolean(body?.followed_confirmed);
  const shared = Boolean(body?.shared_confirmed);

  if (!ig || ig.length > 30 || !/^[a-zA-Z0-9._]+$/.test(ig)) {
    return NextResponse.json(
      { success: false, error: "Enter a valid Instagram username (letters, numbers, . and _)." },
      { status: 400 }
    );
  }
  if (!followed || !shared) {
    return NextResponse.json(
      { success: false, error: "Please confirm you followed @knotspott and shared." },
      { status: 400 }
    );
  }

  await db.insert(homeGiveawayEntry).values({
    userId: user.id,
    instagramUsername: ig,
    followedConfirmed: true,
    sharedConfirmed: true,
    createdAt: new Date(),
  });

  const [cntRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(homeGiveawayEntry);

  return NextResponse.json({
    success: true,
    message: "You're entered in the giveaway! Good luck!",
    total_entries: (cntRow?.count ?? 0) * 2,
  });
}
