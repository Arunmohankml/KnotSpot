import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeKnotEngagementNotice,
  homeKnotPost,
  homeKnotVote,
} from "@/lib/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";
import { sendPushToUser } from "@/lib/firebase-admin";
import { slugifyKnotTitle } from "@/lib/knots-sanitize";

const ENGAGEMENT_THRESHOLDS = [100, 50, 25, 10, 5];

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { postId: rawId } = await context.params;
  const postId = Number(rawId);

  const [post] = await db
    .select()
    .from(homeKnotPost)
    .where(eq(homeKnotPost.id, postId))
    .limit(1);
  if (!post) {
    return NextResponse.json({ success: false, error: "Knot not found" }, { status: 404 });
  }

  const [existing] = await db
    .select()
    .from(homeKnotVote)
    .where(and(eq(homeKnotVote.postId, postId), eq(homeKnotVote.userId, user.id)))
    .limit(1);

  let active = false;
  if (existing) {
    await db.delete(homeKnotVote).where(eq(homeKnotVote.id, existing.id));
  } else {
    await db.insert(homeKnotVote).values({
      postId,
      userId: user.id,
      createdAt: new Date(),
    });
    active = true;
  }

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(homeKnotVote)
    .where(eq(homeKnotVote.postId, postId));
  const count = countRow?.count ?? 0;

  if (active && post.userId !== user.id) {
    const hitThreshold = ENGAGEMENT_THRESHOLDS.find((t) => count >= t);
    if (hitThreshold) {
      const insertedNotice = await db
        .insert(homeKnotEngagementNotice)
        .values({ postId, threshold: hitThreshold, createdAt: new Date() })
        .onConflictDoNothing()
        .returning({ id: homeKnotEngagementNotice.id });
      if (insertedNotice.length > 0) {
        const url = `/knots/${post.id}/${slugifyKnotTitle(post.title)}`;
        const title = "Your Knot is getting noticed";
        const body = `${count} stars on "${post.title.slice(0, 60)}"`;
        await Promise.all([
          triggerPusher(`chat_${post.userId}`, "knot_activity", {
            title,
            body,
            url,
            kind: "engagement",
            post_id: post.id,
          }),
          sendPushToUser(post.userId, title, body, url),
        ]);
      }
    }
  }

  return NextResponse.json({ success: true, data: { active, count } });
}
