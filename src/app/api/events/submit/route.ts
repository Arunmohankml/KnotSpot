import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeEvent } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-") || `event-${Date.now()}`
  );
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  try {
    const form = await req.formData();
    const title = String(form.get("title") || "").trim().slice(0, 200);
    const description = String(form.get("description") || "").trim().slice(0, 2000);
    const campus = String(form.get("campus") || "").trim().slice(0, 100);
    const location = String(form.get("location") || "").trim().slice(0, 200);
    const eventDate = String(form.get("event_date") || "").trim();
    const lastRegDate = String(form.get("last_reg_date") || "").trim() || null;
    const feeType = form.get("fee_type") === "paid" ? "paid" : "free";
    const feeAmountRaw = form.get("fee_amount");
    const feeAmount =
      feeType === "paid" && feeAmountRaw ? String(Number(feeAmountRaw).toFixed(2)) : null;
    const regLink = String(form.get("reg_link") || "").trim().slice(0, 500);
    const pageLink = String(form.get("page_link") || "").trim().slice(0, 500);

    if (!title || !description || !eventDate) {
      return NextResponse.json(
        { success: false, error: "Title, description, and event date are required." },
        { status: 400 }
      );
    }

    let posterUrl = "";
    const file = form.get("poster") as File | null;
    if (file && file.size > 0) {
      const buf = Buffer.from(await file.arrayBuffer());
      posterUrl = await uploadBufferToCloudinary(buf, "knotspot/events");
    }

    const baseSlug = slugify(campus ? `${campus} ${title}` : title);
    const existingSlug = await db
      .select({ id: homeEvent.id })
      .from(homeEvent)
      .where(eq(homeEvent.slug, baseSlug))
      .limit(1);
    const finalSlug =
      existingSlug.length > 0 ? `${baseSlug}-${Math.floor(Date.now() / 1000)}` : baseSlug;

    const status = user.isModerator ? "approved" : "pending";
    const now = new Date();
    const [inserted] = await db
      .insert(homeEvent)
      .values({
        userId: user.id,
        title,
        poster: posterUrl,
        description,
        campus,
        location,
        eventDate,
        lastRegDate,
        feeType,
        feeAmount,
        regLink,
        pageLink,
        status,
        slug: finalSlug,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return NextResponse.json({
      success: true,
      id: inserted.id,
      slug: inserted.slug,
      status: inserted.status,
      message:
        status === "approved"
          ? "Event published!"
          : "Event submitted for admin approval.",
    });
  } catch (err) {
    console.error("events/submit error:", err);
    return NextResponse.json({ success: false, error: "Failed to submit event" }, { status: 500 });
  }
}
