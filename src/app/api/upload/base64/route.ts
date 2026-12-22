import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { uploadBase64ToCloudinary } from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const image = body?.image;
    const reqPath = String(body?.path || "temp").replace(/[^a-zA-Z0-9_-]/g, "");
    if (!image || typeof image !== "string") {
      return NextResponse.json({ success: false, error: "No image data provided" }, { status: 400 });
    }
    const folder = `srm_match/${reqPath}`;
    const url = await uploadBase64ToCloudinary(image, folder);
    return NextResponse.json({ success: true, url });
  } catch (err: unknown) {
    console.error("upload/base64 error:", err);
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
