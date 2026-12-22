import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeKnotPreference } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const body = await req.json();
  const sort = ["newest", "hot", "top", "oldest"].includes(body?.sort)
    ? body.sort
    : "newest";
  const colleges = Array.isArray(body?.colleges) ? body.colleges.map(String) : [];
  const campuses = Array.isArray(body?.campuses) ? body.campuses.map(String) : [];

  const [existing] = await db
    .select()
    .from(homeKnotPreference)
    .where(eq(homeKnotPreference.userId, user.id))
    .limit(1);

  if (existing) {
    await db
      .update(homeKnotPreference)
      .set({ sort, colleges, campuses, updatedAt: new Date() })
      .where(eq(homeKnotPreference.id, existing.id));
  } else {
    await db.insert(homeKnotPreference).values({
      userId: user.id,
      sort,
      colleges,
      campuses,
      updatedAt: new Date(),
    });
  }

  return NextResponse.json({ success: true, data: { sort, colleges, campuses } });
}
