import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeCommunity } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff required" }, { status: 403 });
  }
  const { slug } = await context.params;
  const form = await req.formData();
  const file = form.get("image") as File | null;
  if (!file) {
    return NextResponse.json({ success: false, error: "No image uploaded" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const url = await uploadBufferToCloudinary(buf, "knotspot/community_images");

  await db
    .update(homeCommunity)
    .set({ image: url })
    .where(eq(homeCommunity.slug, slug));

  return NextResponse.json({ success: true, image_url: url });
}
