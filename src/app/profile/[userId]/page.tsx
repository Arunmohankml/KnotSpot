"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { USER_REPORT_REASONS } from "@/lib/campus-config";
import { getInterestImage } from "@/lib/profile-visuals";
import { getCached, setCached } from "@/lib/swr-cache";

interface ProfileViewData {
  score: number;
  reasons: string[];
  match_status: "self" | "accepted" | "pending_sent" | "pending_received" | "skipped" | "none";
  pending_req_id: number | null;
  sparked_today: boolean;
  is_sparked: boolean;
  streak: number;
  profile: {
    user_id: number;
    name: string;
    profile_pic: string;
    age: number | null;
    gender: string;
    campus_display: string;
    course: string;
    clg_year: number | null;
    living_place: string;
    native_place: string;
    bio: string;
    prompts?: Array<{ prompt: string; answer: string }>;
    looking_for: string;
    is_face_verified: boolean;
    total_sparks: number;
    interest_tags_list: string[];
    languages_list: string[];
    mother_tongues_list: string[];
    images: Array<{ id: number; url: string }>;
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
  };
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

export default function UserProfileViewPage() {
  const params = useParams<{ userId: string }>();
  const router = useRouter();
  const { showToast, showAlert, showConfirm } = useApp();

  const [data, setData] = useState<ProfileViewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(USER_REPORT_REASONS[0] || "Fake Profile");
  const [reportDetails, setReportDetails] = useState("");
  const [likedPrompts, setLikedPrompts] = useState<Record<number, boolean>>({});
  const touchStartX = useRef<number | null>(null);
  const viewNudgedRef = useRef(false);

  const loadProfile = useCallback(async () => {
    const cacheKey = `profile_view_${params.userId}`;
    const cached = getCached<ProfileViewData>(cacheKey, 15 * 60 * 1000);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      const res = await fetch(`/api/profile/${params.userId}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setData(json);
        setCached(cacheKey, json);
        if (!cached) setPhotoIdx(0);
      } else if (!cached) {
        setData(null);
      }
    } finally {
      setLoading(false);
    }
  }, [params.userId]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (!data || data.match_status === "self" || viewNudgedRef.current) return;
    viewNudgedRef.current = true;
    fetch("/api/profile/nudge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_user_id: data.profile.user_id, type: "profile_view" }),
    }).catch(() => {});
  }, [data]);

  const photos = useMemo(() => {
    if (!data) return [];
    const list: string[] = [];
    if (data.profile.profile_pic) list.push(data.profile.profile_pic);
    for (const img of data.profile.images) {
      if (img.url && !list.includes(img.url)) {
        list.push(img.url);
      }
    }
    return list;
  }, [data]);

  const activePhoto = photos[photoIdx] || photos[0] || "";

  const stepPhoto = (delta: number) => {
    if (photos.length <= 1) return;
    setPhotoIdx((prev) => (prev + delta + photos.length) % photos.length);
  };

  const handleDailySpark = async () => {
    if (!data) return;
    const res = await fetch(`/api/spark/send/${data.profile.user_id}`, { method: "POST" });
    const json = await res.json();
    if (json.success) {
      showToast("Daily Spark sent!");
      void loadProfile();
    } else {
      showAlert(json.error || "Could not send Daily Spark");
    }
  };

  const handleVibeSpark = async () => {
    if (!data) return;
    const res = await fetch(`/api/profile/spark/${data.profile.user_id}`, { method: "POST" });
    const json = await res.json();
    if (json.success) {
      setData({
        ...data,
        is_sparked: json.action === "added",
        profile: { ...data.profile, total_sparks: json.new_count },
      });
    }
  };

  const handleConnect = async () => {
    if (!data) return;
    const res = await fetch(`/api/match/send/${data.profile.user_id}`, { method: "POST" });
    const json = await res.json();
    if (json.success) {
      showToast(json.is_match ? "It's a Match!" : "Match request sent!");
      void loadProfile();
    } else {
      showAlert(json.error || "Could not send request");
    }
  };

  const handleAccept = async () => {
    if (!data?.pending_req_id) return;
    const res = await fetch(`/api/match/accept/${data.pending_req_id}`, { method: "POST" });
    const json = await res.json();
    if (json.success) {
      showToast("Connection accepted!");
      void loadProfile();
    }
  };

  const handleBlock = async () => {
    if (!data) return;
    const ok = await showConfirm(
      `Block ${data.profile.name}? They won't be able to message or see you.`,
      "Block User",
      "Block"
    );
    if (!ok) return;
    const res = await fetch(`/api/block/${data.profile.user_id}`, { method: "POST" });
    const json = await res.json();
    if (json.success) {
      showToast("User blocked.");
      router.push("/match");
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const res = await fetch(`/api/report/user/${data.profile.user_id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reportReason, details: reportDetails }),
    });
    const json = await res.json();
    if (json.success) {
      showToast("User report submitted.");
      setReportOpen(false);
      setReportDetails("");
    } else {
      showAlert(json.error || "Could not submit report");
    }
  };

  const infoFacts = data
    ? [
        data.profile.looking_for
          ? { icon: "favorite", label: "Looking for", value: data.profile.looking_for }
          : null,
        data.profile.living_place
          ? { icon: "location_on", label: "Lives in", value: data.profile.living_place }
          : null,
        data.profile.native_place
          ? { icon: "home", label: "From", value: data.profile.native_place }
          : null,
        data.profile.course
          ? {
              icon: "school",
              label: "Course",
              value: `${data.profile.course}${data.profile.clg_year ? ` · Yr ${data.profile.clg_year}` : ""}`,
            }
          : null,
      ].filter((x): x is { icon: string; label: string; value: string } => Boolean(x))
    : [];

  const allProfileLanguages = data
    ? Array.from(
        new Set([
          ...data.profile.mother_tongues_list,
          ...data.profile.languages_list,
        ])
      )
    : [];

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1040px] pb-24 pt-0 sm:pt-2">
        {loading ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[390px_minmax(0,1fr)]">
            <div className="h-[460px] animate-pulse bg-white sm:rounded-[28px] border-y border-x-0 sm:border border-[rgba(19,21,18,0.08)]" />
            <div className="space-y-4">
              <div className="h-36 animate-pulse bg-white sm:rounded-[24px] border-y border-x-0 sm:border border-[rgba(19,21,18,0.08)]" />
              <div className="h-44 animate-pulse bg-white sm:rounded-[24px] border-y border-x-0 sm:border border-[rgba(19,21,18,0.08)]" />
            </div>
          </div>
        ) : !data ? (
          <div className="ks-card p-10 text-center">
            <h2 className="font-heading text-xl font-extrabold text-[#131512]">
              Profile unavailable
            </h2>
            <button
              type="button"
              onClick={() => router.back()}
              className="mt-4 ks-btn-primary px-5 py-2.5 text-xs font-extrabold cursor-pointer"
            >
              Go Back
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:gap-5 lg:grid-cols-[390px_minmax(0,1fr)] lg:items-start">
            {/* LEFT COLUMN: Story Photo Card + Thumbnail Rail + Action Dock */}
            <div className="space-y-3 lg:sticky lg:top-6">
              <div className="overflow-hidden border-y border-x-0 sm:border border-[rgba(19,21,18,0.12)] sm:rounded-[28px] bg-[#131512]">
                {/* Photo Viewport */}
                <div
                  className="relative aspect-[4/5] max-h-[490px] w-full overflow-hidden bg-[#1e211c] select-none"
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
                    alt={data.profile.name}
                    className={`h-full w-full object-cover transition-opacity duration-200 ${
                      (data.profile as { is_blurred?: boolean }).is_blurred
                        ? "blur-xl scale-110"
                        : ""
                    }`}
                  />

                  {/* Top Story Progress Bars */}
                  {photos.length > 1 && (
                    <div className="absolute inset-x-3 top-2.5 z-20 flex gap-1.5">
                      {photos.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-label={`View photo ${idx + 1}`}
                          onClick={() => setPhotoIdx(idx)}
                          className={`h-1.5 flex-1 rounded-full transition-all cursor-pointer ${
                            idx === photoIdx
                              ? "bg-[#c5eb52] ring-1 ring-[#131512]/30"
                              : "bg-[#131512]/30 hover:bg-[#131512]/55"
                          }`}
                        />
                      ))}
                    </div>
                  )}

                  {/* Top Overlay Nav Controls */}
                  <div className="absolute inset-x-3 top-6 z-20 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => router.back()}
                      className="inline-flex h-9 items-center gap-1 rounded-full bg-[#131512]/80 px-3 text-xs font-extrabold text-white backdrop-blur-sm transition hover:bg-[#131512] cursor-pointer"
                    >
                      <FilledIcon name="arrow_back" size={16} />
                      Back
                    </button>

                    <div className="flex items-center gap-1.5">
                      {data.match_status === "self" ? (
                        <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#c5eb52] px-3 text-[11px] font-extrabold text-[#131512]">
                          <FilledIcon name="visibility" size={15} />
                          Preview Mode
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setReportOpen(true)}
                            aria-label="Report user"
                            title="Report user"
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#131512]/80 text-[#fca5a5] backdrop-blur-sm transition hover:bg-[#dc2626] hover:text-white cursor-pointer"
                          >
                            <FilledIcon name="flag" size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={handleBlock}
                            aria-label="Block user"
                            title="Block user"
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#131512]/80 text-white backdrop-blur-sm transition hover:bg-[#131512] cursor-pointer"
                          >
                            <FilledIcon name="block" size={16} />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setLightboxOpen(true)}
                        aria-label="Expand photo"
                        title="Expand photo"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#131512]/80 text-white backdrop-blur-sm transition hover:bg-[#131512] cursor-pointer"
                      >
                        <FilledIcon name="open_in_full" size={16} />
                      </button>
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
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#131512]/55 text-white opacity-0 transition group-hover:opacity-100">
                          <FilledIcon name="chevron_left" size={20} />
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label="Next photo"
                        onClick={() => stepPhoto(1)}
                        className="group absolute inset-y-16 right-0 z-10 flex w-1/3 items-center justify-end pr-2 focus:outline-none cursor-pointer"
                      >
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#131512]/55 text-white opacity-0 transition group-hover:opacity-100">
                          <FilledIcon name="chevron_right" size={20} />
                        </span>
                      </button>
                    </>
                  )}

                  {/* Photo Index Pill */}
                  {photos.length > 1 && (
                    <div className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1 rounded-full bg-[#131512]/80 px-2.5 py-1 text-[11px] font-extrabold text-[#e8f0d6] backdrop-blur-sm">
                      <FilledIcon name="photo_library" size={13} />
                      {photoIdx + 1}/{photos.length}
                    </div>
                  )}
                </div>

                {/* Obsidian Identity Footer Block (High Contrast, Zero Gradients) */}
                <div className="bg-[#131512] px-4 py-4 text-[#f7f9f2]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h1 className="truncate font-heading text-2xl font-extrabold tracking-tight text-white">
                          {data.profile.name}
                          {data.profile.age ? `, ${data.profile.age}` : ""}
                        </h1>
                        {data.profile.is_face_verified && (
                          <FilledIcon
                            name="verified"
                            size={22}
                            className="shrink-0 text-[#c5eb52]"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-bold text-[#c5eb52]">
                        {data.profile.campus_display}
                        {data.profile.course ? ` · ${data.profile.course}` : ""}
                        {data.profile.clg_year ? ` (Yr ${data.profile.clg_year})` : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {data.match_status !== "self" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#c5eb52] px-2.5 py-1 text-xs font-extrabold text-[#131512]">
                          <FilledIcon name="auto_awesome" size={13} />
                          {data.score}%
                        </span>
                      )}
                      {data.streak > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#2b2e29] px-2.5 py-1 text-xs font-extrabold text-[#c5eb52]">
                          <FilledIcon name="local_fire_department" size={13} />
                          {data.streak}d
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Thumbnail Selector Strip */}
                  {photos.length > 1 && (
                    <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5 scrollbar-hide">
                      {photos.map((src, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPhotoIdx(idx)}
                          className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 transition cursor-pointer ${
                            idx === photoIdx
                              ? "border-[#c5eb52] opacity-100"
                              : "border-transparent opacity-55 hover:opacity-90"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt="" className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Primary Interactive Action Bar */}
              <div className="px-2.5 sm:px-0">
                {data.match_status === "self" ? (
                  <div className="flex items-center gap-2">
                    <Link
                      href="/edit-profile"
                      className="ks-btn-primary flex-1 inline-flex items-center justify-center gap-2 py-3 text-xs font-extrabold no-underline"
                    >
                      <FilledIcon name="edit" size={17} />
                      Edit My Profile
                    </Link>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.12)] bg-white px-4 py-3 text-xs font-extrabold text-[#131512]">
                      <FilledIcon name="bolt" size={16} className="text-[#131512]" />
                      {data.profile.total_sparks}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleVibeSpark}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-3 text-xs font-extrabold transition active:scale-95 cursor-pointer ${
                        data.is_sparked
                          ? "border-[#9dc236] bg-[#e8f0d6] text-[#131512]"
                          : "border-[rgba(19,21,18,0.14)] bg-white text-[#131512] hover:bg-[#f7f9f2]"
                      }`}
                    >
                      <FilledIcon name="bolt" size={17} className="text-[#131512]" />
                      {data.profile.total_sparks} Sparks
                    </button>

                    {data.match_status === "accepted" && (
                      <>
                        <button
                          type="button"
                          disabled={data.sparked_today}
                          onClick={handleDailySpark}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#131512] px-4 py-3 text-xs font-extrabold text-[#c5eb52] disabled:opacity-50 cursor-pointer"
                        >
                          <FilledIcon name="local_fire_department" size={17} />
                          {data.sparked_today ? "Sparked Today" : "Daily Spark"}
                        </button>
                        <Link
                          href={`/chat/${data.profile.user_id}`}
                          className="ks-btn-primary flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-3 text-xs font-extrabold no-underline"
                        >
                          <FilledIcon name="chat" size={17} />
                          Message
                        </Link>
                      </>
                    )}

                    {data.match_status === "pending_received" && (
                      <button
                        type="button"
                        onClick={handleAccept}
                        className="ks-btn-primary flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-3 text-xs font-extrabold cursor-pointer"
                      >
                        <FilledIcon name="check_circle" size={17} />
                        Accept Match
                      </button>
                    )}

                    {data.match_status === "pending_sent" && (
                      <span className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.12)] bg-[#eff4e4] px-4 py-3 text-xs font-extrabold text-[#555d4e]">
                        <FilledIcon name="hourglass_top" size={16} />
                        Request Sent
                      </span>
                    )}

                    {(data.match_status === "none" || data.match_status === "skipped") && (
                      <button
                        type="button"
                        onClick={handleConnect}
                        className="ks-btn-primary flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-3 text-xs font-extrabold cursor-pointer"
                      >
                        <FilledIcon name="favorite" size={17} />
                        Send Match
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Editorial Story & Media Shelves */}
            <div className="space-y-3.5 sm:space-y-4">
              {/* Bio Quote Card */}
              {data.profile.bio && (
                <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-4 py-4 sm:p-6">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#131512]">
                    <FilledIcon name="format_quote" size={16} />
                    About {data.profile.name}
                  </div>
                  <p className="border-l-4 border-[#c5eb52] pl-3.5 whitespace-pre-wrap text-[15px] font-medium leading-relaxed text-[#131512]">
                    {data.profile.bio}
                  </p>
                </section>
              )}

              {/* Profile Prompts (Single clean container with dividers + prompt like nudge) */}
              {data.profile.prompts && data.profile.prompts.length > 0 && (
                <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white divide-y divide-[rgba(19,21,18,0.08)] overflow-hidden">
                  {data.profile.prompts.map((pr, idx) => {
                    const liked = Boolean(likedPrompts[idx]);
                    return (
                      <div key={idx} className="px-4 py-4 sm:px-6 sm:py-5 flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#131512]">
                            {pr.prompt}
                          </p>
                          <p className="mt-1.5 font-heading text-[18px] font-extrabold leading-snug text-[#131512]">
                            “{pr.answer}”
                          </p>
                        </div>
                        {data.match_status !== "self" && (
                          <button
                            type="button"
                            onClick={() => {
                              if (liked) return;
                              setLikedPrompts((prev) => ({ ...prev, [idx]: true }));
                              fetch("/api/profile/nudge", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  target_user_id: data.profile.user_id,
                                  type: "prompt_like",
                                  prompt_text: pr.prompt,
                                }),
                              }).catch(() => {});
                              showToast(`Liked ${data.profile.name}'s prompt!`);
                            }}
                            aria-label="Like prompt"
                            className={`shrink-0 flex h-9 w-9 items-center justify-center rounded-full border transition-all active:scale-90 cursor-pointer ${
                              liked
                                ? "border-[#fca5a5] bg-[#fdecec] text-[#d9383a]"
                                : "border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] text-[#555d4e] hover:text-[#d9383a]"
                            }`}
                          >
                            <FilledIcon name={liked ? "favorite" : "favorite_border"} size={18} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </section>
              )}

              {/* Match Compatibility Reasons (for others) */}
              {data.match_status !== "self" && data.reasons && data.reasons.length > 0 && (
                <section className="border-y border-x-0 sm:border border-[#131512] sm:rounded-[24px] bg-[#131512] px-4 py-4 sm:p-5 text-[#f7f9f2]">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#c5eb52]">
                      <FilledIcon name="auto_awesome" size={15} />
                      Why You Match
                    </span>
                    <span className="rounded-full bg-[#c5eb52] px-2.5 py-0.5 text-[11px] font-extrabold text-[#131512]">
                      {data.score}% Compatibility
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.reasons.map((r, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#242821] px-3 py-1.5 text-xs font-bold text-[#e8f0d6]"
                      >
                        <FilledIcon name="check_circle" size={14} className="text-[#c5eb52]" />
                        {r}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {/* Quick Info & Interests */}
              {(infoFacts.length > 0 ||
                allProfileLanguages.length > 0 ||
                data.profile.interest_tags_list.length > 0) && (
                <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-4 py-4 sm:p-6 space-y-4">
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

                  {allProfileLanguages.length > 0 && (
                    <div
                      className={
                        infoFacts.length > 0
                          ? "border-t border-[rgba(19,21,18,0.08)] pt-4"
                          : undefined
                      }
                    >
                      <h2 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#131512]">
                        Languages
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        {allProfileLanguages.map((lang) => (
                          <span
                            key={lang}
                            className="rounded-full bg-[#e8f0d6] px-3.5 py-1.5 text-xs font-extrabold text-[#131512]"
                          >
                            {lang}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {data.profile.interest_tags_list.length > 0 && (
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
                        {data.profile.interest_tags_list.map((tag) => (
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
              {data.profile.favorite_movies.length > 0 && (
                <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-4 py-4 sm:p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="inline-flex items-center gap-2 font-heading text-base font-extrabold text-[#131512]">
                      <FilledIcon name="movie" size={19} className="text-[#131512]" />
                      Favorite Movies
                    </h2>
                    <span className="text-[11px] font-bold text-[#555d4e]">
                      {data.profile.favorite_movies.length} picks
                    </span>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory scrollbar-hide">
                    {data.profile.favorite_movies.map((m) => (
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
              {data.profile.favorite_songs.length > 0 && (
                <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-4 py-4 sm:p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="inline-flex items-center gap-2 font-heading text-base font-extrabold text-[#131512]">
                      <FilledIcon name="music_note" size={19} className="text-[#131512]" />
                      On Repeat
                    </h2>
                    <span className="text-[11px] font-bold text-[#555d4e]">
                      {data.profile.favorite_songs.length} tracks
                    </span>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory scrollbar-hide">
                    {data.profile.favorite_songs.map((s) => (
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

      {/* Report Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/55 p-4"
          onClick={() => setReportOpen(false)}
        >
          <form
            onSubmit={handleReportSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[26px] border border-[rgba(19,21,18,0.12)] bg-white p-6 shadow-2xl"
          >
            <h3 className="mb-3 font-heading text-lg font-extrabold text-[#131512]">
              Report User
            </h3>
            <div className="space-y-2">
              {USER_REPORT_REASONS.map((r) => (
                <label
                  key={r}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] p-3 text-xs font-bold text-[#131512]"
                >
                  <input
                    type="radio"
                    name="profile_report"
                    checked={reportReason === r}
                    onChange={() => setReportReason(r)}
                    className="accent-[#131512]"
                  />
                  {r}
                </label>
              ))}
            </div>
            <textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              rows={2}
              placeholder="Optional details..."
              className="mt-3 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-xs text-[#131512] outline-none"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="flex-1 rounded-xl border border-[rgba(19,21,18,0.14)] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#dc2626] py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fullscreen Photo Lightbox with Carousel Navigation */}
      {lightboxOpen && activePhoto && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/90 p-3"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close photo"
            className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <FilledIcon name="close" size={22} />
          </button>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  stepPhoto(-1);
                }}
                className="absolute left-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <FilledIcon name="chevron_left" size={26} />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  stepPhoto(1);
                }}
                className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <FilledIcon name="chevron_right" size={26} />
              </button>
            </>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activePhoto}
            alt={data?.profile.name || "Photo preview"}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </AppShell>
  );
}
