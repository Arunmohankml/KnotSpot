import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getRequestFingerprintAndIp } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeBannedIdentifier, homeConfession, homeConfessionComment } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { triggerPusher } from "@/lib/pusher";
import { sendPushToUser } from "@/lib/firebase-admin";
import { clampConsecutiveNewlines } from "@/lib/knots-suggestion";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  const { fingerprint: hdrFp } = await getRequestFingerprintAndIp();
  const { id } = await context.params;
  const confessionId = Number(id);

  const [confession] = await db
    .select()
    .from(homeConfession)
    .where(eq(homeConfession.id, confessionId))
    .limit(1);
  if (!confession) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const content = clampConsecutiveNewlines(String(body?.content || ""), 4).trim();
  const isAnonymous = body?.is_anonymous !== false;
  const fingerprint = String(body?.fingerprint || hdrFp || "").slice(0, 100);

  if (!content) {
    return NextResponse.json({ success: false, error: "Comment cannot be empty." }, { status: 400 });
  }

  if (user?.isBanned) {
    return NextResponse.json({ success: false, error: "You are banned." }, { status: 403 });
  }
  if (fingerprint) {
    const banned = await db
      .select({ id: homeBannedIdentifier.id })
      .from(homeBannedIdentifier)
      .where(eq(homeBannedIdentifier.fingerprint, fingerprint))
      .limit(1);
    if (banned.length > 0) {
      return NextResponse.json({ success: false, error: "Commenting disabled for this device." }, { status: 403 });
    }
  }

  const [inserted] = await db
    .insert(homeConfessionComment)
    .values({
      confessionId,
      userId: user?.id ?? null,
      content,
      isAnonymous,
      posterFingerprint: fingerprint || null,
      createdAt: new Date(),
    })
    .returning();

  // Notify confession owner if different user/fingerprint
  const sameOwner =
    (confession.userId && user && confession.userId === user.id) ||
    (confession.posterFingerprint && fingerprint && confession.posterFingerprint === fingerprint);

  if (confession.userId && !sameOwner) {
    const url = `/confessions/${confession.id}`;
    const title = "New reply on your confession";
    const snippet = content.slice(0, 90);
    await Promise.all([
      triggerPusher(`chat_${confession.userId}`, "confession_activity", {
        title,
        body: snippet,
        url,
        kind: "confession_reply",
        confession_id: confession.id,
        comment_id: inserted.id,
      }),
      sendPushToUser(confession.userId, title, snippet, url),
    ]);
  }

  return NextResponse.json({ success: true, id: inserted.id }, { status: 201 });
}
