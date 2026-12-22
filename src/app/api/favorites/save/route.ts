import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { homeFavoriteMovie, homeFavoriteSong } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Login required" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const movies = Array.isArray(body?.movies) ? body.movies.slice(0, 3) : [];
    const songs = Array.isArray(body?.songs) ? body.songs.slice(0, 3) : [];
    const now = new Date();

    await db.transaction(async (tx) => {
      await tx.delete(homeFavoriteMovie).where(eq(homeFavoriteMovie.userId, user.id));
      await tx.delete(homeFavoriteSong).where(eq(homeFavoriteSong.userId, user.id));

      for (const m of movies) {
        if (!m?.id || !m?.title) continue;
        await tx.insert(homeFavoriteMovie).values({
          userId: user.id,
          tmdbId: Number(m.id),
          title: String(m.title).slice(0, 255),
          posterUrl: m.poster_url ? String(m.poster_url).slice(0, 500) : null,
          releaseYear: String(m.release_year || "").slice(0, 10),
          createdAt: now,
        });
      }

      for (const s of songs) {
        if (!s?.id || !s?.title) continue;
        await tx.insert(homeFavoriteSong).values({
          userId: user.id,
          itunesTrackId: String(s.id).slice(0, 100),
          title: String(s.title).slice(0, 255),
          artist: String(s.artist || "").slice(0, 255),
          album: String(s.album || "").slice(0, 255),
          artworkUrl: s.artwork_url ? String(s.artwork_url).slice(0, 500) : null,
          createdAt: now,
        });
      }
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("favorites/save error:", err);
    return NextResponse.json({ success: false, error: "Failed to save favorites" }, { status: 500 });
  }
}
