"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface AdminConfessionItem {
  id: number;
  content: string;
  college: string;
  moderation_status: string;
  moderation_reason: string;
  is_flagged: boolean;
  likes_count: number;
  report_count: number;
  created_at: string;
  author: {
    user_id: number;
    name: string;
    profile_pic: string;
  } | null;
}

export default function MasterConfessionsPage() {
  const { showToast, showAlert, showConfirm } = useApp();
  const [items, setItems] = useState<AdminConfessionItem[]>([]);
  const [filter, setFilter] = useState<"held" | "approved" | "all">("held");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [heldCount, setHeldCount] = useState(0);
  const [approvedCount, setApprovedCount] = useState(0);
  const [isFullAdmin, setIsFullAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [auditingAi, setAuditingAi] = useState(false);
  const [recheckingHeld, setRecheckingHeld] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [exitingIds, setExitingIds] = useState<Record<number, boolean>>({});
  const [busyAction, setBusyAction] = useState(false);

  const loadConfessions = useCallback(
    async (silent = false) => {
      const append = page > 1 && !silent;
      if (append) setLoadingMore(true);
      else if (!silent) setLoading(true);
      try {
        const qs = new URLSearchParams({
          filter,
          q: q.trim(),
          page: String(page),
        });
        const res = await fetch(`/api/master/confessions?${qs.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (data.success) {
          const incoming: AdminConfessionItem[] = data.items || [];
          setItems((prev) => {
            if (!append) return incoming;
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...incoming.filter((x) => !seen.has(x.id))];
          });
          setTotalPages(data.total_pages || 1);
          setHeldCount(data.held_count || 0);
          setApprovedCount(data.approved_count || 0);
          setIsFullAdmin(Boolean(data.is_full_admin));
        }
      } finally {
        if (!silent) setLoading(false);
        setLoadingMore(false);
      }
    },
    [filter, q, page]
  );

  useEffect(() => {
    const t = setTimeout(() => void loadConfessions(), 200);
    return () => clearTimeout(t);
  }, [loadConfessions]);

  const animateRemove = (ids: number[], after?: () => void) => {
    setExitingIds((prev) => {
      const next = { ...prev };
      ids.forEach((id) => {
        next[id] = true;
      });
      return next;
    });
    const idSet = new Set(ids);
    setTimeout(() => {
      setItems((prev) => prev.filter((item) => !idSet.has(item.id)));
      setSelected((prev) => prev.filter((id) => !idSet.has(id)));
      setExitingIds((prev) => {
        const next = { ...prev };
        ids.forEach((id) => {
          delete next[id];
        });
        return next;
      });
      after?.();
    }, 260);
  };

  const runAction = async (
    payload: Record<string, unknown>,
    removeIds: number[],
    confirmMsg?: string
  ) => {
    if (busyAction) return;
    if (confirmMsg) {
      const ok = await showConfirm(confirmMsg, "Confirm Action", "Proceed");
      if (!ok) return;
    }
    setBusyAction(true);
    try {
      const res = await fetch("/api/master/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.message || "Updated.");
        const act = String(payload.action || "");
        if (act === "delete_confession" || act === "bulk_delete_confessions") {
          animateRemove(removeIds, () => {
            if (filter === "held") setHeldCount((c) => Math.max(0, c - removeIds.length));
            else if (filter === "approved") setApprovedCount((c) => Math.max(0, c - removeIds.length));
          });
        } else if (
          (act === "approve_confession" ||
            act === "dismiss_confession" ||
            act === "bulk_approve_confessions") &&
          filter === "held"
        ) {
          animateRemove(removeIds, () => {
            setHeldCount((c) => Math.max(0, c - removeIds.length));
            setApprovedCount((c) => c + removeIds.length);
          });
        } else {
          void loadConfessions(true);
        }
      } else {
        showAlert(json.error || "Action failed.");
      }
    } finally {
      setBusyAction(false);
    }
  };

  const runAiAudit = async () => {
    const ok = await showConfirm(
      "Scan all currently approved confessions using the Confession AI classifier? Any non-confessions (solicitations, roll calls, Q&A) will move to the Held queue.",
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
        void loadConfessions(true);
      } else {
        showAlert(json.error || "Audit failed.");
      }
    } finally {
      setAuditingAi(false);
    }
  };

  const recheckHeld = async () => {
    setRecheckingHeld(true);
    try {
      const res = await fetch("/api/master/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ai_recheck_held_confessions" }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.message || "Held queue re-checked.");
        void loadConfessions(true);
      } else {
        showAlert(json.error || "Re-check failed.");
      }
    } finally {
      setRecheckingHeld(false);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1200px] pb-16 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#131512]">
              Confessions Moderation
            </h1>
            <p className="text-xs font-medium text-[#555d4e]">
              Review AI-held confessions, manage live posts &amp; run Confession AI audits.
            </p>
          </div>
          {isFullAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={recheckingHeld}
                onClick={recheckHeld}
                className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.16)] bg-white px-4 py-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#eff4e4] cursor-pointer disabled:opacity-60"
              >
                {recheckingHeld ? (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
                ) : (
                  <FilledIcon name="refresh" size={17} />
                )}
                {recheckingHeld ? "Re-checking Held..." : "Re-check Held Queue"}
              </button>
              <button
                type="button"
                disabled={auditingAi}
                onClick={runAiAudit}
                className="ks-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold disabled:opacity-60"
              >
                {auditingAi ? (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
                ) : (
                  <FilledIcon name="psychology" size={17} />
                )}
                {auditingAi ? "Auditing Feed..." : "Run AI Confession Audit"}
              </button>
            </div>
          )}
        </div>

        <MasterNav />

        {/* Filter Tabs + Search */}
        <div className="mb-4 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "held", label: `Held / AI Queue (${heldCount})` },
              { id: "approved", label: `Live Approved (${approvedCount})` },
              { id: "all", label: `All (${heldCount + approvedCount})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setFilter(t.id as "held" | "approved" | "all");
                  setPage(1);
                  setSelected([]);
                }}
                className={`rounded-full px-3.5 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
                  filter === t.id
                    ? "bg-[#c5eb52] text-[#131512]"
                    : "border border-[rgba(19,21,18,0.14)] bg-white text-[#131512] hover:bg-[#eff4e4]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search confessions, campus, reason..."
            className="h-10 w-full sm:w-64 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 text-xs font-semibold text-[#131512] outline-none focus:border-[#131512]"
          />
        </div>

        {loading ? (
          <MasterLoadingSkeleton label="Loading confessions..." variant="rows" />
        ) : items.length === 0 ? (
          <div className="mx-2.5 sm:mx-0 rounded-[22px] border border-[rgba(19,21,18,0.1)] bg-white p-10 text-center">
            <FilledIcon name="check_circle" size={32} className="mx-auto text-[#466109]" />
            <p className="mt-2 text-sm font-extrabold text-[#131512]">No confessions in this view</p>
            <p className="mt-1 text-xs text-[#555d4e]">Everything looks clean here.</p>
          </div>
        ) : (
          <div className="space-y-3 px-2.5 sm:px-0">
            {/* Multi-select bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[rgba(19,21,18,0.1)] bg-white px-3.5 py-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#131512] cursor-pointer">
                <input
                  type="checkbox"
                  checked={items.length > 0 && selected.length === items.length}
                  onChange={(e) =>
                    setSelected(e.target.checked ? items.map((i) => i.id) : [])
                  }
                  className="h-4 w-4 accent-[#131512]"
                />
                Select All ({selected.length}/{items.length})
              </label>

              {selected.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {filter !== "approved" && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() =>
                        runAction(
                          { action: "bulk_approve_confessions", confession_ids: selected },
                          selected
                        )
                      }
                      className="rounded-full bg-[#c5eb52] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer disabled:opacity-50"
                    >
                      Approve ({selected.length})
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() =>
                      runAction(
                        { action: "bulk_delete_confessions", confession_ids: selected },
                        selected,
                        `Permanently delete ${selected.length} selected confessions?`
                      )
                    }
                    className="rounded-full bg-[#dc2626] px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
                  >
                    Delete Selected ({selected.length})
                  </button>
                </div>
              )}
            </div>

            {items.map((c) => {
              const isSelected = selected.includes(c.id);
              return (
                <div
                  key={c.id}
                  className={`ks-item-transition rounded-2xl border p-4 transition-colors ${
                    isSelected
                      ? "border-[#131512] bg-[#eff4e4]"
                      : "border-[rgba(19,21,18,0.1)] bg-white"
                  } ${exitingIds[c.id] ? "ks-row-exiting" : ""}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) =>
                            setSelected((prev) =>
                              e.target.checked
                                ? [...prev, c.id]
                                : prev.filter((id) => id !== c.id)
                            )
                          }
                          className="h-4 w-4 accent-[#131512]"
                        />
                        <span className="rounded-md bg-[#e8f0d6] px-2.5 py-0.5 text-[#131512]">
                          #{c.id} · {c.moderation_status}
                          {c.moderation_reason ? ` · ${c.moderation_reason}` : ""}
                        </span>
                      </label>
                      {c.author ? (
                        <Link
                          href={`/master/user/${c.author.user_id}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] py-0.5 pl-1 pr-2.5 text-[11px] font-extrabold text-[#131512] hover:bg-[#c5eb52] no-underline"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={c.author.profile_pic}
                            alt={c.author.name}
                            className="h-5 w-5 rounded-full object-cover"
                          />
                          <span className="max-w-[140px] truncate">{c.author.name}</span>
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#f7f9f2] px-2.5 py-0.5 text-[11px] font-semibold text-[#555d4e]">
                          Guest
                        </span>
                      )}
                    </div>
                    <span className="text-[#555d4e]">
                      {c.college || "General"} · Reports: {c.report_count} · Likes: {c.likes_count}
                    </span>
                  </div>

                  <p className="mt-2.5 whitespace-pre-wrap text-sm font-medium text-[#131512]">
                    {c.content}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {(c.moderation_status !== "approved" || c.is_flagged) && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          runAction({ action: "approve_confession", confession_id: c.id }, [c.id])
                        }
                        className="rounded-full bg-[#c5eb52] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer disabled:opacity-50"
                      >
                        Approve
                      </button>
                    )}
                    {c.is_flagged && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          runAction({ action: "dismiss_confession", confession_id: c.id }, [c.id])
                        }
                        className="rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer disabled:opacity-50"
                      >
                        Dismiss Flags
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() =>
                        runAction(
                          { action: "delete_confession", confession_id: c.id },
                          [c.id],
                          "Delete confession permanently?"
                        )
                      }
                      className="rounded-full bg-[#dc2626] px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {page < totalPages && (
          <div className="mt-6 flex items-center justify-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-2 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-6 py-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#c5eb52] disabled:opacity-50 cursor-pointer"
            >
              {loadingMore ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
                  Loading...
                </>
              ) : (
                "Show More"
              )}
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
