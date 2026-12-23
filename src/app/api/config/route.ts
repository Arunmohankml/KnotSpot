import { NextResponse } from "next/server";
import { getPublicRuntimeConfig } from "@/lib/pusher";

export async function GET() {
  return NextResponse.json(getPublicRuntimeConfig(), {
    headers: {
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
    },
  });
}
