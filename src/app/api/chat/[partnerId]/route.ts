import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  getDisplayName,
  getProfilePicThumbUrl,
  getTodayISTDateString,
} from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeBlockedUser,
  homeConversation,
  homeDailySpark,
  homeMatchRequest,
  homeMessage,
  homeProfile,
  homeProfileReveal,
  homeSparkStreak,
} from "@/lib/db/schema";
import { and, asc, desc, eq, gt, inArray, lt, or } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";
import { triggerPusher } from "@/lib/pusher";
import { sendPushToUser } from "@/lib/firebase-admin";

async function ensureConnected(userId: number, partnerId: number): Promise<boolean> {
  const [blocked] = await db
    .select({ id: homeBlockedUser.id })
    .from(homeBlockedUser)
    .where(
      or(
        and(eq(homeBlockedUser.blockerId, userId), eq(homeBlockedUser.blockedId, partnerId)),
        and(eq(homeBlockedUser.blockerId, partnerId), eq(homeBlockedUser.blockedId, userId))
      )
    )
    .limit(1);
  if (blocked) return false;

  const [matchRow] = await db
    .select({ id: homeMatchRequest.id })
    .from(homeMatchRequest)
    .where(
      and(
        eq(homeMatchRequest.status, "accepted"),
        or(
          and(eq(homeMatchRequest.senderId, userId), eq(homeMatchRequest.receiverId, partnerId)),
          and(eq(homeMatchRequest.senderId, partnerId), eq(homeMatchRequest.receiverId, userId))
        )
      )
    )
    .limit(1);
  if (matchRow) return true;

  const [convRow] = await db
    .select({ id: homeConversation.id })
    .from(homeConversation)
    .where(
      or(
        and(eq(homeConversation.user1Id, userId), eq(homeConversation.user2Id, partnerId)),
        and(eq(homeConversation.user1Id, partnerId), eq(homeConversation.user2Id, userId))
      )
    )
    .limit(1);
  return Boolean(convRow);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ partnerId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { partnerId: rawId } = await context.params;
  const partnerId = Number(rawId);
  if (!partnerId) {
    return NextResponse.json({ success: false, error: "Invalid partner" }, { status: 400 });
  }

  if (!(await ensureConnected(user.id, partnerId))) {
    return NextResponse.json({ success: false, error: "Not connected" }, { status: 403 });
  }

  const afterId = Number(req.nextUrl.searchParams.get("after") || 0);
  const beforeId = Number(req.nextUrl.searchParams.get("before") || 0);
  const limit = Math.min(50, Math.max(10, Number(req.nextUrl.searchParams.get("limit") || 25)));
  const sync = req.nextUrl.searchParams.get("sync") === "1";

  // Mark incoming messages as read
  await db
    .update(homeMessage)
    .set({ isRead: true })
    .where(
      and(
        eq(homeMessage.senderId, partnerId),
        eq(homeMessage.receiverId, user.id),
        eq(homeMessage.isRead, false)
      )
    );

  const baseCond = or(
    and(
      eq(homeMessage.senderId, user.id),
      eq(homeMessage.receiverId, partnerId),
      eq(homeMessage.senderDeleted, false)
    ),
    and(
      eq(homeMessage.senderId, partnerId),
      eq(homeMessage.receiverId, user.id),
      eq(homeMessage.receiverDeleted, false)
    )
  );

  let msgs: Array<typeof homeMessage.$inferSelect> = [];
  let hasMore = false;

  if (afterId > 0) {
    msgs = await db
      .select()
      .from(homeMessage)
      .where(and(baseCond, gt(homeMessage.id, afterId)))
      .orderBy(asc(homeMessage.timestamp), asc(homeMessage.id));
  } else {
    const cond = beforeId > 0 ? and(baseCond, lt(homeMessage.id, beforeId)) : baseCond;
    const rowsDesc = await db
      .select()
      .from(homeMessage)
      .where(cond)
      .orderBy(desc(homeMessage.id))
      .limit(limit + 1);
    hasMore = rowsDesc.length > limit;
    msgs = rowsDesc.slice(0, limit).reverse();
  }

  const replyIds = Array.from(
    new Set(msgs.map((m) => m.replyToId).filter((id): id is number => Boolean(id)))
  );
  const replyRows = replyIds.length
    ? await db.select().from(homeMessage).where(inArray(homeMessage.id, replyIds))
    : [];
  const replyMap = new Map(replyRows.map((r) => [r.id, r]));

  const [partnerUser] = await db
    .select()
    .from(authUser)
    .where(eq(authUser.id, partnerId))
    .limit(1);
  const [partnerProf] = await db
    .select()
    .from(homeProfile)
    .where(eq(homeProfile.userId, partnerId))
    .limit(1);

  const todayStr = getTodayISTDateString();
  const [u1, u2] = user.id < partnerId ? [user.id, partnerId] : [partnerId, user.id];
  const [streakRow, dailySparkRow, revealRows] = await Promise.all([
    db
      .select()
      .from(homeSparkStreak)
      .where(and(eq(homeSparkStreak.user1Id, u1), eq(homeSparkStreak.user2Id, u2)))
      .limit(1),
    db
      .select()
      .from(homeDailySpark)
      .where(
        and(
          eq(homeDailySpark.senderId, user.id),
          eq(homeDailySpark.receiverId, partnerId),
          eq(homeDailySpark.date, todayStr)
        )
      )
      .limit(1),
    db
      .select()
      .from(homeProfileReveal)
      .where(
        or(
          and(eq(homeProfileReveal.userId, partnerId), eq(homeProfileReveal.viewerId, user.id)),
          and(eq(homeProfileReveal.userId, user.id), eq(homeProfileReveal.viewerId, partnerId))
        )
      ),
  ]);

  const partnerRevealedToMe = revealRows.some(
    (r) => r.userId === partnerId && r.viewerId === user.id
  );
  const iRevealedToPartner = revealRows.some(
    (r) => r.userId === user.id && r.viewerId === partnerId
  );
  const partnerBlurred = Boolean(partnerProf?.privacyMode && !partnerRevealedToMe);
  const partnerName = getDisplayName(
    partnerProf?.name,
    partnerUser?.email,
    Boolean(partnerProf?.hideName || partnerBlurred)
  );

  const serialized = msgs.map((m) => {
    const parent = m.replyToId ? replyMap.get(m.replyToId) : null;
    return {
      id: m.id,
      text: m.text,
      image: m.image,
      sender_id: m.senderId,
      is_mine: m.senderId === user.id,
      is_read: m.isRead,
      timestamp: m.timestamp.toISOString(),
      reply_to: parent
        ? {
            id: parent.id,
            text: parent.text || (parent.image ? "Photo" : ""),
            sender_name:
              parent.senderId === user.id ? "You" : partnerName,
          }
        : null,
    };
  });

  let allIds: number[] | undefined;
  if (sync) {
    const allRows = await db
      .select({ id: homeMessage.id })
      .from(homeMessage)
      .where(baseCond);
    allIds = allRows.map((r) => r.id);
  }

  return NextResponse.json({
    success: true,
    my_privacy_mode: Boolean(user.profile?.privacyMode),
    i_revealed_to_partner: iRevealedToPartner,
    partner: {
      id: partnerId,
      name: partnerName,
      profile_pic: getProfilePicThumbUrl(
        partnerBlurred ? null : partnerProf?.profilePic,
        partnerName
      ),
      campus_display: formatCampusDisplay(partnerProf?.campus),
      is_face_verified: Boolean(partnerProf?.isFaceVerified),
      is_blurred: partnerBlurred,
    },
    streak: streakRow[0]?.streak ?? 0,
    sparked_today: dailySparkRow.length > 0,
    has_more: hasMore,
    messages: serialized,
    ...(allIds !== undefined ? { all_ids: allIds } : {}),
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ partnerId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { partnerId: rawId } = await context.params;
  const partnerId = Number(rawId);
  if (!partnerId) {
    return NextResponse.json({ success: false, error: "Invalid partner" }, { status: 400 });
  }

  if (!(await ensureConnected(user.id, partnerId))) {
    return NextResponse.json({ success: false, error: "Not connected" }, { status: 403 });
  }

  let text = "";
  let parentId: number | null = null;
  let imageUrl: string | null = null;

  const ct = req.headers.get("content-type") || "";
  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    text = String(form.get("text") || "").trim();
    const pid = form.get("parent_id");
    parentId = pid ? Number(pid) : null;
    const file = form.get("image") as File | null;
    if (file && file.size > 0) {
      const buf = Buffer.from(await file.arrayBuffer());
      imageUrl = await uploadBufferToCloudinary(buf, "srm_match/chat_images", {
        maxDim: 1200,
        quality: 80,
      });
    }
  } else {
    const body = await req.json();
    text = String(body?.text || "").trim();
    parentId = body?.parent_id ? Number(body.parent_id) : null;
    if (body?.image_base64) {
      const clean = String(body.image_base64).includes(",")
        ? String(body.image_base64).split(",")[1]
        : String(body.image_base64);
      imageUrl = await uploadBufferToCloudinary(
        Buffer.from(clean, "base64"),
        "srm_match/chat_images",
        { maxDim: 1200, quality: 80 }
      );
    }
  }

  if (!text && !imageUrl) {
    return NextResponse.json({ success: false, error: "Message cannot be empty" }, { status: 400 });
  }

  const now = new Date();
  const [inserted] = await db
    .insert(homeMessage)
    .values({
      senderId: user.id,
      receiverId: partnerId,
      text,
      image: imageUrl,
      replyToId: parentId,
      isRead: false,
      senderDeleted: false,
      receiverDeleted: false,
      timestamp: now,
    })
    .returning();

  let replyPayload: { id: number; text: string; sender_name: string } | null = null;
  if (parentId) {
    const [parent] = await db
      .select()
      .from(homeMessage)
      .where(eq(homeMessage.id, parentId))
      .limit(1);
    if (parent) {
      replyPayload = {
        id: parent.id,
        text: parent.text || (parent.image ? "Photo" : ""),
        sender_name:
          parent.senderId === user.id
            ? user.profile?.displayName || "You"
            : "Partner",
      };
    }
  }

  const senderName = user.profile?.displayName || user.username;
  const payload = {
    id: inserted.id,
    text: inserted.text,
    image: inserted.image,
    sender_id: user.id,
    sender_name: senderName,
    timestamp: inserted.timestamp.toISOString(),
    created_at: inserted.timestamp.toISOString(),
    reply_to: replyPayload,
  };

  await Promise.all([
    triggerPusher(`chat_${partnerId}`, "new_message", payload),
    sendPushToUser(
      partnerId,
      senderName,
      inserted.image && !inserted.text ? "📷 Sent a photo" : inserted.text.slice(0, 100),
      `/chat/${user.id}`
    ),
  ]);

  return NextResponse.json({
    success: true,
    message: {
      ...payload,
      is_mine: true,
      is_read: false,
    },
  });
}
