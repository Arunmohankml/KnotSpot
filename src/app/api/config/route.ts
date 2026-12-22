import { NextResponse } from "next/server";
import { getPublicRuntimeConfig } from "@/lib/pusher";

export async function GET() {
  return NextResponse.json(getPublicRuntimeConfig());
}
