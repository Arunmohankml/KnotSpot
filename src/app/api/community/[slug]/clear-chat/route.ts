import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeCommunity, homeCommunityMessage } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }
  const { slug } = await context.params;
  const [community] = await db
    .select()
    .from(homeCommunity)
    .where(eq(homeCommunity.slug, slug))
    .limit(1);

  if (!community) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  await db
    .update(homeCommunity)
    .set({ chatClearedAt: new Date() })
    .where(eq(homeCommunity.id, community.id));

  await db
    .delete(homeCommunityMessage)
    .where(eq(homeCommunityMessage.communityId, community.id));

  return NextResponse.json({ success: true });
}
