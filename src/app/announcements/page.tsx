"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";

interface AnnouncementItem {
  id: number;
  text: string;
  created_at: string;
}

export default function AnnouncementsPage() {
  const { showToast, showAlert } = useApp();
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [canPost, setCanPost] = useState(false);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);

  const loadAnnouncements = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/announcements", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setItems(data.announcements || []);
        setCanPost(Boolean(data.can_post));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setPosting(true);
    try {
      const res = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setText("");
        showToast("Announcement posted!");
        void loadAnnouncements(true);
      } else {
        showAlert(data.error || "Could not post announcement");
      }
    } finally {
      setPosting(false);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[780px] pb-20 pt-0 sm:pt-1">
        <MobilePageHeader title="Announcements" showBack />

        <div className="hidden lg:block mb-4">
          <h1 className="font-heading text-2xl font-extrabold text-[#131512] sm:text-3xl">
            Campus Announcements
          </h1>
        </div>

        {canPost && (
          <form
            onSubmit={handlePost}
            className="mb-5 rounded-[20px] border border-[rgba(19,21,18,0.11)] bg-white p-4"
          >
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={2}
              placeholder="Broadcast an announcement to all students..."
              className="w-full rounded-2xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-sm text-[#131512] outline-none focus:border-[#131512]"
            />
            <div className="mt-2.5 flex justify-end">
              <button
                type="submit"
                disabled={posting || !text.trim()}
                className="ks-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold disabled:opacity-50"
              >
                <FilledIcon name="send" size={15} />
                {posting ? "Broadcasting..." : "Post Announcement"}
              </button>
            </div>
          </form>
        )}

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
            No announcements yet.
          </div>
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border sm:rounded-2xl border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:space-y-3">
            {items.map((a) => (
              <article
                key={a.id}
                className="bg-white p-4 sm:p-5 sm:rounded-2xl sm:border sm:border-[rgba(19,21,18,0.11)]"
              >
                <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold text-[#466109]">
                  <FilledIcon name="campaign" size={17} />
                  <span>
                    {new Date(a.created_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-sm font-semibold leading-relaxed text-[#131512]">
                  {a.text}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
