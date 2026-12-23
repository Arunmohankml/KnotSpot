"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { KNOT_CATEGORIES, KNOT_REPORT_REASONS } from "@/lib/campus-config";
import { clampConsecutiveNewlines } from "@/lib/knots-suggestion";
import type { KnotPostItem } from "./KnotPostCard";

export interface KnotCommentNode {
  id: number;
  post_id: number;
  parent_id: number | null;
  content: string;
  is_deleted: boolean;
  is_edited: boolean;
  created_at: string;
  compact_age: string;
  author_id: number;
  author_name: string;
  author_pic: string;
  like_count: number;
  is_liked: boolean;
  can_edit: boolean;
  can_force_delete: boolean;
  depth: number;
  reply_count: number;
  replies: KnotCommentNode[];
}

export function KnotDetailClient({ postId }: { postId: string }) {
  const router = useRouter();
  const { authenticated, showToast, showConfirm } = useApp();

  const [post, setPost] = useState<KnotPostItem | null>(null);
  const [comments, setComments] = useState<KnotCommentNode[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [newComment, setNewComment] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  const [replyTargetId, setReplyTargetId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [postingReply, setPostingReply] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");

  const handleToggleSolved = async (commentId: number) => {
    if (!post) return;
    const res = await fetch(`/api/knots/${post.id}/solve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comment_id: commentId }),
    });
    const data = await res.json();
    if (data.success) {
      setPost((prev) => (prev ? { ...prev, solved_comment_id: data.solved_comment_id } : prev));
      showToast(data.solved_comment_id ? "Marked as Best Answer!" : "Unmarked Best Answer");
    }
  };

  const [reportTarget, setReportTarget] = useState<{
    type: "post" | "comment";
    id: number;
  } | null>(null);
  const [reportReason, setReportReason] = useState("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [expandedReplyIds, setExpandedReplyIds] = useState<Record<number, boolean>>({});
  const [commentsLoading, setCommentsLoading] = useState(true);

  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const loadThread = useCallback(
    async (p = page, silent = false) => {
      const append = p > 1 && !silent;
      if (append) setLoadingMore(true);
      else if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/knots/${postId}?page=${p}`, { cache: "no-store" });
        const data = await res.json();
        if (data.success) {
          setPost(data.post);
          try {
            sessionStorage.setItem(`ks_knot_preview_${postId}`, JSON.stringify(data.post));
          } catch {}
          const incoming: KnotCommentNode[] = data.comments || [];
          setComments((prev) => {
            if (!append) return incoming;
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...incoming.filter((x) => !seen.has(x.id))];
          });
          setTotalPages(data.total_pages || 1);
        } else {
          setPost(null);
        }
      } finally {
        if (!silent) setLoading(false);
        setLoadingMore(false);
        setCommentsLoading(false);
      }
    },
    [postId, page]
  );

  useEffect(() => {
    let seeded = false;
    if (page === 1) {
      try {
        const raw = sessionStorage.getItem(`ks_knot_preview_${postId}`);
        if (raw) {
          const p = JSON.parse(raw) as KnotPostItem;
          if (p && p.id) {
            setPost(p);
            setLoading(false);
            seeded = true;
          }
        }
      } catch {}
    }
    void loadThread(page, seeded);
  }, [page, postId, loadThread]);

  const handleVotePost = async () => {
    if (!post) return;
    if (!authenticated) {
      router.push(`/login?next=/knots/${post.id}`);
      return;
    }
    const snapshot = post;
    const nextVoted = !post.is_voted;
    const nextCount = nextVoted
      ? post.upvote_count + 1
      : Math.max(0, post.upvote_count - 1);
    setPost({ ...post, is_voted: nextVoted, upvote_count: nextCount });

    try {
      const res = await fetch(`/api/knots/${post.id}/vote`, { method: "POST" });
      const data = await res.json();
      if (data.success && data.data) {
        setPost((prev) =>
          prev ? { ...prev, is_voted: data.data.active, upvote_count: data.data.count } : prev
        );
      } else {
        setPost(snapshot);
      }
    } catch {
      setPost(snapshot);
    }
  };

  const handleDeletePost = async () => {
    if (!post) return;
    const ok = await showConfirm(
      "This Knot thread and all its comments will be permanently removed.",
      "Delete Knot?",
      "Delete"
    );
    if (!ok) return;
    const res = await fetch(`/api/knots/${post.id}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      showToast("Knot deleted.");
      router.push("/knots");
    } else {
      showToast(data.error || "Could not delete");
    }
  };

  const handleAddTopComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticated) {
      router.push(`/login?next=/knots/${postId}`);
      return;
    }
    if (!newComment.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/knots/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newComment.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setNewComment("");
        showToast("Comment posted!");
        void loadThread(1, true);
        setPage(1);
      } else {
        showToast(data.error || "Failed to comment");
      }
    } finally {
      setPostingComment(false);
    }
  };

  const handleSubmitReply = async (parentId: number) => {
    if (!authenticated) {
      router.push(`/login?next=/knots/${postId}`);
      return;
    }
    if (!replyText.trim() || postingReply) return;
    setPostingReply(true);
    try {
      const res = await fetch(`/api/knots/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyText.trim(), parent_id: parentId }),
      });
      const data = await res.json();
      if (data.success) {
        setReplyTargetId(null);
        setReplyText("");
        setExpandedReplyIds((prev) => ({ ...prev, [parentId]: true }));
        showToast("Reply posted!");
        void loadThread(page, true);
      } else {
        showToast(data.error || "Failed to reply");
      }
    } finally {
      setPostingReply(false);
    }
  };

  const handleLikeComment = async (commentId: number) => {
    if (!authenticated) {
      router.push(`/login?next=/knots/${postId}`);
      return;
    }
    const toggleNode = (nodes: KnotCommentNode[]): KnotCommentNode[] =>
      nodes.map((n) => ({
        ...n,
        ...(n.id === commentId
          ? {
              is_liked: !n.is_liked,
              like_count: !n.is_liked
                ? n.like_count + 1
                : Math.max(0, n.like_count - 1),
            }
          : {}),
        replies: n.replies ? toggleNode(n.replies) : [],
      }));

    setComments((prev) => toggleNode(prev));
    try {
      const res = await fetch(`/api/knots/comments/${commentId}/like`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        void loadThread(page, true);
      } else {
        void loadThread(page, true);
      }
    } catch {
      void loadThread(page, true);
    }
  };

  const handleSaveEditComment = async (commentId: number) => {
    if (!editingText.trim()) return;
    const res = await fetch(`/api/knots/comments/${commentId}/edit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: editingText.trim() }),
    });
    const data = await res.json();
    if (data.success) {
      setEditingCommentId(null);
      setEditingText("");
      showToast("Comment updated!");
      void loadThread(page, true);
    } else {
      showToast(data.error || "Update failed");
    }
  };

  const handleDeleteComment = async (commentId: number, force = false) => {
    const ok = await showConfirm(
      force
        ? "Permanently deletes this comment and its child tree."
        : "Comments with replies will be soft-deleted to preserve thread structure.",
      force ? "Force Delete Comment?" : "Delete Comment?",
      "Delete"
    );
    if (!ok) return;
    const res = await fetch(`/api/knots/comments/${commentId}/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ force }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Comment deleted.");
      void loadThread(page, true);
    } else {
      showToast(data.error || "Delete failed");
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    const endpoint =
      reportTarget.type === "post"
        ? `/api/knots/${reportTarget.id}/report`
        : `/api/knots/comments/${reportTarget.id}/report`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reportReason, details: reportDetails }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Report submitted.");
      setReportTarget(null);
      setReportDetails("");
    } else {
      showToast(data.error || "Could not submit report");
    }
  };

  const renderComment = (node: KnotCommentNode, isLastChild = true): React.ReactNode => {
    const isEditing = editingCommentId === node.id;
    const isReplying = replyTargetId === node.id;
    const totalReplies = node.replies?.length || 0;
    const isExpanded = Boolean(expandedReplyIds[node.id]);

    return (
      <div
        key={node.id}
        className={`ks-msg-in relative ${node.depth > 0 ? "mt-2.5 pl-5 sm:pl-7" : "mt-3"}`}
      >
        {/* Knotted thread connector for nested replies */}
        {node.depth > 0 && (
          <>
            {/* Vertical trunk line (stops at elbow for last child) */}
            <div
              className={`pointer-events-none absolute left-2 sm:left-3 top-0 w-[2px] bg-[rgba(19,21,18,0.22)] ${
                isLastChild ? "h-5" : "bottom-0"
              }`}
            />
            {/* Curved elbow + knot dot into the child reply */}
            <div className="pointer-events-none absolute left-2 sm:left-3 top-0 h-5 w-3.5 sm:w-4 rounded-bl-[12px] border-b-2 border-l-2 border-[rgba(19,21,18,0.25)]" />
            <div className="pointer-events-none absolute left-[4px] sm:left-[8px] top-[15px] h-2.5 w-2.5 rounded-full bg-[#9dc236] ring-2 ring-[#f7f9f2]" />
          </>
        )}

        <div
          className={`${
            post?.solved_comment_id === node.id
              ? "border-y border-x-0 sm:border sm:rounded-2xl border-[#22c55e] bg-[#f4fbf5] px-3 py-3 sm:p-4 ring-1 ring-[#22c55e]/20"
              : node.depth === 0
              ? "border-y border-x-0 sm:border sm:rounded-2xl border-[rgba(19,21,18,0.1)] bg-white px-3 py-3 sm:p-4"
              : "rounded-2xl border border-[rgba(19,21,18,0.09)] bg-white px-3 py-2.5 sm:p-3"
          }`}
        >
          {post?.solved_comment_id === node.id && (
            <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#15803d]">
              <FilledIcon name="check_circle" size={13} />
              Best Answer
            </div>
          )}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={node.author_pic}
                alt={node.author_name}
                className="h-7 w-7 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
              />
              <span className="text-xs font-extrabold text-[#131512]">{node.author_name}</span>
              <span className="text-[11px] font-bold text-[#555d4e]">
                • {node.compact_age}
              </span>
              {node.is_edited && !node.is_deleted && (
                <span className="text-[10px] font-bold text-[#555d4e]">(edited)</span>
              )}
            </div>

            {!node.is_deleted && (
              <div className="flex items-center gap-1">
                {node.can_edit && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCommentId(node.id);
                        setEditingText(node.content);
                      }}
                      className="rounded-lg p-1 text-[#555d4e] hover:text-[#131512] cursor-pointer"
                      title="Edit"
                    >
                      <FilledIcon name="edit" size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(node.id, false)}
                      className="rounded-lg p-1 text-[#555d4e] hover:text-[#dc2626] cursor-pointer"
                      title="Delete"
                    >
                      <FilledIcon name="delete" size={15} />
                    </button>
                  </>
                )}
                {node.can_force_delete && (
                  <button
                    type="button"
                    onClick={() => handleDeleteComment(node.id, true)}
                    className="rounded-lg p-1 text-[#dc2626] hover:bg-[#fef2f2] cursor-pointer"
                    title="Force Delete (Mod)"
                  >
                    <FilledIcon name="delete_forever" size={15} />
                  </button>
                )}
                {!node.can_edit && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!authenticated) {
                        router.push(`/login?next=/knots/${postId}`);
                        return;
                      }
                      setReportTarget({ type: "comment", id: node.id });
                    }}
                    className="rounded-lg p-1 text-[#555d4e] hover:text-[#dc2626] cursor-pointer"
                    title="Report"
                  >
                    <FilledIcon name="flag" size={15} />
                  </button>
                )}
              </div>
            )}
          </div>

          {node.is_deleted ? (
            <p className="mt-2 text-xs italic text-[#555d4e]">
              [Comment deleted by author]
            </p>
          ) : isEditing ? (
            <div className="mt-2 space-y-2">
              <textarea
                value={editingText}
                onChange={(e) => setEditingText(e.target.value)}
                rows={2}
                className="w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-2.5 text-sm text-[#131512] outline-none focus:border-[#131512]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCommentId(null)}
                  className="rounded-lg bg-[#eff4e4] px-3 py-1 text-xs font-bold text-[#131512] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveEditComment(node.id)}
                  className="rounded-lg bg-[#c5eb52] px-3 py-1 text-xs font-extrabold text-[#131512] cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-2 whitespace-pre-wrap text-sm font-medium text-[#131512]">
              {node.content}
            </p>
          )}

          {!node.is_deleted && (
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleLikeComment(node.id)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold cursor-pointer ${
                  node.is_liked
                    ? "bg-[#c5eb52] text-[#131512]"
                    : "bg-[#eff4e4] text-[#555d4e] hover:text-[#131512]"
                }`}
              >
                <FilledIcon name="favorite" size={13} />
                {node.like_count}
              </button>
              <button
                type="button"
                onClick={() => {
                  setReplyTargetId(isReplying ? null : node.id);
                  setReplyText("");
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#eff4e4] px-2.5 py-1 text-[11px] font-extrabold text-[#555d4e] hover:text-[#131512] cursor-pointer"
              >
                <FilledIcon name="reply" size={14} />
                Reply
              </button>
              {totalReplies > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedReplyIds((prev) => ({
                      ...prev,
                      [node.id]: !isExpanded,
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-[#e8f0d6] px-2.5 py-1 text-[11px] font-extrabold text-[#466109] hover:text-[#131512] cursor-pointer"
                >
                  <FilledIcon
                    name={isExpanded ? "expand_less" : "expand_more"}
                    size={14}
                  />
                  {isExpanded
                    ? totalReplies === 1
                      ? "Hide reply"
                      : "Hide replies"
                    : totalReplies === 1
                    ? "View reply"
                    : `View ${totalReplies} replies`}
                </button>
              )}
              {(post?.is_owner || post?.can_edit) && (
                <button
                  type="button"
                  onClick={() => handleToggleSolved(node.id)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold cursor-pointer ${
                    post?.solved_comment_id === node.id
                      ? "bg-[#dcfce7] text-[#15803d]"
                      : "bg-[#eff4e4] text-[#555d4e] hover:text-[#131512]"
                  }`}
                >
                  <FilledIcon name="check_circle" size={13} />
                  {post?.solved_comment_id === node.id ? "Best Answer" : "Mark Solved"}
                </button>
              )}
            </div>
          )}

          {isReplying && (
            <div className="mt-3 flex items-end gap-2 animate-slide-up">
              <textarea
                autoFocus
                rows={1}
                value={replyText}
                onChange={(e) => {
                  setReplyText(clampConsecutiveNewlines(e.target.value, 4));
                  e.currentTarget.style.height = "auto";
                  e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 96)}px`;
                }}
                placeholder={`Reply to ${node.author_name}...`}
                className="min-h-[36px] max-h-24 min-w-0 flex-1 resize-none rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 py-2 text-xs font-medium text-[#131512] outline-none focus:border-[#131512] leading-snug"
              />
              <button
                type="button"
                disabled={postingReply || !replyText.trim()}
                onClick={() => handleSubmitReply(node.id)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#c5eb52] px-3.5 text-xs font-extrabold text-[#131512] cursor-pointer disabled:opacity-50"
              >
                {postingReply && (
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
                )}
                {postingReply ? "Posting..." : "Post"}
              </button>
            </div>
          )}
        </div>

        {/* Children: smooth GPU expand/collapse with knot line when "View reply" is toggled */}
        {totalReplies > 0 && (
          <div className="ks-collapse" data-open={isExpanded ? "true" : "false"}>
            <div>
              {node.replies.map((child, idx) =>
                renderComment(child, idx === node.replies.length - 1)
              )}
            </div>
          </div>
        )}
        {node.depth >= 3 && node.reply_count > 0 && (
          <Link
            href={`/knots/replies/${node.id}`}
            className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#e8f0d6] px-3 py-1 text-xs font-extrabold text-[#131512] hover:bg-[#c5eb52] no-underline"
          >
            <FilledIcon name="subdirectory_arrow_right" size={15} />
            Continue thread ({node.reply_count} more replies)
          </Link>
        )}
      </div>
    );
  };

  const catLabel =
    KNOT_CATEGORIES.find((c) => c.value === post?.category)?.label || post?.category || "";

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[820px] pb-16 pt-0">
        <div className="mb-2.5 px-2.5 sm:px-0 flex items-center justify-between">
          <Link
            href="/knots"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3.5 py-2 text-xs font-extrabold text-[#131512] no-underline"
          >
            <FilledIcon name="arrow_back" size={17} />
            All Knots
          </Link>
          {post && (
            <div className="flex items-center gap-2">
              {post.can_edit && (
                <>
                  <Link
                    href={`/knots/${post.id}/edit`}
                    className="inline-flex items-center gap-1 rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-3 py-2 text-xs font-extrabold text-[#131512] no-underline"
                  >
                    <FilledIcon name="edit" size={15} />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={handleDeletePost}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3 py-2 text-xs font-extrabold text-[#dc2626] cursor-pointer"
                  >
                    <FilledIcon name="delete" size={15} />
                    Delete
                  </button>
                </>
              )}
              {!post.can_edit && (
                <button
                  type="button"
                  onClick={() => {
                    if (!authenticated) {
                      router.push(`/login?next=/knots/${post.id}`);
                      return;
                    }
                    setReportTarget({ type: "post", id: post.id });
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs font-extrabold text-[#dc2626] cursor-pointer"
                >
                  <FilledIcon name="flag" size={15} />
                  Report
                </button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">
            <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[24px] bg-white p-4 sm:p-6 animate-pulse">
              <div className="mb-4 flex items-center gap-3">
                <div className="h-11 w-11 rounded-full bg-[#eff4e4]" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-3.5 w-36 rounded-full bg-[#eff4e4]" />
                  <div className="h-2.5 w-24 rounded-full bg-[#f7f9f2]" />
                </div>
              </div>
              <div className="h-5 w-3/4 rounded-full bg-[#eff4e4] mb-3" />
              <div className="space-y-2">
                <div className="h-3.5 w-full rounded-full bg-[#f7f9f2]" />
                <div className="h-3.5 w-5/6 rounded-full bg-[#f7f9f2]" />
              </div>
              <div className="mt-5 flex items-center gap-2 border-t border-[rgba(19,21,18,0.06)] pt-4">
                <div className="h-8 w-20 rounded-full bg-[#eff4e4]" />
                <div className="h-8 w-24 rounded-full bg-[#eff4e4]" />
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
        ) : !post ? (
          <div className="ks-card p-10 text-center">
            <h2 className="font-heading text-xl font-extrabold text-[#131512]">
              Knot not found
            </h2>
            <Link
              href="/knots"
              className="ks-btn-primary mt-4 inline-flex px-4 py-2 text-xs font-extrabold no-underline"
            >
              Return to Knots
            </Link>
          </div>
        ) : (
          <>
            <article className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-3 py-3.5 sm:p-6">
              <div className="mb-4 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.display_pic}
                  alt={post.display_name}
                  className="h-11 w-11 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#131512]">
                      {post.display_name}
                    </span>
                    <span className="text-xs font-bold text-[#555d4e]">
                      • {post.compact_age}
                    </span>
                    {post.is_edited && (
                      <span className="text-[11px] font-bold text-[#555d4e]">(edited)</span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    {post.campus_display && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#555d4e]">
                        <FilledIcon name="school" size={13} className="text-[#466109]" />
                        {post.campus_display}
                      </span>
                    )}
                    {catLabel && (
                      <span className="rounded-full bg-[#e8f0d6] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#131512]">
                        {catLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <h1 className="font-heading text-2xl font-extrabold text-[#131512]">{post.title}</h1>

              <div
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  if (target.tagName === "IMG") {
                    setLightboxSrc((target as HTMLImageElement).src);
                  }
                }}
                className="mt-4 space-y-3 text-[15px] leading-relaxed text-[#131512] [&_.knot-inline-heading]:mt-3 [&_.knot-inline-heading]:block [&_.knot-inline-heading]:text-lg [&_.knot-inline-heading]:font-extrabold [&_a]:text-[#466109] [&_a]:underline [&_h2]:text-lg [&_h2]:font-extrabold [&_img]:my-3 [&_img]:max-h-[460px] [&_img]:w-full [&_img]:cursor-zoom-in [&_img]:rounded-2xl [&_img]:object-cover [&_li]:ml-5 [&_li]:list-disc"
                dangerouslySetInnerHTML={{ __html: post.content }}
              />

              {post.link && (
                <a
                  href={post.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex max-w-full items-center gap-2 rounded-2xl border border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] px-4 py-2.5 text-xs font-extrabold text-[#466109] hover:border-[#131512] no-underline"
                >
                  <FilledIcon name="open_in_new" size={16} />
                  <span className="truncate">{post.link}</span>
                </a>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(19,21,18,0.08)] pt-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleVotePost}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition cursor-pointer ${
                      post.is_voted
                        ? "bg-[#c5eb52] text-[#131512]"
                        : "bg-[#eff4e4] text-[#131512] hover:bg-[#e8f0d6]"
                    }`}
                  >
                    <FilledIcon name="star" size={18} />
                    {post.upvote_count} Stars
                  </button>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4e4] px-4 py-2 text-xs font-extrabold text-[#555d4e]">
                    <FilledIcon name="forum" size={17} />
                    {post.comment_count} Comments
                  </span>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(window.location.href);
                    showToast("Link copied!");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4e4] px-4 py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
                >
                  <FilledIcon name="share" size={16} />
                  Share
                </button>
              </div>
            </article>

            {/* Add Top-Level Comment */}
            <form
              onSubmit={handleAddTopComment}
              className="mt-2.5 border-y border-x-0 sm:border sm:rounded-[20px] border-[rgba(19,21,18,0.11)] bg-white px-3 py-3.5 sm:p-4"
            >
              <textarea
                autoFocus
                value={newComment}
                onChange={(e) => setNewComment(clampConsecutiveNewlines(e.target.value, 4))}
                rows={3}
                placeholder={
                  authenticated
                    ? "Join the conversation..."
                    : "Sign in to reply to this Knot..."
                }
                className="w-full resize-none rounded-xl sm:rounded-2xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-sm font-medium text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512] focus:bg-white"
              />
              <div className="mt-2.5 flex justify-end">
                <button
                  type="submit"
                  disabled={postingComment || !newComment.trim()}
                  className="ks-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs font-extrabold disabled:opacity-50"
                >
                  {postingComment ? (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
                  ) : (
                    <FilledIcon name="send" size={15} />
                  )}
                  {postingComment ? "Posting..." : "Post Comment"}
                </button>
              </div>
            </form>

            {/* Comments Tree */}
            <div className="mt-3">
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
                <div className="border-y border-x-0 sm:border sm:rounded-2xl border-[rgba(19,21,18,0.1)] bg-white p-6 sm:p-8 text-center text-sm font-medium text-[#555d4e]">
                  No comments yet. Be the first to weigh in!
                </div>
              ) : (
                comments.map((c) => renderComment(c))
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
                      "Show More Comments"
                    )}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Report Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setReportTarget(null)}
        >
          <form
            onSubmit={submitReport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6 sm:rounded-[24px]"
          >
            <h3 className="mb-3 font-heading text-lg font-extrabold text-[#131512]">
              Report {reportTarget.type === "post" ? "Knot" : "Comment"}
            </h3>
            <div className="space-y-2">
              {KNOT_REPORT_REASONS.map((r) => (
                <label
                  key={r.value}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-xs font-bold ${
                    reportReason === r.value
                      ? "border-[#dc2626] bg-[#fef2f2] text-[#991b1b]"
                      : "border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] text-[#131512]"
                  }`}
                >
                  <input
                    type="radio"
                    name="knot_report_reason"
                    checked={reportReason === r.value}
                    onChange={() => setReportReason(r.value)}
                    className="accent-[#dc2626]"
                  />
                  {r.label}
                </label>
              ))}
            </div>
            <textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              rows={2}
              placeholder="Optional details..."
              className="mt-3 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-xs text-[#131512] outline-none"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="flex-1 rounded-xl bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#dc2626] py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxSrc(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxSrc}
            alt="Full preview"
            className="max-h-[90vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </AppShell>
  );
}
