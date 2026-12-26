import { NextResponse } from "next/server";
import { getPublicLandingPulse } from "@/lib/public-landing";

export async function GET() {
  const pulse = await getPublicLandingPulse();
  return NextResponse.json(
    {
      success: true,
      total_students: pulse.totalStudents,
      confessions: pulse.confessions.slice(0, 2),
      knots: pulse.knots.slice(0, 2),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      },
    }
  );
}
