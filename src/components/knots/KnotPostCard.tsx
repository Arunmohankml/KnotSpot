"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { KNOT_CATEGORIES } from "@/lib/campus-config";

export interface KnotPostItem {
  id: number;
  slug: string;
  title: string;
  content: string;
  link: string;
  category: string;
  college: string;
  campus: string;
  campus_display: string;
  is_anonymous: boolean;
  is_edited: boolean;
  created_at: string;
  compact_age: string;
  author_id: number | null;
  author_email?: string;
  display_name: string;
  display_pic: string;
  upvote_count: number;
  comment_count: number;
  is_voted: boolean;
  solved_comment_id?: number | null;
  is_owner?: boolean;
  can_edit: boolean;
}

const CAT_STYLES: Record<string, string> = {
  doubts: "bg-[#e8f0d6] text-[#131512]",
  hostel_mess: "bg-[#fef3c7] text-[#92400e]",
  placements: "bg-[#dbeafe] text-[#1e40af]",
  rants: "bg-[#fee2e2] text-[#991b1b]",
  lost_found: "bg-[#f3e8ff] text-[#6b21a8]",
  question: "bg-[#e8f0d6] text-[#131512]",
  advice: "bg-[#eff4e4] text-[#131512]",
  information: "bg-[#eff4e4] text-[#131512]",
  discussion: "bg-[#e8f0d6] text-[#131512]",
  resources: "bg-[#eff4e4] text-[#131512]",
};

interface KnotPostCardProps {
  post: KnotPostItem;
  onVote: (post: KnotPostItem) => void;
  onDelete: (postId: number) => void;
  onReport: (postId: number) => void;
  onShare: (post: KnotPostItem) => void;
}

export function KnotPostCard({ post, onVote, onDelete, onReport, onShare }: KnotPostCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const postUrl = `/knots/${post.id}/${post.slug || "thread"}`;
  const catLabel =
    KNOT_CATEGORIES.find((c) => c.value === post.category)?.label || post.category || "";

  return (
    <article className="ks-msg-in relative flex flex-col bg-white p-4 sm:p-4 lg:h-full lg:rounded-[22px] lg:border lg:border-[rgba(19,21,18,0.11)] transition hover:border-[rgba(19,21,18,0.28)]">
      {/* Meta Row */}
      <div className="mb-2.5 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.display_pic}
            alt={post.display_name}
            className="h-9 w-9 shrink-0 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {post.author_id && !post.is_anonymous ? (
                <Link
                  href={`/profile/${post.author_id}`}
                  className="truncate text-xs font-extrabold text-[#131512] hover:text-[#131512] no-underline"
                >
                  {post.display_name}
                </Link>
              ) : (
                <span className="truncate text-xs font-extrabold text-[#131512]">
                  {post.display_name}
                </span>
              )}
              <span className="text-[11px] font-bold text-[#555d4e]">
                • {post.compact_age}
              </span>
              {post.is_edited && (
                <span className="text-[10px] font-bold uppercase tracking-wide text-[#555d4e]">
                  (edited)
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              {post.campus_display && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#555d4e]">
                  <FilledIcon name="school" size={12} className="text-[#131512]" />
                  {post.campus_display}
                </span>
              )}
              {catLabel && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                    CAT_STYLES[post.category] || "bg-[#eff4e4] text-[#131512]"
                  }`}
                >
                  {catLabel}
                </span>
              )}
              {post.solved_comment_id && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10px] font-extrabold text-[#15803d]">
                  <FilledIcon name="check_circle" size={11} />
                  Solved
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Overflow Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[#555d4e] hover:bg-[#eff4e4] hover:text-[#131512] cursor-pointer"
            aria-label="More options"
          >
            <FilledIcon name="more_horiz" size={20} />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-9 z-30 w-44 rounded-2xl border border-[rgba(19,21,18,0.12)] bg-white p-1.5 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onShare(post);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#131512] hover:bg-[#eff4e4] cursor-pointer"
                >
                  <FilledIcon name="share" size={16} />
                  Copy Link
                </button>
                {post.can_edit ? (
                  <>
                    <Link
                      href={`/knots/${post.id}/edit`}
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[#131512] hover:bg-[#eff4e4] no-underline"
                    >
                      <FilledIcon name="edit" size={16} />
                      Edit Knot
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(post.id);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#dc2626] hover:bg-[#fef2f2] cursor-pointer"
                    >
                      <FilledIcon name="delete" size={16} />
                      Delete Knot
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onReport(post.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#dc2626] hover:bg-[#fef2f2] cursor-pointer"
                  >
                    <FilledIcon name="flag" size={16} />
                    Report Knot
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Title & Body */}
      <Link href={postUrl} className="block flex-1 min-h-0 overflow-hidden no-underline">
        <h2 className="line-clamp-2 text-[17px] font-extrabold leading-snug text-[#131512] hover:text-[#131512]">
          {post.title}
        </h2>
        <div
          className="knot-rich-content mt-1.5 line-clamp-3 text-sm leading-relaxed text-[#555d4e] [&_h2]:text-base [&_h2]:font-extrabold [&_img]:mt-2 [&_img]:max-h-24 [&_img]:w-full [&_img]:rounded-2xl [&_img]:object-cover [&_li]:ml-4 [&_li]:list-disc"
          dangerouslySetInnerHTML={{ __html: post.content }}
        />
      </Link>

      {post.link && (
        <a
          href={post.link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 inline-flex max-w-full items-center gap-1.5 truncate rounded-xl border border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] px-3 py-1.5 text-xs font-bold text-[#131512] hover:border-[#131512] no-underline"
        >
          <FilledIcon name="link" size={15} />
          <span className="truncate">{post.link}</span>
        </a>
      )}

      {/* Action Bar */}
      <div className="mt-3 pt-2.5 flex items-center justify-between border-t border-[rgba(19,21,18,0.08)]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onVote(post)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
              post.is_voted
                ? "bg-[#c5eb52] text-[#131512]"
                : "bg-[#eff4e4] text-[#131512] hover:bg-[#e8f0d6]"
            }`}
          >
            <FilledIcon name="star" size={17} />
            {post.upvote_count}
          </button>
          <Link
            href={postUrl}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4e4] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] hover:bg-[#e8f0d6] no-underline"
          >
            <FilledIcon name="forum" size={16} />
            {post.comment_count}
          </Link>
        </div>

        <button
          type="button"
          onClick={() => onShare(post)}
          className="inline-flex items-center gap-1 rounded-full bg-[#eff4e4] px-3 py-1.5 text-xs font-extrabold text-[#131512] hover:bg-[#e8f0d6] cursor-pointer"
        >
          <FilledIcon name="ios_share" size={15} />
          Share
        </button>
      </div>
    </article>
  );
}
