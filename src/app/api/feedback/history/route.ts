import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeBugReport,
  homeFeatureSuggestion,
  homeFeedbackNotification,
  homeSupportTicket,
} from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1));
  const perPage = 20;

  // Mark notifications read when viewing history
  await db
    .update(homeFeedbackNotification)
    .set({ isRead: true })
    .where(eq(homeFeedbackNotification.userId, user.id));

  const [bugs, suggestions, tickets] = await Promise.all([
    db
      .select()
      .from(homeBugReport)
      .where(eq(homeBugReport.userId, user.id))
      .orderBy(desc(homeBugReport.createdAt)),
    db
      .select()
      .from(homeFeatureSuggestion)
      .where(eq(homeFeatureSuggestion.userId, user.id))
      .orderBy(desc(homeFeatureSuggestion.createdAt)),
    db
      .select()
      .from(homeSupportTicket)
      .where(eq(homeSupportTicket.userId, user.id))
      .orderBy(desc(homeSupportTicket.createdAt)),
  ]);

  const combined = [
    ...bugs.map((b) => ({
      kind: "bug" as const,
      id: b.id,
      title: b.title,
      category: b.category,
      status: b.status,
      admin_reply: b.adminReply,
      unread: 0,
      created_at: b.createdAt.toISOString(),
      ts: b.createdAt.getTime(),
    })),
    ...suggestions.map((s) => ({
      kind: "suggestion" as const,
      id: s.id,
      title: s.title,
      category: s.category,
      status: s.status,
      admin_reply: s.adminReply,
      unread: 0,
      created_at: s.createdAt.toISOString(),
      ts: s.createdAt.getTime(),
    })),
    ...tickets.map((t) => ({
      kind: "ticket" as const,
      id: t.id,
      title: t.subject,
      category: t.category,
      status: t.status,
      admin_reply: "",
      unread: t.unread,
      created_at: t.createdAt.toISOString(),
      ts: t.createdAt.getTime(),
    })),
  ].sort((a, b) => b.ts - a.ts);

  const total = combined.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const paged = combined.slice((page - 1) * perPage, page * perPage);

  return NextResponse.json({
    success: true,
    items: paged,
    page,
    total_pages: totalPages,
    has_next: page < totalPages,
    has_prev: page > 1,
  });
}
