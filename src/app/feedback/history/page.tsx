"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface FeedbackHistoryItem {
  kind: "bug" | "suggestion" | "ticket";
  id: number;
  title: string;
  category: string;
  status: string;
  admin_reply: string;
  unread: number;
  created_at: string;
}

export default function FeedbackHistoryPage() {
  const [items, setItems] = useState<FeedbackHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/feedback/history", { cache: "no-store" });
      const data = await res.json();
      if (data.success) setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[820px] pb-20 pt-0 sm:pt-1">
        <div className="mb-3 px-2.5 sm:px-0 flex items-center justify-between">
          <h1 className="font-heading text-2xl font-extrabold text-[#131512]">
            Your Feedback &amp; Tickets
          </h1>
          <Link
            href="/feedback"
            className="ks-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold no-underline"
          >
            <FilledIcon name="add" size={16} />
            New Submission
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 animate-pulse rounded-2xl border border-[rgba(19,21,18,0.08)] bg-white"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="ks-card p-10 text-center text-sm text-[#555d4e]">
            No bug reports, feature suggestions, or support tickets yet.
          </div>
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border sm:rounded-2xl border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:space-y-3">
            {items.map((item) => {
              const card = (
                <div className="bg-white p-4 transition hover:bg-[#f7f9f2] sm:rounded-2xl sm:border sm:border-[rgba(19,21,18,0.1)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#eff4e4] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#131512]">
                        {item.kind}
                      </span>
                      <span className="text-sm font-extrabold text-[#131512]">
                        {item.title}
                      </span>
                      {item.unread > 0 && (
                        <span className="rounded-full bg-[#c5eb52] px-2 py-0.5 text-[10px] font-extrabold text-[#131512]">
                          {item.unread} new
                        </span>
                      )}
                    </div>
                    <span className="rounded-full bg-[#e8f0d6] px-2.5 py-0.5 text-[11px] font-extrabold capitalize text-[#131512]">
                      {item.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#555d4e]">
                    {new Date(item.created_at).toLocaleDateString("en-IN")} • {item.category}
                  </p>
                  {item.admin_reply && (
                    <div className="mt-2.5 rounded-xl bg-[#e8f0d6] p-3 text-xs font-semibold text-[#131512]">
                      Staff Reply: {item.admin_reply}
                    </div>
                  )}
                </div>
              );

              return item.kind === "ticket" ? (
                <Link key={`${item.kind}-${item.id}`} href={`/feedback/ticket/${item.id}`} className="block no-underline">
                  {card}
                </Link>
              ) : (
                <div key={`${item.kind}-${item.id}`}>{card}</div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
