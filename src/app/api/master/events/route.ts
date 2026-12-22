import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeEvent } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }

  const status = req.nextUrl.searchParams.get("status") || "";
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1));
  const perPage = 20;

  const rows = status
    ? await db
        .select()
        .from(homeEvent)
        .where(eq(homeEvent.status, status))
        .orderBy(desc(homeEvent.createdAt))
    : await db.select().from(homeEvent).orderBy(desc(homeEvent.createdAt));

  const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
  const paged = rows.slice((page - 1) * perPage, page * perPage);

  return NextResponse.json({
    success: true,
    page,
    total_pages: totalPages,
    events: paged.map((e) => ({
      ...e,
      campus_display: formatCampusDisplay(e.campus),
      fee_amount: e.feeAmount ? String(e.feeAmount) : null,
      created_at: e.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }

  const body = await req.json();
  const id = Number(body?.event_id);
  const action = String(body?.action || "");

  if (action === "approve" || action === "reject") {
    await db
      .update(homeEvent)
      .set({
        status: action === "approve" ? "approved" : "rejected",
        updatedAt: new Date(),
      })
      .where(eq(homeEvent.id, id));
    return NextResponse.json({ success: true });
  }
  if (action === "delete") {
    await db.delete(homeEvent).where(eq(homeEvent.id, id));
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
}
