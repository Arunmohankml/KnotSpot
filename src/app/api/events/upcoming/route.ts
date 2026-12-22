import { NextResponse } from "next/server";
import { getTodayISTDateString } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeEvent } from "@/lib/db/schema";
import { and, asc, eq, gte } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET() {
  const todayStr = getTodayISTDateString();
  const rows = await db
    .select()
    .from(homeEvent)
    .where(and(eq(homeEvent.status, "approved"), gte(homeEvent.eventDate, todayStr)))
    .orderBy(asc(homeEvent.eventDate), asc(homeEvent.createdAt))
    .limit(5);

  return NextResponse.json(
    rows.map((e) => ({
      id: e.id,
      slug: e.slug,
      title: e.title,
      poster: e.poster,
      campus: e.campus,
      campus_display: formatCampusDisplay(e.campus),
      event_date: e.eventDate,
      fee_type: e.feeType,
      fee_amount: e.feeAmount ? String(e.feeAmount) : null,
    }))
  );
}
