"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";
import { getCached, setCached } from "@/lib/swr-cache";

interface RequestItem {
  req_id: number;
  user_id: number;
  name: string;
  profile_pic: string;
  campus_display: string;
  is_face_verified: boolean;
}

interface MatchItem {
  user_id: number;
  name: string;
  profile_pic: string;
  campus_display: string;
  is_face_verified: boolean;
  streak: number;
}

export default function ConnectionsPage() {
  const { showToast, showAlert } = useApp();
  const [tab, setTab] = useState<"requests" | "matches">("requests");
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [exitingReqIds, setExitingReqIds] = useState<Record<number, boolean>>({});

  const loadConnections = async (silent = false) => {
    const cached = getCached<{ requests: RequestItem[]; matches: MatchItem[] }>(
      "connections_v1",
      10 * 60 * 1000
    );
    if (cached && !silent) {
      setRequests(cached.requests || []);
      setMatches(cached.matches || []);
      setLoading(false);
    } else if (!silent) {
      setLoading(true);
    }
    try {
      const res = await fetch("/api/connections");
      const data = await res.json();
      if (data.success) {
        const reqs = data.requests || [];
        const mts = data.matches || [];
        setRequests(reqs);
        setMatches(mts);
        setCached("connections_v1", { requests: reqs, matches: mts });
        if (!silent && !cached && reqs.length === 0 && mts.length > 0) {
          setTab("matches");
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConnections();
  }, []);

  const handleDecision = async (reqId: number, action: "accept" | "reject") => {
    const res = await fetch(`/api/match/${action}/${reqId}`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      showToast(action === "accept" ? "Connection accepted!" : "Request declined.");
      setExitingReqIds((prev) => ({ ...prev, [reqId]: true }));
      setTimeout(() => {
        setRequests((prev) => prev.filter((r) => r.req_id !== reqId));
        if (action === "accept") {
          void loadConnections(true);
        }
      }, 260);
    } else {
      showAlert(data.error || "Could not process request.");
    }
  };

  return (
    <AppShell requireAuth>
      <div className="max-w-[920px] mx-auto space-y-3 sm:space-y-4">
        <MobilePageHeader title="Connections" showBack />

        <header className="hidden lg:flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/match"
              className="w-10 h-10 rounded-full bg-white border border-[rgba(19,21,18,0.12)] flex items-center justify-center text-[#131512] no-underline hover:bg-[#eff4e4]"
            >
              <FilledIcon name="arrow_back" size={20} />
            </Link>
            <h1 className="text-[22px] font-extrabold text-[#131512] tracking-tight">
              Connections
            </h1>
          </div>
        </header>

        {/* Segmented Pill Tabs */}
        <div className="px-2.5 sm:px-0">
          <div className="p-1 rounded-full bg-[#eff4e4] border border-[rgba(19,21,18,0.1)] flex gap-1 max-w-[420px]">
          <button
            type="button"
            onClick={() => setTab("requests")}
            className={`flex-1 py-2 px-4 rounded-full text-[13.5px] font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              tab === "requests"
                ? "bg-[#c5eb52] text-[#131512]"
                : "text-[#555d4e] hover:text-[#131512]"
            }`}
          >
            <FilledIcon name="notifications" size={17} />
            <span>Requests</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                tab === "requests"
                  ? "bg-[#131512] text-[#c5eb52]"
                  : "bg-white text-[#131512]"
              }`}
            >
              {requests.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("matches")}
            className={`flex-1 py-2 px-4 rounded-full text-[13.5px] font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              tab === "matches"
                ? "bg-[#c5eb52] text-[#131512]"
                : "text-[#555d4e] hover:text-[#131512]"
            }`}
          >
            <FilledIcon name="favorite" size={17} />
            <span>Matches</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                tab === "matches"
                  ? "bg-[#131512] text-[#c5eb52]"
                  : "bg-white text-[#131512]"
              }`}
            >
              {matches.length}
            </span>
          </button>
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] md:border-0 md:bg-transparent md:divide-y-0 md:grid md:grid-cols-2 md:gap-3.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="p-4 flex items-center gap-3 md:ks-card md:rounded-[18px] md:border md:border-[rgba(19,21,18,0.09)] bg-white"
              >
                <div className="w-12 h-12 rounded-full ks-shimmer shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-3.5 w-32 rounded-full ks-shimmer" />
                  <div className="h-2.5 w-24 rounded-full ks-shimmer" />
                </div>
                <div className="h-8 w-20 rounded-full ks-shimmer shrink-0" />
              </div>
            ))}
          </div>
        ) : tab === "requests" ? (
          requests.length === 0 ? (
            <div className="ks-card p-10 text-center space-y-2">
              <FilledIcon name="mark_email_read" size={38} className="text-[#555d4e] mx-auto" />
              <h3 className="text-[17px] font-extrabold text-[#131512]">
                No pending requests
              </h3>
              <p className="text-[13px] text-[#555d4e]">
                New connection requests will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[rgba(19,21,18,0.08)] bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] md:border-0 md:bg-transparent md:divide-y-0 md:grid md:grid-cols-2 md:gap-3.5">
              {requests.map((r) => (
                <div
                  key={r.req_id}
                  className={`ks-item-transition px-3.5 py-3 md:ks-card md:p-4 flex items-center justify-between gap-3 ${
                    exitingReqIds[r.req_id] ? "ks-row-exiting" : ""
                  }`}
                >
                  <Link
                    href={`/profile/${r.user_id}`}
                    className="flex items-center gap-3 min-w-0 no-underline"
                  >
                    <img
                      src={r.profile_pic}
                      alt={r.name}
                      className="w-12 h-12 rounded-full object-cover shrink-0 border border-[rgba(19,21,18,0.1)]"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-[15px] font-extrabold text-[#131512] truncate">
                          {r.name}
                        </span>
                        {r.is_face_verified && (
                          <FilledIcon
                            name="verified"
                            size={16}
                            className="text-[#131512] shrink-0"
                          />
                        )}
                      </div>
                      <div className="text-[12px] font-bold text-[#131512]">
                        Wants to connect
                      </div>
                      <div className="text-[11px] font-semibold text-[#555d4e] truncate">
                        {r.campus_display}
                      </div>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDecision(r.req_id, "accept")}
                      className="w-10 h-10 rounded-full bg-[#c5eb52] text-[#131512] flex items-center justify-center cursor-pointer hover:bg-[#b8e33b]"
                      title="Accept"
                    >
                      <FilledIcon name="check" size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision(r.req_id, "reject")}
                      className="w-10 h-10 rounded-full bg-[#fdecec] text-[#d9383a] flex items-center justify-center cursor-pointer hover:bg-[#fad5d5]"
                      title="Decline"
                    >
                      <FilledIcon name="close" size={20} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : matches.length === 0 ? (
          <div className="ks-card p-10 text-center space-y-3">
            <FilledIcon name="group_add" size={38} className="text-[#131512] mx-auto" />
            <h3 className="text-[17px] font-extrabold text-[#131512]">
              No matches yet
            </h3>
            <Link
              href="/match"
              className="ks-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-[13px] no-underline"
            >
              Find Matches
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] md:border-0 md:bg-transparent md:divide-y-0 md:grid md:grid-cols-2 md:gap-3.5">
            {matches.map((m) => (
              <div
                key={m.user_id}
                className="px-3.5 py-3 md:ks-card md:p-4 flex items-center justify-between gap-3"
              >
                <Link
                  href={`/profile/${m.user_id}`}
                  className="flex items-center gap-3 min-w-0 no-underline"
                >
                  <img
                    src={m.profile_pic}
                    alt={m.name}
                    className="w-12 h-12 rounded-full object-cover shrink-0 border border-[rgba(19,21,18,0.1)]"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-[15px] font-extrabold text-[#131512] truncate">
                        {m.name}
                      </span>
                      {m.is_face_verified && (
                        <FilledIcon
                          name="verified"
                          size={16}
                          className="text-[#131512] shrink-0"
                        />
                      )}
                    </div>
                    <div className="text-[12px] font-semibold text-[#555d4e] truncate">
                      {m.campus_display}
                    </div>
                    {m.streak > 0 && (
                      <span className="inline-flex items-center gap-0.5 mt-0.5 px-2 py-0.5 rounded-full bg-[#e8f0d6] text-[#131512] text-[11px] font-extrabold">
                        <FilledIcon name="bolt" size={12} className="text-[#131512]" />
                        {m.streak} Day
                      </span>
                    )}
                  </div>
                </Link>

                <Link
                  href={`/chat/${m.user_id}?from=connections`}
                  className="ks-btn-primary px-4 py-2 text-[13px] inline-flex items-center gap-1.5 no-underline shrink-0"
                >
                  <FilledIcon name="chat_bubble" size={16} />
                  <span>Chat</span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
