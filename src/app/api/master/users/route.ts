import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import { authUser, homeProfile } from "@/lib/db/schema";
import { asc, desc, isNotNull } from "drizzle-orm";
import { formatCampusDisplay } from "@/lib/campus-config";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff access required" }, { status: 403 });
  }

  const mode = req.nextUrl.searchParams.get("mode") || "all";
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const status = req.nextUrl.searchParams.get("status") || "";
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1));

  if (mode === "verification") {
    const perPage = 10;
    const profiles = await db
      .select()
      .from(homeProfile)
      .where(isNotNull(homeProfile.verificationImage))
      .orderBy(desc(homeProfile.updatedAt));
    const users = await db.select().from(authUser);
    const uMap = new Map(users.map((u) => [u.id, u]));

    const filtered = profiles.filter((p) => {
      const u = uMap.get(p.userId);
      const name = getDisplayName(p.name, u?.email).toLowerCase();
      if (q && !name.includes(q) && !(u?.email || "").toLowerCase().includes(q)) return false;
      if (status === "verified" && !p.isFaceVerified) return false;
      if (status === "unverified" && p.isFaceVerified) return false;
      if (status === "pending_review" && p.verificationStatus !== "manual_review") return false;
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    const paged = filtered.slice((page - 1) * perPage, page * perPage);

    return NextResponse.json({
      success: true,
      page,
      total_pages: totalPages,
      total: filtered.length,
      items: paged.map((p) => {
        const u = uMap.get(p.userId);
        const name = getDisplayName(p.name, u?.email);
        return {
          user_id: p.userId,
          name,
          email: u?.email || "",
          gender: p.gender,
          campus_display: formatCampusDisplay(p.campus),
          profile_pic: getProfilePicThumbUrl(p.profilePic, name),
          verification_image: p.verificationImage,
          verification_status: p.verificationStatus,
          is_face_verified: p.isFaceVerified,
        };
      }),
    });
  }

  // All users
  const perPage = 50;
  const profiles = await db.select().from(homeProfile).orderBy(asc(homeProfile.name));
  const users = await db.select().from(authUser);
  const uMap = new Map(users.map((u) => [u.id, u]));

  const items = profiles.map((p) => {
    const u = uMap.get(p.userId);
    const name = getDisplayName(p.name, u?.email);
    return {
      user_id: p.userId,
      name,
      email: u?.email || "",
      age: p.age,
      campus: p.campus,
      campus_display: formatCampusDisplay(p.campus),
      course: p.course,
      native_place: p.nativePlace,
      mother_tongues: p.motherTongues,
      profile_pic: getProfilePicThumbUrl(p.profilePic, name),
      is_face_verified: p.isFaceVerified,
      is_banned: p.isBanned,
    };
  });

  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const paged = items.slice((page - 1) * perPage, page * perPage);

  return NextResponse.json({
    success: true,
    total: items.length,
    page,
    total_pages: totalPages,
    items: paged,
  });
}
