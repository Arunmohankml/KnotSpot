import { NextResponse } from "next/server";
import { getCurrentUser, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeGiveawayEntry,
  homeGiveawayState,
  homeGiveawayWinner,
  homeProfile,
} from "@/lib/db/schema";
import { eq, inArray, sql } from "drizzle-orm";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const [stateRows, countRow, myEntry, winnerRows] = await Promise.all([
    db.select().from(homeGiveawayState).limit(1),
    db.select({ count: sql<number>`count(*)::int` }).from(homeGiveawayEntry),
    db
      .select()
      .from(homeGiveawayEntry)
      .where(eq(homeGiveawayEntry.userId, user.id))
      .limit(1),
    db.select().from(homeGiveawayWinner),
  ]);

  const st = stateRows[0];
  const winnerUserIds = winnerRows.map((w) => w.userId);
  const winnerProfiles = winnerUserIds.length
    ? await db
        .select()
        .from(homeProfile)
        .where(inArray(homeProfile.userId, winnerUserIds))
    : [];
  const pMap = new Map(winnerProfiles.map((p) => [p.userId, p]));

  const realCount = countRow[0]?.count ?? 0;

  return NextResponse.json({
    success: true,
    is_active: Boolean(st?.isActive),
    show_timer: Boolean(st?.showTimer),
    timer_duration: st?.timerDuration ?? 30,
    timer_end_time: st?.timerEndTime ? st.timerEndTime.toISOString() : null,
    entry_count: realCount * 2,
    display_count: realCount + 70,
    has_entered: myEntry.length > 0,
    my_entry: myEntry[0]
      ? {
          instagram_username: myEntry[0].instagramUsername,
          created_at: myEntry[0].createdAt.toISOString(),
        }
      : null,
    profile_complete: user.basicComplete,
    winners: winnerRows.map((w) => {
      const p = pMap.get(w.userId);
      const name = p?.name?.trim() || "Winner";
      return {
        winner_type: w.winnerType,
        user_id: w.userId,
        name,
        profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
        won_at: w.wonAt.toISOString(),
      };
    }),
  });
}
