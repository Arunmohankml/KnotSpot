import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getAdminAnalytics,
  getGrowthSeries,
  getLiveActivity,
} from "@/lib/analytics";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isModerator) {
    return NextResponse.json({ success: false, error: "Staff access required" }, { status: 403 });
  }

  const params = req.nextUrl.searchParams;
  const section = params.get("section");
  const period = params.get("period") || "30d";
  const isExport = params.get("export") === "1";

  if (section === "live") {
    const live = await getLiveActivity();
    return NextResponse.json({ success: true, live_activity: live });
  }
  if (section === "growth") {
    const growth = await getGrowthSeries(period);
    return NextResponse.json({ success: true, growth });
  }

  const data = await getAdminAnalytics(period);
  if (isExport) {
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": 'attachment; filename="analytics_export.json"',
      },
    });
  }

  return NextResponse.json({ success: true, ...data });
}
