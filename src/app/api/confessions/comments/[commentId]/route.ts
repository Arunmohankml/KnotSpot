import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeConfessionComment } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ commentId: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }
  const { commentId } = await context.params;
  await db
    .delete(homeConfessionComment)
    .where(eq(homeConfessionComment.id, Number(commentId)));
  return NextResponse.json({ success: true });
}
