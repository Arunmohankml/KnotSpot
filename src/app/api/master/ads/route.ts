import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeAdvertisement } from "@/lib/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }
  const ads = await db
    .select()
    .from(homeAdvertisement)
    .orderBy(asc(homeAdvertisement.order), desc(homeAdvertisement.createdAt));
  return NextResponse.json({ success: true, ads });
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
    const title = String(form.get("title") || "").trim().slice(0, 200);
    const linkUrl = String(form.get("link_url") || "").trim().slice(0, 500);
    let imageUrl = String(form.get("image_url") || "").trim().slice(0, 500);

    const file = form.get("image") as File | null;
    if (file && file.size > 0) {
      const buf = Buffer.from(await file.arrayBuffer());
      imageUrl = await uploadBufferToCloudinary(buf, "srm_match/ads");
    }

    if (!imageUrl || !linkUrl) {
      return NextResponse.json(
        { success: false, error: "Image and Link URL are required." },
        { status: 400 }
      );
    }

    if (id) {
      await db
        .update(homeAdvertisement)
        .set({ title, imageUrl, linkUrl })
        .where(eq(homeAdvertisement.id, id));
    } else {
      await db.insert(homeAdvertisement).values({
        title,
        imageUrl,
        linkUrl,
        order: 0,
        isActive: true,
        createdAt: new Date(),
      });
    }
    return NextResponse.json({ success: true });
  }

  const body = await req.json();
  const action = String(body?.action || "");
  if (action === "delete") {
    await db.delete(homeAdvertisement).where(eq(homeAdvertisement.id, Number(body.id)));
    return NextResponse.json({ success: true });
  }
  if (action === "reorder" && Array.isArray(body?.order)) {
    for (let i = 0; i < body.order.length; i++) {
      await db
        .update(homeAdvertisement)
        .set({ order: i })
        .where(eq(homeAdvertisement.id, Number(body.order[i])));
    }
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
}
