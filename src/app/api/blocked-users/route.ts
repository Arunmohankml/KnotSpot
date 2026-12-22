import { NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import { authUser, homeBlockedUser, homeProfile } from "@/lib/db/schema";
import { desc, eq, inArray } from "drizzle-orm";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const rows = await db
    .select()
    .from(homeBlockedUser)
    .where(eq(homeBlockedUser.blockerId, user.id))
    .orderBy(desc(homeBlockedUser.createdAt));

  if (rows.length === 0) {
    return NextResponse.json({ success: true, blocked_users: [] });
  }

  const ids = rows.map((r) => r.blockedId);
  const [users, profiles] = await Promise.all([
    db.select().from(authUser).where(inArray(authUser.id, ids)),
    db.select().from(homeProfile).where(inArray(homeProfile.userId, ids)),
  ]);

  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  return NextResponse.json({
    success: true,
    blocked_users: rows.map((r) => {
      const u = uMap.get(r.blockedId);
      const p = pMap.get(r.blockedId);
      const name = getDisplayName(p?.name, u?.email);
      return {
        id: r.blockedId,
        name,
        username: u?.username || "",
        profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
        blocked_at: r.createdAt.toISOString(),
      };
    }),
  });
}
