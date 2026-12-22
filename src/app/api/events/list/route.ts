import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getTodayISTDateString } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeEvent } from "@/lib/db/schema";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const params = req.nextUrl.searchParams;
  const q = (params.get("q") || "").trim();
  const campus = (params.get("campus") || "").trim();
  const month = (params.get("month") || "").trim(); // YYYY-MM
  const fee = (params.get("fee") || "").trim();
  const sort = params.get("sort") === "earliest" ? "earliest" : "latest";
  const page = Math.max(1, Number(params.get("page") || 1));
  const perPage = 16;
  const todayStr = getTodayISTDateString();

  const conditions = [eq(homeEvent.status, "approved")];
  if (q) {
    conditions.push(
      or(
        ilike(homeEvent.title, `%${q}%`),
        ilike(homeEvent.description, `%${q}%`),
        ilike(homeEvent.location, `%${q}%`)
      )!
    );
  }
  if (campus) {
    conditions.push(eq(homeEvent.campus, campus));
  }
  if (fee === "free" || fee === "paid") {
    conditions.push(eq(homeEvent.feeType, fee));
  }
  if (/^\d{4}-\d{2}$/.test(month)) {
    conditions.push(sql`TO_CHAR(${homeEvent.eventDate}, 'YYYY-MM') = ${month}`);
  }

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(homeEvent)
    .where(and(...conditions));
  const total = countRow?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const rows = await db
    .select()
    .from(homeEvent)
    .where(and(...conditions))
    .orderBy(
      sort === "earliest" ? asc(homeEvent.eventDate) : desc(homeEvent.eventDate),
      desc(homeEvent.createdAt)
    )
    .limit(perPage)
    .offset((page - 1) * perPage);

  let myEvents: Array<typeof homeEvent.$inferSelect> = [];
  if (user) {
    myEvents = await db
      .select()
      .from(homeEvent)
      .where(and(eq(homeEvent.userId, user.id), eq(homeEvent.status, "pending")))
      .orderBy(desc(homeEvent.createdAt));
  }

  const serialize = (e: typeof homeEvent.$inferSelect) => ({
    id: e.id,
    slug: e.slug,
    title: e.title,
    poster: e.poster,
    description: e.description,
    campus: e.campus,
    campus_display: formatCampusDisplay(e.campus),
    location: e.location,
    event_date: e.eventDate,
    last_reg_date: e.lastRegDate,
    fee_type: e.feeType,
    fee_amount: e.feeAmount ? String(e.feeAmount) : null,
    reg_link: e.regLink,
    page_link: e.pageLink,
    status: e.status,
    is_past: e.eventDate < todayStr,
    can_edit: Boolean(user && (e.userId === user.id || user.isModerator)),
    created_at: e.createdAt.toISOString(),
  });

  return NextResponse.json({
    success: true,
    events: rows.map(serialize),
    my_events: myEvents.map(serialize),
    page,
    total_pages: totalPages,
    total,
    has_next: page < totalPages,
    has_prev: page > 1,
  });
}
