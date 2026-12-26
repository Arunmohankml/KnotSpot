"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";

interface DashboardData {
  is_full_admin: boolean;
  stats: {
    total_users: number;
    pending_faces: number;
    user_reports: number;
    flagged_confessions: number;
    pending_events: number;
    pending_qotd_suggestions: number;
  };
  manual_reviews: Array<{
    user_id: number;
    name: string;
    email: string;
    gender: string;
    campus_display: string;
    profile_pic: string;
    verification_image: string | null;
  }>;
  user_reports: Array<{
    id: number;
    reporter_id: number;
    reporter_name: string;
    reported_user_id: number;
    reported_name: string;
    reported_email: string;
    reasons: string[];
    other_reason: string;
    created_at: string;
  }>;
  flagged_confessions: Array<{
    id: number;
    content: string;
    image: string | null;
    campus_display: string;
    moderation_status: string;
    moderation_reason: string;
    poster_fingerprint: string | null;
    report_count: number;
    report_reasons: string[];
    author?: {
      user_id: number;
      name: string;
      profile_pic: string;
    } | null;
  }>;
  users: Array<{
    id: number;
    email: string;
    name: string;
    campus_display: string;
    profile_pic: string;
    is_face_verified: boolean;
    is_banned: boolean;
    is_discoverable: boolean;
  }>;
  banned_identifiers: Array<{
    id: number;
    fingerprint: string;
    reason: string;
    is_shadow_ban: boolean;
  }>;
  qotd: {
    questions: Array<{
      id: number;
      question_text: string;
      date: string;
      is_active: boolean;
      options: Array<{ id: number; text: string; votes: number }>;
    }>;
    suggestions: Array<{
      id: number;
      question_text: string;
      options: string[];
      status: string;
      suggested_by_name: string;
    }>;
  } | null;
}

export default function MasterDashboardPage() {
  const { showToast, showAlert, showConfirm } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"overview" | "moderation" | "qotd" | "users" | "system">(
    "overview"
  );
  const [userSearch, setUserSearch] = useState("");
  const [qotdText, setQotdText] = useState("");
  const [qotdOpts, setQotdOpts] = useState(["Yes", "No", "Maybe"]);
  const [banFp, setBanFp] = useState("");
  const [banReason, setBanReason] = useState("");
  const [auditingAi, setAuditingAi] = useState(false);
  const [selectedConfessions, setSelectedConfessions] = useState<number[]>([]);
  const [exitingKeys, setExitingKeys] = useState<Record<string, boolean>>({});

  const loadDash = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/master/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (json.success) setData(json);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDash();
  }, [loadDash]);

  const animateRemoveKeys = (keys: string[], applyRemoval: () => void) => {
    setExitingKeys((prev) => {
      const next = { ...prev };
      keys.forEach((k) => {
        next[k] = true;
      });
      return next;
    });
    setTimeout(() => {
      applyRemoval();
      setExitingKeys((prev) => {
        const next = { ...prev };
        keys.forEach((k) => {
          delete next[k];
        });
        return next;
      });
    }, 260);
  };

  const runAction = async (payload: Record<string, unknown>, confirmMsg?: string) => {
    if (confirmMsg) {
      const ok = await showConfirm(confirmMsg, "Confirm Action", "Proceed");
      if (!ok) return;
    }
    const res = await fetch("/api/master/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (json.success) {
      showToast(json.message || "Action completed.");
      const act = String(payload.action || "");
      if (act === "approve_face" || act === "reject_face") {
        const uid = Number(payload.user_id);
        animateRemoveKeys([`face-${uid}`], () => {
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  manual_reviews: prev.manual_reviews.filter((r) => r.user_id !== uid),
                  stats: {
                    ...prev.stats,
                    pending_faces: Math.max(0, prev.stats.pending_faces - 1),
                  },
                }
              : prev
          );
        });
      } else if (
        act === "approve_confession" ||
        act === "dismiss_confession" ||
        act === "delete_confession"
      ) {
        const cid = Number(payload.confession_id);
        setSelectedConfessions((prev) => prev.filter((id) => id !== cid));
        animateRemoveKeys([`conf-${cid}`], () => {
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  flagged_confessions: prev.flagged_confessions.filter((c) => c.id !== cid),
                  stats: {
                    ...prev.stats,
                    flagged_confessions: Math.max(0, prev.stats.flagged_confessions - 1),
                  },
                }
              : prev
          );
        });
      } else if (act === "bulk_approve_confessions" || act === "bulk_delete_confessions") {
        const cids = Array.isArray(payload.confession_ids)
          ? (payload.confession_ids as number[])
          : [];
        const idSet = new Set(cids);
        setSelectedConfessions([]);
        animateRemoveKeys(
          cids.map((id) => `conf-${id}`),
          () => {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    flagged_confessions: prev.flagged_confessions.filter((c) => !idSet.has(c.id)),
                    stats: {
                      ...prev.stats,
                      flagged_confessions: Math.max(
                        0,
                        prev.stats.flagged_confessions - cids.length
                      ),
                    },
                  }
                : prev
            );
          }
        );
      } else if (act === "delete_user_report") {
        const rid = Number(payload.report_id);
        animateRemoveKeys([`rep-${rid}`], () => {
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  user_reports: prev.user_reports.filter((r) => r.id !== rid),
                  stats: {
                    ...prev.stats,
                    user_reports: Math.max(0, prev.stats.user_reports - 1),
                  },
                }
              : prev
          );
        });
      } else if (act === "ban_user" || act === "unban_user") {
        const uid = Number(payload.user_id);
        const banned = act === "ban_user";
        setData((prev) =>
          prev
            ? {
                ...prev,
                users: prev.users.map((u) =>
                  u.id === uid ? { ...u, is_banned: banned } : u
                ),
              }
            : prev
        );
      } else if (act === "qotd_toggle_active") {
        const qid = Number(payload.question_id);
        setData((prev) =>
          prev && prev.qotd
            ? {
                ...prev,
                qotd: {
                  ...prev.qotd,
                  questions: prev.qotd.questions.map((q) =>
                    q.id === qid ? { ...q, is_active: !q.is_active } : q
                  ),
                },
              }
            : prev
        );
      } else if (act === "qotd_approve_suggestion" || act === "qotd_reject_suggestion") {
        const sid = Number(payload.suggestion_id);
        const nextSt = act === "qotd_approve_suggestion" ? "approved" : "rejected";
        setData((prev) =>
          prev && prev.qotd
            ? {
                ...prev,
                qotd: {
                  ...prev.qotd,
                  suggestions: prev.qotd.suggestions.map((s) =>
                    s.id === sid ? { ...s, status: nextSt } : s
                  ),
                },
                stats: {
                  ...prev.stats,
                  pending_qotd_suggestions: Math.max(0, prev.stats.pending_qotd_suggestions - 1),
                },
              }
            : prev
        );
        if (act === "qotd_approve_suggestion") {
          void loadDash(true);
        }
      } else {
        void loadDash(true);
      }
    } else {
      showAlert(json.error || "Action failed.");
    }
  };

  const runAiAudit = async () => {
    const ok = await showConfirm(
      "Scan all currently approved confessions using the Confession AI classifier? Any non-confessions (friend/date solicitations, roll calls, Q&A) will move into this queue for your review.",
      "Run AI Confession Audit",
      "Run Audit"
    );
    if (!ok) return;
    setAuditingAi(true);
    try {
      const res = await fetch("/api/master/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ai_audit_confessions" }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.message || "AI Audit completed.");
        void loadDash(true);
      } else {
        showAlert(json.error || "Audit failed.");
      }
    } finally {
      setAuditingAi(false);
    }
  };

  const filteredUsers = (data?.users || []).filter((u) => {
    if (!userSearch.trim()) return true;
    const s = userSearch.trim().toLowerCase();
    return (
      u.name.toLowerCase().includes(s) ||
      u.email.toLowerCase().includes(s) ||
      u.campus_display.toLowerCase().includes(s)
    );
  });

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1260px] pb-16 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#131512] sm:text-3xl">
              Master Control Panel
            </h1>
            <p className="text-xs font-medium text-[#555d4e]">
              Moderation queues, Confession AI audit, verification reviews &amp; safety enforcement.
            </p>
          </div>
        </div>

        <MasterNav />

        {loading || !data ? (
          <MasterLoadingSkeleton label="Loading admin dashboard..." variant="dashboard" />
        ) : (
          <>
            {/* Dashboard Sub-tabs */}
            <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap gap-2">
              {(
                [
                  { id: "overview", label: "Overview" },
                  {
                    id: "moderation",
                    label: `Moderation (${
                      data.stats.pending_faces +
                      data.stats.flagged_confessions +
                      data.stats.user_reports
                    })`,
                  },
                  ...(data.is_full_admin
                    ? ([
                        { id: "qotd", label: "QOTD Manager" },
                        { id: "users", label: `Users (${data.users.length})` },
                        { id: "system", label: "Banned Devices" },
                      ] as const)
                    : []),
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-full px-4 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
                    tab === t.id
                      ? "bg-[#c5eb52] text-[#131512]"
                      : "border border-[rgba(19,21,18,0.14)] bg-white text-[#131512] hover:bg-[#eff4e4]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "overview" && (
              <div className="px-2.5 sm:px-0 grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: "Total Users", val: data.stats.total_users, icon: "group" },
                  { label: "Face Reviews", val: data.stats.pending_faces, icon: "face" },
                  { label: "User Reports", val: data.stats.user_reports, icon: "flag" },
                  {
                    label: "Held Confessions",
                    val: data.stats.flagged_confessions,
                    icon: "theater_comedy",
                  },
                  { label: "Pending Events", val: data.stats.pending_events, icon: "celebration" },
                  {
                    label: "QOTD Suggestions",
                    val: data.stats.pending_qotd_suggestions,
                    icon: "quiz",
                  },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-white p-4"
                  >
                    <FilledIcon name={c.icon} size={22} className="text-[#131512]" />
                    <p className="mt-2 text-2xl font-extrabold text-[#131512]">
                      {c.val}
                    </p>
                    <p className="text-[11px] font-bold text-[#555d4e]">{c.label}</p>
                  </div>
                ))}
              </div>
            )}

            {tab === "moderation" && (
              <div className="space-y-5">
                {/* Face Manual Review */}
                <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
                  <h2 className="mb-3 text-base font-extrabold text-[#131512]">
                    Pending Face Verifications ({data.manual_reviews.length})
                  </h2>
                  {data.manual_reviews.length === 0 ? (
                    <p className="text-xs text-[#555d4e]">Queue is clear.</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {data.manual_reviews.map((r) => (
                        <div
                          key={r.user_id}
                          className={`ks-item-transition rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3.5 ${
                            exitingKeys[`face-${r.user_id}`] ? "ks-item-exiting" : ""
                          }`}
                        >
                          <div className="mb-2 flex items-center gap-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={r.profile_pic}
                              alt={r.name}
                              className="h-9 w-9 rounded-full object-cover"
                            />
                            <div className="min-w-0">
                              <Link
                                href={`/master/user/${r.user_id}`}
                                className="block truncate text-xs font-extrabold text-[#131512] hover:text-[#131512] no-underline"
                              >
                                {r.name}
                              </Link>
                              <p className="truncate text-[11px] text-[#555d4e]">
                                {r.campus_display}
                              </p>
                            </div>
                          </div>
                          {r.verification_image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={r.verification_image}
                              alt="Selfie"
                              className="mb-3 h-44 w-full rounded-xl object-cover"
                            />
                          )}
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => runAction({ action: "approve_face", user_id: r.user_id })}
                              className="flex-1 rounded-full bg-[#c5eb52] py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => runAction({ action: "reject_face", user_id: r.user_id })}
                              className="flex-1 rounded-full bg-[#dc2626] py-2 text-xs font-extrabold text-white cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Flagged / Held Confessions + AI Audit */}
                <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-[#131512]">
                        Confessions Review Queue ({data.flagged_confessions.length})
                      </h2>
                      <p className="text-[11px] font-semibold text-[#555d4e]">
                        Solicitations, roll-calls, Q&amp;A and flagged posts held automatically by AI.
                      </p>
                    </div>
                    {data.is_full_admin && (
                      <button
                        type="button"
                        disabled={auditingAi}
                        onClick={runAiAudit}
                        className="ks-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold"
                      >
                        <FilledIcon name="psychology" size={17} />
                        {auditingAi ? "Auditing Feed..." : "Run AI Confession Audit"}
                      </button>
                    )}
                  </div>
                  {data.flagged_confessions.length === 0 ? (
                    <p className="text-xs text-[#555d4e]">No confessions waiting for review.</p>
                  ) : (
                    <>
                    {/* Multi-Select Bulk Action Bar */}
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] px-3.5 py-2.5">
                      <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#131512] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={
                            data.flagged_confessions.length > 0 &&
                            selectedConfessions.length === data.flagged_confessions.length
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedConfessions(data.flagged_confessions.map((c) => c.id));
                            } else {
                              setSelectedConfessions([]);
                            }
                          }}
                          className="h-4 w-4 accent-[#131512]"
                        />
                        Select All ({selectedConfessions.length}/{data.flagged_confessions.length})
                      </label>

                      {selectedConfessions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await runAction({
                                action: "bulk_approve_confessions",
                                confession_ids: selectedConfessions,
                              });
                              setSelectedConfessions([]);
                            }}
                            className="rounded-full bg-[#c5eb52] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer"
                          >
                            Approve ({selectedConfessions.length})
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await runAction(
                                {
                                  action: "bulk_delete_confessions",
                                  confession_ids: selectedConfessions,
                                },
                                `Permanently delete ${selectedConfessions.length} selected confessions?`
                              );
                              setSelectedConfessions([]);
                            }}
                            className="rounded-full bg-[#dc2626] px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                          >
                            Delete Selected ({selectedConfessions.length})
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="divide-y divide-[rgba(19,21,18,0.08)] sm:divide-y-0 sm:space-y-3">
                      {data.flagged_confessions.map((c) => {
                        const isSelected = selectedConfessions.includes(c.id);
                        return (
                        <div
                          key={c.id}
                          className={`ks-item-transition py-3.5 sm:p-4 sm:rounded-2xl sm:border transition-colors ${
                            isSelected
                              ? "sm:border-[#131512] bg-[#eff4e4]/60 sm:bg-[#eff4e4]"
                              : "sm:border-[rgba(19,21,18,0.1)] sm:bg-[#f7f9f2]"
                          } ${exitingKeys[`conf-${c.id}`] ? "ks-row-exiting" : ""}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="inline-flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={(e) => {
                                    setSelectedConfessions((prev) =>
                                      e.target.checked
                                        ? [...prev, c.id]
                                        : prev.filter((id) => id !== c.id)
                                    );
                                  }}
                                  className="h-4 w-4 accent-[#131512]"
                                />
                                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#e8f0d6] px-2.5 py-0.5 text-[#131512]">
                                  #{c.id} · {c.moderation_status} · {c.moderation_reason || "flagged"}
                                </span>
                              </label>
                              {c.author && (
                                <Link
                                  href={`/master/user/${c.author.user_id}`}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.12)] bg-white py-0.5 pl-1 pr-2.5 text-[11px] font-extrabold text-[#131512] hover:bg-[#c5eb52] no-underline"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={c.author.profile_pic}
                                    alt={c.author.name}
                                    className="h-5 w-5 rounded-full object-cover"
                                  />
                                  <span className="max-w-[140px] truncate">{c.author.name}</span>
                                </Link>
                              )}
                            </div>
                            <span className="text-[#555d4e]">Reports: {c.report_count}</span>
                          </div>
                          <p className="mt-2.5 whitespace-pre-wrap text-sm font-medium text-[#131512]">
                            {c.content}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                runAction({ action: "approve_confession", confession_id: c.id })
                              }
                              className="rounded-full bg-[#c5eb52] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runAction({ action: "dismiss_confession", confession_id: c.id })
                              }
                              className="rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer"
                            >
                              Dismiss Flags
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runAction(
                                  { action: "delete_confession", confession_id: c.id },
                                  "Delete confession?"
                                )
                              }
                              className="rounded-full bg-[#dc2626] px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                    </>
                  )}
                </section>

                {/* User Reports */}
                <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
                  <h2 className="mb-3 text-base font-extrabold text-[#131512]">
                    User Reports ({data.user_reports.length})
                  </h2>
                  {data.user_reports.length === 0 ? (
                    <p className="text-xs text-[#555d4e]">No open user reports.</p>
                  ) : (
                    <div className="divide-y divide-[rgba(19,21,18,0.08)] sm:divide-y-0 sm:space-y-3">
                      {data.user_reports.map((rep) => (
                        <div
                          key={rep.id}
                          className={`ks-item-transition flex flex-wrap items-center justify-between gap-3 py-3 sm:rounded-2xl sm:border sm:border-[rgba(19,21,18,0.1)] sm:bg-[#f7f9f2] sm:p-4 ${
                            exitingKeys[`rep-${rep.id}`] ? "ks-row-exiting" : ""
                          }`}
                        >
                          <div>
                            <p className="text-sm font-extrabold text-[#131512]">
                              <Link
                                href={`/master/user/${rep.reported_user_id}`}
                                className="text-[#131512] hover:underline no-underline"
                              >
                                {rep.reported_name}
                              </Link>{" "}
                              reported by {rep.reporter_name}
                            </p>
                            <p className="text-xs font-medium text-[#555d4e]">
                              Reasons: {rep.reasons.join(", ")}
                              {rep.other_reason ? ` — ${rep.other_reason}` : ""}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                runAction({ action: "delete_user_report", report_id: rep.id })
                              }
                              className="rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-3 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer"
                            >
                              Dismiss
                            </button>
                            {data.is_full_admin && (
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(
                                    { action: "ban_user", user_id: rep.reported_user_id },
                                    `Ban ${rep.reported_name}?`
                                  )
                                }
                                className="rounded-full bg-[#dc2626] px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                              >
                                Ban User
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {tab === "qotd" && data.qotd && (
              <div className="space-y-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAction({
                      action: "qotd_post_question",
                      question_text: qotdText,
                      options: qotdOpts.filter(Boolean),
                    });
                    setQotdText("");
                  }}
                  className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5"
                >
                  <h2 className="mb-3 text-base font-extrabold text-[#131512]">
                    Publish Today&apos;s QOTD
                  </h2>
                  <input
                    required
                    value={qotdText}
                    onChange={(e) => setQotdText(e.target.value)}
                    placeholder="Ask campus a daily poll question..."
                    className="mb-3 h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-4 text-sm font-semibold text-[#131512]"
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {qotdOpts.map((opt, idx) => (
                      <input
                        key={idx}
                        value={opt}
                        onChange={(e) =>
                          setQotdOpts((prev) =>
                            prev.map((x, i) => (i === idx ? e.target.value : x))
                          )
                        }
                        placeholder={`Option ${idx + 1}`}
                        className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-xs font-bold text-[#131512]"
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="ks-btn-primary mt-3 px-5 py-2 text-xs font-extrabold"
                  >
                    Publish Question
                  </button>
                </form>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
                    <h3 className="mb-3 text-sm font-extrabold text-[#131512]">Recent Questions</h3>
                    <div className="divide-y divide-[rgba(19,21,18,0.08)] sm:divide-y-0 sm:space-y-2.5">
                      {data.qotd.questions.map((q) => (
                        <div
                          key={q.id}
                          className="py-2.5 sm:rounded-xl sm:border sm:border-[rgba(19,21,18,0.1)] sm:bg-[#f7f9f2] sm:p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#131512]">
                              {q.question_text}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                runAction({ action: "qotd_toggle_active", question_id: q.id })
                              }
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold cursor-pointer ${
                                q.is_active
                                  ? "bg-[#c5eb52] text-[#131512]"
                                  : "bg-[#eff4e4] text-[#555d4e]"
                              }`}
                            >
                              {q.is_active ? "Active" : "Inactive"}
                            </button>
                          </div>
                          {q.options && q.options.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {q.options.map((opt) => (
                                <span
                                  key={opt.id}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.1)] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#131512]"
                                >
                                  <span>{opt.text}</span>
                                  <span className="rounded-full bg-[#e8f0d6] px-1.5 py-0.5 text-[10px] font-extrabold text-[#131512]">
                                    {opt.votes}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
                    <h3 className="mb-3 text-sm font-extrabold text-[#131512]">Student Suggestions</h3>
                    <div className="divide-y divide-[rgba(19,21,18,0.08)] sm:divide-y-0 sm:space-y-2.5">
                      {data.qotd.suggestions.map((s) => (
                        <div
                          key={s.id}
                          className="py-2.5 sm:rounded-xl sm:border sm:border-[rgba(19,21,18,0.1)] sm:bg-[#f7f9f2] sm:p-3"
                        >
                          <p className="text-xs font-extrabold text-[#131512]">
                            {s.question_text}
                          </p>
                          <p className="text-[11px] text-[#555d4e]">
                            By {s.suggested_by_name} • {s.status}
                          </p>
                          {s.options && s.options.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {s.options.map((opt, idx) => (
                                <span
                                  key={idx}
                                  className="rounded-full border border-[rgba(19,21,18,0.1)] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#131512]"
                                >
                                  {opt}
                                </span>
                              ))}
                            </div>
                          )}
                          {s.status === "pending" && (
                            <div className="mt-2 flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  runAction({
                                    action: "qotd_approve_suggestion",
                                    suggestion_id: s.id,
                                  })
                                }
                                className="rounded-full bg-[#c5eb52] px-3 py-1 text-[11px] font-extrabold text-[#131512] cursor-pointer"
                              >
                                Approve &amp; Go Live
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  runAction({
                                    action: "qotd_reject_suggestion",
                                    suggestion_id: s.id,
                                  })
                                }
                                className="rounded-full bg-[#dc2626] px-3 py-1 text-[11px] font-extrabold text-white cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {tab === "users" && (
              <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name, email, campus..."
                  className="mb-4 h-10 w-full max-w-md rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-xs font-semibold text-[#131512] outline-none"
                />
                <div className="divide-y divide-[rgba(19,21,18,0.08)] sm:divide-y-0 sm:space-y-2">
                  {filteredUsers.slice(0, 80).map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 sm:rounded-2xl sm:border sm:border-[rgba(19,21,18,0.1)] sm:bg-[#f7f9f2] sm:p-3"
                    >
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={u.profile_pic}
                          alt={u.name}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                        <div>
                          <Link
                            href={`/master/user/${u.id}`}
                            className="text-xs font-extrabold text-[#131512] hover:text-[#131512] no-underline"
                          >
                            {u.name}
                          </Link>
                          <p className="text-[11px] text-[#555d4e]">
                            {u.email} • {u.campus_display}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/master/user/${u.id}`}
                          className="rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-3 py-1.5 text-xs font-extrabold text-[#131512] no-underline"
                        >
                          Manage
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            runAction({
                              action: u.is_banned ? "unban_user" : "ban_user",
                              user_id: u.id,
                            })
                          }
                          className={`rounded-full px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                            u.is_banned
                              ? "bg-[#c5eb52] text-[#131512]"
                              : "bg-[#dc2626] text-white"
                          }`}
                        >
                          {u.is_banned ? "Unban" : "Ban"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "system" && (
              <div className="space-y-4">
                <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
                  <h2 className="mb-3 text-base font-extrabold text-[#131512]">
                    Ban Device Fingerprint
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={banFp}
                      onChange={(e) => setBanFp(e.target.value)}
                      placeholder="Fingerprint hash"
                      className="h-10 min-w-[200px] flex-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-xs text-[#131512]"
                    />
                    <input
                      value={banReason}
                      onChange={(e) => setBanReason(e.target.value)}
                      placeholder="Reason"
                      className="h-10 min-w-[160px] flex-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-xs text-[#131512]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        runAction({
                          action: "ban_fingerprint",
                          fingerprint: banFp,
                          reason: banReason,
                        })
                      }
                      className="rounded-full bg-[#dc2626] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                    >
                      Hard Ban
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction({
                          action: "shadow_ban_fingerprint",
                          fingerprint: banFp,
                          reason: banReason,
                        })
                      }
                      className="rounded-full bg-[#eff4e4] px-4 py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
                    >
                      Shadow Ban
                    </button>
                  </div>
                </div>

                <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
                  <h3 className="mb-3 text-sm font-extrabold text-[#131512]">
                    Active Device Bans ({data.banned_identifiers.length})
                  </h3>
                  <div className="divide-y divide-[rgba(19,21,18,0.08)] sm:divide-y-0 sm:space-y-2">
                    {data.banned_identifiers.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between py-2.5 sm:rounded-xl sm:bg-[#f7f9f2] sm:p-3 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-[#131512]">{b.fingerprint}</span>
                          <span className="ml-2 rounded-full bg-[#e8f0d6] px-2 py-0.5 text-[10px] font-extrabold text-[#131512]">
                            {b.is_shadow_ban ? "Shadow" : "Hard"}
                          </span>
                          <p className="text-[11px] text-[#555d4e]">{b.reason}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            runAction({ action: "unban_fingerprint", ban_id: b.id })
                          }
                          className="rounded-full bg-[#c5eb52] px-3 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer"
                        >
                          Unban
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
