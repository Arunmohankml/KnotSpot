"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";
import { getCached, setCached } from "@/lib/swr-cache";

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

  const loadFeed = useCallback(async () => {
    const cached = getCached<MatchPayload>("match_feed_v1", 3 * 60 * 1000);
    if (cached && !cached.needs_basic_profile && !cached.redirect_to_check_match) {
      setData(cached);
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
      setQIdx(0);
      setBatchAnswers([]);
      setSelectedOptId(null);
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

  const handleOptionSelect = async (questionId: number, optionId: number) => {
    if (selectedOptId !== null || savingQuiz || !data?.quiz_questions) return;
    setSelectedOptId(optionId);
    const nextBatch = [...batchAnswers, { question_id: questionId, option_id: optionId }];

    setTimeout(async () => {
      const isLast = qIdx + 1 >= (data.quiz_questions?.length || 0);
      if (isLast) {
        setSavingQuiz(true);
        try {
          const res = await fetch("/api/quiz/save", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ answers: nextBatch }),
          });
          const saved = await res.json();
          if (saved.success) {
            await loadFeed();
          }
        } finally {
          setSavingQuiz(false);
        }
      } else {
        setBatchAnswers(nextBatch);
        setQIdx((prev) => prev + 1);
        setSelectedOptId(null);
      }
    }, 550);
  };

  const questions = data?.quiz_questions || [];
  const currentQ = questions[qIdx];
  const roundSize = data?.round_size || questions.length || 10;
  const pct =
    questions.length > 0 ? Math.round((qIdx / questions.length) * 100) : 0;

  return (
    <AppShell requireAuth>
      <div className="max-w-[780px] mx-auto h-[calc(100dvh-76px)] overflow-hidden pt-1 space-y-3 lg:h-auto lg:overflow-visible lg:pb-12 lg:space-y-5">
        {/* Header */}
        <header className="flex items-center justify-between gap-2 px-3 py-1 sm:px-0">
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

          <Link
            href="/connections"
            className="relative shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[rgba(19,21,18,0.12)] text-[12.5px] sm:text-[13px] font-extrabold text-[#131512] no-underline hover:bg-[#e8f0d6]"
          >
            <FilledIcon name="group" size={18} className="text-[#466109]" />
            <span>Connections</span>
            {(data?.pending_count || 0) > 0 && (
              <span className="px-1.5 py-0.5 min-w-[20px] text-center rounded-full bg-[#c5eb52] text-[#131512] text-[11px] font-extrabold">
                {data?.pending_count}
              </span>
            )}
          </Link>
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
                <FilledIcon name="check_circle" size={20} className="text-[#466109]" />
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
            {/* Active Quiz Card */}
            {currentQ ? (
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
                    <div className="text-[10.5px] sm:text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#466109]">
                      Personality Quiz
                    </div>
                    <div className="text-[12.5px] sm:text-[14px] font-bold text-[#131512] truncate">
                      Answer to unlock your best campus match
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex justify-between text-[12px] font-bold text-[#555d4e] mb-1.5">
                    <span>
                      {qIdx} / {questions.length} answered (Round: {roundSize})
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

                <div>
                  <h2 className="text-[19px] font-extrabold text-[#131512] leading-snug mb-3.5">
                    {currentQ.text}
                  </h2>

                  <div className="space-y-2.5">
                    {currentQ.options.map((opt) => {
                      const isPicked = selectedOptId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={selectedOptId !== null}
                          onClick={() => handleOptionSelect(currentQ.id, opt.id)}
                          className={`w-full text-left px-4 py-3.5 rounded-[14px] border text-[14px] font-bold transition-all duration-150 cursor-pointer flex items-center justify-between active:scale-[0.98] ${
                            isPicked
                              ? "bg-[#c5eb52] text-[#131512] border-[#131512]"
                              : "bg-[#f7f9f2] text-[#131512] border-[rgba(19,21,18,0.12)] hover:border-[#131512] hover:bg-[#eff4e4]"
                          }`}
                        >
                          <span>{opt.text}</span>
                          {isPicked && <FilledIcon name="check_circle" size={18} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-[rgba(19,21,18,0.08)] flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[#555d4e]">
                    Total answered: {data?.answered_count || 0}
                  </span>
                </div>
              </div>
            ) : (
              <div className="ks-card p-8 text-center space-y-3">
                <FilledIcon
                  name="auto_awesome"
                  size={34}
                  className="text-[#466109] mx-auto"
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
                        <FilledIcon name="auto_awesome" size={16} className="text-[#466109]" />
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
                        className="hidden sm:inline-flex items-center gap-1 text-[12px] font-extrabold text-[#466109] hover:underline cursor-pointer"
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
                                        className="shrink-0 text-[#466109]"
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
                                      ? "bg-[#e8f0d6] text-[#466109] cursor-default"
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
    </AppShell>
  );
}
