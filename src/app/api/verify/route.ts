import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeProfile } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const ALLOWED_STATUSES = new Set(["pending", "verified", "manual_review", "rejected"]);

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  if (!user.profile) {
    return NextResponse.json({ success: false, error: "Complete basic profile first" }, { status: 400 });
  }

  const body = await req.json();
  const verificationImageUrl = String(body?.verification_image_url || "").trim();
  const rawStatus = String(body?.verification_status || "verified").trim();
  const verificationStatus = ALLOWED_STATUSES.has(rawStatus) ? rawStatus : "pending";
  const isFaceVerified = verificationStatus === "verified";

  await db
    .update(homeProfile)
    .set({
      verificationImage: verificationImageUrl || user.profile.verificationImage,
      verificationStatus,
      isFaceVerified,
      updatedAt: new Date(),
    })
    .where(eq(homeProfile.userId, user.id));

  return NextResponse.json({
    success: true,
    verification_status: verificationStatus,
    is_face_verified: isFaceVerified,
  });
}
