import { NextRequest, NextResponse } from "next/server";
import { getOrCreateAnonSessionKey } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeConfession, homeConfessionLike } from "@/lib/db/schema";
import { and, eq, sql } from "drizzle-orm";

const VALID_REACTIONS = new Set(["heart", "skull", "eyes", "cry"]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const confessionId = Number(id);
  const sessionKey = await getOrCreateAnonSessionKey();
  const body = await req.json().catch(() => ({}));
  const reqReaction = VALID_REACTIONS.has(String(body?.reaction || ""))
    ? String(body.reaction)
    : "heart";

  const [confession] = await db
    .select()
    .from(homeConfession)
    .where(eq(homeConfession.id, confessionId))
    .limit(1);

  if (!confession) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  const [existing] = await db
    .select({ id: homeConfessionLike.id, reaction: homeConfessionLike.reaction })
    .from(homeConfessionLike)
    .where(
      and(
        eq(homeConfessionLike.confessionId, confessionId),
        eq(homeConfessionLike.sessionKey, sessionKey)
      )
    )
    .limit(1);

  let nextLikesCount = confession.likesCount;
  let userReaction: string | null = reqReaction;

  if (!existing) {
    await db.insert(homeConfessionLike).values({
      confessionId,
      sessionKey,
      reaction: reqReaction,
      createdAt: new Date(),
    });
    const [updated] = await db
      .update(homeConfession)
      .set({ likesCount: sql`${homeConfession.likesCount} + 1` })
      .where(eq(homeConfession.id, confessionId))
      .returning({ likesCount: homeConfession.likesCount });
    nextLikesCount = updated.likesCount;
  } else if (existing.reaction === reqReaction) {
    await db.delete(homeConfessionLike).where(eq(homeConfessionLike.id, existing.id));
    const [updated] = await db
      .update(homeConfession)
      .set({ likesCount: sql`GREATEST(0, ${homeConfession.likesCount} - 1)` })
      .where(eq(homeConfession.id, confessionId))
      .returning({ likesCount: homeConfession.likesCount });
    nextLikesCount = updated.likesCount;
    userReaction = null;
  } else {
    await db
      .update(homeConfessionLike)
      .set({ reaction: reqReaction })
      .where(eq(homeConfessionLike.id, existing.id));
  }

  const countsRaw = await db
    .select({
      reaction: homeConfessionLike.reaction,
      count: sql<number>`count(*)::int`,
    })
    .from(homeConfessionLike)
    .where(eq(homeConfessionLike.confessionId, confessionId))
    .groupBy(homeConfessionLike.reaction);

  const reactions = { heart: 0, skull: 0, eyes: 0, cry: 0 };
  let sum = 0;
  for (const row of countsRaw) {
    if (row.reaction in reactions) {
      reactions[row.reaction as keyof typeof reactions] = row.count;
      sum += row.count;
    }
  }
  if (nextLikesCount > sum) {
    reactions.heart += nextLikesCount - sum;
  }

  return NextResponse.json({
    success: true,
    likes_count: nextLikesCount,
    user_reaction: userReaction,
    reactions,
  });
}
