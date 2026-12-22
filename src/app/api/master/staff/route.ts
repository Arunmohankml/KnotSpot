import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import { authUser, homeProfile, homeStaffMember } from "@/lib/db/schema";
import { desc, eq, inArray } from "drizzle-orm";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ success: false, error: "Full admin required" }, { status: 403 });
  }

  const staff = await db
    .select()
    .from(homeStaffMember)
    .orderBy(desc(homeStaffMember.createdAt));

  const emails = staff.map((s) => s.email);
  const users = emails.length
    ? await db.select().from(authUser).where(inArray(authUser.email, emails))
    : [];
  const uIds = users.map((u) => u.id);
  const profiles = uIds.length
    ? await db.select().from(homeProfile).where(inArray(homeProfile.userId, uIds))
    : [];
  const uMap = new Map(users.map((u) => [u.email.toLowerCase(), u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  return NextResponse.json({
    success: true,
    staff: staff.map((s) => {
      const u = uMap.get(s.email.toLowerCase());
      const p = u ? pMap.get(u.id) : null;
      const name = getDisplayName(p?.name, s.email);
      return {
        id: s.id,
        email: s.email,
        name,
        profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
        created_at: s.createdAt.toISOString(),
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ success: false, error: "Full admin required" }, { status: 403 });
  }

  const body = await req.json();
  const action = String(body?.action || "");

  if (action === "add") {
    const email = String(body?.email || "").trim().toLowerCase();
    if (!email.endsWith("@gmail.com")) {
      return NextResponse.json(
        { success: false, error: "Staff email must end with @gmail.com." },
        { status: 400 }
      );
    }
    const existing = await db
      .select({ id: homeStaffMember.id })
      .from(homeStaffMember)
      .where(eq(homeStaffMember.email, email))
      .limit(1);
    if (existing.length > 0) {
      return NextResponse.json({ success: false, error: "Already a staff member." }, { status: 400 });
    }
    await db.insert(homeStaffMember).values({
      email,
      addedById: user.id,
      createdAt: new Date(),
    });
    return NextResponse.json({ success: true, message: "Staff member added." });
  }

  if (action === "remove") {
    const id = Number(body?.id);
    await db.delete(homeStaffMember).where(eq(homeStaffMember.id, id));
    return NextResponse.json({ success: true, message: "Staff member removed." });
  }

  return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
}
