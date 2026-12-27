import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeAutoConfessionQueue, homeAutoConfessionState } from "@/lib/db/schema";
import {
  pickHumanDelaySeconds,
  postNextAutomatedNow,
  tickAutomatedConfessions,
} from "@/lib/auto-confessions";
import { desc, eq, inArray, sql } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ success: false, error: "Admin access required" }, { status: 403 });
  }

  await tickAutomatedConfessions();

  const status = req.nextUrl.searchParams.get("status") || "pending";
  const [stateRows, countRows, items] = await Promise.all([
    db.select().from(homeAutoConfessionState).where(eq(homeAutoConfessionState.id, 1)).limit(1),
    db
      .select({
        status: homeAutoConfessionQueue.status,
        count: sql<number>`count(*)::int`,
      })
      .from(homeAutoConfessionQueue)
      .groupBy(homeAutoConfessionQueue.status),
    db
      .select()
      .from(homeAutoConfessionQueue)
      .where(eq(homeAutoConfessionQueue.status, status))
      .orderBy(desc(homeAutoConfessionQueue.id))
      .limit(250),
  ]);

  const counts = { pending: 0, posted: 0, skipped: 0 };
  for (const r of countRows) {
    if (r.status in counts) counts[r.status as keyof typeof counts] = r.count;
  }
  const st = stateRows[0];

  return NextResponse.json({
    success: true,
    state: {
      is_running: Boolean(st?.isRunning),
      next_post_at: st?.nextPostAt ? st.nextPostAt.toISOString() : null,
      last_post_at: st?.lastPostAt ? st.lastPostAt.toISOString() : null,
    },
    counts,
    items: items.map((it) => ({
      id: it.id,
      campus: it.campus,
      content: it.content,
      status: it.status,
      posted_confession_id: it.postedConfessionId,
      posted_at: it.postedAt ? it.postedAt.toISOString() : null,
      created_at: it.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ success: false, error: "Admin access required" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || "");

  if (action === "toggle_running") {
    const [st] = await db
      .select()
      .from(homeAutoConfessionState)
      .where(eq(homeAutoConfessionState.id, 1))
      .limit(1);
    const nextRun = !st?.isRunning;
    const nextAt = nextRun ? new Date(Date.now() + pickHumanDelaySeconds() * 1000) : null;
    await db
      .update(homeAutoConfessionState)
      .set({ isRunning: nextRun, nextPostAt: nextAt, updatedAt: new Date() })
      .where(eq(homeAutoConfessionState.id, 1));
    return NextResponse.json({
      success: true,
      is_running: nextRun,
      next_post_at: nextAt ? nextAt.toISOString() : null,
    });
  }

  if (action === "post_now") {
    const res = await postNextAutomatedNow();
    return NextResponse.json({ success: true, ...res });
  }

  if (action === "skip" || action === "restore") {
    const id = Number(body?.id);
    if (!id) return NextResponse.json({ success: false, error: "Invalid ID" }, { status: 400 });
    await db
      .update(homeAutoConfessionQueue)
      .set({ status: action === "skip" ? "skipped" : "pending" })
      .where(eq(homeAutoConfessionQueue.id, id));
    return NextResponse.json({ success: true });
  }

  if (action === "bulk_delete") {
    const ids: number[] = Array.isArray(body?.ids)
      ? body.ids.map(Number).filter((n: number) => Number.isFinite(n) && n > 0)
      : [];
    if (ids.length === 0) {
      return NextResponse.json({ success: false, error: "No items selected" }, { status: 400 });
    }
    await db.delete(homeAutoConfessionQueue).where(inArray(homeAutoConfessionQueue.id, ids));
    return NextResponse.json({ success: true, deleted: ids.length });
  }

  if (action === "bulk_add") {
    const campus = String(body?.campus || "").trim();
    const lines: string[] = Array.isArray(body?.lines)
      ? body.lines.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];
    if (!campus || lines.length === 0) {
      return NextResponse.json({ success: false, error: "Campus and lines required" }, { status: 400 });
    }
    await db.insert(homeAutoConfessionQueue).values(
      lines.map((content) => ({
        campus,
        content,
        status: "pending",
        createdAt: new Date(),
      }))
    );
    return NextResponse.json({ success: true, added: lines.length });
  }

  return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
}
