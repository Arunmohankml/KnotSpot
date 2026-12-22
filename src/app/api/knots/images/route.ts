import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { uploadKnotImageOptimized } from "@/lib/cloudinary";

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const uploadCounters = new Map<string, number>();

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  const minuteBucket = `${user.id}:${new Date().toISOString().slice(0, 16)}`;
  const count = uploadCounters.get(minuteBucket) || 0;
  if (count >= 10) {
    return NextResponse.json(
      { success: false, error: "Upload rate limit reached (max 10/min)." },
      { status: 429 }
    );
  }
  uploadCounters.set(minuteBucket, count + 1);

  try {
    const form = await req.formData();
    const file = form.get("image") as File | null;
    if (!file) {
      return NextResponse.json({ success: false, error: "No image file provided" }, { status: 400 });
    }
    if (!ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json(
        { success: false, error: "Allowed formats: JPEG, PNG, WebP, GIF." },
        { status: 400 }
      );
    }
    if (file.size > 8 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: "Image must be under 8 MB." },
        { status: 400 }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const url = await uploadKnotImageOptimized(buf, file.type);
    return NextResponse.json({ success: true, data: { url } }, { status: 201 });
  } catch (err) {
    console.error("knots/images error:", err);
    return NextResponse.json({ success: false, error: "Image upload failed" }, { status: 502 });
  }
}
