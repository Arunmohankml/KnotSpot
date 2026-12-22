import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeAnnouncement } from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const rows = await db
    .select()
    .from(homeAnnouncement)
    .orderBy(desc(homeAnnouncement.createdAt))
    .limit(50);

  return NextResponse.json({
    success: true,
    can_post: user.isModerator,
    announcements: rows.map((a) => ({
      id: a.id,
      text: a.text,
      created_at: a.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }
  const body = await req.json();
  const text = String(body?.text || "").trim();
  if (!text) {
    return NextResponse.json({ success: false, error: "Announcement text required" }, { status: 400 });
  }
  const [inserted] = await db
    .insert(homeAnnouncement)
    .values({ text, createdAt: new Date() })
    .returning();
  return NextResponse.json({
    success: true,
    announcement: {
      id: inserted.id,
      text: inserted.text,
      created_at: inserted.createdAt.toISOString(),
    },
  });
}
