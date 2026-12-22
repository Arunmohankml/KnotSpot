import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getTodayISTDateString } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeEvent } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slugOrId: string }> }
) {
  const user = await getCurrentUser();
  const { slugOrId } = await context.params;
  const numericId = Number(slugOrId);

  const [ev] = await db
    .select()
    .from(homeEvent)
    .where(
      !Number.isNaN(numericId) && String(numericId) === slugOrId
        ? eq(homeEvent.id, numericId)
        : eq(homeEvent.slug, slugOrId)
    )
    .limit(1);

  if (!ev) {
    return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 });
  }
  if (ev.status !== "approved" && !user?.isModerator && ev.userId !== user?.id) {
    return NextResponse.json({ success: false, error: "Event not available" }, { status: 404 });
  }

  const todayStr = getTodayISTDateString();

  return NextResponse.json({
    success: true,
    event: {
      id: ev.id,
      slug: ev.slug,
      title: ev.title,
      poster: ev.poster,
      description: ev.description,
      campus: ev.campus,
      campus_display: formatCampusDisplay(ev.campus),
      location: ev.location,
      event_date: ev.eventDate,
      last_reg_date: ev.lastRegDate,
      fee_type: ev.feeType,
      fee_amount: ev.feeAmount ? String(ev.feeAmount) : null,
      reg_link: ev.regLink,
      page_link: ev.pageLink,
      status: ev.status,
      is_past: ev.eventDate < todayStr,
      is_owner: Boolean(user && ev.userId === user.id),
      can_edit: Boolean(user && (ev.userId === user.id || user.isModerator)),
      created_at: ev.createdAt.toISOString(),
    },
  });
}
