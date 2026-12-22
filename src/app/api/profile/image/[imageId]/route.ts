import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeProfile, homeProfileImage } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ imageId: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !user.profile) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }
  const { imageId } = await context.params;
  const idNum = Number(imageId);
  if (!idNum) {
    return NextResponse.json({ success: false, error: "Invalid image id" }, { status: 400 });
  }

  if (user.galleryCount <= 2) {
    return NextResponse.json(
      {
        status: "error",
        message: "At least 2 gallery photos are required.",
        count: user.galleryCount,
      },
      { status: 400 }
    );
  }

  await db
    .delete(homeProfileImage)
    .where(
      and(
        eq(homeProfileImage.id, idNum),
        eq(homeProfileImage.profileId, user.profile.id)
      )
    );

  const remaining = await db
    .select({ id: homeProfileImage.id })
    .from(homeProfileImage)
    .where(eq(homeProfileImage.profileId, user.profile.id));

  if (remaining.length < 2) {
    await db
      .update(homeProfile)
      .set({ isDiscoverable: false })
      .where(eq(homeProfile.id, user.profile.id));
  }

  return NextResponse.json({
    status: "success",
    message: "Photo deleted.",
    count: remaining.length,
  });
}
