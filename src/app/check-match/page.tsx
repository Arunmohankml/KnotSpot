"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";
import { getInterestImage } from "@/lib/profile-visuals";

interface MatchPopupCandidate {
  user_id: number;
  name: string;
  age: number | null;
  gender: string;
  campus: string;
  campus_display: string;
  course: string;
  clg_year: number | null;
  living_place: string;
  native_place: string;
  looking_for: string;
  bio: string;
  prompts?: Array<{ prompt: string; answer: string }>;
  is_face_verified: boolean;
  is_blurred?: boolean;
  photos: string[];
  interest_tags_list: string[];
  languages_list: string[];
  mother_tongues_list: string[];
  favorite_movies: Array<{
    id: number;
    title: string;
    poster_url: string | null;
    release_year: string;
  }>;
  favorite_songs: Array<{
    id: string;
    title: string;
    artist: string;
    artwork_url: string | null;
  }>;
}

function normalizePosterUrl(src: string | null | undefined, kind: "movie" | "song"): string | null {
  const raw = (src || "").trim();
  if (!raw) return null;
  if (
    kind === "movie" &&
    raw.startsWith("/") &&
    !raw.startsWith("//") &&
    !raw.startsWith("/media/")
  ) {
    return `https://image.tmdb.org/t/p/w300${raw}`;
  }
  return raw;
}

function ShelfCover({
  src,
  alt,
  kind,
}: {
  src: string | null | undefined;
  alt: string;
  kind: "movie" | "song";
}) {
  const [failed, setFailed] = useState(false);
  const resolved = normalizePosterUrl(src, kind);

  if (!resolved || failed) {
    return (
      <div className="flex h-40 w-28 items-center justify-center rounded-2xl border border-[rgba(19,21,18,0.08)] bg-[#e8f0d6] text-[#131512]">
        <FilledIcon name={kind === "movie" ? "movie" : "music_note"} size={34} />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailed(true)}
      className="h-40 w-28 rounded-2xl border border-[rgba(19,21,18,0.09)] object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

export default function CheckMatchPage() {
  const router = useRouter();
  const { showAlert, showToast } = useApp();

  const [loading, setLoading] = useState(true);
  const [noMatch, setNoMatch] = useState(false);
  const [score, setScore] = useState(0);
  const [dailyRemaining, setDailyRemaining] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(8);
  const [candidate, setCandidate] = useState<MatchPopupCandidate | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [acting, setActing] = useState(false);

  const touchStartX = useRef<number | null>(null);

  const loadCandidate = async () => {
    setLoading(true);
    try {
      const isPreview =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("preview") === "1";
      const res = await fetch(
        isPreview ? "/api/check-match?preview=1" : "/api/check-match",
        { cache: "no-store" }
      );
      const data = await res.json();
      if (data.no_match || !data.candidate) {
        setNoMatch(true);
        setCandidate(null);
      } else {
        setNoMatch(false);
        setScore(data.score || 0);
        setDailyRemaining(data.daily_remaining || 0);
        setDailyLimit(data.daily_limit || 8);
        setCandidate(data.candidate);
        setPhotoIdx(0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCandidate();
  }, []);

  const stepPhoto = (delta: number) => {
    if (!candidate) return;
    const total = Math.max(1, candidate.photos.length);
    setPhotoIdx((p) => (p + delta + total) % total);
  };

  const handleAction = async (type: "connect" | "skip") => {
    if (!candidate || acting) return;
    setActing(true);
    try {
      const endpoint =
        type === "connect"
          ? `/api/match/send/${candidate.user_id}`
          : `/api/match/skip/${candidate.user_id}`;
      const res = await fetch(endpoint, { method: "POST" });
      const data = await res.json();
      if (!data.success) {
        showAlert(data.error || "Action failed.");
        return;
      }
      if (data.mutual) {
        showToast(`It's a mutual match with ${candidate.name}!`);
        router.push("/connections");
        return;
      }
      showToast(type === "connect" ? "Connection request sent!" : "Skipped");
      router.push("/match");
    } finally {
      setActing(false);
    }
  };

  const photos = candidate?.photos || [];
  const activePhoto = photos[photoIdx] || photos[0] || "";

  const allLanguages = candidate
    ? Array.from(new Set([...candidate.mother_tongues_list, ...candidate.languages_list]))
    : [];

  const infoFacts = candidate
    ? [
        candidate.campus_display
          ? { icon: "school", label: "Campus", value: candidate.campus_display }
          : null,
        candidate.course
          ? {
              icon: "menu_book",
              label: "Studying",
              value: candidate.clg_year
                ? `${candidate.course} · Year ${candidate.clg_year}`
                : candidate.course,
            }
          : null,
        candidate.living_place
          ? { icon: "location_on", label: "Lives in", value: candidate.living_place }
          : null,
        candidate.native_place
          ? { icon: "home", label: "Hometown", value: candidate.native_place }
          : null,
        candidate.looking_for
          ? { icon: "favorite", label: "Looking for", value: candidate.looking_for }
          : null,
        allLanguages.length > 0
          ? { icon: "translate", label: "Languages", value: allLanguages.join(", ") }
          : null,
      ].filter((x): x is { icon: string; label: string; value: string } => Boolean(x))
    : [];

  const hasCandidate = !loading && !noMatch && Boolean(candidate);

  return (
    <AppShell forceHideNav={hasCandidate} requireAuth>
      <div
        className={`mx-auto w-full max-w-[1040px] pb-24 pt-2 sm:pt-2 ${
          hasCandidate ? "min-h-screen bg-white sm:bg-transparent" : ""
        }`}
      >
        {loading ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[390px_minmax(0,1fr)] px-3 sm:px-0">
            <div className="h-[460px] animate-pulse bg-white rounded-[28px] border border-[rgba(19,21,18,0.08)]" />
            <div className="space-y-4">
              <div className="h-36 animate-pulse bg-white rounded-[24px] border border-[rgba(19,21,18,0.08)]" />
              <div className="h-44 animate-pulse bg-white rounded-[24px] border border-[rgba(19,21,18,0.08)]" />
            </div>
          </div>
        ) : noMatch || !candidate ? (
          <div className="px-3 sm:px-0">
            <header className="flex items-center justify-between gap-2 py-1 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Link
                  href="/match"
                  className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full bg-white border border-[rgba(19,21,18,0.12)] flex items-center justify-center text-[#131512] no-underline hover:bg-[#eff4e4]"
                >
                  <FilledIcon name="arrow_back" size={19} />
                </Link>
                <div className="min-w-0">
                  <h1 className="text-[20px] sm:text-[22px] leading-tight font-extrabold tracking-tight text-[#131512]">
                    Found Match
                  </h1>
                  <p className="text-[12px] text-[#555d4e]">
                    Discover your best campus match
                  </p>
                </div>
              </div>
              <Link
                href="/edit-profile?tab=prefs"
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white border border-[rgba(19,21,18,0.12)] px-3.5 py-2 text-[12.5px] font-bold text-[#131512] no-underline hover:bg-[#eff4e4] transition-colors"
              >
                <FilledIcon name="tune" size={16} />
                <span>Preferences</span>
              </Link>
            </header>

            <div className="rounded-[28px] border border-[rgba(19,21,18,0.1)] bg-white p-8 sm:p-10 text-center space-y-4 mt-4 max-w-[460px] mx-auto shadow-[0_8px_28px_rgba(19,21,18,0.04)]">
              <div className="w-16 h-16 rounded-full bg-[#e8f0d6] text-[#131512] flex items-center justify-center mx-auto">
                <FilledIcon name="auto_awesome" size={34} />
              </div>
              <h2 className="text-[22px] font-extrabold text-[#131512]">
                No matches right now
              </h2>
              <p className="text-[14px] text-[#555d4e]">
                Check back soon or update your preferences to discover more students.
              </p>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                <Link
                  href="/edit-profile?tab=prefs"
                  className="w-full sm:w-auto ks-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 text-[14px] no-underline"
                >
                  <FilledIcon name="tune" size={18} />
                  <span>Change Preferences</span>
                </Link>
                <Link
                  href="/match"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-[rgba(19,21,18,0.14)] bg-[#fafafa] px-5 py-3 text-[14px] font-bold text-[#131512] no-underline hover:bg-[#eff4e4] transition-colors"
                >
                  <FilledIcon name="arrow_back" size={18} />
                  <span>Back to Match</span>
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:gap-5 lg:grid-cols-[390px_minmax(0,1fr)] lg:items-start">
            {/* LEFT COLUMN: Full-Bleed Mindate-Style Hero Card + Thumbnail Rail + Connect/Skip Dock */}
            <div className="space-y-2 sm:space-y-3 lg:sticky lg:top-6 px-2.5 sm:px-0">
              <div className="overflow-hidden rounded-[28px] border border-[rgba(19,21,18,0.12)] bg-[#131512] shadow-[0_18px_40px_rgba(19,21,18,0.12)]">
                <div
                  className="relative aspect-[3/4.1] sm:aspect-[4/5.2] min-h-[460px] max-h-[560px] w-full overflow-hidden bg-[#1e211c] select-none"
                  onTouchStart={(e) => {
                    touchStartX.current = e.touches[0]?.clientX ?? null;
                  }}
                  onTouchEnd={(e) => {
                    if (touchStartX.current === null || photos.length <= 1) return;
                    const diff = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
                    touchStartX.current = null;
                    if (Math.abs(diff) > 40) {
                      stepPhoto(diff < 0 ? 1 : -1);
                    }
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activePhoto}
                    alt={candidate.name}
                    className={`h-full w-full object-cover transition-opacity duration-200 ${
                      candidate.is_blurred ? "blur-xl scale-110" : ""
                    }`}
                  />

                  {/* Smooth bottom gradient overlay for frosted text readability */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-black/88 via-black/45 to-transparent" />

                  {/* Top Story Progress Bars */}
                  {photos.length > 1 && (
                    <div className="absolute inset-x-3.5 top-3 z-20 flex gap-1.5">
                      {photos.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-label={`View photo ${idx + 1}`}
                          onClick={() => setPhotoIdx(idx)}
                          className={`h-1.5 flex-1 rounded-full transition-all cursor-pointer ${
                            idx === photoIdx
                              ? "bg-[#c5eb52] shadow-xs"
                              : "bg-white/35 hover:bg-white/60"
                          }`}
                        />
                      ))}
                    </div>
                  )}

                  {/* Top Overlay Nav Controls */}
                  <div className="absolute inset-x-3.5 top-6 z-20 flex items-center justify-between gap-2">
                    <Link
                      href="/match"
                      className="inline-flex h-9 items-center gap-1 rounded-full bg-black/45 px-3 text-xs font-extrabold text-white backdrop-blur-md border border-white/15 transition hover:bg-black/65 no-underline"
                    >
                      <FilledIcon name="arrow_back" size={16} />
                      Back
                    </Link>

                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#c5eb52] px-3 text-[11.5px] font-extrabold text-[#131512] shadow-sm">
                        <FilledIcon name="auto_awesome" size={14} />
                        {score}% Match
                      </span>
                    </div>
                  </div>

                  {/* Tap Left/Right Photo Switch Zones */}
                  {photos.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Previous photo"
                        onClick={() => stepPhoto(-1)}
                        className="group absolute inset-y-16 left-0 z-10 flex w-1/3 items-center justify-start pl-2 focus:outline-none cursor-pointer"
                      >
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition group-hover:opacity-100 backdrop-blur-sm">
                          <FilledIcon name="chevron_left" size={20} />
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label="Next photo"
                        onClick={() => stepPhoto(1)}
                        className="group absolute inset-y-16 right-0 z-10 flex w-1/3 items-center justify-end pr-2 focus:outline-none cursor-pointer"
                      >
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition group-hover:opacity-100 backdrop-blur-sm">
                          <FilledIcon name="chevron_right" size={20} />
                        </span>
                      </button>
                    </>
                  )}

                  {/* Bottom Frosted Overlay Identity Block (Mindate-style) */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-4 sm:p-5 text-white">
                    {/* Campus pill + Photo counter */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md border border-white/15">
                        <FilledIcon name="location_on" size={13} className="text-[#c5eb52]" />
                        {candidate.campus_display}
                        {candidate.course ? ` · ${candidate.course}` : ""}
                      </span>
                      {photos.length > 1 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[10.5px] font-extrabold text-white/90 backdrop-blur-md">
                          {photoIdx + 1}/{photos.length}
                        </span>
                      )}
                    </div>

                    {/* Large Bold Name + Age + Verified */}
                    <div className="flex items-baseline gap-2.5">
                      <h1 className="truncate font-heading text-[30px] sm:text-[34px] font-extrabold tracking-tight text-white leading-none drop-shadow-sm">
                        {candidate.name}
                      </h1>
                      {candidate.age && (
                        <span className="text-[22px] sm:text-[24px] font-bold text-white/85 leading-none">
                          {candidate.age}
                        </span>
                      )}
                      {candidate.is_face_verified && (
                        <FilledIcon
                          name="verified"
                          size={22}
                          className="shrink-0 self-center text-[#c5eb52]"
                        />
                      )}
                    </div>

                    {/* Short Bio Snippet */}
                    {candidate.bio && (
                      <p className="mt-1.5 line-clamp-2 text-[12.5px] font-medium leading-snug text-white/85">
                        {candidate.bio}
                      </p>
                    )}

                    {/* Frosted Interest Chips */}
                    {candidate.interest_tags_list.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {candidate.interest_tags_list.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md border border-white/15"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Thumbnail Strip */}
              {photos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto px-0 scrollbar-hide">
                  {photos.map((url, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPhotoIdx(idx)}
                      className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition cursor-pointer ${
                        idx === photoIdx
                          ? "border-[#131512] ring-2 ring-[#c5eb52]"
                          : "border-transparent opacity-60 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Desktop Connect & Skip Dock */}
              <div className="hidden lg:block space-y-2">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() => handleAction("skip")}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.14)] bg-white py-3.5 text-xs font-extrabold text-[#131512] hover:bg-[#eff4e4] disabled:opacity-50 cursor-pointer"
                  >
                    <FilledIcon name="close" size={18} />
                    Skip
                  </button>
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() => handleAction("connect")}
                    className="ks-btn-primary flex-[1.6] inline-flex items-center justify-center gap-1.5 py-3.5 text-xs font-extrabold disabled:opacity-50"
                  >
                    <FilledIcon name="favorite" size={18} />
                    {acting ? "Sending..." : "Connect"}
                  </button>
                </div>
                <p className="text-center text-[11px] font-bold text-[#555d4e]">
                  Daily checks left: {dailyRemaining}/{dailyLimit}
                </p>
              </div>
            </div>

            {/* RIGHT COLUMN: Full Profile Sections */}
            <div className="divide-y divide-[rgba(19,21,18,0.08)] sm:divide-y-0 sm:space-y-4">
              {/* Bio Quote Card */}
              {candidate.bio && (
                <section className="border-0 sm:border sm:rounded-[24px] border-[rgba(19,21,18,0.11)] bg-white px-4 py-4 sm:p-6">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#131512]">
                    <FilledIcon name="format_quote" size={16} />
                    About {candidate.name}
                  </div>
                  <p className="border-l-4 border-[#c5eb52] pl-3.5 whitespace-pre-wrap text-[15px] font-medium leading-relaxed text-[#131512]">
                    {candidate.bio}
                  </p>
                </section>
              )}

              {/* Profile Prompts (Single clean container) */}
              {candidate.prompts && candidate.prompts.length > 0 && (
                <section className="border-0 sm:border sm:rounded-[24px] border-[rgba(19,21,18,0.11)] bg-white divide-y divide-[rgba(19,21,18,0.08)] overflow-hidden">
                  {candidate.prompts.map((pr, idx) => (
                    <div key={idx} className="px-4 py-4 sm:px-6 sm:py-5">
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#131512]">
                        {pr.prompt}
                      </p>
                      <p className="mt-1.5 font-heading text-[18px] font-extrabold leading-snug text-[#131512]">
                        “{pr.answer}”
                      </p>
                    </div>
                  ))}
                </section>
              )}

              {/* Quick Info & Interests */}
              {(infoFacts.length > 0 || candidate.interest_tags_list.length > 0) && (
                <section className="border-0 sm:border sm:rounded-[24px] border-[rgba(19,21,18,0.11)] bg-white px-4 py-4 sm:p-6 space-y-4">
                  {infoFacts.length > 0 && (
                    <div>
                      <h2 className="mb-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#131512]">
                        The Essentials
                      </h2>
                      <div className="divide-y divide-[rgba(19,21,18,0.07)]">
                        {infoFacts.map((fact) => (
                          <div
                            key={fact.label}
                            className="flex items-start gap-3 py-3 first:pt-2 last:pb-1"
                          >
                            <FilledIcon
                              name={fact.icon}
                              size={20}
                              className="mt-0.5 shrink-0 text-[#131512]"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-bold uppercase tracking-wide text-[#555d4e]">
                                {fact.label}
                              </p>
                              <p className="mt-0.5 text-[14.5px] font-extrabold leading-snug text-[#131512]">
                                {fact.value}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {candidate.interest_tags_list.length > 0 && (
                    <div
                      className={
                        infoFacts.length > 0
                          ? "border-t border-[rgba(19,21,18,0.08)] pt-4"
                          : undefined
                      }
                    >
                      <h2 className="mb-3 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#131512]">
                        Interests &amp; Vibes
                      </h2>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {candidate.interest_tags_list.map((tag) => (
                          <div
                            key={tag}
                            className="relative h-24 overflow-hidden rounded-2xl bg-[#131512]"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getInterestImage(tag)}
                              alt={tag}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                            <div className="absolute inset-0 bg-[#131512]/50" />
                            <span className="absolute inset-x-3 bottom-2.5 truncate text-sm font-extrabold text-white">
                              {tag}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Visual Movies Shelf */}
              {candidate.favorite_movies.length > 0 && (
                <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-4 py-4 sm:p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="inline-flex items-center gap-2 font-heading text-base font-extrabold text-[#131512]">
                      <FilledIcon name="movie" size={19} className="text-[#131512]" />
                      Favorite Movies
                    </h2>
                    <span className="text-[11px] font-bold text-[#555d4e]">
                      {candidate.favorite_movies.length} picks
                    </span>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory scrollbar-hide">
                    {candidate.favorite_movies.map((m) => (
                      <div key={m.id} title={m.title} className="group w-28 shrink-0 snap-start">
                        <ShelfCover src={m.poster_url} alt={m.title} kind="movie" />
                        <p className="mt-1.5 truncate text-center text-xs font-extrabold text-[#131512]">
                          {m.title}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Visual Songs Shelf */}
              {candidate.favorite_songs.length > 0 && (
                <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-4 py-4 sm:p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="inline-flex items-center gap-2 font-heading text-base font-extrabold text-[#131512]">
                      <FilledIcon name="music_note" size={19} className="text-[#131512]" />
                      On Repeat
                    </h2>
                    <span className="text-[11px] font-bold text-[#555d4e]">
                      {candidate.favorite_songs.length} tracks
                    </span>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory scrollbar-hide">
                    {candidate.favorite_songs.map((s) => (
                      <div
                        key={s.id}
                        title={s.artist ? `${s.title} — ${s.artist}` : s.title}
                        className="group w-28 shrink-0 snap-start"
                      >
                        <ShelfCover src={s.artwork_url} alt={s.title} kind="song" />
                        <p className="mt-1.5 truncate text-center text-xs font-extrabold text-[#131512]">
                          {s.title}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Fixed Mobile Bottom Connect & Skip Dock */}
      {!loading && !noMatch && candidate && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[rgba(19,21,18,0.1)] bg-white/95 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-md items-center gap-2.5">
            <button
              type="button"
              disabled={acting}
              onClick={() => handleAction("skip")}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.14)] bg-white py-3 text-xs font-extrabold text-[#131512] disabled:opacity-50 cursor-pointer"
            >
              <FilledIcon name="close" size={18} />
              Skip
            </button>
            <button
              type="button"
              disabled={acting}
              onClick={() => handleAction("connect")}
              className="ks-btn-primary flex-[1.6] inline-flex items-center justify-center gap-1.5 py-3 text-xs font-extrabold disabled:opacity-50"
            >
              <FilledIcon name="favorite" size={18} />
              {acting ? "Sending..." : "Connect"}
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
