"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";

interface GiveawayStateControl {
  is_active: boolean;
  show_timer: boolean;
  timer_duration: number;
  timer_end_time: string | null;
  total_entries: number;
}

interface Participant {
  user_id: number;
  name: string;
  email: string;
  instagram_username: string;
  profile_pic: string;
}

export default function MasterGiveawayControlPage() {
  const { showToast, showAlert, showConfirm } = useApp();
  const [state, setState] = useState<GiveawayStateControl | null>(null);
  const [winners, setWinners] = useState<
    Array<{ id: number; winner_type: string; name: string; instagram_username: string; profile_pic: string }>
  >([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [q, setQ] = useState("");
  const [duration, setDuration] = useState("30");
  const [winnerEmail, setWinnerEmail] = useState("");
  const [isFullAdmin, setIsFullAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [resMain, resPart] = await Promise.all([
        fetch("/api/master/giveaway", { cache: "no-store" }),
        fetch(`/api/master/giveaway?participants=1&q=${encodeURIComponent(q)}`, {
          cache: "no-store",
        }),
      ]);
      const main = await resMain.json();
      const part = await resPart.json();
      if (main.success) {
        setState(main.state);
        setWinners(main.winners || []);
        setIsFullAdmin(Boolean(main.is_full_admin));
        if (main.state?.timer_duration) setDuration(String(main.state.timer_duration));
      }
      if (part.success) {
        setParticipants(part.participants || []);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const postAction = async (payload: Record<string, unknown>, confirmMsg?: string) => {
    if (confirmMsg) {
      const ok = await showConfirm(confirmMsg, "Giveaway Control", "Proceed");
      if (!ok) return;
    }
    const res = await fetch("/api/master/giveaway", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Giveaway updated.");
      void loadData(true);
    } else {
      showAlert(data.error || "Action failed.");
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1200px] pb-16 pt-0 sm:pt-1">
        <h1 className="mb-3 px-2.5 sm:px-0 font-heading text-2xl font-extrabold text-[#131512]">
          Giveaway Live Studio
        </h1>
        <MasterNav />

        {loading && !state ? (
          <MasterLoadingSkeleton label="Loading giveaway studio..." variant="cards" />
        ) : state && (
          <div className="mb-4 grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-3">
            <div className="border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3 py-4 sm:p-5">
              <h2 className="font-heading text-base font-extrabold text-[#131512]">Round Controls</h2>
              <p className="mt-1 text-xs text-[#555d4e]">
                Total Entries: <strong>{state.total_entries}</strong>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => postAction({ action: "toggle_active" })}
                  className={`rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer ${
                    state.is_active
                      ? "bg-[#c5eb52] text-[#131512]"
                      : "bg-[#131512] text-[#e8f0d6]"
                  }`}
                >
                  {state.is_active ? "Giveaway LIVE" : "Enable Giveaway"}
                </button>
                {isFullAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      postAction(
                        { action: "clear_all" },
                        "Clear all giveaway entries and winners?"
                      )
                    }
                    className="rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </div>

            <div className="border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3 py-4 sm:p-5">
              <h2 className="font-heading text-base font-extrabold text-[#131512]">Live Countdown Timer</h2>
              <div className="mt-3 flex gap-2">
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="h-10 w-24 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm font-bold text-[#131512]"
                />
                <button
                  type="button"
                  onClick={() =>
                    postAction({ action: "set_timer", show_timer: true, duration: Number(duration) })
                  }
                  className="ks-btn-primary px-4 text-xs font-extrabold"
                >
                  Start Timer
                </button>
                <button
                  type="button"
                  onClick={() => postAction({ action: "set_timer", show_timer: false })}
                  className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-xs font-extrabold text-[#131512] cursor-pointer"
                >
                  Hide
                </button>
              </div>
            </div>

            <div className="border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3 py-4 sm:p-5">
              <h2 className="font-heading text-base font-extrabold text-[#131512]">Pick &amp; Broadcast Winner</h2>
              <input
                value={winnerEmail}
                onChange={(e) => setWinnerEmail(e.target.value)}
                placeholder="Optional specific email (blank = random)"
                className="mt-2 h-9 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-xs text-[#131512]"
              />
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    postAction({
                      action: "select_winner",
                      winner_type: "first",
                      winner_email: winnerEmail,
                      is_live: true,
                    })
                  }
                  className="flex-1 rounded-xl bg-[#c5eb52] py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
                >
                  Draw 1st Winner
                </button>
                <button
                  type="button"
                  onClick={() =>
                    postAction({
                      action: "select_winner",
                      winner_type: "second",
                      winner_email: winnerEmail,
                      is_live: true,
                    })
                  }
                  className="flex-1 rounded-xl bg-[#131512] py-2 text-xs font-extrabold text-[#c5eb52] cursor-pointer"
                >
                  Draw 2nd Winner
                </button>
              </div>
            </div>
          </div>
        )}

        {winners.length > 0 && (
          <div className="mb-4 border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3 py-4 sm:p-5">
            <h2 className="mb-3 font-heading text-base font-extrabold text-[#131512]">Current Winners</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {winners.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-2xl bg-[#f7f9f2] p-3"
                >
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={w.profile_pic}
                      alt={w.name}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                    <div>
                      <p className="text-sm font-extrabold text-[#131512]">
                        {w.name} ({w.winner_type})
                      </p>
                      <p className="text-xs text-[#555d4e]">@{w.instagram_username}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      postAction({ action: "reset_winner", winner_type: w.winner_type })
                    }
                    className="rounded-xl bg-[#fef2f2] px-3 py-1.5 text-xs font-extrabold text-[#dc2626] cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-base font-extrabold text-[#131512]">Participants</h2>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search @ig, name, email..."
              className="h-9 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-xs text-[#131512]"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
            {participants.map((p) => (
              <div
                key={p.user_id}
                className="flex items-center gap-3 rounded-xl bg-[#f7f9f2] p-2.5 text-xs"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.profile_pic}
                  alt={p.name}
                  className="h-9 w-9 rounded-full object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate font-extrabold text-[#131512]">{p.name}</p>
                  <p className="truncate text-[11px] font-bold text-[#466109]">
                    @{p.instagram_username}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
