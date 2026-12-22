import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeEvent } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  try {
    const form = await req.formData();
    const eventId = Number(form.get("event_id"));
    const [ev] = await db
      .select()
      .from(homeEvent)
      .where(eq(homeEvent.id, eventId))
      .limit(1);

    if (!ev) {
      return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 });
    }
    if (ev.userId !== user.id && !user.isModerator) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const title = String(form.get("title") || ev.title).trim().slice(0, 200);
    const description = String(form.get("description") || ev.description).trim().slice(0, 2000);
    const campus = String(form.get("campus") ?? ev.campus).trim().slice(0, 100);
    const location = String(form.get("location") ?? ev.location).trim().slice(0, 200);
    const eventDate = String(form.get("event_date") || ev.eventDate).trim();
    const lastRegDate = String(form.get("last_reg_date") || "").trim() || null;
    const feeType = form.get("fee_type") === "paid" ? "paid" : "free";
    const feeAmountRaw = form.get("fee_amount");
    const feeAmount =
      feeType === "paid" && feeAmountRaw ? String(Number(feeAmountRaw).toFixed(2)) : null;
    const regLink = String(form.get("reg_link") ?? ev.regLink).trim().slice(0, 500);
    const pageLink = String(form.get("page_link") ?? ev.pageLink).trim().slice(0, 500);

    let posterUrl = ev.poster;
    const file = form.get("poster") as File | null;
    if (file && file.size > 0) {
      const buf = Buffer.from(await file.arrayBuffer());
      posterUrl = await uploadBufferToCloudinary(buf, "knotspot/events");
    }

    const nextStatus = user.isModerator ? ev.status : "pending";

    await db
      .update(homeEvent)
      .set({
        title,
        description,
        campus,
        location,
        eventDate,
        lastRegDate,
        feeType,
        feeAmount,
        regLink,
        pageLink,
        poster: posterUrl,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(homeEvent.id, ev.id));

    return NextResponse.json({ success: true, message: "Event updated." });
  } catch (err) {
    console.error("events/edit error:", err);
    return NextResponse.json({ success: false, error: "Failed to update event" }, { status: 500 });
  }
}
