import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getRequestFingerprintAndIp } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeConfession } from "@/lib/db/schema";
import {
  checkConfessionRateLimit,
  checkDuplicateConfession,
  checkHardBan,
  checkNameMention,
  checkShadowBan,
  recordConfessionRateLimit,
} from "@/lib/moderation";
import { analyzeConfessionWithAI } from "@/lib/confession-ai";
import { clampConsecutiveNewlines } from "@/lib/knots-suggestion";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  const { fingerprint: hdrFp, ip } = await getRequestFingerprintAndIp();

  let content = "";
  let campus = "";
  let isAnonymous = true;
  let fingerprint = hdrFp;
  const imageUrl: string | null = null;

  const ct = req.headers.get("content-type") || "";
  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    content = String(form.get("content") || "").trim();
    campus = String(form.get("campus") || "").trim().slice(0, 100);
    isAnonymous = form.get("is_anonymous") !== "false";
    fingerprint = String(form.get("fingerprint") || hdrFp || "").slice(0, 100);
    const file = form.get("image") as File | null;
    if (file && file.size > 0) {
      return NextResponse.json(
        { success: false, error: "Images are not allowed in confessions." },
        { status: 400 }
      );
    }
  } else {
    const body = await req.json();
    content = String(body?.content || "").trim();
    campus = String(body?.campus || "").trim().slice(0, 100);
    isAnonymous = body?.is_anonymous !== false;
    fingerprint = String(body?.fingerprint || hdrFp || "").slice(0, 100);
  }

  content = clampConsecutiveNewlines(content, 4).trim();
  if (!content) {
    return NextResponse.json({ success: false, error: "Confession cannot be empty." }, { status: 400 });
  }

  const banned = await checkHardBan({
    isBannedProfile: user?.isBanned ?? false,
    fingerprint,
    ip,
  });
  if (banned) {
    return NextResponse.json({ success: false, error: "You are banned from posting." }, { status: 403 });
  }

  if (!user?.isAdmin) {
    const rl = await checkConfessionRateLimit(fingerprint, ip);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Please wait ${rl.retryAfterSeconds}s before posting another confession.`,
        },
        { status: 429 }
      );
    }
  }

  const isShadow = await checkShadowBan(fingerprint);
  const isDup = await checkDuplicateConfession(content, fingerprint, user?.id);
  if (isDup) {
    return NextResponse.json(
      { success: false, error: "Duplicate confession detected. Please share something new." },
      { status: 409 }
    );
  }
  const hasName = checkNameMention(content);
  const aiResult = await analyzeConfessionWithAI(content, {
    authorGender: user?.profile?.gender,
  });

  let moderationStatus = "approved";
  let moderationReason = "";

  if (isShadow) {
    moderationStatus = "rejected";
    moderationReason = "shadow_ban";
  } else if (!aiResult.isConfession) {
    moderationStatus = "pending_review";
    moderationReason = aiResult.reason || `ai_non_confession:${aiResult.category}`;
  } else if (hasName) {
    moderationStatus = "pending_review";
    moderationReason = "name_mention";
  }

  if (!campus && user?.profile?.campus) {
    campus = user.profile.campus;
  }

  const [inserted] = await db
    .insert(homeConfession)
    .values({
      userId: user?.id ?? null,
      content,
      image: imageUrl,
      campus,
      isAnonymous,
      likesCount: 0,
      isFlagged: false,
      posterFingerprint: fingerprint || null,
      moderationStatus,
      moderationReason,
      createdAt: new Date(),
    })
    .returning();

  await recordConfessionRateLimit(fingerprint, ip);

  return NextResponse.json({
    success: true,
    id: inserted.id,
    moderation_status: isShadow ? "approved" : moderationStatus,
    message:
      moderationStatus === "pending_review" && !isShadow
        ? "Your confession has been submitted and is pending moderation review."
        : "Confession posted!",
  });
}
