import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  getDisplayName,
  getGalleryImageUrl,
  getProfilePicUrl,
  parseTags,
} from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeConfession,
  homeConversation,
  homeMatchRequest,
  homeMessage,
  homeOption,
  homeProfile,
  homeProfileImage,
  homeQuestion,
  homeUserAnswer,
} from "@/lib/db/schema";
import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff access required" }, { status: 403 });
  }
  const { userId } = await context.params;
  const targetId = Number(userId);
  const partnerId = Number(req.nextUrl.searchParams.get("partner_id") || 0);

  if (partnerId) {
    const [msgs, partnerProf, partnerUser] = await Promise.all([
      db
        .select()
        .from(homeMessage)
        .where(
          or(
            and(eq(homeMessage.senderId, targetId), eq(homeMessage.receiverId, partnerId)),
            and(eq(homeMessage.senderId, partnerId), eq(homeMessage.receiverId, targetId))
          )
        )
        .orderBy(asc(homeMessage.timestamp)),
      db.select().from(homeProfile).where(eq(homeProfile.userId, partnerId)).limit(1),
      db.select().from(authUser).where(eq(authUser.id, partnerId)).limit(1),
    ]);
    return NextResponse.json({
      success: true,
      partner: {
        id: partnerId,
        name: getDisplayName(partnerProf[0]?.name, partnerUser[0]?.email),
      },
      messages: msgs.map((m) => ({
        id: m.id,
        text: m.text,
        image: m.image,
        sender_id: m.senderId,
        is_target_sender: m.senderId === targetId,
        is_read: m.isRead,
        timestamp: m.timestamp.toISOString(),
      })),
    });
  }

  const [targetUser] = await db.select().from(authUser).where(eq(authUser.id, targetId)).limit(1);
  const [targetProf] = await db
    .select()
    .from(homeProfile)
    .where(eq(homeProfile.userId, targetId))
    .limit(1);

  if (!targetUser || !targetProf) {
    return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
  }

  const [gallery, matchReqs, confessions, answers, messages] = await Promise.all([
    db
      .select()
      .from(homeProfileImage)
      .where(eq(homeProfileImage.profileId, targetProf.id))
      .orderBy(asc(homeProfileImage.createdAt)),
    db
      .select()
      .from(homeMatchRequest)
      .where(
        or(eq(homeMatchRequest.senderId, targetId), eq(homeMatchRequest.receiverId, targetId))
      )
      .orderBy(desc(homeMatchRequest.createdAt)),
    db
      .select()
      .from(homeConfession)
      .where(eq(homeConfession.userId, targetId))
      .orderBy(desc(homeConfession.createdAt)),
    db.select().from(homeUserAnswer).where(eq(homeUserAnswer.userId, targetId)),
    db
      .select()
      .from(homeMessage)
      .where(or(eq(homeMessage.senderId, targetId), eq(homeMessage.receiverId, targetId)))
      .orderBy(desc(homeMessage.timestamp)),
  ]);

  // Quiz text hydration
  const qIds = answers.map((a) => a.questionId);
  const oIds = answers.map((a) => a.optionId);
  const [qs, opts] = await Promise.all([
    qIds.length ? db.select().from(homeQuestion).where(inArray(homeQuestion.id, qIds)) : [],
    oIds.length ? db.select().from(homeOption).where(inArray(homeOption.id, oIds)) : [],
  ]);
  const qMap = new Map(qs.map((q) => [q.id, q.text]));
  const oMap = new Map(opts.map((o) => [o.id, o.text]));

  // Chat partners summary
  const partnerIds = Array.from(
    new Set([
      ...matchReqs.map((m) => (m.senderId === targetId ? m.receiverId : m.senderId)),
      ...messages.map((m) => (m.senderId === targetId ? m.receiverId : m.senderId)),
    ])
  );
  const [pUsers, pProfs] = partnerIds.length
    ? await Promise.all([
        db.select().from(authUser).where(inArray(authUser.id, partnerIds)),
        db.select().from(homeProfile).where(inArray(homeProfile.userId, partnerIds)),
      ])
    : [[], []];
  const puMap = new Map(pUsers.map((u) => [u.id, u]));
  const ppMap = new Map(pProfs.map((p) => [p.userId, p]));

  const chatPartnerSet = new Set<number>();
  const conversations: Array<{
    partner_id: number;
    partner_name: string;
    latest_text: string;
    latest_time: string;
  }> = [];
  for (const m of messages) {
    const pid = m.senderId === targetId ? m.receiverId : m.senderId;
    if (chatPartnerSet.has(pid)) continue;
    chatPartnerSet.add(pid);
    conversations.push({
      partner_id: pid,
      partner_name: getDisplayName(ppMap.get(pid)?.name, puMap.get(pid)?.email),
      latest_text: m.text || (m.image ? "[Image]" : ""),
      latest_time: m.timestamp.toISOString(),
    });
  }

  return NextResponse.json({
    success: true,
    is_full_admin: user.isAdmin,
    user: {
      id: targetUser.id,
      email: targetUser.email,
      date_joined: targetUser.dateJoined.toISOString(),
      last_login: targetUser.lastLogin?.toISOString() || null,
      profile: {
        ...targetProf,
        display_name: getDisplayName(targetProf.name, targetUser.email),
        campus_display: formatCampusDisplay(targetProf.campus),
        profile_pic_url: getProfilePicUrl(targetProf.profilePic, targetProf.name),
        interest_tags_list: parseTags(targetProf.interestTags),
        languages_list: parseTags(targetProf.languages),
        mother_tongues_list: parseTags(targetProf.motherTongues),
      },
      gallery: gallery.map((g) => ({ id: g.id, url: getGalleryImageUrl(g.image) })),
      match_requests: matchReqs.map((m) => {
        const pid = m.senderId === targetId ? m.receiverId : m.senderId;
        return {
          id: m.id,
          direction: m.senderId === targetId ? "sent" : "received",
          status: m.status,
          partner_id: pid,
          partner_name: getDisplayName(ppMap.get(pid)?.name, puMap.get(pid)?.email),
          created_at: m.createdAt.toISOString(),
        };
      }),
      confessions: confessions.map((c) => ({
        id: c.id,
        content: c.content,
        likes_count: c.likesCount,
        moderation_status: c.moderationStatus,
        created_at: c.createdAt.toISOString(),
      })),
      quiz_answers: answers.map((a) => ({
        question: qMap.get(a.questionId) || "",
        option: oMap.get(a.optionId) || "",
      })),
      conversations,
    },
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ success: false, error: "Full admin required" }, { status: 403 });
  }
  const { userId } = await context.params;
  const targetId = Number(userId);
  const [prof] = await db
    .select()
    .from(homeProfile)
    .where(eq(homeProfile.userId, targetId))
    .limit(1);
  if (!prof) {
    return NextResponse.json({ success: false, error: "Profile not found" }, { status: 404 });
  }

  const ct = req.headers.get("content-type") || "";
  const now = new Date();

  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    const action = String(form.get("action") || "");
    if (action === "update_pfp_instant" || action === "add_image") {
      const file = form.get("file") as File | null;
      if (!file) return NextResponse.json({ success: false, error: "No file" }, { status: 400 });
      const buf = Buffer.from(await file.arrayBuffer());
      if (action === "update_pfp_instant") {
        const url = await uploadBufferToCloudinary(buf, "srm_match/profile_pics");
        await db
          .update(homeProfile)
          .set({ profilePic: url, updatedAt: now })
          .where(eq(homeProfile.id, prof.id));
        return NextResponse.json({ success: true, profile_pic: url });
      }
      const url = await uploadBufferToCloudinary(buf, "srm_match/gallery_images");
      const [inserted] = await db
        .insert(homeProfileImage)
        .values({ profileId: prof.id, image: url, createdAt: now })
        .returning();
      return NextResponse.json({ success: true, image: inserted });
    }
  }

  const body = await req.json();
  const action = String(body?.action || "update_profile");

  if (action === "remove_profile_pic") {
    await db
      .update(homeProfile)
      .set({ profilePic: null, isDiscoverable: false, updatedAt: now })
      .where(eq(homeProfile.id, prof.id));
    return NextResponse.json({ success: true });
  }

  if (action === "start_admin_chat") {
    const [u1, u2] = user.id < targetId ? [user.id, targetId] : [targetId, user.id];
    const [existingConv] = await db
      .select()
      .from(homeConversation)
      .where(and(eq(homeConversation.user1Id, u1), eq(homeConversation.user2Id, u2)))
      .limit(1);
    if (!existingConv) {
      await db.insert(homeConversation).values({
        user1Id: u1,
        user2Id: u2,
        source: "admin",
        createdAt: now,
      });
    }
    return NextResponse.json({ success: true, chat_url: `/chat/${targetId}` });
  }

  await db
    .update(homeProfile)
    .set({
      name: body.name !== undefined ? String(body.name).slice(0, 100) : prof.name,
      age: body.age !== undefined ? Number(body.age) : prof.age,
      gender: body.gender !== undefined ? String(body.gender) : prof.gender,
      campus: body.campus !== undefined ? String(body.campus).slice(0, 100) : prof.campus,
      course: body.course !== undefined ? String(body.course).slice(0, 100) : prof.course,
      clgYear: body.clg_year !== undefined ? Number(body.clg_year) : prof.clgYear,
      livingPlace:
        body.living_place !== undefined
          ? String(body.living_place).slice(0, 100)
          : prof.livingPlace,
      nativePlace:
        body.native_place !== undefined
          ? String(body.native_place).slice(0, 100)
          : prof.nativePlace,
      bio: body.bio !== undefined ? String(body.bio) : prof.bio,
      motherTongues:
        body.mother_tongues !== undefined ? String(body.mother_tongues) : prof.motherTongues,
      languages: body.languages !== undefined ? String(body.languages) : prof.languages,
      interestTags:
        body.interest_tags !== undefined ? String(body.interest_tags) : prof.interestTags,
      lookingFor: body.looking_for !== undefined ? String(body.looking_for) : prof.lookingFor,
      prefGender: body.pref_gender !== undefined ? String(body.pref_gender) : prof.prefGender,
      verificationStatus:
        body.verification_status !== undefined
          ? String(body.verification_status)
          : prof.verificationStatus,
      isFaceVerified:
        body.verification_status !== undefined
          ? body.verification_status === "verified"
          : prof.isFaceVerified,
      updatedAt: now,
    })
    .where(eq(homeProfile.id, prof.id));

  return NextResponse.json({ success: true });
}
