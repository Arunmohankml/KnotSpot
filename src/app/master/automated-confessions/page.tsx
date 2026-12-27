"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";
import { CAMPUSES } from "@/lib/campus-config";

interface QueueItem {
  id: number;
  campus: string;
  content: string;
  status: string;
  posted_confession_id: number | null;
  posted_at: string | null;
  created_at: string;
}

export default function MasterAutomatedConfessionsPage() {
  const { user, loading: appLoading, showToast, showConfirm } = useApp();
  const [tab, setTab] = useState<"pending" | "posted" | "skipped">("pending");
  const [items, setItems] = useState<QueueItem[]>([]);
  const [counts, setCounts] = useState({ pending: 0, posted: 0, skipped: 0 });
  const [isRunning, setIsRunning] = useState(false);
  const [nextPostAt, setNextPostAt] = useState<string | null>(null);
  const [lastPostAt, setLastPostAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<number[]>([]);
  const [nowMs, setNowMs] = useState(Date.now());

  const [addOpen, setAddOpen] = useState(false);
  const [addCampus, setAddCampus] = useState(CAMPUSES[0]?.name || "SRM Kattankulathur (KTR)");
  const [addText, setAddText] = useState("");
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/master/automated-confessions?status=${tab}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        setItems(data.items || []);
        setCounts(data.counts || { pending: 0, posted: 0, skipped: 0 });
        setIsRunning(Boolean(data.state?.is_running));
        setNextPostAt(data.state?.next_post_at || null);
        setLastPostAt(data.state?.last_post_at || null);
        setSelected([]);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    if (user?.is_admin) void loadData();
  }, [user?.is_admin, loadData]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!isRunning || !user?.is_admin) return;
    const t = setInterval(() => void loadData(true), 15000);
    return () => clearInterval(t);
  }, [isRunning, user?.is_admin, loadData]);

  const countdownText = (() => {
    if (!isRunning || !nextPostAt) return "Paused";
    const diffSec = Math.max(0, Math.floor((new Date(nextPostAt).getTime() - nowMs) / 1000));
    if (diffSec === 0) return "Posting shortly...";
    const m = Math.floor(diffSec / 60);
    const s = diffSec % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  })();

  const handleToggleRunning = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/master/automated-confessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_running" }),
      });
      const d = await res.json();
      if (d.success) {
        setIsRunning(Boolean(d.is_running));
        setNextPostAt(d.next_post_at || null);
        showToast(d.is_running ? "Auto-poster started!" : "Auto-poster paused.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePostNow = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/master/automated-confessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "post_now" }),
      });
      const d = await res.json();
      if (d.success && d.posted) {
        showToast(`Posted confession #${d.confession_id}!`);
        void loadData(true);
      } else {
        showToast("No pending confessions left in queue.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSkipOrRestore = async (id: number, action: "skip" | "restore") => {
    setItems((prev) => prev.filter((x) => x.id !== id));
    await fetch("/api/master/automated-confessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, id }),
    });
    void loadData(true);
  };

  const handleBulkDelete = async () => {
    if (selected.length === 0) return;
    const ok = await showConfirm(
      `Permanently remove ${selected.length} queued item(s)?`,
      "Delete Selected?",
      "Delete"
    );
    if (!ok) return;
    setBusy(true);
    try {
      const res = await fetch("/api/master/automated-confessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bulk_delete", ids: selected }),
      });
      const d = await res.json();
      if (d.success) {
        showToast(`Deleted ${d.deleted} item(s).`);
        void loadData(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleBulkAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = addText
      .split(/\n{2,}|\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/master/automated-confessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bulk_add", campus: addCampus, lines }),
      });
      const d = await res.json();
      if (d.success) {
        showToast(`Added ${d.added} confession(s) to queue!`);
        setAddText("");
        setAddOpen(false);
        void loadData(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const allSelected = items.length > 0 && selected.length === items.length;

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1160px] pb-20 pt-2">
        <MasterNav />
        {appLoading ? (
          <MasterLoadingSkeleton />
        ) : !user?.is_admin ? (
          <div className="ks-card p-10 text-center">
            <h2 className="font-heading text-xl font-extrabold text-[#131512]">
              Admin Access Required
            </h2>
          </div>
        ) : (
          <div className="space-y-4 px-2.5 sm:px-0">
            {/* Control Header */}
            <div className="rounded-[22px] border border-[rgba(19,21,18,0.12)] bg-white p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-heading text-xl sm:text-2xl font-extrabold text-[#131512]">
                    Automated Confessions Bot
                  </h1>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                      isRunning
                        ? "bg-[#c5eb52] text-[#131512]"
                        : "bg-[#eff4e4] text-[#555d4e]"
                    }`}
                  >
                    {isRunning ? "RUNNING" : "PAUSED"}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-[#555d4e]">
                  Posts random queued confessions with human-like gaps (1m–30m). Tagged{" "}
                  <strong className="text-[#131512]">BOT</strong> for admins only.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-bold text-[#131512]">
                  <span>Next post: {countdownText}</span>
                  {lastPostAt && (
                    <span className="text-[#555d4e]">
                      • Last posted: {new Date(lastPostAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleToggleRunning}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold cursor-pointer transition ${
                    isRunning
                      ? "bg-[#131512] text-white"
                      : "bg-[#c5eb52] text-[#131512]"
                  }`}
                >
                  <FilledIcon name={isRunning ? "pause" : "play_arrow"} size={17} />
                  {isRunning ? "Pause Bot" : "Start Bot"}
                </button>
                <button
                  type="button"
                  disabled={busy || counts.pending === 0}
                  onClick={handlePostNow}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#eff4e4] px-4 py-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#e8f0d6] disabled:opacity-50 cursor-pointer"
                >
                  <FilledIcon name="bolt" size={16} />
                  Post Next Now
                </button>
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#f7f9f2] cursor-pointer"
                >
                  <FilledIcon name="add" size={16} />
                  Bulk Add
                </button>
              </div>
            </div>

            {/* Tabs & Bulk Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "pending", label: `Ready to Post (${counts.pending})` },
                    { id: "posted", label: `Posted (${counts.posted})` },
                    { id: "skipped", label: `Skipped (${counts.skipped})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-extrabold cursor-pointer transition ${
                      tab === t.id
                        ? "bg-[#131512] text-[#c5eb52]"
                        : "bg-white border border-[rgba(19,21,18,0.12)] text-[#555d4e]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {items.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelected(allSelected ? [] : items.map((x) => x.id))
                    }
                    className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer"
                  >
                    {allSelected ? "Deselect All" : "Select All"}
                  </button>
                  {selected.length > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleBulkDelete}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#dc2626] px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                    >
                      <FilledIcon name="delete" size={14} />
                      Delete ({selected.length})
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Queue List */}
            {loading ? (
              <MasterLoadingSkeleton />
            ) : items.length === 0 ? (
              <div className="ks-card p-10 text-center text-sm font-semibold text-[#555d4e]">
                No items in {tab}.
              </div>
            ) : (
              <div className="space-y-2.5">
                {items.map((item) => {
                  const checked = selected.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border bg-white p-4 flex items-start gap-3 transition ${
                        checked
                          ? "border-[#131512] ring-1 ring-[#131512]/20"
                          : "border-[rgba(19,21,18,0.1)]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelected((prev) =>
                            e.target.checked
                              ? [...prev, item.id]
                              : prev.filter((x) => x !== item.id)
                          )
                        }
                        className="mt-1 h-4 w-4 accent-[#131512] cursor-pointer"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="rounded-full bg-[#e8f0d6] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#131512]">
                            {item.campus}
                          </span>
                          <span className="rounded-full bg-[#131512] px-2 py-0.5 text-[10px] font-black text-[#c5eb52]">
                            BOT
                          </span>
                          {item.posted_confession_id && (
                            <Link
                              href={`/confessions/${item.posted_confession_id}`}
                              className="text-[11px] font-extrabold text-[#466109] underline"
                            >
                              View #{item.posted_confession_id}
                            </Link>
                          )}
                        </div>
                        <p className="whitespace-pre-wrap text-sm font-medium text-[#131512]">
                          {item.content}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {tab === "pending" && (
                          <button
                            type="button"
                            onClick={() => handleSkipOrRestore(item.id, "skip")}
                            className="rounded-xl bg-[#eff4e4] px-3 py-1.5 text-xs font-extrabold text-[#131512] hover:bg-[#e8f0d6] cursor-pointer"
                          >
                            Skip
                          </button>
                        )}
                        {tab === "skipped" && (
                          <button
                            type="button"
                            onClick={() => handleSkipOrRestore(item.id, "restore")}
                            className="rounded-xl bg-[#c5eb52] px-3 py-1.5 text-xs font-extrabold text-[#131512] cursor-pointer"
                          >
                            Restore
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {addOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={handleBulkAdd}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-[24px] sm:rounded-[24px] bg-white p-5 space-y-3"
          >
            <h3 className="text-lg font-extrabold text-[#131512]">Bulk Add Confessions</h3>
            <select
              value={addCampus}
              onChange={(e) => setAddCampus(e.target.value)}
              className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm font-bold text-[#131512]"
            >
              {CAMPUSES.map((c) => (
                <option key={c.code} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <textarea
              required
              rows={6}
              value={addText}
              onChange={(e) => setAddText(e.target.value)}
              placeholder="Paste one confession per line..."
              className="w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-sm font-medium text-[#131512]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="flex-1 rounded-xl bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="ks-btn-primary flex-1 py-2.5 text-xs font-extrabold cursor-pointer"
              >
                {busy ? "Adding..." : "Add to Queue"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
