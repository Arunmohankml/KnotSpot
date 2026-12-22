import { NextRequest, NextResponse } from "next/server";
import { getOrCreateAnonSessionKey } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeConfession, homeConfessionLike } from "@/lib/db/schema";
import { and, eq, sql } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const confessionId = Number(id);
  const sessionKey = await getOrCreateAnonSessionKey();

  const [confession] = await db
    .select()
    .from(homeConfession)
    .where(eq(homeConfession.id, confessionId))
    .limit(1);

  if (!confession) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  const existing = await db
    .select({ id: homeConfessionLike.id })
    .from(homeConfessionLike)
    .where(
      and(
        eq(homeConfessionLike.confessionId, confessionId),
        eq(homeConfessionLike.sessionKey, sessionKey)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json({
      success: false,
      error: "Already liked",
      likes_count: confession.likesCount,
    });
  }

  await db.insert(homeConfessionLike).values({
    confessionId,
    sessionKey,
    createdAt: new Date(),
  });

  const [updated] = await db
    .update(homeConfession)
    .set({ likesCount: sql`${homeConfession.likesCount} + 1` })
    .where(eq(homeConfession.id, confessionId))
    .returning({ likesCount: homeConfession.likesCount });

  return NextResponse.json({
    success: true,
    likes_count: updated.likesCount,
  });
}
