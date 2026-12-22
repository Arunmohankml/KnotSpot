import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getTodayISTDateString } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeDailyLoginReward,
  homeDailySpark,
  homeMatchRequest,
  homeProfile,
  homeSparkStreak,
} from "@/lib/db/schema";
import { and, eq, or, sql } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { userId } = await context.params;
  const receiverId = Number(userId);
  if (!receiverId || receiverId === user.id) {
    return NextResponse.json({ success: false, error: "Invalid user" }, { status: 400 });
  }

  // Connected check
  const connected = await db
    .select({ id: homeMatchRequest.id })
    .from(homeMatchRequest)
    .where(
      and(
        eq(homeMatchRequest.status, "accepted"),
        or(
          and(eq(homeMatchRequest.senderId, user.id), eq(homeMatchRequest.receiverId, receiverId)),
          and(eq(homeMatchRequest.senderId, receiverId), eq(homeMatchRequest.receiverId, user.id))
        )
      )
    )
    .limit(1);

  if (connected.length === 0) {
    return NextResponse.json(
      { success: false, error: "You must be connected to send a daily spark." },
      { status: 403 }
    );
  }

  const todayStr = getTodayISTDateString();

  // Check already sparked this person today
  const existingToday = await db
    .select({ id: homeDailySpark.id })
    .from(homeDailySpark)
    .where(
      and(
        eq(homeDailySpark.senderId, user.id),
        eq(homeDailySpark.receiverId, receiverId),
        eq(homeDailySpark.date, todayStr)
      )
    )
    .limit(1);

  if (existingToday.length > 0) {
    return NextResponse.json(
      { success: false, error: "You already sparked this person today." },
      { status: 400 }
    );
  }

  // Daily allowance: 4 if daily login reward earned, else 3
  const [loginBonus] = await db
    .select({ id: homeDailyLoginReward.id })
    .from(homeDailyLoginReward)
    .where(
      and(eq(homeDailyLoginReward.userId, user.id), eq(homeDailyLoginReward.date, todayStr))
    )
    .limit(1);
  const maxSparks = loginBonus ? 4 : 3;

  const sentToday = await db
    .select({ id: homeDailySpark.id })
    .from(homeDailySpark)
    .where(and(eq(homeDailySpark.senderId, user.id), eq(homeDailySpark.date, todayStr)));

  if (sentToday.length >= maxSparks) {
    return NextResponse.json(
      { success: false, error: `Daily spark limit (${maxSparks}) reached for today.` },
      { status: 429 }
    );
  }

  await db.insert(homeDailySpark).values({
    senderId: user.id,
    receiverId,
    date: todayStr,
    createdAt: new Date(),
  });

  await db
    .update(homeProfile)
    .set({ totalSparks: sql`${homeProfile.totalSparks} + 1` })
    .where(eq(homeProfile.userId, receiverId));

  // Update SparkStreak
  const [u1, u2] = user.id < receiverId ? [user.id, receiverId] : [receiverId, user.id];
  const [streakRow] = await db
    .select()
    .from(homeSparkStreak)
    .where(and(eq(homeSparkStreak.user1Id, u1), eq(homeSparkStreak.user2Id, u2)))
    .limit(1);

  const yesterdayDate = new Date(Date.now() - 86400000);
  const yesterdayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(yesterdayDate);

  let nextStreak = 1;
  if (streakRow) {
    if (streakRow.lastSparkDate === todayStr) {
      nextStreak = streakRow.streak;
    } else if (streakRow.lastSparkDate === yesterdayStr) {
      nextStreak = streakRow.streak + 1;
    } else {
      nextStreak = 1;
    }
    await db
      .update(homeSparkStreak)
      .set({ streak: nextStreak, lastSparkDate: todayStr, updatedAt: new Date() })
      .where(eq(homeSparkStreak.id, streakRow.id));
  } else {
    await db.insert(homeSparkStreak).values({
      user1Id: u1,
      user2Id: u2,
      streak: 1,
      lastSparkDate: todayStr,
      updatedAt: new Date(),
    });
  }

  return NextResponse.json({
    success: true,
    streak: nextStreak,
    remaining: maxSparks - (sentToday.length + 1),
  });
}
