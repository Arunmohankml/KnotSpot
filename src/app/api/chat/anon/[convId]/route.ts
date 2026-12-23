import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeAnonConversation,
  homeAnonMessage,
  homeProfile,
} from "@/lib/db/schema";
import { ensureAnonChatTables } from "@/lib/anon-chat";
import { and, asc, desc, eq, gt, lt, ne } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";
import { triggerPusher } from "@/lib/pusher";
import { sendPushToUser } from "@/lib/firebase-admin";

const ANON_AVATAR =
  "https://ui-avatars.com/api/?name=A&background=2b2e29&color=c5eb52&size=128";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ convId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  await ensureAnonChatTables();

  const { convId: rawId } = await context.params;
  const convId = Number(rawId);
  if (!convId) {
    return NextResponse.json({ success: false, error: "Invalid chat" }, { status: 400 });
  }

  const [conv] = await db
    .select()
    .from(homeAnonConversation)
    .where(eq(homeAnonConversation.id, convId))
    .limit(1);

  if (!conv || (conv.user1Id !== user.id && conv.user2Id !== user.id)) {
    return NextResponse.json({ success: false, error: "Not authorized" }, { status: 403 });
  }

  const isUser1 = conv.user1Id === user.id;
  const partnerId = isUser1 ? conv.user2Id : conv.user1Id;
  const iRevealed = isUser1 ? conv.user1Revealed : conv.user2Revealed;
  const partnerRevealed = isUser1 ? conv.user2Revealed : conv.user1Revealed;
  const myNote = isUser1 ? conv.user1Note : conv.user2Note;

  const afterId = Number(req.nextUrl.searchParams.get("after") || 0);
  const beforeId = Number(req.nextUrl.searchParams.get("before") || 0);
  const limit = Math.min(50, Math.max(10, Number(req.nextUrl.searchParams.get("limit") || 25)));

  // Mark partner messages read
  await db
    .update(homeAnonMessage)
    .set({ isRead: true })
    .where(
      and(
        eq(homeAnonMessage.conversationId, conv.id),
        ne(homeAnonMessage.senderId, user.id),
        eq(homeAnonMessage.isRead, false)
      )
    );

  const conds = [eq(homeAnonMessage.conversationId, conv.id)];
  if (afterId > 0) conds.push(gt(homeAnonMessage.id, afterId));
  else if (beforeId > 0) conds.push(lt(homeAnonMessage.id, beforeId));

  let msgs = await db
    .select()
    .from(homeAnonMessage)
    .where(and(...conds))
    .orderBy(afterId > 0 ? asc(homeAnonMessage.id) : desc(homeAnonMessage.id))
    .limit(limit + 1);

  const hasMore = afterId > 0 ? false : msgs.length > limit;
  if (afterId === 0) {
    if (msgs.length > limit) msgs = msgs.slice(0, limit);
    msgs = msgs.reverse();
  }

  let partnerPayload: {
    id: number | null;
    name: string;
    profile_pic: string;
    campus_display: string;
    is_face_verified: boolean;
    is_revealed: boolean;
    i_revealed: boolean;
    my_note: string;
  } = {
    id: null,
    name: "Anonymous",
    profile_pic: ANON_AVATAR,
    campus_display: "Anonymous Confession Chat",
    is_face_verified: false,
    is_revealed: false,
    i_revealed: iRevealed,
    my_note: myNote,
  };

  if (partnerRevealed) {
    const [[partnerUser], [partnerProf]] = await Promise.all([
      db.select().from(authUser).where(eq(authUser.id, partnerId)).limit(1),
      db.select().from(homeProfile).where(eq(homeProfile.userId, partnerId)).limit(1),
    ]);
    const pName = getDisplayName(partnerProf?.name, partnerUser?.email);
    partnerPayload = {
      id: partnerId,
      name: pName,
      profile_pic: getProfilePicThumbUrl(partnerProf?.profilePic, pName),
      campus_display: formatCampusDisplay(partnerProf?.campus),
      is_face_verified: Boolean(partnerProf?.isFaceVerified),
      is_revealed: true,
      i_revealed: iRevealed,
      my_note: myNote,
    };
  }

  return NextResponse.json({
    success: true,
    is_anonymous_chat: true,
    partner: partnerPayload,
    messages: msgs.map((m) => ({
      id: m.id,
      text: m.text,
      image: m.image,
      sender_id: m.senderId === user.id ? user.id : 0,
      is_mine: m.senderId === user.id,
      is_read: m.isRead,
      timestamp: m.timestamp.toISOString(),
      reply_to: null,
    })),
    has_more: hasMore,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ convId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  await ensureAnonChatTables();

  const { convId: rawId } = await context.params;
  const convId = Number(rawId);
  const [conv] = await db
    .select()
    .from(homeAnonConversation)
    .where(eq(homeAnonConversation.id, convId))
    .limit(1);

  if (!conv || (conv.user1Id !== user.id && conv.user2Id !== user.id)) {
    return NextResponse.json({ success: false, error: "Not authorized" }, { status: 403 });
  }

  const isUser1 = conv.user1Id === user.id;
  const partnerId = isUser1 ? conv.user2Id : conv.user1Id;
  const iRevealed = isUser1 ? conv.user1Revealed : conv.user2Revealed;

  let text = "";
  let imageUrl: string | null = null;
  const ctype = req.headers.get("content-type") || "";
  if (ctype.includes("multipart/form-data")) {
    const fd = await req.formData();
    text = String(fd.get("text") || "").trim();
    const img = fd.get("image");
    if (img instanceof File && img.size > 0) {
      const buf = Buffer.from(await img.arrayBuffer());
      imageUrl = await uploadBufferToCloudinary(buf, "chat_images");
    }
  } else {
    const body = await req.json().catch(() => ({}));
    text = String(body?.text || "").trim();
  }

  if (!text && !imageUrl) {
    return NextResponse.json({ success: false, error: "Empty message" }, { status: 400 });
  }

  const [created] = await db
    .insert(homeAnonMessage)
    .values({
      conversationId: conv.id,
      senderId: user.id,
      text,
      image: imageUrl,
      isRead: false,
      timestamp: new Date(),
    })
    .returning();

  await db
    .update(homeAnonConversation)
    .set({ updatedAt: new Date() })
    .where(eq(homeAnonConversation.id, conv.id));

  const payloadForPartner = {
    id: created.id,
    text: created.text,
    image: created.image,
    sender_id: 0,
    is_mine: false,
    is_read: false,
    timestamp: created.timestamp.toISOString(),
    reply_to: null,
  };

  void Promise.allSettled([
    triggerPusher(`anon-chat-${conv.id}`, "new-message", {
      message: payloadForPartner,
      sender_token: isUser1 ? "u1" : "u2",
    }),
    triggerPusher(`user-${partnerId}`, "new-message", {
      anon_conv_id: conv.id,
      text: created.text || "Photo",
    }),
    sendPushToUser(
      partnerId,
      iRevealed ? "New message" : "New anonymous message",
      created.text || "Sent a photo",
      `/chat/anon-${conv.id}`
    ),
  ]);

  return NextResponse.json({
    success: true,
    message: {
      ...payloadForPartner,
      sender_id: user.id,
      is_mine: true,
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ convId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  await ensureAnonChatTables();

  const { convId: rawId } = await context.params;
  const convId = Number(rawId);
  const [conv] = await db
    .select()
    .from(homeAnonConversation)
    .where(eq(homeAnonConversation.id, convId))
    .limit(1);

  if (!conv || (conv.user1Id !== user.id && conv.user2Id !== user.id)) {
    return NextResponse.json({ success: false, error: "Not authorized" }, { status: 403 });
  }

  await db.delete(homeAnonConversation).where(eq(homeAnonConversation.id, conv.id));
  return NextResponse.json({ success: true });
}
