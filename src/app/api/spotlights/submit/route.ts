import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeCampusSpotlight } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const existing = await db
    .select({ id: homeCampusSpotlight.id })
    .from(homeCampusSpotlight)
    .where(eq(homeCampusSpotlight.userId, user.id))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json(
      { success: false, error: "You already have a spotlight. Edit your existing one." },
      { status: 400 }
    );
  }

  try {
    const form = await req.formData();
    const handle = String(form.get("instagram_handle") || "")
      .trim()
      .replace(/^@/, "")
      .slice(0, 100);
    const contentType = String(form.get("content_type") || "other").trim().slice(0, 50);
    const note = String(form.get("note") || "").trim().slice(0, 200);

    if (!handle) {
      return NextResponse.json(
        { success: false, error: "Instagram handle or website URL is required." },
        { status: 400 }
      );
    }

    const file = form.get("cover_image") as File | null;
    if (!file || file.size === 0) {
      return NextResponse.json(
        { success: false, error: "A cover photo is required to post a spotlight." },
        { status: 400 }
      );
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const coverUrl = await uploadBufferToCloudinary(buf, "srm_match/spotlights");

    await db.insert(homeCampusSpotlight).values({
      userId: user.id,
      instagramHandle: handle,
      contentType,
      note,
      coverImage: coverUrl,
      isActive: true,
      order: 0,
      createdAt: new Date(),
    });

    return NextResponse.json({ success: true, message: "Spotlight submitted!" });
  } catch (err) {
    console.error("spotlights/submit error:", err);
    return NextResponse.json({ success: false, error: "Failed to submit spotlight" }, { status: 500 });
  }
}
