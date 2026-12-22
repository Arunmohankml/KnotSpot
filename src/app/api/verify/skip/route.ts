import { NextResponse } from "next/server";
import { getCurrentUser, updateSessionPayload } from "@/lib/auth";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  await updateSessionPayload({ skippedVerification: true });
  return NextResponse.json({ success: true });
}
