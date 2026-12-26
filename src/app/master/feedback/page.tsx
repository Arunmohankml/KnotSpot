"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";

export default function MasterFeedbackPage() {
  const { showToast, showAlert } = useApp();
  const [bugs, setBugs] = useState<Array<Record<string, unknown>>>([]);
  const [suggestions, setSuggestions] = useState<Array<Record<string, unknown>>>([]);
  const [tickets, setTickets] = useState<Array<Record<string, unknown>>>([]);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/master/feedback", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setBugs(data.bugs || []);
        setSuggestions(data.suggestions || []);
        setTickets(data.tickets || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleUpdate = async (kind: string, id: number, payload: Record<string, unknown>) => {
    const res = await fetch("/api/master/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, ...payload }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Updated & notified user.");
      const patch = (arr: Array<Record<string, unknown>>) =>
        arr.map((item) =>
          Number(item.id) === id
            ? {
                ...item,
                ...(payload.status ? { status: payload.status } : {}),
                ...(payload.admin_reply !== undefined ? { adminReply: payload.admin_reply } : {}),
              }
            : item
        );
      if (kind === "ticket") setTickets((prev) => patch(prev));
      else if (kind === "bug") setBugs((prev) => patch(prev));
      else if (kind === "suggestion") setSuggestions((prev) => patch(prev));
    } else {
      showAlert(data.error || "Failed to update");
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1200px] pb-16 pt-0 sm:pt-1">
        <h1 className="mb-3 px-2.5 sm:px-0 font-heading text-2xl font-extrabold text-[#131512]">
          Feedback &amp; Support Inbox
        </h1>
        <MasterNav />

        {loading ? (
          <MasterLoadingSkeleton label="Loading feedback & support inbox..." variant="rows" />
        ) : (
        <div className="space-y-4">
          <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
            <h2 className="mb-3 font-heading text-base font-extrabold text-[#131512]">
              Support Tickets ({tickets.length})
            </h2>
            <div className="divide-y divide-[rgba(19,21,18,0.08)] sm:divide-y-0 sm:space-y-3">
              {tickets.map((t) => {
                const key = `ticket-${t.id}`;
                return (
                  <div key={key} className="py-3 sm:rounded-2xl sm:bg-[#f7f9f2] sm:p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-[#131512]">
                        #{String(t.id)} {String(t.subject)} — {String(t.user_name)}
                      </span>
                      <span className="rounded-full bg-[#e8f0d6] px-2.5 py-0.5 font-extrabold text-[#131512]">
                        {String(t.status)}
                      </span>
                    </div>
                    <div className="mt-2.5 flex gap-2">
                      <input
                        value={replyText[key] || ""}
                        onChange={(e) =>
                          setReplyText((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        placeholder="Reply as support..."
                        className="h-9 flex-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3 text-[#131512]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          void handleUpdate("ticket", Number(t.id), {
                            message: replyText[key] || "",
                          });
                          setReplyText((prev) => ({ ...prev, [key]: "" }));
                        }}
                        className="rounded-xl bg-[#c5eb52] px-4 font-extrabold text-[#131512] cursor-pointer"
                      >
                        Send
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate("ticket", Number(t.id), { status: "closed" })
                        }
                        className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3 font-extrabold text-[#131512] cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[22px] bg-white px-3 py-4 sm:p-5">
            <h2 className="mb-3 font-heading text-base font-extrabold text-[#131512]">
              Bug Reports ({bugs.length})
            </h2>
            <div className="divide-y divide-[rgba(19,21,18,0.08)] sm:divide-y-0 sm:space-y-3">
              {bugs.map((b) => {
                const key = `bug-${b.id}`;
                return (
                  <div key={key} className="py-3 sm:rounded-2xl sm:bg-[#f7f9f2] sm:p-4 text-xs">
                    <p className="font-extrabold text-[#131512]">
                      {String(b.title)} ({String(b.status)}) — {String(b.user_name)}
                    </p>
                    <p className="mt-1 text-[#555d4e]">{String(b.description)}</p>
                    <div className="mt-2 flex gap-2">
                      <input
                        value={replyText[key] ?? String(b.adminReply || "")}
                        onChange={(e) =>
                          setReplyText((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        placeholder="Admin reply..."
                        className="h-9 flex-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3 text-[#131512]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate("bug", Number(b.id), {
                            status: "resolved",
                            admin_reply: replyText[key] ?? String(b.adminReply || ""),
                          })
                        }
                        className="rounded-xl bg-emerald-600 px-3.5 font-extrabold text-white"
                      >
                        Mark Resolved
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-[24px] border border-[var(--border)] bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-heading text-base font-extrabold">
              Feature Suggestions ({suggestions.length})
            </h2>
            <div className="space-y-3">
              {suggestions.map((s) => {
                const key = `sug-${s.id}`;
                return (
                  <div key={key} className="rounded-2xl bg-[var(--bg)] p-4 text-xs">
                    <p className="font-extrabold">
                      {String(s.title)} ({String(s.status)}) — {String(s.user_name)}
                    </p>
                    <p className="mt-1 text-slate-600">{String(s.description)}</p>
                    <div className="mt-2 flex gap-2">
                      <input
                        value={replyText[key] ?? String(s.adminReply || "")}
                        onChange={(e) =>
                          setReplyText((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        placeholder="Response..."
                        className="h-9 flex-1 rounded-xl border border-[var(--border)] bg-white px-3"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate("suggestion", Number(s.id), {
                            status: "planned",
                            admin_reply: replyText[key] ?? String(s.adminReply || ""),
                          })
                        }
                        className="rounded-xl bg-indigo-600 px-3.5 font-extrabold text-white"
                      >
                        Mark Planned
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
        )}
      </div>
    </AppShell>
  );
}
