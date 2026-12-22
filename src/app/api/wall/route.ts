import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { success: false, error: "The public drawing wall is temporarily disabled." },
    {
      status: 410,
      headers: { "Cache-Control": "public, max-age=3600" },
    }
  );
}

export async function POST() {
  return NextResponse.json(
    { success: false, error: "The public drawing wall is temporarily disabled." },
    {
      status: 410,
      headers: { "Cache-Control": "public, max-age=3600" },
    }
  );
}
