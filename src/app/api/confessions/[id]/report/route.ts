import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getRequestFingerprintAndIp } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeConfession, homeConfessionReport } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  const { fingerprint: hdrFp } = await getRequestFingerprintAndIp();
  const { id } = await context.params;
  const confessionId = Number(id);

  const [confession] = await db
    .select()
    .from(homeConfession)
    .where(eq(homeConfession.id, confessionId))
    .limit(1);
  if (!confession) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const reasons = Array.isArray(body?.reasons) ? body.reasons.map(String) : [];
  const otherReason = String(body?.other_reason || "").trim();
  const fingerprint = String(body?.fingerprint || hdrFp || "").slice(0, 100);

  if (reasons.length === 0 && !otherReason) {
    return NextResponse.json(
      { success: false, error: "Please select at least one reason." },
      { status: 400 }
    );
  }

  await db
    .update(homeConfession)
    .set({ isFlagged: true })
    .where(eq(homeConfession.id, confessionId));

  await db.insert(homeConfessionReport).values({
    confessionId,
    userId: user?.id ?? null,
    reporterFingerprint: fingerprint || null,
    reasons,
    otherReason,
    createdAt: new Date(),
  });

  return NextResponse.json({ success: true });
}
