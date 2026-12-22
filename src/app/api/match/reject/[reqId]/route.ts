import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeMatchRequest } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ reqId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { reqId } = await context.params;
  const idNum = Number(reqId);
  if (!idNum) {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 });
  }

  await db
    .update(homeMatchRequest)
    .set({ status: "rejected" })
    .where(and(eq(homeMatchRequest.id, idNum), eq(homeMatchRequest.receiverId, user.id)));

  return NextResponse.json({ success: true });
}
