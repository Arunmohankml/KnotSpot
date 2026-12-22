import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeSupportTicket, homeTicketMessage } from "@/lib/db/schema";
import { and, asc, eq, gt } from "drizzle-orm";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { id } = await context.params;
  const ticketId = Number(id);

  const [ticket] = await db
    .select()
    .from(homeSupportTicket)
    .where(eq(homeSupportTicket.id, ticketId))
    .limit(1);

  if (!ticket) {
    return NextResponse.json({ success: false, error: "Ticket not found" }, { status: 404 });
  }
  if (ticket.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  if (ticket.userId === user.id && ticket.unread > 0) {
    await db
      .update(homeSupportTicket)
      .set({ unread: 0 })
      .where(eq(homeSupportTicket.id, ticketId));
  }

  const since = Number(req.nextUrl.searchParams.get("since") || 0);
  const msgs = await db
    .select()
    .from(homeTicketMessage)
    .where(
      since > 0
        ? and(eq(homeTicketMessage.ticketId, ticketId), gt(homeTicketMessage.id, since))
        : eq(homeTicketMessage.ticketId, ticketId)
    )
    .orderBy(asc(homeTicketMessage.createdAt), asc(homeTicketMessage.id));

  return NextResponse.json({
    success: true,
    ticket: {
      id: ticket.id,
      subject: ticket.subject,
      category: ticket.category,
      status: ticket.status,
      created_at: ticket.createdAt.toISOString(),
    },
    messages: msgs.map((m) => ({
      id: m.id,
      message: m.message,
      is_admin: m.isAdmin,
      is_mine: m.senderId === user.id,
      created_at: m.createdAt.toISOString(),
    })),
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { id } = await context.params;
  const ticketId = Number(id);

  const [ticket] = await db
    .select()
    .from(homeSupportTicket)
    .where(eq(homeSupportTicket.id, ticketId))
    .limit(1);

  if (!ticket) {
    return NextResponse.json({ success: false, error: "Ticket not found" }, { status: 404 });
  }
  if (ticket.userId !== user.id && !user.isModerator) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const now = new Date();

  if (body?.status) {
    const nextStatus = ["open", "in_progress", "closed"].includes(body.status)
      ? body.status
      : ticket.status;
    await db
      .update(homeSupportTicket)
      .set({ status: nextStatus, updatedAt: now })
      .where(eq(homeSupportTicket.id, ticketId));
    return NextResponse.json({ success: true, status: nextStatus });
  }

  const message = String(body?.message || "").trim();
  if (!message) {
    return NextResponse.json({ success: false, error: "Message cannot be empty" }, { status: 400 });
  }

  const [inserted] = await db
    .insert(homeTicketMessage)
    .values({
      ticketId,
      senderId: user.id,
      message,
      isAdmin: false,
      createdAt: now,
    })
    .returning();

  await db
    .update(homeSupportTicket)
    .set({ updatedAt: now })
    .where(eq(homeSupportTicket.id, ticketId));

  return NextResponse.json({ success: true, msg_id: inserted.id });
}
