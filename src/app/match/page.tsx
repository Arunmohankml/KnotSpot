"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";
import { getCached, setCached } from "@/lib/swr-cache";
import {
  DEFAULT_MATCH_PREFS,
  MOVIE_INDUSTRIES,
  SONG_LANGUAGES,
  formatThisOrThatPrompt,
  getThisOrThatPool,
  type MatchPrefs,
  type MovieIndustryId,
  type SongLanguageId,
  type ThisOrThatPair,
} from "@/lib/this-or-that-bank";

interface QuizQuestion {
  id: number;
  text: string;
  options: Array<{ id: number; text: string }>;
}

interface Candidate {
  user_id: number;
  name: string;
  age: number | null;
  campus_display: string;
  course: string;
  profile_pic: string;
  is_face_verified: boolean;
  score: number;
  total_sparks?: number;
  is_new?: boolean;
}

interface MatchPayload {
  is_female?: boolean;
  needs_basic_profile?: boolean;
  not_discoverable?: boolean;
  is_face_verified?: boolean;
  missing?: string[];
  daily_limit_reached?: boolean;
  daily_remaining?: number;
  daily_limit?: number;
  pending_count?: number;
  redirect_to_check_match?: boolean;
  round_size?: number;
  answered_count?: number;
  quiz_questions?: QuizQuestion[];
  candidates?: Candidate[];
  suggested_profiles?: Candidate[];
}

export default function MatchPage() {
  const router = useRouter();
  const { user, refreshMe, showConfirm, showAlert, showToast } = useApp();

  const [data, setData] = useState<MatchPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [qIdx, setQIdx] = useState(0);
  const [selectedOptId, setSelectedOptId] = useState<number | null>(null);
  const [batchAnswers, setBatchAnswers] = useState<
    Array<{ question_id: number; option_id: number }>
  >([]);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [sentSuggestedIds, setSentSuggestedIds] = useState<Record<number, boolean>>({});
  const [sendingSuggestedId, setSendingSuggestedId] = useState<number | null>(null);
  const [showAllSuggested, setShowAllSuggested] = useState(false);

  // Match Preferences & This-or-That Interactive State
  const [prefs, setPrefs] = useState<MatchPrefs>(DEFAULT_MATCH_PREFS);
  const [draftPrefs, setDraftPrefs] = useState<MatchPrefs>(DEFAULT_MATCH_PREFS);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [totChoice, setTotChoice] = useState<"left" | "right" | null>(null);
  const [cardFading, setCardFading] = useState(false);
  const [seenTotIds, setSeenTotIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("ks_match_prefs_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MatchPrefs>;
        const merged: MatchPrefs = {
          byQuiz: parsed.byQuiz ?? true,
          byMovies: parsed.byMovies ?? true,
          bySongs: parsed.bySongs ?? true,
          movieIndustries:
            Array.isArray(parsed.movieIndustries) && parsed.movieIndustries.length > 0
              ? parsed.movieIndustries
              : DEFAULT_MATCH_PREFS.movieIndustries,
          songLanguages:
            Array.isArray(parsed.songLanguages) && parsed.songLanguages.length > 0
              ? parsed.songLanguages
              : DEFAULT_MATCH_PREFS.songLanguages,
        };
        if (!merged.byQuiz && !merged.byMovies && !merged.bySongs) {
          merged.byQuiz = true;
        }
        setPrefs(merged);
        setDraftPrefs(merged);
      }
      const seenRaw = localStorage.getItem("ks_tot_seen_v1");
      if (seenRaw) {
        setSeenTotIds(JSON.parse(seenRaw) as string[]);
      }
    } catch {}
  }, []);

  const handleQuickConnect = async (e: React.MouseEvent, targetId: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (sentSuggestedIds[targetId] || sendingSuggestedId === targetId) return;
    setSendingSuggestedId(targetId);
    try {
      const res = await fetch(`/api/match/send/${targetId}`, { method: "POST" });
      const json = await res.json();
      if (json.success) {
        setSentSuggestedIds((prev) => ({ ...prev, [targetId]: true }));
        showToast("Match request sent!");
      } else {
        showAlert(json.error || "Could not send request.");
      }
    } finally {
      setSendingSuggestedId(null);
    }
  };

  const lastSigRef = useRef<string | null>(null);

  const loadFeed = useCallback(async () => {
    const applyRoundProgress = (questions?: QuizQuestion[]) => {
      const sig = (questions || []).map((q) => q.id).join(",");
      try {
        const raw = localStorage.getItem("ks_match_progress_v1");
        if (raw) {
          const saved = JSON.parse(raw) as {
            sig?: string;
            qIdx?: number;
            batchAnswers?: Array<{ question_id: number; option_id: number }>;
          };
          if (saved.sig === sig && typeof saved.qIdx === "number" && saved.qIdx >= 0) {
            setQIdx(saved.qIdx);
            setBatchAnswers(Array.isArray(saved.batchAnswers) ? saved.batchAnswers : []);
            setSelectedOptId(null);
            setTotChoice(null);
            lastSigRef.current = sig;
            return;
          }
        }
      } catch {}
      if (lastSigRef.current !== sig) {
        setQIdx(0);
        setBatchAnswers([]);
        setSelectedOptId(null);
        setTotChoice(null);
        lastSigRef.current = sig;
      }
    };

    const cached = getCached<MatchPayload>("match_feed_v1", 3 * 60 * 1000);
    if (cached && !cached.needs_basic_profile && !cached.redirect_to_check_match) {
      setData(cached);
      applyRoundProgress(cached.quiz_questions);
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      const res = await fetch("/api/match");
      const json: MatchPayload = await res.json();
      if (json.needs_basic_profile) {
        router.replace("/complete-profile");
        return;
      }
      if (json.redirect_to_check_match) {
        router.push("/check-match");
        return;
      }
      setData(json);
      setCached("match_feed_v1", json);
      applyRoundProgress(json.quiz_questions);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const handleEnableDiscovery = async () => {
    if (data && !data.is_face_verified) {
      const ok = await showConfirm(
        "Face verification is required before appearing in Match Feed. Go verify now?",
        "Verification Required",
        "Verify Now",
        "Cancel"
      );
      if (ok) router.push("/verify");
      return;
    }

    const res = await fetch("/api/profile/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_discoverable" }),
    });
    const json = await res.json();
    if (json.success) {
      await refreshMe();
      showToast("Discovery enabled!");
      loadFeed();
    } else {
      showAlert(json.error || "Please complete your profile first.");
    }
  };

  type DeckItem =
    | { type: "quiz"; key: string; quiz: QuizQuestion }
    | { type: "tot"; key: string; pair: ThisOrThatPair };

  const deckItems: DeckItem[] = useMemo(() => {
    const isFemale = Boolean(data?.is_female);
    const targetLen = isFemale ? 8 : 15;
    const pattern: Array<"quiz" | "movie" | "song"> = isFemale
      ? ["quiz", "movie", "quiz", "song"]
      : ["quiz", "quiz", "movie", "song"];

    const qList = prefs.byQuiz ? data?.quiz_questions || [] : [];
    const rawPool = getThisOrThatPool(prefs);
    const seenSet = new Set(seenTotIds);
    const unseen = rawPool.filter((p) => !seenSet.has(p.id));
    const pool = unseen.length > 0 ? unseen : rawPool;

    const movies = pool.filter((p) => p.kind === "movie");
    const songs = pool.filter((p) => p.kind === "song");

    const mixed: DeckItem[] = [];
    let qIdxPtr = 0;
    let mIdxPtr = 0;
    let sIdxPtr = 0;

    const pushNext = (kind: "quiz" | "movie" | "song"): boolean => {
      if (kind === "quiz" && qIdxPtr < qList.length) {
        const quiz = qList[qIdxPtr++];
        mixed.push({ type: "quiz", key: `q_${quiz.id}`, quiz });
        return true;
      }
      if (kind === "movie" && mIdxPtr < movies.length) {
        const pair = movies[mIdxPtr++];
        mixed.push({ type: "tot", key: pair.id, pair });
        return true;
      }
      if (kind === "song" && sIdxPtr < songs.length) {
        const pair = songs[sIdxPtr++];
        mixed.push({ type: "tot", key: pair.id, pair });
        return true;
      }
      return false;
    };

    for (let step = 0; mixed.length < targetLen && step < targetLen * 3; step++) {
      const slot = pattern[step % pattern.length];
      if (!pushNext(slot)) {
        // Fallback if that category is disabled or exhausted
        const fallbackOrder: Array<"quiz" | "movie" | "song"> = [
          "quiz",
          "movie",
          "song",
        ];
        const pushed = fallbackOrder.some((k) => pushNext(k));
        if (!pushed) break;
      }
    }

    return mixed;
  }, [data?.is_female, data?.quiz_questions, prefs, seenTotIds]);

  const persistProgress = (
    nextQIdx: number,
    nextBatch: Array<{ question_id: number; option_id: number }>
  ) => {
    try {
      const sig = (data?.quiz_questions || []).map((q) => q.id).join(",");
      localStorage.setItem(
        "ks_match_progress_v1",
        JSON.stringify({ sig, qIdx: nextQIdx, batchAnswers: nextBatch })
      );
    } catch {}
  };

  const finishRound = async (nextBatch: Array<{ question_id: number; option_id: number }>) => {
    setSavingQuiz(true);
    try {
      const roundTotIds = deckItems
        .filter((d): d is Extract<DeckItem, { type: "tot" }> => d.type === "tot")
        .map((d) => d.pair.id);
      if (roundTotIds.length > 0) {
        try {
          const nextSeen = Array.from(new Set([...seenTotIds, ...roundTotIds])).slice(-120);
          localStorage.setItem("ks_tot_seen_v1", JSON.stringify(nextSeen));
          setSeenTotIds(nextSeen);
        } catch {}
      }
      try {
        localStorage.removeItem("ks_match_progress_v1");
      } catch {}

      if (nextBatch.length > 0) {
        const res = await fetch("/api/quiz/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: nextBatch }),
        });
        const saved = await res.json();
        if (saved.success) {
          lastSigRef.current = null;
          await loadFeed();
          return;
        }
      } else {
        router.push("/check-match");
      }
    } finally {
      setSavingQuiz(false);
    }
  };

  const advanceDeck = (nextBatch: Array<{ question_id: number; option_id: number }>) => {
    const isLast = qIdx + 1 >= deckItems.length;
    if (isLast) {
      void finishRound(nextBatch);
    } else {
      setCardFading(true);
      setTimeout(() => {
        setBatchAnswers(nextBatch);
        setQIdx((prev) => prev + 1);
        setSelectedOptId(null);
        setTotChoice(null);
        setCardFading(false);
      }, 170);
    }
  };

  const handleOptionSelect = async (questionId: number, optionId: number) => {
    if (selectedOptId !== null || savingQuiz || cardFading) return;
    setSelectedOptId(optionId);
    const nextBatch = [...batchAnswers, { question_id: questionId, option_id: optionId }];
    if (qIdx + 1 < deckItems.length) {
      persistProgress(qIdx + 1, nextBatch);
    }
    setTimeout(() => {
      advanceDeck(nextBatch);
    }, 830);
  };

  const handleTotSelect = (pair: ThisOrThatPair, side: "left" | "right") => {
    if (totChoice !== null || savingQuiz || cardFading) return;
    setTotChoice(side);
    const picked = side === "left" ? pair.left : pair.right;
    try {
      const prevPicks = JSON.parse(localStorage.getItem("ks_tot_picks_v1") || "{}") as Record<
        string,
        string
      >;
      prevPicks[pair.id] = picked.id;
      localStorage.setItem("ks_tot_picks_v1", JSON.stringify(prevPicks));
    } catch {}
    if (qIdx + 1 < deckItems.length) {
      persistProgress(qIdx + 1, batchAnswers);
    }

    setTimeout(() => {
      advanceDeck(batchAnswers);
    }, 830);
  };

  const currentItem = deckItems[qIdx] || deckItems[0];
  const roundSize = data?.round_size || deckItems.length || 10;
  const pct =
    deckItems.length > 0 ? Math.round((qIdx / deckItems.length) * 100) : 0;

  // Real movie posters (TMDb via /api/movies/search) & song album art (iTunes)
  const [mediaArtMap, setMediaArtMap] = useState<Record<string, string>>({});
  const mediaArtRef = useRef<Record<string, string>>({});
  const inFlightMediaRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ks_tot_media_v1");
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, string>;
        if (parsed && typeof parsed === "object") {
          mediaArtRef.current = parsed;
          setMediaArtMap(parsed);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    const totItems = deckItems.filter(
      (item): item is Extract<DeckItem, { type: "tot" }> => item.type === "tot"
    );
    if (totItems.length === 0) return;

    const persistArt = (id: string, url: string) => {
      if (!url) return;
      setMediaArtMap((prev) => {
        if (prev[id] === url) return prev;
        const next = { ...prev, [id]: url };
        mediaArtRef.current = next;
        try {
          localStorage.setItem("ks_tot_media_v1", JSON.stringify(next));
        } catch {}
        return next;
      });
    };

    const fetchOne = async (
      kind: "movie" | "song",
      opt: ThisOrThatPair["left"]
    ) => {
      if (
        opt.image ||
        mediaArtRef.current[opt.id] ||
        inFlightMediaRef.current.has(opt.id)
      ) {
        return;
      }
      inFlightMediaRef.current.add(opt.id);
      try {
        if (kind === "movie") {
          const res = await fetch(
            `/api/movies/search?q=${encodeURIComponent(opt.title)}`
          );
          if (!res.ok) return;
          const json = (await res.json()) as {
            results?: Array<{ poster_url?: string | null }>;
          };
          const poster = json.results?.find((r) => r.poster_url)?.poster_url;
          if (poster) {
            persistArt(opt.id, poster.replace("/w200/", "/w342/"));
          }
        } else {
          const artistHint = opt.subtitle.split("·")[0]?.trim() || "";
          const queries = [
            `${opt.title} ${artistHint}`.trim(),
            opt.title,
          ].filter((q, idx, arr) => q && arr.indexOf(q) === idx);
          for (const q of queries) {
            const res = await fetch(
              `https://itunes.apple.com/search?term=${encodeURIComponent(
                q
              )}&media=music&entity=song&limit=3`
            );
            if (!res.ok) continue;
            const json = (await res.json()) as {
              results?: Array<{ artworkUrl100?: string }>;
            };
            const art = json.results?.find((r) => r.artworkUrl100)?.artworkUrl100;
            if (art) {
              persistArt(opt.id, art.replace("100x100bb", "400x400bb"));
              break;
            }
          }
        }
      } catch {
        // Keep gradient fallback silently
      }
    };

    for (const item of totItems) {
      void fetchOne(item.pair.kind, item.pair.left);
      void fetchOne(item.pair.kind, item.pair.right);
    }
  }, [deckItems]);

  return (
    <AppShell requireAuth>
      <div className="max-w-[780px] mx-auto min-h-[calc(100dvh-76px)] pb-24 pt-1 space-y-3 lg:min-h-0 lg:pb-12 lg:space-y-5">
        {/* Sticky Header */}
        <header className="sticky top-0 z-30 bg-[#fafafa]/95 backdrop-blur-md flex items-center justify-between gap-2 px-3 py-2 sm:px-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full bg-white border border-[rgba(19,21,18,0.12)] flex items-center justify-center text-[#131512] no-underline hover:bg-[#eff4e4]"
            >
              <FilledIcon name="arrow_back" size={19} />
            </Link>
            <div className="min-w-0">
              <h1 className="text-[20px] sm:text-[22px] leading-tight font-extrabold tracking-tight text-[#131512]">
                Match
              </h1>
              {data?.daily_limit !== undefined && (
                <p className="text-[11.5px] font-bold text-[#555d4e] whitespace-nowrap truncate">
                  {data.daily_remaining} of {data.daily_limit} left today
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setDraftPrefs(prefs);
                setPrefsOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white border border-[rgba(19,21,18,0.12)] text-[12px] sm:text-[13px] font-extrabold text-[#131512] hover:bg-[#e8f0d6] transition cursor-pointer"
              title="Match Preferences"
            >
              <FilledIcon name="tune" size={17} className="text-[#131512]" />
              <span className="hidden sm:inline">Preferences</span>
            </button>

            <Link
              href="/connections"
              className="relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[rgba(19,21,18,0.12)] text-[12.5px] sm:text-[13px] font-extrabold text-[#131512] no-underline hover:bg-[#e8f0d6]"
            >
              <FilledIcon name="group" size={18} className="text-[#131512]" />
              <span>Connections</span>
              {(data?.pending_count || 0) > 0 && (
                <span className="px-1.5 py-0.5 min-w-[20px] text-center rounded-full bg-[#c5eb52] text-[#131512] text-[11px] font-extrabold">
                  {data?.pending_count}
                </span>
              )}
            </Link>
          </div>
        </header>

        {loading ? (
          <div className="ks-card p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-full ks-shimmer shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className="h-3 w-24 rounded-full ks-shimmer" />
                <div className="h-3.5 w-48 rounded-full ks-shimmer" />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="h-3 w-40 rounded-full ks-shimmer" />
              <div className="w-full h-2 rounded-full ks-shimmer" />
            </div>
            <div className="pt-2 space-y-2.5">
              <div className="h-6 w-3/4 rounded-full ks-shimmer mb-3" />
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 w-full rounded-[14px] ks-shimmer" />
              ))}
            </div>
          </div>
        ) : data?.not_discoverable ? (
          <div className="ks-card p-6 space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-[14px] bg-[#eff4e4] text-[#131512] flex items-center justify-center shrink-0">
                <FilledIcon name="explore_off" size={26} />
              </div>
              <div>
                <h2 className="text-[19px] font-extrabold text-[#131512]">
                  Discovery is currently paused
                </h2>
                <p className="text-[13px] text-[#555d4e]">
                  Complete these steps to discover and match with campus students:
                </p>
              </div>
            </div>

            {(data.missing?.length || 0) > 0 || !data.is_face_verified ? (
              <div className="space-y-2 bg-[#fdecec] p-4 rounded-[16px] border border-[#f5c2c2]">
                {!data.is_face_verified && (
                  <div className="flex items-center gap-2.5 text-[13.5px] font-bold text-[#b91c1c]">
                    <FilledIcon name="cancel" size={18} />
                    <span>Face Verification</span>
                  </div>
                )}
                {data.missing?.map((m) => (
                  <div
                    key={m}
                    className="flex items-center gap-2.5 text-[13.5px] font-bold text-[#b91c1c]"
                  >
                    <FilledIcon name="cancel" size={18} />
                    <span>{m}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-[16px] bg-[#e8f0d6] border border-[#c5eb52] flex items-center gap-2.5 text-[13.5px] font-bold text-[#131512]">
                <FilledIcon name="check_circle" size={20} className="text-[#131512]" />
                <span>Your profile is ready! Turn on discovery to start matching.</span>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              {(data.missing?.length || 0) > 0 && (
                <Link
                  href="/edit-profile"
                  className="ks-btn-primary flex-1 min-w-[160px] py-3 px-5 text-[14px] flex items-center justify-center gap-2 no-underline"
                >
                  <FilledIcon name="person_edit" size={18} />
                  <span>Complete Profile</span>
                </Link>
              )}
              {!data.is_face_verified && (
                <Link
                  href="/verify"
                  className="flex-1 min-w-[160px] py-3 px-5 rounded-full bg-[#eff4e4] text-[#131512] font-bold text-[14px] flex items-center justify-center gap-2 no-underline"
                >
                  <FilledIcon name="verified_user" size={18} />
                  <span>Verify Account</span>
                </Link>
              )}
              <button
                type="button"
                onClick={handleEnableDiscovery}
                className="ks-btn-primary flex-1 min-w-[160px] py-3 px-5 text-[14px] flex items-center justify-center gap-2"
              >
                <FilledIcon name="explore" size={18} />
                <span>Enable Discovery</span>
              </button>
            </div>
          </div>
        ) : data?.daily_limit_reached ? (
          <div className="ks-card p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#e8f0d6] text-[#131512] flex items-center justify-center mx-auto">
              <FilledIcon name="schedule" size={32} />
            </div>
            <h2 className="text-[20px] font-extrabold text-[#131512]">
              Daily match limit reached
            </h2>
            <p className="text-[14px] text-[#555d4e] max-w-[360px] mx-auto">
              You&apos;ve used all {data.daily_limit} match actions for today. Come
              back tomorrow or chat with your connections!
            </p>
            <Link
              href="/connections"
              className="ks-btn-primary inline-flex items-center gap-2 px-6 py-3 text-[14px] no-underline"
            >
              <FilledIcon name="group" size={18} />
              <span>View connections</span>
            </Link>
          </div>
        ) : (
          <>
            {/* Active Mixed Card (Quiz or Movie/Song This-or-That) */}
            {currentItem ? (
              <div className="ks-card p-4 sm:p-6 relative overflow-hidden space-y-4">
                {savingQuiz && (
                  <div className="absolute inset-0 bg-white/95 z-20 flex flex-col items-center justify-center gap-2">
                    <div className="w-10 h-10 rounded-full border-3 border-[#e8f0d6] border-t-[#131512] animate-spin" />
                    <span className="text-[13px] font-extrabold text-[#131512]">
                      Finding your best match...
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2.5 mb-2.5 sm:mb-4">
                  <img
                    src={
                      user?.profile?.profile_pic_thumb ||
                      "https://ui-avatars.com/api/?name=U&background=e8f0d6&color=131512"
                    }
                    alt="You"
                    className="w-9 h-9 sm:w-11 sm:h-11 rounded-full object-cover ring-2 ring-[#c5eb52]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10.5px] sm:text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#131512]">
                      {currentItem.type === "quiz"
                        ? "Personality Quiz"
                        : currentItem.pair.kind === "movie"
                        ? `Movie Pick · ${currentItem.pair.tag}`
                        : `Song Pick · ${currentItem.pair.tag}`}
                    </div>
                    <div className="text-[12.5px] sm:text-[14px] font-bold text-[#131512] truncate">
                      {currentItem.type === "quiz"
                        ? "Answer to unlock your best campus match"
                        : "Pick your vibe to match with similar taste"}
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex justify-between text-[12px] font-bold text-[#555d4e] mb-1.5">
                    <span>
                      {qIdx} / {deckItems.length} answered
                    </span>
                    <span className="text-[#131512] font-extrabold">{pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#eff4e4] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#c5eb52] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div
                  key={currentItem.key}
                  className={`transition-all duration-200 ${
                    cardFading ? "opacity-0 translate-y-2 scale-[0.98]" : "opacity-100 translate-y-0 scale-100"
                  }`}
                  style={{
                    animation: !cardFading ? "matchCardSwap 0.28s cubic-bezier(0.22, 1, 0.36, 1)" : undefined,
                  }}
                >
                  {currentItem.type === "quiz" ? (
                    <div>
                      <h2 className="text-[19px] font-extrabold text-[#131512] leading-snug mb-3.5">
                        {currentItem.quiz.text}
                      </h2>

                      <div className="space-y-2.5">
                        {currentItem.quiz.options.map((opt) => {
                          const isPicked = selectedOptId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={selectedOptId !== null}
                              onClick={() => handleOptionSelect(currentItem.quiz.id, opt.id)}
                              className={`w-full text-left px-4 py-3.5 rounded-[14px] border text-[14px] font-bold transition-all duration-150 cursor-pointer flex items-center justify-between active:scale-[0.98] ${
                                isPicked
                                  ? "bg-[#c5eb52] text-[#131512] border-[#131512]"
                                  : "bg-[#fafafa] text-[#131512] border-[rgba(19,21,18,0.12)] hover:border-[#131512] hover:bg-[#eff4e4]"
                              }`}
                            >
                              <span>{opt.text}</span>
                              {isPicked && <FilledIcon name="check_circle" size={18} />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h2 className="text-[18px] sm:text-[20px] font-extrabold text-[#131512] leading-snug mb-3.5">
                        {formatThisOrThatPrompt(currentItem.pair)}
                      </h2>

                      {/* 2 Poster / Cover Banners Side-by-Side */}
                      <div className="grid grid-cols-2 gap-3">
                        {(["left", "right"] as const).map((side) => {
                          const opt =
                            side === "left" ? currentItem.pair.left : currentItem.pair.right;
                          const artUrl = opt.image || mediaArtMap[opt.id];
                          const isPicked = totChoice === side;
                          const otherPicked = totChoice !== null && !isPicked;
                          return (
                            <button
                              key={side}
                              type="button"
                              disabled={totChoice !== null}
                              onClick={() => handleTotSelect(currentItem.pair, side)}
                              className={`group relative flex ${
                                currentItem.pair.kind === "movie"
                                  ? "aspect-[2/3] min-h-[240px] sm:min-h-[340px]"
                                  : "aspect-square min-h-[175px] sm:min-h-[250px]"
                              } flex-col justify-between overflow-hidden rounded-[20px] bg-gradient-to-br ${opt.gradient} p-3.5 sm:p-4 text-left text-white transition-all duration-200 cursor-pointer ${
                                isPicked
                                  ? "ring-[3.5px] ring-[#c5eb52] border-2 border-[#131512] scale-[1.02] shadow-[0_12px_28px_rgba(19,21,18,0.24)]"
                                  : otherPicked
                                  ? "opacity-55 scale-[0.97] border border-white/10"
                                  : "border border-white/15 hover:scale-[1.01] active:scale-[0.98]"
                              }`}
                            >
                              {artUrl && (
                                <>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={artUrl}
                                    alt={opt.title}
                                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/30 to-black/15" />
                                </>
                              )}
                              <div className="relative z-10 flex items-center justify-between gap-2">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-black/40 backdrop-blur-sm border border-white/15">
                                  <FilledIcon
                                    name={currentItem.pair.kind === "movie" ? "movie" : "music_note"}
                                    size={17}
                                    className="text-[#c5eb52]"
                                  />
                                </span>
                                {isPicked && (
                                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#c5eb52] text-[#131512] shadow-sm animate-pop-in">
                                    <FilledIcon name="check" size={15} />
                                  </span>
                                )}
                              </div>

                              <div className="relative z-10 mt-4">
                                <p className="text-[15px] sm:text-[17px] font-extrabold leading-tight text-white drop-shadow-sm">
                                  {opt.title}
                                </p>
                                <p className="mt-0.5 text-[11px] sm:text-[11.5px] font-semibold text-white/85 line-clamp-1 drop-shadow-xs">
                                  {opt.subtitle}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="ks-card p-8 text-center space-y-3">
                <FilledIcon
                  name="auto_awesome"
                  size={34}
                  className="text-[#131512] mx-auto"
                />
                <h2 className="text-[18px] font-extrabold text-[#131512]">
                  All quiz questions answered!
                </h2>
                <p className="text-[13px] text-[#555d4e] max-w-[360px] mx-auto">
                  You&apos;ve completed all available quiz prompts. Check your connections or come back when new questions drop.
                </p>
                <div className="pt-2 flex flex-wrap justify-center gap-2.5">
                  <Link
                    href="/connections"
                    className="ks-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-[13px] no-underline"
                  >
                    <FilledIcon name="group" size={17} />
                    <span>View Connections</span>
                  </Link>
                </div>
              </div>
            )}

            {/* Female-only Suggested Best Matches */}
            {data?.is_female &&
              user?.profile?.gender?.toLowerCase() === "female" &&
              (data?.suggested_profiles?.length || 0) > 0 && (
                <section className="pt-2 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <FilledIcon name="auto_awesome" size={16} className="text-[#131512]" />
                        <h2 className="text-[14.5px] sm:text-[15.5px] font-extrabold text-[#131512]">
                          Suggested Best Matches
                        </h2>
                      </div>
                      <p className="text-[11.5px] font-medium text-[#555d4e]">
                        Top sparks &amp; fresh profiles picked for you
                      </p>
                    </div>
                    {(data.suggested_profiles?.length || 0) > 3 && (
                      <button
                        type="button"
                        onClick={() => setShowAllSuggested((v) => !v)}
                        className="hidden sm:inline-flex items-center gap-1 text-[12px] font-extrabold text-[#131512] hover:underline cursor-pointer"
                      >
                        {showAllSuggested ? "Show less" : "See more"}
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <div className="flex flex-nowrap overflow-x-auto scrollbar-hide snap-x snap-mandatory gap-2.5 pr-8 pb-1 sm:grid sm:grid-cols-3 sm:gap-3.5 sm:overflow-visible sm:pr-0">
                      {(data.suggested_profiles || []).map((c, idx) => {
                        const isSent = Boolean(sentSuggestedIds[c.user_id]);
                        const isSending = sendingSuggestedId === c.user_id;
                        const hiddenOnDesktop = !showAllSuggested && idx >= 3;
                        return (
                          <div
                            key={c.user_id}
                            className={`w-[46%] min-w-[46%] shrink-0 snap-start sm:w-auto sm:min-w-0 ${
                              hiddenOnDesktop ? "sm:hidden" : ""
                            }`}
                          >
                            <Link
                              href={`/profile/${c.user_id}`}
                              className="group flex flex-col overflow-hidden rounded-[18px] border border-[rgba(19,21,18,0.1)] bg-white no-underline transition hover:-translate-y-0.5 hover:border-[#131512]/30 h-full"
                            >
                              <div className="relative h-32 sm:h-36 w-full overflow-hidden bg-[#eff4e4]">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={c.profile_pic}
                                  alt={c.name}
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                                <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/55 to-transparent" />
                                <div className="absolute top-2 left-2 flex items-center gap-1">
                                  <span className="rounded-full bg-[#c5eb52] px-2 py-0.5 text-[10px] font-extrabold text-[#131512] shadow-xs">
                                    {c.score}% Match
                                  </span>
                                  {c.is_new && (
                                    <span className="rounded-full bg-[#131512]/85 px-2 py-0.5 text-[9.5px] font-extrabold text-[#c5eb52]">
                                      New
                                    </span>
                                  )}
                                </div>
                                {(c.total_sparks || 0) > 0 && (
                                  <span className="absolute bottom-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-extrabold text-[#c5eb52] backdrop-blur-xs">
                                    <FilledIcon name="bolt" size={11} />
                                    {c.total_sparks}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3">
                                <div>
                                  <div className="flex items-center gap-1">
                                    <span className="truncate text-[13px] font-extrabold text-[#131512]">
                                      {c.name}
                                      {c.age ? `, ${c.age}` : ""}
                                    </span>
                                    {c.is_face_verified && (
                                      <FilledIcon
                                        name="verified"
                                        size={13}
                                        className="shrink-0 text-[#131512]"
                                      />
                                    )}
                                  </div>
                                  <p className="mt-0.5 truncate text-[11px] font-semibold text-[#555d4e]">
                                    {c.campus_display || c.course || "Campus Student"}
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  disabled={isSent || isSending}
                                  onClick={(e) => handleQuickConnect(e, c.user_id)}
                                  className={`mt-2.5 w-full rounded-full py-1.5 text-[11.5px] font-extrabold transition cursor-pointer ${
                                    isSent
                                      ? "bg-[#e8f0d6] text-[#131512] cursor-default"
                                      : "bg-[#131512] text-[#c5eb52] hover:bg-[#232721]"
                                  }`}
                                >
                                  {isSent ? "Sent ✓" : isSending ? "Sending..." : "Connect"}
                                </button>
                              </div>
                            </Link>
                          </div>
                        );
                      })}
                    </div>

                    {/* Mobile right-edge fade hinting horizontal scroll (2 slides visible) */}
                    <div className="pointer-events-none sm:hidden absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-[#fafafa] via-[#fafafa]/80 to-transparent" />
                  </div>
                </section>
              )}
          </>
        )}
      </div>

      {/* Match Preferences Bottom-Sheet Modal */}
      {prefsOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4 animate-fade-in"
          onClick={() => setPrefsOpen(false)}
        >
          <div
            className="flex flex-col w-full max-w-[460px] max-h-[85dvh] overflow-hidden rounded-t-[28px] sm:rounded-[28px] border border-[rgba(19,21,18,0.12)] bg-white shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="shrink-0 bg-white px-5 pt-4 pb-3 sm:px-6 sm:pt-5 border-b border-[rgba(19,21,18,0.08)]">
              {/* Mobile Drag Handle */}
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[rgba(19,21,18,0.16)] sm:hidden" />

              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[18px] font-extrabold text-[#131512]">
                    Match Preferences
                  </h3>
                  <p className="text-[12px] font-medium text-[#555d4e]">
                    Customize what appears in your match deck
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrefsOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] hover:bg-[#e8f0d6] cursor-pointer"
                >
                  <FilledIcon name="close" size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-5 sm:px-6 sm:pb-6 space-y-5">
              {/* Match By Toggles */}
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                  Match By
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: "byQuiz", label: "Quiz", icon: "quiz" },
                      { key: "byMovies", label: "Movies", icon: "movie" },
                      { key: "bySongs", label: "Songs", icon: "music_note" },
                    ] as const
                  ).map((mode) => {
                    const active = draftPrefs[mode.key];
                    return (
                      <button
                        key={mode.key}
                        type="button"
                        onClick={() => {
                          const next = { ...draftPrefs, [mode.key]: !active };
                          if (!next.byQuiz && !next.byMovies && !next.bySongs) {
                            showToast("Keep at least one match mode enabled.");
                            return;
                          }
                          setDraftPrefs(next);
                        }}
                        className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] py-3 px-2 text-xs font-extrabold transition cursor-pointer ${
                          active
                            ? "border-[#466109] bg-[#c5eb52]/35 text-[#131512]"
                            : "border-[rgba(19,21,18,0.12)] bg-[#fafafa] text-[#555d4e]"
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <FilledIcon
                            name={mode.icon}
                            size={18}
                            className={active ? "text-[#131512]" : "text-[#7a8272]"}
                          />
                          <span
                            className={`flex h-4 w-4 items-center justify-center rounded-md border ${
                              active
                                ? "border-[#131512] bg-[#c5eb52] text-[#131512]"
                                : "border-[rgba(19,21,18,0.22)] bg-white"
                            }`}
                          >
                            {active && <FilledIcon name="check" size={12} />}
                          </span>
                        </div>
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Movie Industries Checklist */}
              {draftPrefs.byMovies && (
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                    Movie Industries
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {MOVIE_INDUSTRIES.map((ind) => {
                      const checked = draftPrefs.movieIndustries.includes(ind.id);
                      const hasPoster = ind.id !== "international";
                      return (
                        <button
                          key={ind.id}
                          type="button"
                          onClick={() => {
                            const next = checked
                              ? draftPrefs.movieIndustries.filter((x) => x !== ind.id)
                              : [...draftPrefs.movieIndustries, ind.id];
                            if (next.length === 0) {
                              showToast("Select at least one movie industry.");
                              return;
                            }
                            setDraftPrefs({
                              ...draftPrefs,
                              movieIndustries: next as MovieIndustryId[],
                            });
                          }}
                          className={`group relative flex h-[92px] items-end justify-between gap-2 overflow-hidden rounded-2xl p-3 text-left transition-all cursor-pointer ${
                            checked
                              ? "ring-[2.5px] ring-[#c5eb52] border-2 border-[#131512] shadow-md"
                              : "border border-[rgba(19,21,18,0.14)] opacity-75 hover:opacity-100"
                          } ${
                            hasPoster
                              ? "bg-[#131512]"
                              : "bg-gradient-to-br from-[#1f2937] via-[#131512] to-[#0f172a]"
                          }`}
                        >
                          {hasPoster && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={`/images/industries/${ind.id}.webp`}
                              alt={ind.label}
                              loading="lazy"
                              className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/35 to-black/15" />

                          <div className="relative z-10 min-w-0">
                            <p className="text-[13px] font-extrabold leading-tight text-white drop-shadow-xs">
                              {ind.label}
                            </p>
                            <p className="text-[10.5px] font-semibold text-white/80 truncate">
                              {ind.sub}
                            </p>
                          </div>
                          <span
                            className={`relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              checked
                                ? "border-[#131512] bg-[#c5eb52] text-[#131512]"
                                : "border-white/50 bg-black/40"
                            }`}
                          >
                            {checked && <FilledIcon name="check" size={13} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Song Languages Checklist */}
              {draftPrefs.bySongs && (
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                    Song Languages
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SONG_LANGUAGES.map((lang) => {
                      const checked = draftPrefs.songLanguages.includes(lang.id);
                      return (
                        <button
                          key={lang.id}
                          type="button"
                          onClick={() => {
                            const next = checked
                              ? draftPrefs.songLanguages.filter((x) => x !== lang.id)
                              : [...draftPrefs.songLanguages, lang.id];
                            if (next.length === 0) {
                              showToast("Select at least one song language.");
                              return;
                            }
                            setDraftPrefs({
                              ...draftPrefs,
                              songLanguages: next as SongLanguageId[],
                            });
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3.5 py-2 text-[12.5px] font-extrabold transition cursor-pointer ${
                            checked
                              ? "border-[#466109] bg-[#c5eb52] text-[#131512]"
                              : "border-[rgba(19,21,18,0.14)] bg-white text-[#555d4e] hover:border-[#131512]/35"
                          }`}
                        >
                          {checked && <FilledIcon name="check" size={14} />}
                          <span>{lang.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-[rgba(19,21,18,0.08)] bg-white px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => {
                  setPrefs(draftPrefs);
                  try {
                    localStorage.setItem("ks_match_prefs_v1", JSON.stringify(draftPrefs));
                  } catch {}
                  setQIdx(0);
                  setBatchAnswers([]);
                  setSelectedOptId(null);
                  setTotChoice(null);
                  setPrefsOpen(false);
                  showToast("Match preferences updated!");
                }}
                className="ks-btn-primary w-full py-3 text-[13.5px]"
              >
                Save &amp; Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
