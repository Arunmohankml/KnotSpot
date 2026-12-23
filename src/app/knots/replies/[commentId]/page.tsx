"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { clampConsecutiveNewlines } from "@/lib/knots-suggestion";

interface DeepComment {
  id: number;
  post_id: number;
  parent_id: number | null;
  content: string;
  is_deleted: boolean;
  is_edited?: boolean;
  created_at: string;
  compact_age: string;
  author_id: number;
  author_name: string;
  author_pic: string;
  like_count?: number;
  is_liked?: boolean;
  can_edit?: boolean;
  can_force_delete?: boolean;
  reply_count?: number;
}

export default function KnotRepliesPage() {
  const params = useParams<{ commentId: string }>();
  const router = useRouter();
  const { authenticated, showToast } = useApp();

  const [root, setRoot] = useState<DeepComment | null>(null);
  const [replies, setReplies] = useState<DeepComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState("");
  const [posting, setPosting] = useState(false);

  const loadReplies = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/knots/comments/${params.commentId}/replies`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        setRoot(data.root);
        setReplies(data.data || []);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [params.commentId]);

  useEffect(() => {
    void loadReplies();
  }, [loadReplies]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!root) return;
    if (!authenticated) {
      router.push(`/login?next=/knots/replies/${params.commentId}`);
      return;
    }
    if (!replyText.trim()) return;
    setPosting(true);
    try {
      const res = await fetch(`/api/knots/${root.post_id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyText.trim(), parent_id: root.id }),
      });
      const data = await res.json();
      if (data.success) {
        setReplyText("");
        showToast("Reply added!", "success");
        void loadReplies(true);
      } else {
        showToast(data.error || "Failed to post reply", "error");
      }
    } finally {
      setPosting(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[780px] py-1 sm:py-6">
        <div className="mb-3 px-2.5 sm:px-0 flex items-center justify-between">
          <Link
            href={root ? `/knots/${root.post_id}` : "/knots"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] no-underline"
          >
            <FilledIcon name="arrow_back" size={17} />
            Back to Knot Thread
          </Link>
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-[20px] border border-[rgba(19,21,18,0.08)] bg-white" />
        ) : !root ? (
          <div className="ks-card p-8 text-center text-sm text-[#555d4e]">
            Comment thread not found.
          </div>
        ) : (
          <>
            <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.14)] sm:rounded-[22px] bg-white px-3 py-3.5 sm:p-5">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={root.author_pic}
                  alt={root.author_name}
                  className="h-9 w-9 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                />
                <span className="text-xs font-extrabold text-[#131512]">{root.author_name}</span>
                <span className="text-[11px] font-bold text-[#555d4e]">
                  • {root.compact_age}
                </span>
              </div>
              <p className="mt-2.5 whitespace-pre-wrap text-sm font-medium text-[#131512]">
                {root.is_deleted ? "[Deleted comment]" : root.content}
              </p>
            </div>

            <form
              onSubmit={handleReply}
              className="mt-3 flex gap-2 border-y border-x-0 sm:border sm:rounded-2xl border-[rgba(19,21,18,0.11)] bg-white p-2.5 sm:p-3"
            >
              <textarea
                autoFocus
                rows={1}
                value={replyText}
                onChange={(e) => {
                  setReplyText(clampConsecutiveNewlines(e.target.value, 4));
                  e.currentTarget.style.height = "auto";
                  e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 96)}px`;
                }}
                placeholder="Write a reply to this comment..."
                className="min-h-[40px] max-h-24 min-w-0 flex-1 resize-none rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 py-2 text-sm text-[#131512] outline-none focus:border-[#131512] leading-snug"
              />
              <button
                type="submit"
                disabled={posting || !replyText.trim()}
                className="ks-btn-primary px-4 text-xs font-extrabold disabled:opacity-50"
              >
                {posting ? "..." : "Reply"}
              </button>
            </form>

            <div className="mt-4 space-y-3 border-l-2 border-[#e8f0d6] pl-3 sm:pl-4">
              {replies.length === 0 ? (
                <p className="py-4 text-xs font-medium text-[#555d4e]">
                  No direct replies yet.
                </p>
              ) : (
                replies.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-white p-4"
                  >
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={r.author_pic}
                        alt={r.author_name}
                        className="h-7 w-7 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                      />
                      <span className="text-xs font-extrabold text-[#131512]">
                        {r.author_name}
                      </span>
                      <span className="text-[11px] font-bold text-[#555d4e]">
                        • {r.compact_age}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm font-medium text-[#131512]">
                      {r.is_deleted ? "[Deleted comment]" : r.content}
                    </p>
                    <div className="mt-2 flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#555d4e]">
                        <FilledIcon name="favorite" size={13} className="text-[#466109]" />
                        {r.like_count ?? 0}
                      </span>
                      {(r.reply_count ?? 0) > 0 && (
                        <Link
                          href={`/knots/replies/${r.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-700 hover:underline"
                        >
                          <FilledIcon name="subdirectory_arrow_right" size={14} />
                          View {r.reply_count} replies
                        </Link>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
