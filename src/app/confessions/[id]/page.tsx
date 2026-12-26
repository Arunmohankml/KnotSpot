"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp, getFingerprint } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { CONFESSION_REPORT_REASONS } from "@/lib/campus-config";
import { clampConsecutiveNewlines } from "@/lib/knots-suggestion";

interface ConfessionDetail {
  id: number;
  content: string;
  image: string | null;
  campus: string;
  campus_display: string;
  is_anonymous: boolean;
  display_name: string;
  display_pic: string;
  likes_count: number;
  is_liked: boolean;
  user_reaction?: string | null;
  reactions?: { heart: number; skull: number; eyes: number; cry: number };
  moderation_status: string;
  created_at: string;
  author_email?: string;
  is_owner: boolean;
  has_account?: boolean;
  can_delete: boolean;
  can_story: boolean;
}

interface ConfessionComment {
  id: number;
  content: string;
  is_anonymous: boolean;
  display_name: string;
  display_pic: string;
  created_at: string;
  has_account?: boolean;
  is_self?: boolean;
  can_delete: boolean;
  _pending?: boolean;
}

export default function ConfessionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, authenticated, showToast, showConfirm } = useApp();
  const id = params.id;

  const [confession, setConfession] = useState<ConfessionDetail | null>(null);
  const [comments, setComments] = useState<ConfessionComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(true);

  const [commentText, setCommentText] = useState("");
  const [commentAnon, setCommentAnon] = useState(true);
  const [postingComment, setPostingComment] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return;
    const syncViewport = () => {
      const offset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardOffset(offset);
    };
    syncViewport();
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);
    return () => {
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
    };
  }, []);

  const [reportOpen, setReportOpen] = useState(false);
  const [reactionMenuOpen, setReactionMenuOpen] = useState(false);
  const [anonTarget, setAnonTarget] = useState<{
    type: "confession" | "comment";
    targetId: number;
    hasAccount: boolean;
    isSelf: boolean;
    name: string;
    pic: string;
  } | null>(null);
  const [startingAnonChat, setStartingAnonChat] = useState(false);

  const handleStartAnonChat = async () => {
    if (!anonTarget) return;
    if (!authenticated) {
      router.push(`/login?next=/confessions/${id}`);
      return;
    }
    setStartingAnonChat(true);
    try {
      const payload =
        anonTarget.type === "comment"
          ? { comment_id: anonTarget.targetId }
          : { confession_id: anonTarget.targetId };
      const res = await fetch("/api/chat/anon/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success && data.chat_url) {
        setAnonTarget(null);
        router.push(data.chat_url);
      } else {
        showToast(data.error || "Could not start anonymous chat", "error");
      }
    } finally {
      setStartingAnonChat(false);
    }
  };

  const handleDetailReact = async (reactionKey: "heart" | "skull" | "eyes" | "cry") => {
    if (!confession) return;
    const snapshot = confession;
    const prevReaction = confession.user_reaction ?? null;
    const prevReactions: Record<"heart" | "skull" | "eyes" | "cry", number> = {
      heart: confession.reactions?.heart ?? confession.likes_count ?? 0,
      skull: confession.reactions?.skull ?? 0,
      eyes: confession.reactions?.eyes ?? 0,
      cry: confession.reactions?.cry ?? 0,
    };
    const nextReaction = prevReaction === reactionKey ? null : reactionKey;
    const nextReactions: Record<"heart" | "skull" | "eyes" | "cry", number> = { ...prevReactions };
    if (prevReaction && prevReaction in nextReactions && nextReactions[prevReaction as keyof typeof nextReactions] > 0) {
      nextReactions[prevReaction as keyof typeof nextReactions] -= 1;
    }
    if (nextReaction) {
      nextReactions[nextReaction] = (nextReactions[nextReaction] ?? 0) + 1;
    }
    const nextLikesCount = Object.values(nextReactions).reduce((a, b) => a + b, 0);

    setConfession({
      ...confession,
      likes_count: nextLikesCount,
      is_liked: Boolean(nextReaction),
      user_reaction: nextReaction,
      reactions: nextReactions,
    });

    try {
      const res = await fetch(`/api/confessions/${confession.id}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reaction: reactionKey }),
      });
      const d = await res.json();
      if (d.success) {
        setConfession((prev) =>
          prev
            ? {
                ...prev,
                likes_count: d.likes_count,
                is_liked: Boolean(d.user_reaction),
                user_reaction: d.user_reaction,
                reactions: d.reactions,
              }
            : null
        );
      } else {
        setConfession(snapshot);
        showToast(d.error || "Failed to react");
      }
    } catch {
      setConfession(snapshot);
      showToast("Failed to react");
    }
  };
  const [reportReasons, setReportReasons] = useState<string[]>([]);
  const [reportOther, setReportOther] = useState("");
  const [reporting, setReporting] = useState(false);
  const [lightbox, setLightbox] = useState(false);

  const loadDetail = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/confessions/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setConfession(data.confession);
        setComments(data.comments || []);
        try {
          sessionStorage.setItem(`ks_conf_preview_${id}`, JSON.stringify(data.confession));
        } catch {}
      } else {
        setConfession(null);
      }
    } finally {
      if (!silent) setLoading(false);
      setCommentsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let seeded = false;
    try {
      const raw = sessionStorage.getItem(`ks_conf_preview_${id}`);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.id) {
          setConfession({
            id: p.id,
            content: p.content || "",
            image: p.image ?? null,
            campus: p.campus || "",
            campus_display: p.campus_display || "",
            is_anonymous: Boolean(p.is_anonymous),
            display_name: p.display_name || "Anonymous",
            display_pic: p.display_pic || "",
            likes_count: p.likes_count ?? 0,
            is_liked: Boolean(p.is_liked),
            user_reaction: p.user_reaction ?? null,
            reactions: p.reactions,
            moderation_status: p.moderation_status || "approved",
            created_at: p.created_at || new Date().toISOString(),
            author_email: p.author_email,
            is_owner: Boolean(p.is_owner),
            can_delete: Boolean(p.can_delete),
            can_story: Boolean(p.can_story),
          });
          setLoading(false);
          seeded = true;
        }
      }
    } catch {}
    void loadDetail(seeded);
  }, [id, loadDetail]);

  const handleLike = async () => {
    if (!confession) return;
    if (confession.is_liked) {
      showToast("Already liked.", "info");
      return;
    }
    const res = await fetch(`/api/confessions/${confession.id}/like`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      setConfession({ ...confession, likes_count: data.likes_count, is_liked: true });
    } else {
      showToast(data.error || "Already liked", "info");
      setConfession({ ...confession, is_liked: true });
    }
  };

  const handleDeleteConfession = async () => {
    if (!confession) return;
    const ok = await showConfirm(
      "This confession will be permanently deleted.",
      "Delete Confession?",
      "Delete"
    );
    if (!ok) return;
    const res = await fetch(`/api/confessions/${confession.id}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      showToast("Confession deleted.");
      router.push("/confessions");
    } else {
      showToast(data.error || "Failed to delete");
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const textToSend = commentText.trim();
    if (!textToSend || !confession) return;

    const tempId = -Date.now();
    const optimisticComment: ConfessionComment = {
      id: tempId,
      content: textToSend,
      is_anonymous: commentAnon,
      display_name: commentAnon ? "Anonymous" : user?.profile?.name || "You",
      display_pic: commentAnon
        ? "https://ui-avatars.com/api/?name=A&background=2b2e29&color=c5eb52&size=128"
        : user?.profile?.profile_pic ||
          "https://ui-avatars.com/api/?name=U&background=2b2e29&color=c5eb52&size=128",
      created_at: new Date().toISOString(),
      has_account: authenticated,
      is_self: true,
      can_delete: false,
      _pending: true,
    };

    setComments((prev) => [...prev, optimisticComment]);
    setCommentText("");
    setPostingComment(true);

    try {
      const fp = await getFingerprint();
      const res = await fetch(`/api/confessions/${confession.id}/comment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: textToSend,
          is_anonymous: commentAnon,
          fingerprint: fp,
        }),
      });
      const data = await res.json();
      if (data.success) {
        void loadDetail(true);
      } else {
        setComments((prev) => prev.filter((c) => c.id !== tempId));
        setCommentText(textToSend);
        showToast(data.error || "Could not post reply", "error");
      }
    } catch {
      setComments((prev) => prev.filter((c) => c.id !== tempId));
      setCommentText(textToSend);
      showToast("Could not post reply", "error");
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    const res = await fetch(`/api/confessions/comments/${commentId}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      showToast("Comment removed.", "success");
    } else {
      showToast(data.error || "Failed to remove comment", "error");
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confession) return;
    if (reportReasons.length === 0 && !reportOther.trim()) {
      showToast("Select at least one reason.", "error");
      return;
    }
    setReporting(true);
    try {
      const fp = await getFingerprint();
      const res = await fetch(`/api/confessions/${confession.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reasons: reportReasons,
          other_reason: reportOther.trim(),
          fingerprint: fp,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Report submitted. Thank you for keeping campus safe.", "success");
        setReportOpen(false);
        setReportReasons([]);
        setReportOther("");
      } else {
        showToast(data.error || "Report failed", "error");
      }
    } finally {
      setReporting(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: "KnotSpot Confession", url });
        return;
      } catch {
        // ignore cancel
      }
    }
    await navigator.clipboard.writeText(url);
    showToast("Link copied!", "success");
  };

  return (
    <AppShell forceHideNav>
      <div className="mx-auto w-full max-w-[760px] pb-28 pt-0 sm:pt-1">
        <div className="sticky top-0 z-30 mb-1.5 flex items-center justify-between bg-[#fafafa]/95 px-2.5 py-1.5 backdrop-blur-md border-b border-[rgba(19,21,18,0.06)] sm:px-0 sm:py-2 sm:border-b-0">
          <Link
            href="/confessions"
            aria-label="Back to Confessions"
            title="Back to Confessions"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(19,21,18,0.12)] bg-white text-[#131512] hover:bg-[#eff4e4] no-underline"
          >
            <FilledIcon name="arrow_back" size={18} />
          </Link>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share confession"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(19,21,18,0.12)] bg-white text-[#131512] hover:bg-[#eff4e4] cursor-pointer"
              title="Share"
            >
              <FilledIcon name="share" size={16} />
            </button>
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              aria-label="Report confession"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#fecaca] bg-[#fef2f2] text-[#dc2626] hover:bg-[#fee2e2] cursor-pointer"
              title="Report"
            >
              <FilledIcon name="flag" size={16} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[24px] bg-white p-4 sm:p-6 animate-pulse">
              <div className="mb-4 flex items-center gap-3">
                <div className="h-11 w-11 rounded-full bg-[#eff4e4]" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-3.5 w-32 rounded-full bg-[#eff4e4]" />
                  <div className="h-2.5 w-20 rounded-full bg-[#f7f9f2]" />
                </div>
              </div>
              <div className="space-y-2.5">
                <div className="h-3.5 w-full rounded-full bg-[#eff4e4]" />
                <div className="h-3.5 w-11/12 rounded-full bg-[#eff4e4]" />
                <div className="h-3.5 w-3/4 rounded-full bg-[#eff4e4]" />
              </div>
              <div className="mt-5 flex items-center gap-2 border-t border-[rgba(19,21,18,0.06)] pt-4">
                <div className="h-7 w-14 rounded-full bg-[#eff4e4]" />
                <div className="h-7 w-20 rounded-full bg-[#eff4e4]" />
                <div className="h-7 w-7 rounded-full bg-[#eff4e4]" />
              </div>
            </div>
            <div className="space-y-2.5 px-2.5 sm:px-0">
              {[0, 1].map((idx) => (
                <div key={idx} className="flex items-start gap-3 rounded-2xl border border-[rgba(19,21,18,0.08)] bg-white p-4 animate-pulse">
                  <div className="h-9 w-9 rounded-full bg-[#eff4e4] shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-24 rounded-full bg-[#eff4e4]" />
                    <div className="h-3 w-4/5 rounded-full bg-[#f7f9f2]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : !confession ? (
          <div className="ks-card p-10 text-center">
            <h2 className="font-heading text-xl font-extrabold text-[#131512]">
              Confession not found
            </h2>
            <p className="mt-1 text-sm text-[#555d4e]">
              It may have been deleted or is awaiting moderation.
            </p>
            <Link
              href="/confessions"
              className="ks-btn-primary mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold no-underline"
            >
              Browse Confessions
            </Link>
          </div>
        ) : (
          <>
            <article className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-3 py-4 sm:p-6">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setAnonTarget({
                        type: "confession",
                        targetId: confession.id,
                        hasAccount: Boolean(confession.has_account),
                        isSelf: Boolean(confession.is_owner),
                        name: confession.display_name,
                        pic: confession.display_pic,
                      })
                    }
                    title="Tap for options"
                    className="rounded-full transition hover:scale-105 active:scale-95 cursor-pointer shrink-0"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={confession.display_pic}
                      alt={confession.display_name}
                      className="h-11 w-11 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                    />
                  </button>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-[#131512]">
                        {confession.display_name}
                      </span>
                      {confession.campus_display && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#eff4e4] px-2.5 py-0.5 text-xs font-bold text-[#466109]">
                          <FilledIcon name="location_on" size={13} className="text-[#466109]" />
                          {confession.campus_display}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[#555d4e]">
                      {new Date(confession.created_at).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {confession.author_email ? ` • ${confession.author_email}` : ""}
                    </p>
                  </div>
                </div>

                {confession.moderation_status !== "approved" && (
                  <span className="rounded-full bg-[#fef3c7] px-3 py-1 text-[11px] font-extrabold text-[#92400e]">
                    {confession.moderation_status.replace("_", " ")}
                  </span>
                )}
              </div>

              <p className="whitespace-pre-wrap text-base font-medium leading-relaxed text-[#131512]">
                {confession.content}
              </p>

              {confession.image && (
                <button
                  type="button"
                  onClick={() => setLightbox(true)}
                  className="mt-4 block w-full overflow-hidden rounded-2xl border border-[rgba(19,21,18,0.1)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={confession.image}
                    alt="Confession attachment"
                    className="max-h-[480px] w-full object-cover"
                  />
                </button>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(19,21,18,0.08)] pt-4">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { key: "heart", emoji: "❤️" },
                      { key: "skull", emoji: "💀" },
                      { key: "eyes", emoji: "👀" },
                      { key: "cry", emoji: "😭" },
                    ] as const
                  )
                    .filter((rx) => {
                      const count =
                        confession.reactions?.[rx.key] ??
                        (rx.key === "heart" ? confession.likes_count : 0);
                      return count > 0 || confession.user_reaction === rx.key;
                    })
                    .map((rx) => {
                      const active = confession.user_reaction === rx.key;
                      const count =
                        confession.reactions?.[rx.key] ??
                        (rx.key === "heart" ? confession.likes_count : 0);
                      return (
                        <button
                          key={rx.key}
                          type="button"
                          onClick={() => void handleDetailReact(rx.key)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-extrabold transition-all active:scale-90 cursor-pointer ${
                            active
                              ? "bg-[#c5eb52] text-[#131512] ring-1 ring-[#131512]/25"
                              : "bg-[#eff4e4] text-[#131512] hover:bg-[#e8f0d6]"
                          }`}
                        >
                          <span className="text-[12px] sm:text-[14px] leading-none">{rx.emoji}</span>
                          {count > 0 && <span>{count}</span>}
                        </button>
                      );
                    })}
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4e4] px-3.5 py-1.5 text-xs font-extrabold text-[#555d4e]">
                    <FilledIcon name="chat_bubble" size={15} />
                    {comments.length} Replies
                  </span>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setReactionMenuOpen((prev) => !prev)}
                      aria-label="Add reaction"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4]/80 text-[#7a8272] transition hover:bg-[#e8f0d6] hover:text-[#131512] active:scale-90 cursor-pointer"
                    >
                      <FilledIcon name="add_reaction" size={15} />
                    </button>
                    {reactionMenuOpen && (
                      <div className="animate-pop-in absolute bottom-full left-0 mb-2 z-20 flex items-center gap-1 rounded-full border border-[rgba(19,21,18,0.12)] bg-white p-1.5 shadow-[0_10px_28px_rgba(19,21,18,0.14)]">
                        {(
                          [
                            { key: "heart", emoji: "❤️" },
                            { key: "skull", emoji: "💀" },
                            { key: "eyes", emoji: "👀" },
                            { key: "cry", emoji: "😭" },
                          ] as const
                        ).map((rx) => {
                          const active = confession.user_reaction === rx.key;
                          return (
                            <button
                              key={rx.key}
                              type="button"
                              onClick={() => {
                                setReactionMenuOpen(false);
                                void handleDetailReact(rx.key);
                              }}
                              className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] sm:text-[15px] transition active:scale-90 cursor-pointer ${
                                active ? "bg-[#c5eb52]" : "hover:bg-[#eff4e4]"
                              }`}
                            >
                              {rx.emoji}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {confession.is_owner && (
                    <Link
                      href={`/confessions/${confession.id}/edit`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#eff4e4] px-3.5 py-2 text-xs font-extrabold text-[#131512] hover:bg-[#e8f0d6] no-underline"
                    >
                      <FilledIcon name="edit" size={16} />
                      Edit
                    </Link>
                  )}
                  {confession.can_delete && (
                    <button
                      type="button"
                      onClick={handleDeleteConfession}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#fef2f2] px-3.5 py-2 text-xs font-extrabold text-[#dc2626] hover:bg-[#fee2e2] cursor-pointer"
                    >
                      <FilledIcon name="delete" size={16} />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </article>

            {/* Comments List */}
            <section className="mt-4">
              <h2 className="mb-2.5 px-2.5 sm:px-0 font-heading text-base font-extrabold text-[#131512]">
                Replies ({comments.length})
              </h2>
              {commentsLoading && comments.length === 0 ? (
                <div className="space-y-2.5 px-2.5 sm:px-0">
                  {[0, 1].map((idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 rounded-2xl border border-[rgba(19,21,18,0.08)] bg-white p-4 animate-pulse"
                    >
                      <div className="h-9 w-9 rounded-full bg-[#eff4e4] shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-24 rounded-full bg-[#eff4e4]" />
                        <div className="h-3 w-4/5 rounded-full bg-[#f7f9f2]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : comments.length === 0 ? (
                <div className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-white p-6 text-center text-sm text-[#555d4e]">
                  No replies yet. Start the conversation below!
                </div>
              ) : (
                <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:space-y-3">
                  {comments.map((cm) => (
                    <div
                      key={cm.id}
                      className={`ks-msg-in flex items-start gap-3 bg-white p-3.5 sm:p-4 sm:rounded-2xl sm:border sm:border-[rgba(19,21,18,0.1)] transition-opacity duration-200 ${
                        cm._pending ? "opacity-55" : "opacity-100"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setAnonTarget({
                            type: "comment",
                            targetId: cm.id,
                            hasAccount: Boolean(cm.has_account),
                            isSelf: Boolean(cm.is_self),
                            name: cm.display_name,
                            pic: cm.display_pic,
                          })
                        }
                        title="Tap for options"
                        className="rounded-full transition hover:scale-105 active:scale-95 cursor-pointer shrink-0"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cm.display_pic}
                          alt={cm.display_name}
                          className="h-9 w-9 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setAnonTarget({
                                type: "comment",
                                targetId: cm.id,
                                hasAccount: Boolean(cm.has_account),
                                isSelf: Boolean(cm.is_self),
                                name: cm.display_name,
                                pic: cm.display_pic,
                              })
                            }
                            className="text-xs font-extrabold text-[#131512] hover:underline cursor-pointer text-left truncate"
                          >
                            {cm.display_name}
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] font-medium text-[#555d4e]">
                              {new Date(cm.created_at).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                              })}
                            </span>
                            {cm.can_delete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(cm.id)}
                                className="text-[#dc2626] hover:text-[#b91c1c] cursor-pointer"
                                title="Delete reply"
                              >
                                <FilledIcon name="delete" size={16} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setAnonTarget({
                                  type: "comment",
                                  targetId: cm.id,
                                  hasAccount: Boolean(cm.has_account),
                                  isSelf: Boolean(cm.is_self),
                                  name: cm.display_name,
                                  pic: cm.display_pic,
                                })
                              }
                              aria-label="Reply options"
                              title="Message / options"
                              className="flex h-7 w-7 items-center justify-center rounded-full text-[#555d4e] hover:bg-[#eff4e4] hover:text-[#131512] cursor-pointer transition"
                            >
                              <FilledIcon name="more_vert" size={17} />
                            </button>
                          </div>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-sm font-medium text-[#131512]">
                          {cm.content}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Fixed Bottom Comment Input Bar (lifts with mobile keyboard) */}
            <div
              style={{ bottom: `${keyboardOffset}px` }}
              className="fixed left-0 right-0 z-30 border-t border-[rgba(19,21,18,0.1)] bg-white/95 backdrop-blur-md transition-[bottom] duration-150 ease-out"
            >
              <form
                onSubmit={handleCommentSubmit}
                className="mx-auto flex w-full max-w-[760px] items-center gap-2 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] sm:px-4"
              >
                {authenticated && (
                  <button
                    type="button"
                    onClick={() => setCommentAnon((v) => !v)}
                    className={`flex h-10 w-10 sm:w-auto sm:px-3.5 shrink-0 items-center justify-center gap-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                      commentAnon
                        ? "bg-[#131512] text-[#c5eb52]"
                        : "border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] text-[#131512]"
                    }`}
                    title="Toggle anonymity"
                  >
                    <FilledIcon name={commentAnon ? "visibility_off" : "person"} size={17} />
                    <span className="hidden sm:inline">{commentAnon ? "Anon" : "Named"}</span>
                  </button>
                )}
                <textarea
                  autoFocus
                  rows={1}
                  value={commentText}
                  onChange={(e) => {
                    setCommentText(clampConsecutiveNewlines(e.target.value, 4));
                    e.currentTarget.style.height = "auto";
                    e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 112)}px`;
                  }}
                  placeholder="Write an anonymous reply..."
                  className="min-h-[40px] max-h-28 min-w-0 flex-1 resize-none rounded-[20px] border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-4 py-2 text-sm font-medium text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512] focus:bg-white leading-snug"
                />
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
                  aria-label="Send reply"
                  className="ks-btn-primary inline-flex h-10 w-10 sm:w-auto sm:px-4 shrink-0 items-center justify-center gap-1.5 text-xs font-extrabold disabled:opacity-50"
                >
                  {postingComment ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
                  ) : (
                    <FilledIcon name="send" size={17} />
                  )}
                  <span className="hidden sm:inline">
                    {postingComment ? "Sending..." : "Reply"}
                  </span>
                </button>
              </form>
            </div>
          </>
        )}
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setReportOpen(false)}
        >
          <form
            onSubmit={handleReportSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6 sm:rounded-[24px]"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FilledIcon name="flag" size={22} className="text-[#dc2626]" />
                <h3 className="font-heading text-lg font-extrabold text-[#131512]">
                  Report Confession
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>

            <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {CONFESSION_REPORT_REASONS.map((reason) => {
                const checked = reportReasons.includes(reason);
                return (
                  <label
                    key={reason}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-xs font-bold transition ${
                      checked
                        ? "border-[#dc2626] bg-[#fef2f2] text-[#991b1b]"
                        : "border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] text-[#131512]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setReportReasons((prev) =>
                          e.target.checked
                            ? [...prev, reason]
                            : prev.filter((r) => r !== reason)
                        )
                      }
                      className="h-4 w-4 accent-[#dc2626]"
                    />
                    {reason}
                  </label>
                );
              })}
            </div>

            <textarea
              value={reportOther}
              onChange={(e) => setReportOther(e.target.value)}
              placeholder="Additional details (optional)..."
              rows={2}
              className="mt-3 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-xs font-medium text-[#131512] outline-none focus:border-[#131512]"
            />

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="flex-1 rounded-xl bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reporting}
                className="flex-1 rounded-xl bg-[#dc2626] py-2.5 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer"
              >
                {reporting ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </form>
        </div>
      )}

      {lightbox && confession?.image && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightbox(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={confession.image}
            alt="Confession preview"
            className="max-h-[90vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}

      {/* Anonymous PFP Action Modal */}
      {anonTarget && (
        <div
          className="fixed inset-0 z-[10050] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setAnonTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-pop-in w-full max-w-sm rounded-t-[24px] sm:rounded-[24px] bg-white p-5 border border-[rgba(19,21,18,0.12)] shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={anonTarget.pic}
                alt={anonTarget.name}
                className="h-12 w-12 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
              />
              <div>
                <h3 className="text-base font-extrabold text-[#131512]">
                  {anonTarget.name}
                </h3>
                <p className="text-xs font-medium text-[#555d4e]">
                  {anonTarget.type === "comment" ? "Reply Author" : "Confession Author"}
                </p>
              </div>
            </div>

            {anonTarget.isSelf ? (
              <div className="rounded-2xl bg-[#f7f9f2] p-3.5 text-xs font-semibold text-[#555d4e]">
                This is your own {anonTarget.type === "comment" ? "reply" : "confession"}.
              </div>
            ) : !anonTarget.hasAccount ? (
              <div className="rounded-2xl border border-[#fde68a] bg-[#fffbeb] p-3.5 text-xs font-semibold text-[#92400e]">
                This person posted without signing in to an account, so private messaging isn&apos;t available.
              </div>
            ) : (
              <>
                <p className="text-xs font-medium text-[#555d4e]">
                  Start a private anonymous chat. Both identities stay hidden unless you manually reveal yourself.
                </p>
                <button
                  type="button"
                  disabled={startingAnonChat}
                  onClick={handleStartAnonChat}
                  className="ks-btn-primary w-full py-3 text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <FilledIcon name="chat_bubble" size={18} />
                  {startingAnonChat ? "Opening chat..." : "Message Anonymously"}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setAnonTarget(null)}
              className="w-full rounded-xl bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
