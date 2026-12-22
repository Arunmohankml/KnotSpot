import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getDisplayName, getProfilePicThumbUrl } from "@/lib/auth";
import { db } from "@/lib/db";
import { authUser, homeCampusSpotlight, homeProfile } from "@/lib/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }

  const [spotlights, users, profiles] = await Promise.all([
    db
      .select()
      .from(homeCampusSpotlight)
      .orderBy(asc(homeCampusSpotlight.order), desc(homeCampusSpotlight.createdAt)),
    db.select().from(authUser),
    db.select().from(homeProfile),
  ]);
  const uMap = new Map(users.map((u) => [u.id, u]));
  const pMap = new Map(profiles.map((p) => [p.userId, p]));

  return NextResponse.json({
    success: true,
    spotlights: spotlights.map((s) => {
      const p = pMap.get(s.userId);
      const u = uMap.get(s.userId);
      const name = getDisplayName(p?.name, u?.email);
      return {
        ...s,
        name,
        profile_pic: getProfilePicThumbUrl(p?.profilePic, name),
      };
    }),
    users: profiles.map((p) => {
      const u = uMap.get(p.userId);
      const name = getDisplayName(p.name, u?.email);
      return {
        user_id: p.userId,
        name,
        email: u?.email || "",
        profile_pic: getProfilePicThumbUrl(p.profilePic, name),
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }

  const ct = req.headers.get("content-type") || "";
  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    const id = Number(form.get("id") || 0);
    const targetUserId = Number(form.get("user_id") || user.id);
    const handle = String(form.get("instagram_handle") || "")
      .trim()
      .replace(/^@/, "")
      .slice(0, 100);
    const contentType = String(form.get("content_type") || "other").trim().slice(0, 50);
    const note = String(form.get("note") || "").trim().slice(0, 200);

    let coverUrl = String(form.get("existing_cover") || "");
    const file = form.get("cover_image") as File | null;
    if (file && file.size > 0) {
      const buf = Buffer.from(await file.arrayBuffer());
      coverUrl = await uploadBufferToCloudinary(buf, "srm_match/spotlights");
    }

    if (id) {
      await db
        .update(homeCampusSpotlight)
        .set({
          userId: targetUserId,
          instagramHandle: handle,
          contentType,
          note,
          ...(coverUrl ? { coverImage: coverUrl } : {}),
        })
        .where(eq(homeCampusSpotlight.id, id));
    } else {
      await db.insert(homeCampusSpotlight).values({
        userId: targetUserId,
        instagramHandle: handle,
        contentType,
        note,
        coverImage: coverUrl,
        isActive: true,
        order: 0,
        createdAt: new Date(),
      });
    }
    return NextResponse.json({ success: true });
  }

  const body = await req.json();
  const action = String(body?.action || "");
  const id = Number(body?.id);

  if (action === "delete") {
    await db.delete(homeCampusSpotlight).where(eq(homeCampusSpotlight.id, id));
    return NextResponse.json({ success: true });
  }
  if (action === "activate" || action === "deactivate") {
    await db
      .update(homeCampusSpotlight)
      .set({ isActive: action === "activate" })
      .where(eq(homeCampusSpotlight.id, id));
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
}
