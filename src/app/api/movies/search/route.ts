import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Login required" }, { status: 403 });
  }

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "TMDb API key not configured" }, { status: 500 });
  }

  try {
    const url = `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(
      apiKey
    )}&query=${encodeURIComponent(q)}&include_adult=false&language=en-US&page=1`;
    const res = await fetch(url, { next: { revalidate: 300 } });
    if (!res.ok) {
      return NextResponse.json({ error: "TMDb API error" }, { status: res.status });
    }
    const data = await res.json();
    const results = (data.results || []).slice(0, 10).map((m: Record<string, unknown>) => ({
      id: m.id,
      title: m.title || m.original_title || "",
      poster_url: m.poster_path
        ? `https://image.tmdb.org/t/p/w200${m.poster_path}`
        : null,
      release_year:
        typeof m.release_date === "string" ? m.release_date.slice(0, 4) : "",
    }));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ error: "Failed to search movies" }, { status: 500 });
  }
}
