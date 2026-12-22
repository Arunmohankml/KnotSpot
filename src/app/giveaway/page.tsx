"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface WinnerInfo {
  winner_type: string;
  user_id: number;
  name: string;
  profile_pic: string;
  won_at: string;
}

interface GiveawayStateData {
  is_active: boolean;
  show_timer: boolean;
  timer_duration: number;
  timer_end_time: string | null;
  entry_count: number;
  display_count: number;
  has_entered: boolean;
  my_entry: { instagram_username: string; created_at: string } | null;
  profile_complete: boolean;
  winners: WinnerInfo[];
}

const PRIZES = [
  {
    title: "₹2,000 Amazon Gift Voucher",
    subtitle: "Grand Prize #1 • Instant digital delivery",
    badge: "Grand Prize",
    icon: "card_giftcard",
  },
  {
    title: "Spotify / Apple Music 6-Month Pass",
    subtitle: "Grand Prize #2 • Worth ₹1,000+",
    badge: "Campus Pick",
    icon: "headphones",
  },
];

export default function GiveawayPage() {
  const { pusher, showToast } = useApp();
  const [data, setData] = useState<GiveawayStateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const [entryOpen, setEntryOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [followed, setFollowed] = useState(false);
  const [shared, setShared] = useState(false);
  const [igUsername, setIgUsername] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [revealedWinner, setRevealedWinner] = useState<{
    winner_type: string;
    name: string;
    profile_pic: string;
    rolling: boolean;
  } | null>(null);

  const loadGiveaway = useCallback(async () => {
    try {
      const res = await fetch("/api/giveaway", { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGiveaway();
  }, [loadGiveaway]);

  // Countdown tick
  useEffect(() => {
    if (!data?.show_timer || !data?.timer_end_time) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const ms = new Date(data.timer_end_time!).getTime() - Date.now();
      setSecondsLeft(Math.max(0, Math.floor(ms / 1000)));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [data?.show_timer, data?.timer_end_time]);

  // Pusher live updates
  useEffect(() => {
    if (!pusher) return;
    const ch = pusher.subscribe("giveaway_updates");
    const onTimer = () => void loadGiveaway();
    const onReset = () => {
      setRevealedWinner(null);
      void loadGiveaway();
    };
    const onWinner = (payload: {
      winner_type: string;
      name: string;
      profile_pic: string;
    }) => {
      const poolNames = ["Aarav", "Ananya", "Rohan", "Diya", "Kabir", "Meera", payload.name];
      let tick = 0;
      setRevealedWinner({
        winner_type: payload.winner_type,
        name: poolNames[0],
        profile_pic: payload.profile_pic,
        rolling: true,
      });
      const interval = setInterval(() => {
        tick++;
        if (tick >= 12) {
          clearInterval(interval);
          setRevealedWinner({ ...payload, rolling: false });
          void loadGiveaway();
        } else {
          setRevealedWinner({
            winner_type: payload.winner_type,
            name: poolNames[tick % poolNames.length],
            profile_pic: payload.profile_pic,
            rolling: true,
          });
        }
      }, 140);
    };

    ch.bind("timer_update", onTimer);
    ch.bind("giveaway_reset", onReset);
    ch.bind("winner_announced", onWinner);
    return () => {
      ch.unbind("timer_update", onTimer);
      ch.unbind("giveaway_reset", onReset);
      ch.unbind("winner_announced", onWinner);
      pusher.unsubscribe("giveaway_updates");
    };
  }, [pusher, loadGiveaway]);

  const handleEnter = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIg = igUsername.trim().replace(/^@/, "");
    if (!/^[a-zA-Z0-9._]{1,30}$/.test(cleanIg)) {
      showToast("Enter a valid Instagram username.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/giveaway/enter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instagram_username: cleanIg,
          followed_confirmed: followed,
          shared_confirmed: shared,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.message || "Entered giveaway!");
        setEntryOpen(false);
        void loadGiveaway();
      } else {
        showToast(json.error || "Could not enter giveaway.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[960px] pb-16 pt-0 sm:pt-1">
        {/* Hero Banner (Intentional Obsidian Accent Card on Light Canvas) */}
        <div className="relative overflow-hidden sm:rounded-[24px] bg-[#131512] px-3.5 py-5 text-[#e8f0d6] sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold sm:text-4xl text-white">
                Win Exclusive Campus Drops
              </h1>
              <p className="mt-1.5 max-w-lg text-sm font-medium text-[#b5beaa]">
                Complete your profile, follow @knotspott on Instagram, and lock in your spot before
                the live draw ends.
              </p>
            </div>

            <div className="rounded-2xl border border-[rgba(232,240,214,0.14)] bg-[#2b2e29] px-5 py-4 text-center">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#9dc236]">
                Total Entries
              </p>
              <p className="mt-0.5 text-3xl font-extrabold text-[#c5eb52]">
                {data?.display_count ?? 70}
              </p>
            </div>
          </div>

          {/* Live Countdown */}
          {data?.show_timer && (
            <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#c5eb52]/30 bg-[#2b2e29] px-5 py-3">
              <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#c5eb52]">
                <FilledIcon name="timer" size={18} />
                Live Draw Countdown
              </span>
              <span className="text-2xl font-extrabold tabular-nums text-[#c5eb52]">
                {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
              </span>
            </div>
          )}
        </div>

        {/* Live Slot Reveal Banner */}
        {revealedWinner && (
          <div className="mt-5 flex items-center justify-between rounded-[20px] border-2 border-[#c5eb52] bg-[#e8f0d6] p-4 sm:p-5">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={revealedWinner.profile_pic}
                alt={revealedWinner.name}
                className="h-14 w-14 rounded-full border-2 border-[#131512] object-cover"
              />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#466109]">
                  {revealedWinner.rolling ? "Drawing Winner..." : "Congratulations!"}
                </p>
                <p className="text-xl font-extrabold text-[#131512]">
                  {revealedWinner.name}
                </p>
              </div>
            </div>
            <FilledIcon name="emoji_events" size={34} className="text-[#466109]" />
          </div>
        )}

        {/* Prize Cards */}
        <div className="mt-3 sm:mt-5 grid grid-cols-1 divide-y divide-[rgba(19,21,18,0.08)] sm:divide-y-0 sm:gap-3.5 sm:grid-cols-2 border-y border-x-0 sm:border-0 border-[rgba(19,21,18,0.1)]">
          {PRIZES.map((p) => (
            <div
              key={p.title}
              className="flex items-center gap-4 sm:rounded-[20px] sm:border border-[rgba(19,21,18,0.1)] bg-white px-3.5 py-4 sm:p-5"
            >
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#c5eb52] text-[#131512]">
                <FilledIcon name={p.icon} size={28} />
              </div>
              <div>
                <span className="rounded-full bg-[#eff4e4] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#466109]">
                  {p.badge}
                </span>
                <h3 className="mt-1 text-base font-extrabold text-[#131512]">
                  {p.title}
                </h3>
                <p className="text-xs font-medium text-[#555d4e]">{p.subtitle}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Entry CTA Card */}
        <div className="mt-3 sm:mt-5 border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.1)] bg-white px-3.5 py-4 sm:p-6">
          {loading ? (
            <div className="h-24 animate-pulse rounded-2xl bg-[#eff4e4]" />
          ) : !data?.profile_complete ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-heading text-lg font-extrabold text-[#131512]">
                  Complete your profile to enter
                </h2>
                <p className="text-xs font-medium text-[#555d4e]">
                  We verify your campus profile before unlocking giveaway entries.
                </p>
              </div>
              <Link
                href="/edit-profile"
                className="ks-btn-primary inline-flex items-center gap-1.5 px-5 py-3 text-xs font-extrabold no-underline"
              >
                <FilledIcon name="person" size={17} />
                Complete Profile
              </Link>
            </div>
          ) : data.has_entered ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8f0d6] text-[#466109]">
                  <FilledIcon name="verified" size={26} />
                </div>
                <div>
                  <h2 className="font-heading text-lg font-extrabold text-[#131512]">
                    You&apos;re in the draw!
                  </h2>
                  <p className="text-xs font-semibold text-[#555d4e]">
                    Entered as @{data.my_entry?.instagram_username}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#c5eb52] px-4 py-1.5 text-xs font-extrabold text-[#131512]">
                Entry Confirmed
              </span>
            </div>
          ) : !data.is_active ? (
            <div className="text-center">
              <h2 className="font-heading text-lg font-extrabold text-[#131512]">
                Next Giveaway Opening Soon
              </h2>
              <p className="mt-1 text-xs font-medium text-[#555d4e]">
                Follow @knotspott on Instagram for drop alerts.
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-heading text-lg font-extrabold text-[#131512]">
                  Ready to enter this round?
                </h2>
                <p className="text-xs font-medium text-[#555d4e]">
                  Takes less than 20 seconds — verify your Instagram handle.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setEntryOpen(true);
                }}
                className="ks-btn-primary inline-flex items-center gap-2 px-6 py-3 text-xs font-extrabold"
              >
                <FilledIcon name="celebration" size={18} />
                Enter Giveaway Now
              </button>
            </div>
          )}
        </div>

        {/* Winners Card */}
        {data && data.winners.length > 0 && (
          <section className="mt-3 sm:mt-5 border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.1)] bg-white px-3.5 py-4 sm:p-6">
            <h2 className="mb-4 flex items-center gap-2 font-heading text-lg font-extrabold text-[#131512]">
              <FilledIcon name="emoji_events" size={22} className="text-[#466109]" />
              Previous &amp; Live Winners
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {data.winners.map((w, idx) => (
                <Link
                  key={`${w.user_id}-${idx}`}
                  href={`/profile/${w.user_id}`}
                  className="flex items-center gap-3 rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3.5 transition hover:border-[#131512]/35 no-underline"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={w.profile_pic}
                    alt={w.name}
                    className="h-11 w-11 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                  />
                  <div>
                    <p className="text-sm font-extrabold text-[#131512]">{w.name}</p>
                    <p className="text-[11px] font-bold text-[#466109]">
                      {w.winner_type} •{" "}
                      {new Date(w.won_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Multi-step Entry Sheet */}
      {entryOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setEntryOpen(false)}
        >
          <form
            onSubmit={handleEnter}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6 shadow-2xl sm:rounded-[24px]"
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="rounded-full bg-[#e8f0d6] px-3 py-1 text-xs font-extrabold text-[#131512]">
                Step {step} of 2
              </span>
              <button
                type="button"
                onClick={() => setEntryOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>

            {step === 1 ? (
              <div className="space-y-3">
                <h3 className="font-heading text-lg font-extrabold text-[#131512]">
                  Verify Giveaway Steps
                </h3>
                <a
                  href="https://instagram.com/knotspott"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-2xl border border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] p-3.5 text-xs font-extrabold text-[#131512] hover:border-[#131512]/40 no-underline"
                >
                  <span>Follow @knotspott on Instagram</span>
                  <FilledIcon name="open_in_new" size={17} className="text-[#466109]" />
                </a>

                <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-[rgba(19,21,18,0.12)] p-3 text-xs font-bold text-[#131512]">
                  <input
                    type="checkbox"
                    checked={followed}
                    onChange={(e) => setFollowed(e.target.checked)}
                    className="h-4 w-4 accent-[#131512]"
                  />
                  I followed @knotspott on Instagram
                </label>

                <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-[rgba(19,21,18,0.12)] p-3 text-xs font-bold text-[#131512]">
                  <input
                    type="checkbox"
                    checked={shared}
                    onChange={(e) => setShared(e.target.checked)}
                    className="h-4 w-4 accent-[#131512]"
                  />
                  I shared KnotSpot on my story / with a friend
                </label>

                <button
                  type="button"
                  disabled={!followed || !shared}
                  onClick={() => setStep(2)}
                  className="ks-btn-primary mt-2 w-full py-3 text-xs font-extrabold disabled:opacity-50"
                >
                  Continue
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <h3 className="font-heading text-lg font-extrabold text-[#131512]">
                  Enter Your Instagram Handle
                </h3>
                <p className="text-xs font-medium text-[#555d4e]">
                  We use this to DM you and verify your follow if you win.
                </p>
                <div className="flex items-center rounded-2xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5">
                  <span className="text-sm font-extrabold text-[#555d4e]">@</span>
                  <input
                    value={igUsername}
                    onChange={(e) => setIgUsername(e.target.value)}
                    placeholder="your_instagram_handle"
                    className="h-11 w-full bg-transparent px-2 text-sm font-bold text-[#131512] outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="flex-1 rounded-xl bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="ks-btn-primary flex-1 py-2.5 text-xs font-extrabold disabled:opacity-50"
                  >
                    {submitting ? "Entering..." : "Lock In Entry"}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      )}
    </AppShell>
  );
}
