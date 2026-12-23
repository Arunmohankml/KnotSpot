import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPublicRuntimeConfig } from "@/lib/pusher";
import { db } from "@/lib/db";
import {
  homeFavoriteMovie,
  homeFavoriteSong,
  homeMessage,
  homeProfileImage,
} from "@/lib/db/schema";
import { and, asc, eq, sql } from "drizzle-orm";
import { getGalleryImageUrl } from "@/lib/auth";
import { parseProfilePrompts } from "@/lib/profile-visuals";

export async function GET() {
  const user = await getCurrentUser();
  const runtimeConfig = getPublicRuntimeConfig();

  if (!user) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      config: runtimeConfig,
    });
  }

  let imagesList: Array<{ id: number; image: string; get_image_url: string }> = [];
  if (user.profile) {
    const imgs = await db
      .select()
      .from(homeProfileImage)
      .where(eq(homeProfileImage.profileId, user.profile.id))
      .orderBy(asc(homeProfileImage.createdAt));
    imagesList = imgs.map((i) => ({
      id: i.id,
      image: i.image,
      get_image_url: getGalleryImageUrl(i.image),
    }));
  }

  const [favMovies, favSongs, unreadRow] = await Promise.all([
    db
      .select()
      .from(homeFavoriteMovie)
      .where(eq(homeFavoriteMovie.userId, user.id))
      .orderBy(asc(homeFavoriteMovie.createdAt)),
    db
      .select()
      .from(homeFavoriteSong)
      .where(eq(homeFavoriteSong.userId, user.id))
      .orderBy(asc(homeFavoriteSong.createdAt)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(homeMessage)
      .where(and(eq(homeMessage.receiverId, user.id), eq(homeMessage.isRead, false))),
  ]);

  return NextResponse.json({
    authenticated: true,
    is_banned: user.isBanned,
    basic_complete: user.basicComplete,
    skipped_verification: Boolean(user.session.skippedVerification),
    config: runtimeConfig,
    unread_count: unreadRow[0]?.count ?? 0,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      is_admin: user.isAdmin,
      is_moderator: user.isModerator,
      favorite_movies: favMovies.map((m) => ({
        id: m.tmdbId,
        title: m.title,
        poster_url: m.posterUrl,
        release_year: m.releaseYear,
      })),
      favorite_songs: favSongs.map((s) => ({
        id: s.itunesTrackId,
        title: s.title,
        artist: s.artist,
        album: s.album,
        artwork_url: s.artworkUrl,
      })),
      profile: user.profile
        ? {
            id: user.profile.id,
            name: user.profile.name,
            display_name: user.profile.displayName,
            profile_pic: user.profile.profilePic,
            profile_pic_url: user.profile.profilePicUrl,
            profile_pic_thumb: user.profile.profilePicThumbUrl,
            campus: user.profile.campus,
            campus_display: user.profile.campusDisplay,
            is_face_verified: user.profile.isFaceVerified,
            verification_status: user.profile.verificationStatus,
            is_discoverable: user.profile.isDiscoverable,
            age: user.profile.age,
            gender: user.profile.gender,
            bio: user.profile.bio,
            prompts: parseProfilePrompts(user.profile.prompts),
            native_place: user.profile.nativePlace,
            living_place: user.profile.livingPlace,
            course: user.profile.course,
            clg_year: user.profile.clgYear,
            looking_for: user.profile.lookingFor,
            interest_tags: user.profile.interestTags,
            interest_tags_list: user.profile.interestTagsList,
            languages: user.profile.languages,
            languages_list: user.profile.languagesList,
            mother_tongues: user.profile.motherTongues,
            mother_tongues_list: user.profile.motherTonguesList,
            pref_gender: user.profile.prefGender,
            pref_age_min: user.profile.prefAgeMin,
            pref_age_max: user.profile.prefAgeMax,
            pref_languages: user.profile.prefLanguages,
            pref_languages_list: user.profile.prefLanguagesList,
            pref_campus: user.profile.prefCampus,
            liked_songs: user.profile.likedSongs,
            liked_movies: user.profile.likedMovies,
            fav_shows: user.profile.favShows,
            images: imagesList,
            sparks: user.profile.totalSparks,
            created_at: user.profile.createdAt.toISOString(),
          }
        : null,
    },
  });
}
