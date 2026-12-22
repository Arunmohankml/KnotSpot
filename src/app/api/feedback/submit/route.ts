import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  homeBugReport,
  homeFeatureSuggestion,
  homeSupportTicket,
  homeTicketMessage,
} from "@/lib/db/schema";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const ct = req.headers.get("content-type") || "";
  const now = new Date();

  try {
    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const type = String(form.get("type") || "bug");
      if (type === "bug") {
        const category = String(form.get("category") || "other").slice(0, 20);
        const title = String(form.get("title") || "").trim().slice(0, 200);
        const description = String(form.get("description") || "").trim();
        const pageUrl = String(form.get("page_url") || "").trim().slice(0, 500);
        const deviceInfoRaw = String(form.get("device_info") || "{}");
        let deviceInfo: Record<string, unknown> = {};
        try {
          deviceInfo = JSON.parse(deviceInfoRaw);
        } catch {
          // ignore
        }
        if (!title || !description) {
          return NextResponse.json(
            { success: false, error: "Title and description are required." },
            { status: 400 }
          );
        }
        let screenshotUrl: string | null = null;
        const file = form.get("screenshot") as File | null;
        if (file && file.size > 0) {
          const buf = Buffer.from(await file.arrayBuffer());
          screenshotUrl = await uploadBufferToCloudinary(buf, "srm_match/bug_reports");
        }
        const [inserted] = await db
          .insert(homeBugReport)
          .values({
            userId: user.id,
            category,
            title,
            description,
            screenshot: screenshotUrl,
            deviceInfo,
            pageUrl,
            status: "pending",
            adminReply: "",
            createdAt: now,
            updatedAt: now,
          })
          .returning();
        return NextResponse.json({
          success: true,
          id: inserted.id,
          message: "Bug report submitted! Thank you.",
        });
      }
    }

    const body = await req.json();
    const type = String(body?.type || "");

    if (type === "suggestion") {
      const title = String(body?.title || "").trim().slice(0, 200);
      const description = String(body?.description || "").trim();
      const category = String(body?.category || "other").slice(0, 20);
      const priority = ["low", "medium", "high"].includes(body?.priority)
        ? body.priority
        : "medium";
      if (!title || !description) {
        return NextResponse.json(
          { success: false, error: "Title and description are required." },
          { status: 400 }
        );
      }
      const [inserted] = await db
        .insert(homeFeatureSuggestion)
        .values({
          userId: user.id,
          title,
          description,
          category,
          priority,
          status: "pending",
          votes: 0,
          adminReply: "",
          createdAt: now,
        })
        .returning();
      return NextResponse.json({
        success: true,
        id: inserted.id,
        message: "Suggestion submitted!",
      });
    }

    if (type === "ticket") {
      const subject = String(body?.subject || "").trim().slice(0, 200);
      const category = String(body?.category || "other").slice(0, 20);
      const message = String(body?.message || "").trim();
      if (!subject || !message) {
        return NextResponse.json(
          { success: false, error: "Subject and message are required." },
          { status: 400 }
        );
      }
      const [ticket] = await db
        .insert(homeSupportTicket)
        .values({
          userId: user.id,
          subject,
          category,
          status: "open",
          unread: 0,
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      await db.insert(homeTicketMessage).values({
        ticketId: ticket.id,
        senderId: user.id,
        message,
        isAdmin: false,
        createdAt: now,
      });
      return NextResponse.json({
        success: true,
        id: ticket.id,
        message: "Support ticket created!",
      });
    }

    return NextResponse.json({ success: false, error: "Invalid feedback type" }, { status: 400 });
  } catch (err) {
    console.error("feedback/submit error:", err);
    return NextResponse.json({ success: false, error: "Failed to submit" }, { status: 500 });
  }
}
