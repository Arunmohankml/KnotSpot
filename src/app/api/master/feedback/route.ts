import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  authUser,
  homeBugReport,
  homeFeatureSuggestion,
  homeFeedbackNotification,
  homeProfile,
  homeSupportTicket,
  homeTicketMessage,
} from "@/lib/db/schema";
import { asc, desc, eq, inArray } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }

  const params = req.nextUrl.searchParams;
  const kind = params.get("kind");
  const id = Number(params.get("id") || 0);

  if (kind && id) {
    if (kind === "bug") {
      const [bug] = await db.select().from(homeBugReport).where(eq(homeBugReport.id, id)).limit(1);
      if (!bug) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
      const [u] = await db.select().from(authUser).where(eq(authUser.id, bug.userId)).limit(1);
      const [p] = await db.select().from(homeProfile).where(eq(homeProfile.userId, bug.userId)).limit(1);
      return NextResponse.json({
        success: true,
        item: { ...bug, user_name: getDisplayName(p?.name, u?.email), user_email: u?.email || "" },
      });
    }
    if (kind === "suggestion") {
      const [sug] = await db
        .select()
        .from(homeFeatureSuggestion)
        .where(eq(homeFeatureSuggestion.id, id))
        .limit(1);
      if (!sug) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
      const [u] = await db.select().from(authUser).where(eq(authUser.id, sug.userId)).limit(1);
      const [p] = await db.select().from(homeProfile).where(eq(homeProfile.userId, sug.userId)).limit(1);
      return NextResponse.json({
        success: true,
        item: { ...sug, user_name: getDisplayName(p?.name, u?.email), user_email: u?.email || "" },
      });
    }
    if (kind === "ticket") {
      const [ticket] = await db
        .select()
        .from(homeSupportTicket)
        .where(eq(homeSupportTicket.id, id))
        .limit(1);
      if (!ticket) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
      const [u] = await db.select().from(authUser).where(eq(authUser.id, ticket.userId)).limit(1);
      const [p] = await db
        .select()
        .from(homeProfile)
        .where(eq(homeProfile.userId, ticket.userId))
        .limit(1);
      const msgs = await db
        .select()
        .from(homeTicketMessage)
        .where(eq(homeTicketMessage.ticketId, ticket.id))
        .orderBy(asc(homeTicketMessage.createdAt));
      return NextResponse.json({
        success: true,
        item: {
          ...ticket,
          user_name: getDisplayName(p?.name, u?.email),
          user_email: u?.email || "",
        },
        messages: msgs,
      });
    }
  }

  const [bugs, suggestions, tickets] = await Promise.all([
    db.select().from(homeBugReport).orderBy(desc(homeBugReport.createdAt)).limit(50),
    db
      .select()
      .from(homeFeatureSuggestion)
      .orderBy(desc(homeFeatureSuggestion.votes), desc(homeFeatureSuggestion.createdAt))
      .limit(50),
    db.select().from(homeSupportTicket).orderBy(desc(homeSupportTicket.updatedAt)).limit(50),
  ]);

  const uIds = Array.from(
    new Set([
      ...bugs.map((b) => b.userId),
      ...suggestions.map((s) => s.userId),
      ...tickets.map((t) => t.userId),
    ])
  );
  const [users, profiles] = uIds.length
    ? await Promise.all([
        db.select().from(authUser).where(inArray(authUser.id, uIds)),
        db.select().from(homeProfile).where(inArray(homeProfile.userId, uIds)),
      ])
    : [[], []];
  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  return NextResponse.json({
    success: true,
    bugs: bugs.map((b) => ({
      ...b,
      user_name: getDisplayName(pMap.get(b.userId)?.name, uMap.get(b.userId)?.email),
    })),
    suggestions: suggestions.map((s) => ({
      ...s,
      user_name: getDisplayName(pMap.get(s.userId)?.name, uMap.get(s.userId)?.email),
    })),
    tickets: tickets.map((t) => ({
      ...t,
      user_name: getDisplayName(pMap.get(t.userId)?.name, uMap.get(t.userId)?.email),
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }

  const body = await req.json();
  const kind = String(body?.kind || "");
  const id = Number(body?.id);
  const now = new Date();

  if (kind === "bug") {
    const [bug] = await db.select().from(homeBugReport).where(eq(homeBugReport.id, id)).limit(1);
    if (!bug) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
    const status = String(body?.status || bug.status);
    const adminReply = String(body?.admin_reply ?? bug.adminReply);
    await db
      .update(homeBugReport)
      .set({ status, adminReply, updatedAt: now })
      .where(eq(homeBugReport.id, id));
    await db.insert(homeFeedbackNotification).values({
      userId: bug.userId,
      message: `Your bug report "${bug.title.slice(0, 40)}" was updated to ${status}.`,
      link: "/feedback/history",
      isRead: false,
      createdAt: now,
    });
    return NextResponse.json({ success: true });
  }

  if (kind === "suggestion") {
    const [sug] = await db
      .select()
      .from(homeFeatureSuggestion)
      .where(eq(homeFeatureSuggestion.id, id))
      .limit(1);
    if (!sug) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
    const status = String(body?.status || sug.status);
    const adminReply = String(body?.admin_reply ?? sug.adminReply);
    await db
      .update(homeFeatureSuggestion)
      .set({ status, adminReply })
      .where(eq(homeFeatureSuggestion.id, id));
    await db.insert(homeFeedbackNotification).values({
      userId: sug.userId,
      message: `Your suggestion "${sug.title.slice(0, 40)}" status: ${status}.`,
      link: "/feedback/history",
      isRead: false,
      createdAt: now,
    });
    return NextResponse.json({ success: true });
  }

  if (kind === "ticket") {
    const [ticket] = await db
      .select()
      .from(homeSupportTicket)
      .where(eq(homeSupportTicket.id, id))
      .limit(1);
    if (!ticket) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });

    if (body?.status) {
      await db
        .update(homeSupportTicket)
        .set({ status: String(body.status), updatedAt: now })
        .where(eq(homeSupportTicket.id, id));
      return NextResponse.json({ success: true });
    }

    const message = String(body?.message || "").trim();
    if (!message) {
      return NextResponse.json({ success: false, error: "Message required" }, { status: 400 });
    }
    const [msg] = await db
      .insert(homeTicketMessage)
      .values({
        ticketId: id,
        senderId: user.id,
        message,
        isAdmin: true,
        createdAt: now,
      })
      .returning();
    await db
      .update(homeSupportTicket)
      .set({ unread: ticket.unread + 1, updatedAt: now })
      .where(eq(homeSupportTicket.id, id));
    await db.insert(homeFeedbackNotification).values({
      userId: ticket.userId,
      message: `Admin replied on ticket: "${ticket.subject.slice(0, 40)}"`,
      link: `/feedback/ticket/${ticket.id}`,
      isRead: false,
      createdAt: now,
    });
    return NextResponse.json({ success: true, msg_id: msg.id });
  }

  return NextResponse.json({ success: false, error: "Invalid kind" }, { status: 400 });
}
