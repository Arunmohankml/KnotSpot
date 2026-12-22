"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";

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
  is_face_verified: boolean;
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

export default function CheckMatchPage() {
  const router = useRouter();
  const { showAlert, showToast } = useApp();

  const [loading, setLoading] = useState(true);
  const [noMatch, setNoMatch] = useState(false);
  const [score, setScore] = useState(0);
  const [reasons, setReasons] = useState<string[]>([]);
  const [dailyRemaining, setDailyRemaining] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(8);
  const [candidate, setCandidate] = useState<MatchPopupCandidate | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [acting, setActing] = useState(false);

  const touchStartX = useRef<number | null>(null);

  const loadCandidate = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/check-match");
      const data = await res.json();
      if (data.no_match || !data.candidate) {
        setNoMatch(true);
        setCandidate(null);
      } else {
        setNoMatch(false);
        setScore(data.score || 0);
        setReasons(data.reasons || []);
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
    loadCandidate();
  }, []);

  const nextPhoto = () => {
    if (!candidate) return;
    setPhotoIdx((p) => (p + 1) % Math.max(1, candidate.photos.length));
  };
  const prevPhoto = () => {
    if (!candidate) return;
    setPhotoIdx(
      (p) =>
        (p - 1 + Math.max(1, candidate.photos.length)) %
        Math.max(1, candidate.photos.length)
    );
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

  return (
    <AppShell forceHideNav requireAuth>
      <div className="max-w-[920px] mx-auto pb-10">
        {loading ? (
          <div className="ks-card p-12 text-center mt-8">
            <div className="w-10 h-10 rounded-full border-3 border-[#e8f0d6] border-t-[#131512] animate-spin mx-auto mb-3" />
            <p className="text-[14px] font-bold text-[#555d4e]">
              Finding your top match...
            </p>
          </div>
        ) : noMatch || !candidate ? (
          <div className="ks-card p-10 text-center space-y-4 mt-8 max-w-[460px] mx-auto">
            <div className="w-16 h-16 rounded-full bg-[#e8f0d6] text-[#131512] flex items-center justify-center mx-auto">
              <FilledIcon name="auto_awesome" size={34} />
            </div>
            <h2 className="text-[22px] font-extrabold text-[#131512]">
              No matches right now
            </h2>
            <p className="text-[14px] text-[#555d4e]">
              Check back soon or update your preferences to discover more students.
            </p>
            <Link
              href="/match"
              className="ks-btn-primary inline-flex items-center gap-2 px-6 py-3 text-[14px] no-underline"
            >
              <FilledIcon name="arrow_back" size={18} />
              <span>Back to Match</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between px-2.5 sm:px-0">
              <Link
                href="/match"
                className="w-10 h-10 rounded-full bg-white border border-[rgba(19,21,18,0.12)] flex items-center justify-center text-[#131512] no-underline hover:bg-[#eff4e4]"
              >
                <FilledIcon name="arrow_back" size={20} />
              </Link>
              <div className="text-center">
                <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#c5eb52] text-[#131512] text-[13px] font-extrabold">
                  <FilledIcon name="favorite" size={15} />
                  It&apos;s a Match!
                </span>
              </div>
              <div className="w-10" />
            </div>

            {/* PC 2-column split */}
            <div className="grid grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)] gap-5 items-start">
              {/* Left Sticky Photo Card (3:4) */}
              <div className="lg:sticky lg:top-6">
                <div
                  className="relative w-full aspect-[3/4] max-h-[480px] rounded-[20px] overflow-hidden border border-[rgba(19,21,18,0.12)] bg-[#131512] select-none"
                  onTouchStart={(e) => {
                    touchStartX.current = e.touches[0].clientX;
                  }}
                  onTouchEnd={(e) => {
                    if (touchStartX.current === null) return;
                    const diff = e.changedTouches[0].clientX - touchStartX.current;
                    if (diff > 40) prevPhoto();
                    else if (diff < -40) nextPhoto();
                    touchStartX.current = null;
                  }}
                >
                  <img
                    src={candidate.photos[photoIdx]}
                    alt={candidate.name}
                    className="w-full h-full object-cover"
                  />

                  {/* Top photo progress bars */}
                  {candidate.photos.length > 1 && (
                    <div className="absolute top-3 left-3 right-3 flex gap-1.5 z-10">
                      {candidate.photos.map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-1 flex-1 rounded-full transition-all ${
                            idx === photoIdx ? "bg-[#c5eb52]" : "bg-white/45"
                          }`}
                        />
                      ))}
                    </div>
                  )}

                  {/* Left / Right tap zones */}
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={prevPhoto}
                    className="absolute inset-y-0 left-0 w-[45%] z-10 cursor-pointer bg-transparent"
                  />
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={nextPhoto}
                    className="absolute inset-y-0 right-0 w-[45%] z-10 cursor-pointer bg-transparent"
                  />

                  {/* Solid dark caption footer (high contrast) */}
                  <div className="absolute inset-x-0 bottom-0 p-4 bg-[#131512]/90 border-t border-[rgba(232,240,214,0.12)] text-[#e8f0d6] pointer-events-none">
                    <div className="flex items-center gap-2">
                      <h2 className="text-[24px] font-extrabold tracking-tight">
                        {candidate.name}
                        {candidate.age ? `, ${candidate.age}` : ""}
                      </h2>
                      {candidate.is_face_verified && (
                        <FilledIcon name="verified" size={20} className="text-[#c5eb52]" />
                      )}
                    </div>
                    <p className="text-[13px] font-semibold text-[#9dc236]">
                      {candidate.campus_display}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Details Column */}
              <div className="space-y-4">
                {/* Compatibility banner */}
                <div className="p-4 rounded-[16px] bg-[#e8f0d6] border border-[#c5eb52] flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#131512]">
                    <FilledIcon name="auto_awesome" size={21} className="text-[#466109]" />
                    <span className="text-[16px] font-extrabold">
                      {score}% Compatible
                    </span>
                  </div>
                  <Link
                    href={`/profile/${candidate.user_id}`}
                    className="text-[13px] font-extrabold text-[#131512] no-underline hover:underline"
                  >
                    Full profile →
                  </Link>
                </div>

                {/* Details Pills */}
                <div className="flex flex-wrap gap-2">
                  {candidate.age && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[rgba(19,21,18,0.1)] text-[12.5px] font-bold text-[#131512]">
                      <FilledIcon name="cake" size={15} className="text-[#466109]" />
                      {candidate.age} yrs
                    </span>
                  )}
                  {candidate.campus_display && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[rgba(19,21,18,0.1)] text-[12.5px] font-bold text-[#131512]">
                      <FilledIcon name="school" size={15} className="text-[#466109]" />
                      {candidate.campus_display}
                    </span>
                  )}
                  {candidate.course && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[rgba(19,21,18,0.1)] text-[12.5px] font-bold text-[#131512]">
                      <FilledIcon name="menu_book" size={15} className="text-[#466109]" />
                      {candidate.course}
                    </span>
                  )}
                  {candidate.clg_year && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[rgba(19,21,18,0.1)] text-[12.5px] font-bold text-[#131512]">
                      <FilledIcon name="calendar_today" size={15} className="text-[#466109]" />
                      Year {candidate.clg_year}
                    </span>
                  )}
                  {candidate.living_place && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[rgba(19,21,18,0.1)] text-[12.5px] font-bold text-[#131512]">
                      <FilledIcon name="location_on" size={15} className="text-[#466109]" />
                      Lives in {candidate.living_place}
                    </span>
                  )}
                  {candidate.native_place && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[rgba(19,21,18,0.1)] text-[12.5px] font-bold text-[#131512]">
                      <FilledIcon name="home" size={15} className="text-[#466109]" />
                      From {candidate.native_place}
                    </span>
                  )}
                  {candidate.looking_for && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#c5eb52] text-[12.5px] font-extrabold text-[#131512]">
                      <FilledIcon name="favorite" size={15} />
                      {candidate.looking_for}
                    </span>
                  )}
                </div>

                {/* Bio */}
                {candidate.bio && (
                  <div className="ks-card p-5">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#466109] mb-2">
                      About
                    </h3>
                    <p className="text-[14.5px] text-[#131512] leading-relaxed whitespace-pre-wrap">
                      {candidate.bio}
                    </p>
                  </div>
                )}

                {/* Interests */}
                {candidate.interest_tags_list.length > 0 && (
                  <div className="ks-card p-5">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#466109] mb-2.5">
                      Interests
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {candidate.interest_tags_list.map((tag) => (
                        <span
                          key={tag}
                          className="px-3 py-1.5 rounded-full bg-[#eff4e4] text-[#131512] text-[12.5px] font-bold"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Languages */}
                {(candidate.mother_tongues_list.length > 0 ||
                  candidate.languages_list.length > 0) && (
                  <div className="ks-card p-5">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#466109] mb-2.5">
                      Languages
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {candidate.mother_tongues_list.map((l) => (
                        <span
                          key={`mt-${l}`}
                          className="px-3 py-1.5 rounded-full bg-[#e8f0d6] text-[#131512] text-[12.5px] font-extrabold"
                        >
                          {l} (Mother Tongue)
                        </span>
                      ))}
                      {candidate.languages_list.map((l) => (
                        <span
                          key={`l-${l}`}
                          className="px-3 py-1.5 rounded-full bg-[#f7f9f2] border border-[rgba(19,21,18,0.1)] text-[#131512] text-[12.5px] font-bold"
                        >
                          {l}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* My Vibe: Movies & Songs */}
                {(candidate.favorite_movies.length > 0 ||
                  candidate.favorite_songs.length > 0) && (
                  <div className="ks-card p-5 space-y-4">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#466109]">
                      My Vibe
                    </h3>
                    {candidate.favorite_movies.length > 0 && (
                      <div>
                        <div className="text-[12px] font-bold text-[#555d4e] mb-2">
                          Top Movies
                        </div>
                        <div className="flex gap-3 overflow-x-auto scrollbar-hide">
                          {candidate.favorite_movies.map((m) => (
                            <div key={m.id} className="w-[84px] shrink-0 text-center">
                              <img
                                src={
                                  m.poster_url ||
                                  "https://placehold.co/80x80/e8f0d6/131512?text=Movie"
                                }
                                alt={m.title}
                                className="w-[76px] h-[76px] rounded-[12px] object-cover mx-auto border border-[rgba(19,21,18,0.08)]"
                              />
                              <div className="text-[11px] font-bold text-[#131512] truncate mt-1">
                                {m.title}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {candidate.favorite_songs.length > 0 && (
                      <div>
                        <div className="text-[12px] font-bold text-[#555d4e] mb-2">
                          On Repeat
                        </div>
                        <div className="flex gap-3 overflow-x-auto scrollbar-hide">
                          {candidate.favorite_songs.map((s) => (
                            <div key={s.id} className="w-[84px] shrink-0 text-center">
                              <img
                                src={
                                  s.artwork_url ||
                                  "https://placehold.co/80x80/e8f0d6/131512?text=Song"
                                }
                                alt={s.title}
                                className="w-[76px] h-[76px] rounded-[12px] object-cover mx-auto border border-[rgba(19,21,18,0.08)]"
                              />
                              <div className="text-[11px] font-bold text-[#131512] truncate mt-1">
                                {s.title}
                              </div>
                              <div className="text-[10px] text-[#555d4e] truncate">
                                {s.artist}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Admin Match Analysis */}
                {reasons.length > 0 && (
                  <div className="p-4 rounded-[16px] bg-[#131512] text-[#e8f0d6] font-mono text-[12px] space-y-1">
                    <div className="text-[#c5eb52] font-bold mb-1">
                      Admin Match Analysis
                    </div>
                    {reasons.map((r, i) => (
                      <div key={i}>• {r}</div>
                    ))}
                  </div>
                )}

                {/* Action Footer */}
                <div className="ks-card p-5 space-y-3">
                  <div className="flex items-center justify-center gap-1.5 text-[12.5px] font-bold text-[#555d4e]">
                    <FilledIcon name="schedule" size={16} className="text-[#466109]" />
                    <span>
                      {dailyRemaining} of {dailyLimit} match actions left today
                    </span>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => handleAction("skip")}
                      className="flex-1 py-3.5 rounded-full bg-[#eff4e4] text-[#131512] font-extrabold text-[15px] cursor-pointer hover:bg-[#e8f0d6]"
                    >
                      Skip
                    </button>
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => handleAction("connect")}
                      className="ks-btn-primary flex-[1.6] py-3.5 text-[15px] flex items-center justify-center gap-2"
                    >
                      <FilledIcon name="bolt" size={19} />
                      <span>{acting ? "Connecting..." : "Connect"}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
