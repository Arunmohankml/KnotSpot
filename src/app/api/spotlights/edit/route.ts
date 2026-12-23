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

  try {
    const form = await req.formData();
    const id = Number(form.get("spotlight_id"));
    const [spot] = await db
      .select()
      .from(homeCampusSpotlight)
      .where(eq(homeCampusSpotlight.id, id))
      .limit(1);

    if (!spot) {
      return NextResponse.json({ success: false, error: "Spotlight not found" }, { status: 404 });
    }
    if (spot.userId !== user.id && !user.isModerator) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const handle = String(form.get("instagram_handle") || spot.instagramHandle)
      .trim()
      .replace(/^@/, "")
      .slice(0, 100);
    const contentType = String(form.get("content_type") || spot.contentType).trim().slice(0, 50);
    const note = String(form.get("note") ?? spot.note).trim().slice(0, 200);

    let coverUrl = spot.coverImage;
    const file = form.get("cover_image") as File | null;
    if (file && file.size > 0) {
      const buf = Buffer.from(await file.arrayBuffer());
      coverUrl = await uploadBufferToCloudinary(buf, "srm_match/spotlights");
    }
    if (!coverUrl) {
      return NextResponse.json(
        { success: false, error: "A cover photo is required for your spotlight." },
        { status: 400 }
      );
    }

    await db
      .update(homeCampusSpotlight)
      .set({
        instagramHandle: handle,
        contentType,
        note,
        coverImage: coverUrl,
      })
      .where(eq(homeCampusSpotlight.id, id));

    return NextResponse.json({ success: true, message: "Spotlight updated!" });
  } catch (err) {
    console.error("spotlights/edit error:", err);
    return NextResponse.json({ success: false, error: "Failed to update" }, { status: 500 });
  }
}
