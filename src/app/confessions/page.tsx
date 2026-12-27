"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { useApp, getFingerprint } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { AppFooter } from "@/components/ui/AppFooter";
import { CAMPUS_CHOICES, getOrgGroups } from "@/lib/campus-config";
import { clampConsecutiveNewlines, shouldSuggestKnots, type KnotsSuggestionResult } from "@/lib/knots-suggestion";
import { getCached, setCached } from "@/lib/swr-cache";

interface ConfessionItem {
  id: number;
  content: string;
  image: string | null;
  campus: string;
  campus_display: string;
  is_anonymous: boolean;
  display_name: string;
  display_pic: string;
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
  user_reaction?: string | null;
  reactions?: { heart: number; skull: number; eyes: number; cry: number };
  created_at: string;
  author_email?: string;
  is_bot?: boolean;
  is_owner?: boolean;
  has_account?: boolean;
  can_edit: boolean;
}

function formatRelative(iso: string) {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function ConfessionsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { authenticated, user, showToast, showConfirm, checkAndShowWarning } = useApp();

  const [sort, setSort] = useState<"latest" | "top">(
    searchParams.get("sort") === "top" ? "top" : "latest"
  );
  const [college, setCollege] = useState<string>(searchParams.get("college") ?? "");
  const [filterReady, setFilterReady] = useState<boolean>(() => searchParams.has("college"));
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get("page") || 1)));

  const [items, setItems] = useState<ConfessionItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const bottomSentinelRef = useRef<HTMLDivElement>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [content, setContent] = useState("");
  const [campus, setCampus] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [knotsPrompt, setKnotsPrompt] = useState<KnotsSuggestionResult | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [openReactionId, setOpenReactionId] = useState<number | null>(null);
  const [anonTarget, setAnonTarget] = useState<{
    confessionId: number;
    hasAccount: boolean;
    isSelf: boolean;
    name: string;
    pic: string;
  } | null>(null);
  const [startingAnonChat, setStartingAnonChat] = useState(false);

  const handleStartAnonChat = async () => {
    if (!anonTarget) return;
    if (!authenticated) {
      router.push("/login?next=/confessions");
      return;
    }
    setStartingAnonChat(true);
    try {
      const res = await fetch("/api/chat/anon/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confession_id: anonTarget.confessionId }),
      });
      const data = await res.json();
      if (data.success && data.chat_url) {
        setAnonTarget(null);
        router.push(data.chat_url);
      } else {
        showToast(data.error || "Could not start anonymous chat");
      }
    } finally {
      setStartingAnonChat(false);
    }
  };

  const orgOptions = [
    { value: "", label: "All Campuses" },
    ...Object.keys(getOrgGroups()).map((code) => ({ value: code, label: code })),
  ];

  const campusOptions = [
    { value: "", label: "No specific campus" },
    ...CAMPUS_CHOICES.map((name) => ({ value: name, label: name })),
  ];

  const loadConfessions = useCallback(
    async (s: string, col: string, p: number, append = false, silent = false) => {
      const cacheKey = `conf_${s}_${col}_p1`;
      const cached = !append && p === 1 ? getCached<{ items: ConfessionItem[]; total_pages: number; has_next: boolean }>(cacheKey, 5 * 60 * 1000) : null;
      if (cached) {
        setItems(cached.items);
        setTotalPages(cached.total_pages);
        setHasNext(cached.has_next);
        setLoading(false);
      } else if (append) {
        setLoadingMore(true);
      } else if (!silent) {
        setLoading(true);
      }
      try {
        const qs = new URLSearchParams();
        qs.set("sort", s);
        qs.set("college", col);
        qs.set("page", String(p));
        const res = await fetch(`/api/confessions?${qs.toString()}`, { cache: "no-store" });
        const data = await res.json();
        if (data.success) {
          const incoming: ConfessionItem[] = data.confessions || [];
          try {
            incoming.forEach((c) => {
              sessionStorage.setItem(`ks_conf_preview_${c.id}`, JSON.stringify(c));
            });
          } catch {}
          setItems((prev) => {
            if (!append) return incoming;
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...incoming.filter((x) => !seen.has(x.id))];
          });
          setTotalPages(data.total_pages || 1);
          setHasNext(Boolean(data.has_next));
          if (!append && p === 1) {
            setCached(cacheKey, {
              items: incoming,
              total_pages: data.total_pages || 1,
              has_next: Boolean(data.has_next),
            });
          }
          if (data.college !== undefined && col === "" && data.college !== "") {
            try {
              localStorage.setItem("ks_conf_college", data.college);
            } catch {}
            setCollege(data.college);
          }
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!searchParams.has("college")) {
      try {
        const saved = localStorage.getItem("ks_conf_college");
        if (saved) setCollege(saved);
      } catch {}
    }
    setFilterReady(true);
  }, [searchParams]);

  useEffect(() => {
    if (!filterReady) return;
    void loadConfessions(sort, college, page, page > 1);
  }, [filterReady, sort, college, page, loadConfessions]);

  useEffect(() => {
    if (!hasNext || loading || loadingMore) return;
    const target = bottomSentinelRef.current;
    if (!target) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setPage((p) => p + 1);
        }
      },
      { rootMargin: "240px 0px", threshold: 0.01 }
    );
    obs.observe(target);
    return () => obs.disconnect();
  }, [hasNext, loading, loadingMore]);

  useEffect(() => {
    void checkAndShowWarning(
      "confessions_warning",
      "Confess Responsibly",
      "Keep confessions anonymous, fun, and respectful. Defamation, harassment, or naming private individuals leads to permanent bans.",
      "I Understand"
    );
  }, [checkAndShowWarning]);

  useEffect(() => {
    if (user?.profile?.campus && !campus) {
      setCampus(user.profile.campus);
    }
  }, [user?.profile?.campus, campus]);

  const updateQuery = (nextSort: "latest" | "top", nextCollege: string, nextPage: number) => {
    try {
      localStorage.setItem("ks_conf_college", nextCollege);
    } catch {}
    setSort(nextSort);
    setCollege(nextCollege);
    setPage(nextPage);
    const qs = new URLSearchParams();
    qs.set("sort", nextSort);
    if (nextCollege) qs.set("college", nextCollege);
    if (nextPage > 1) qs.set("page", String(nextPage));
    router.replace(`/confessions?${qs.toString()}`);
  };

  const CONF_REACTIONS = [
    { key: "heart", emoji: "❤️" },
    { key: "skull", emoji: "💀" },
    { key: "eyes", emoji: "👀" },
    { key: "cry", emoji: "😭" },
  ] as const;

  const handleReact = async (item: ConfessionItem, reactionKey: "heart" | "skull" | "eyes" | "cry") => {
    const prevReaction = item.user_reaction ?? null;
    const prevReactions: Record<"heart" | "skull" | "eyes" | "cry", number> = {
      heart: item.reactions?.heart ?? item.likes_count ?? 0,
      skull: item.reactions?.skull ?? 0,
      eyes: item.reactions?.eyes ?? 0,
      cry: item.reactions?.cry ?? 0,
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

    setItems((prev) =>
      prev.map((c) =>
        c.id === item.id
          ? {
              ...c,
              likes_count: nextLikesCount,
              is_liked: Boolean(nextReaction),
              user_reaction: nextReaction,
              reactions: nextReactions,
            }
          : c
      )
    );

    try {
      const res = await fetch(`/api/confessions/${item.id}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reaction: reactionKey }),
      });
      const data = await res.json();
      if (data.success) {
        setItems((prev) =>
          prev.map((c) =>
            c.id === item.id
              ? {
                  ...c,
                  likes_count: data.likes_count,
                  is_liked: Boolean(data.user_reaction),
                  user_reaction: data.user_reaction,
                  reactions: data.reactions,
                }
              : c
          )
        );
      } else {
        setItems((prev) => prev.map((c) => (c.id === item.id ? item : c)));
        showToast(data.error || "Failed to react");
      }
    } catch {
      setItems((prev) => prev.map((c) => (c.id === item.id ? item : c)));
      showToast("Failed to react");
    }
  };

  const handleDelete = async (id: number) => {
    const ok = await showConfirm(
      "This confession and its comments will be permanently removed.",
      "Delete Confession?",
      "Delete"
    );
    if (!ok) return;
    const res = await fetch(`/api/confessions/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      setItems((prev) => prev.filter((c) => c.id !== id));
      showToast("Confession deleted.");
    } else {
      showToast(data.error || "Could not delete confession");
    }
  };

  const submitConfessionNow = async () => {
    setSubmitting(true);
    try {
      const fp = await getFingerprint();
      const form = new FormData();
      form.append("content", content.trim());
      form.append("campus", campus);
      form.append("is_anonymous", isAnonymous ? "true" : "false");
      form.append("fingerprint", fp);
      const res = await fetch("/api/confessions/create", { method: "POST", body: form });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || "Confession posted!");
        setContent("");
        setCreateOpen(false);
        void loadConfessions(sort, college, 1, false, true);
        setPage(1);
      } else {
        showToast(data.error || "Could not post confession.");
      }
    } catch {
      showToast("Network error while posting.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      showToast("Write something before posting!");
      return;
    }
    const check = shouldSuggestKnots(content);
    if (check.suggest) {
      setKnotsPrompt(check);
      return;
    }
    await submitConfessionNow();
  };

  const handleMoveToKnots = () => {
    const escaped = content
      .trim()
      .split(/\n+/)
      .map(
        (line) =>
          `<p>${line
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")}</p>`
      )
      .join("");
    try {
      localStorage.setItem(
        "knotDraft",
        JSON.stringify({
          title: "",
          contentHtml: escaped,
          category: knotsPrompt?.suggestedCategory || "discussion",
        })
      );
    } catch {
      // ignore storage error
    }
    setKnotsPrompt(null);
    setCreateOpen(false);
    router.push(authenticated ? "/knots/create" : "/login?next=/knots/create");
  };

  const ComposerCard = (
    <form
      onSubmit={handleCreateSubmit}
      className="rounded-[20px] border border-[rgba(19,21,18,0.1)] bg-white p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-[#131512]">
            Drop a Confession
          </h2>
          <p className="text-xs font-medium text-[#555d4e]">
            Genuine crushes, secrets &amp; campus stories only
          </p>
        </div>
        {authenticated && (
          <button
            type="button"
            onClick={() => setIsAnonymous((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              isAnonymous
                ? "bg-[#c5eb52] text-[#131512]"
                : "border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] text-[#131512]"
            }`}
          >
            <FilledIcon name={isAnonymous ? "visibility_off" : "person"} size={15} />
            {isAnonymous ? "Anonymous" : "Public Name"}
          </button>
        )}
      </div>

      <textarea
        autoFocus
        value={content}
        onChange={(e) => setContent(clampConsecutiveNewlines(e.target.value, 4))}
        placeholder="Confess a crush, secret, or unspoken thought — no friend/date ads or Q&A..."
        rows={4}
        maxLength={2000}
        className="w-full resize-none rounded-2xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3.5 text-sm font-medium text-[#131512] placeholder-[#7a8272] outline-none transition focus:border-[#131512] focus:bg-white"
      />

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <div className="min-w-[160px] flex-1">
          <CustomSelect
            value={campus}
            onChange={setCampus}
            options={campusOptions}
            placeholder="Select Campus"
            compact
          />
        </div>
        <button
          type="submit"
          disabled={submitting || !content.trim()}
          className="ks-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-extrabold disabled:opacity-50"
        >
          <FilledIcon name="send" size={16} />
          {submitting ? "Posting..." : "Confess"}
        </button>
      </div>
    </form>
  );

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1220px] pb-20 pt-0 sm:pt-1">
        <MobilePageHeader title="Confessions" />

        {/* Header Bar */}
        <div className="hidden lg:flex mb-4 items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#131512] sm:text-3xl">
              Whispered Across Campus
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="ks-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold lg:hidden"
          >
            <FilledIcon name="add_circle" size={18} />
            Confess
          </button>
        </div>

        {/* Unauthenticated Banner */}
        {!authenticated && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-y border-x-0 sm:border sm:rounded-[20px] border-[rgba(19,21,18,0.12)] bg-[#e8f0d6] px-3 py-3 sm:px-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#131512] text-[#c5eb52] shrink-0">
                <FilledIcon name="favorite" size={20} />
              </div>
              <div>
                <p className="text-sm font-extrabold text-[#131512]">
                  Want to match &amp; chat with students on campus?
                </p>
                <p className="text-xs font-medium text-[#555d4e]">
                  Sign in with your college or Google account to unlock KnotSpot matching.
                </p>
              </div>
            </div>
            <Link
              href="/login"
              className="rounded-full bg-[#c5eb52] border border-[rgba(19,21,18,0.14)] px-4 py-2 text-xs font-extrabold text-[#131512] no-underline hover:bg-[#b5df3c]"
            >
              Sign In
            </Link>
          </div>
        )}

        {/* Desktop 2-column sticky layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
          {/* Left Sticky Sidebar (Desktop) */}
          <aside className="hidden space-y-4 lg:sticky lg:top-6 lg:block">
            {ComposerCard}

            <div className="rounded-[22px] border border-[rgba(19,21,18,0.1)] bg-white p-5">
              <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#131512]">
                <FilledIcon name="tune" size={16} className="text-[#131512]" />
                Feed Controls
              </h3>
              <SegmentedTabs
                activeId={sort}
                onChange={(next) => updateQuery(next, college, 1)}
                rounded="2xl"
                className="mb-3"
                items={[
                  { id: "latest", label: "Latest", icon: "schedule" },
                  { id: "top", label: "Top Liked", icon: "whatshot" },
                ]}
              />
              <CustomSelect
                value={college}
                onChange={(val) => updateQuery(sort, val, 1)}
                options={orgOptions}
                placeholder="All Campuses"
              />
            </div>
          </aside>

          {/* Main Confessions Stream */}
          <div className="space-y-3 sm:space-y-4">
            {/* Mobile Filter Strip */}
            <div className="sticky top-[52px] z-20 flex flex-wrap items-center gap-2 border-y border-x-0 sm:border sm:rounded-2xl border-[rgba(19,21,18,0.1)] bg-white/95 px-2.5 py-2 backdrop-blur-md lg:hidden">
              <SegmentedTabs
                activeId={sort}
                onChange={(next) => updateQuery(next, college, 1)}
                rounded="2xl"
                className="w-[180px]"
                items={[
                  { id: "latest", label: "Latest", icon: "schedule" },
                  { id: "top", label: "Top", icon: "whatshot" },
                ]}
              />
              <div className="min-w-[130px] flex-1">
                <CustomSelect
                  value={college}
                  onChange={(val) => updateQuery(sort, val, 1)}
                  options={orgOptions}
                  placeholder="All Campuses"
                  compact
                />
              </div>
            </div>

            {loading ? (
              <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 bg-white lg:border-0 lg:bg-transparent lg:divide-y-0 lg:space-y-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="bg-white p-4 lg:rounded-[18px] lg:border lg:border-[rgba(19,21,18,0.09)] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-full ks-shimmer shrink-0" />
                        <div className="h-3.5 w-24 rounded-full ks-shimmer" />
                      </div>
                      <div className="h-5 w-16 rounded-full ks-shimmer" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-3.5 w-full rounded-full ks-shimmer" />
                      <div className="h-3.5 w-4/5 rounded-full ks-shimmer" />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <div className="h-7 w-14 rounded-full ks-shimmer" />
                      <div className="h-7 w-14 rounded-full ks-shimmer" />
                    </div>
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="ks-card p-10 text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f0d6] text-[#131512]">
                  <FilledIcon name="theater_comedy" size={28} />
                </div>
                <h3 className="text-lg font-extrabold text-[#131512]">
                  No confessions here yet
                </h3>
                <p className="mt-1 text-sm text-[#555d4e]">
                  Be the first to drop a confession for this campus filter.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[rgba(19,21,18,0.1)] border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.1)] bg-white lg:bg-transparent lg:border-0 lg:divide-y-0 lg:grid lg:grid-cols-1 lg:gap-4">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="ks-msg-in group flex flex-col bg-white p-4 sm:p-5 lg:rounded-[22px] lg:border lg:border-[rgba(19,21,18,0.11)] transition hover:border-[rgba(19,21,18,0.28)]"
                  >
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setAnonTarget({
                              confessionId: item.id,
                              hasAccount: Boolean(item.has_account),
                              isSelf: Boolean(item.is_owner),
                              name: item.display_name,
                              pic: item.display_pic,
                            })
                          }
                          title="Tap for options"
                          className="rounded-full transition hover:scale-105 active:scale-95 cursor-pointer shrink-0"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.display_pic}
                            alt={item.display_name}
                            className="h-10 w-10 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                          />
                        </button>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold text-[#131512]">
                              {item.display_name}
                            </span>
                            {item.is_bot && (
                              <span className="rounded-full bg-[#131512] px-2 py-0.5 text-[9.5px] font-black text-[#c5eb52]">
                                BOT
                              </span>
                            )}
                            {item.campus_display && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#eff4e4] px-2.5 py-0.5 text-[11px] font-bold text-[#131512]">
                                <FilledIcon name="location_on" size={12} className="text-[#131512]" />
                                {item.campus_display}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-semibold text-[#555d4e]">
                            {formatRelative(item.created_at)}
                            {item.author_email ? ` • ${item.author_email}` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {item.can_edit && (
                          <>
                            <Link
                              href={`/confessions/${item.id}/edit`}
                              className="flex h-8 w-8 items-center justify-center rounded-xl text-[#555d4e] hover:bg-[#eff4e4] hover:text-[#131512]"
                              title="Edit"
                            >
                              <FilledIcon name="edit" size={17} />
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="flex h-8 w-8 items-center justify-center rounded-xl text-[#555d4e] hover:bg-[#fef2f2] hover:text-[#dc2626] cursor-pointer"
                              title="Delete"
                            >
                              <FilledIcon name="delete" size={17} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <Link href={`/confessions/${item.id}`} className="block flex-1 min-h-0 no-underline">
                      <p className="line-clamp-5 whitespace-pre-wrap text-[15px] font-medium leading-relaxed text-[#131512]">
                        {item.content}
                      </p>
                    </Link>

                    {item.image && (
                      <button
                        type="button"
                        onClick={() => setLightboxSrc(item.image)}
                        className="mt-3 block w-full overflow-hidden rounded-2xl border border-[rgba(19,21,18,0.1)]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image}
                          alt="Confession attachment"
                          className="max-h-[420px] w-full object-cover"
                        />
                      </button>
                    )}

                    <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(19,21,18,0.08)]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {CONF_REACTIONS.filter((rx) => {
                          const count =
                            item.reactions?.[rx.key] ??
                            (rx.key === "heart" ? item.likes_count : 0);
                          return count > 0 || item.user_reaction === rx.key;
                        }).map((rx) => {
                          const active = item.user_reaction === rx.key;
                          const count =
                            item.reactions?.[rx.key] ??
                            (rx.key === "heart" ? item.likes_count : 0);
                          return (
                            <button
                              key={rx.key}
                              type="button"
                              onClick={() => handleReact(item, rx.key)}
                              className={`inline-flex items-center gap-1 rounded-full px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-extrabold transition-all active:scale-90 cursor-pointer ${
                                active
                                  ? "bg-[#c5eb52] text-[#131512] ring-1 ring-[#131512]/25"
                                  : "bg-[#eff4e4] text-[#131512] hover:bg-[#e8f0d6]"
                              }`}
                            >
                              <span className="text-[12px] sm:text-[13px] leading-none">{rx.emoji}</span>
                              {count > 0 && <span>{count}</span>}
                            </button>
                          );
                        })}

                        <Link
                          href={`/confessions/${item.id}`}
                          className="inline-flex items-center gap-1 rounded-full bg-[#eff4e4] px-3 py-1 text-xs font-extrabold text-[#131512] transition hover:bg-[#e8f0d6] no-underline"
                        >
                          <FilledIcon name="chat_bubble" size={14} />
                          {item.comments_count}
                        </Link>

                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenReactionId((prev) => (prev === item.id ? null : item.id))
                            }
                            aria-label="Add reaction"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#eff4e4]/80 text-[#7a8272] transition hover:bg-[#e8f0d6] hover:text-[#131512] active:scale-90 cursor-pointer"
                          >
                            <FilledIcon name="add_reaction" size={14} />
                          </button>
                          {openReactionId === item.id && (
                            <div className="animate-pop-in absolute bottom-full left-0 mb-2 z-20 flex items-center gap-1 rounded-full border border-[rgba(19,21,18,0.12)] bg-white p-1.5 shadow-[0_10px_28px_rgba(19,21,18,0.14)]">
                              {CONF_REACTIONS.map((rx) => {
                                const active = item.user_reaction === rx.key;
                                return (
                                  <button
                                    key={rx.key}
                                    type="button"
                                    onClick={() => {
                                      handleReact(item, rx.key);
                                      setOpenReactionId(null);
                                    }}
                                    className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full text-[13px] sm:text-[15px] transition active:scale-90 cursor-pointer ${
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

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/confessions/${item.id}`}
                          className="inline-flex items-center gap-1 rounded-full bg-[#eff4e4] px-3 py-1.5 text-[11px] font-extrabold text-[#131512] hover:bg-[#e8f0d6] no-underline"
                        >
                          Open
                          <FilledIcon name="chevron_right" size={15} />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Infinite Scroll Loader */}
            <div ref={bottomSentinelRef} className="h-2 w-full" />
            {loadingMore && (
              <div className="flex justify-center py-4">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#e8f0d6] border-t-[#131512]" />
              </div>
            )}
            {!loading && !loadingMore && hasNext && totalPages > 1 && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-5 py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
                >
                  Load more confessions
                </button>
              </div>
            )}

            <AppFooter />
          </div>
        </div>
      </div>

      {/* Mobile Create Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-4 sm:p-5 sm:rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#131512]">
                New Confession
              </span>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>
            {ComposerCard}
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white"
          >
            <FilledIcon name="close" size={22} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxSrc}
            alt="Full preview"
            className="max-h-[88vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}

      {/* Anonymous PFP Action Modal */}
      {anonTarget && (
        <div
          className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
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
                  Confession Author
                </p>
              </div>
            </div>

            {anonTarget.isSelf ? (
              <div className="rounded-2xl bg-[#f7f9f2] p-3.5 text-xs font-semibold text-[#555d4e]">
                This is your own confession.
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
      {/* Knots Redirect Suggestion Modal */}
      {knotsPrompt && (
        <div
          className="fixed inset-0 z-[10060] flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setKnotsPrompt(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[24px] bg-white p-5 sm:rounded-[24px] sm:p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e8f0d6] text-[#131512]">
                <FilledIcon name="hub" size={24} />
              </div>
              <div>
                <h3 className="font-heading text-lg font-extrabold text-[#131512]">
                  Post this in Knots instead?
                </h3>
                <p className="mt-1 text-xs font-semibold leading-relaxed text-[#555d4e]">
                  {knotsPrompt.reason} Questions, doubts, and useful campus stories belong in the{" "}
                  <strong className="text-[#131512]">Knots</strong> section. Shall we post this in Knots?
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={async () => {
                  setKnotsPrompt(null);
                  await submitConfessionNow();
                }}
                className="rounded-full border border-[rgba(19,21,18,0.16)] bg-white px-4 py-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#f7f9f2] cursor-pointer"
              >
                Proceed anyway
              </button>
              <button
                type="button"
                onClick={handleMoveToKnots}
                className="ks-btn-primary inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-extrabold"
              >
                <FilledIcon name="hub" size={16} />
                Yes, post in Knots
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom-Right Icon-Only Confess FAB */}
      <button
        type="button"
        onClick={() => setCreateOpen(true)}
        title="Post Confession"
        aria-label="Post Confession"
        className="fixed bottom-[78px] right-4 z-40 flex h-13 w-13 items-center justify-center rounded-full border border-[#9dc236] bg-[#c5eb52] text-[#131512] shadow-lg transition hover:scale-105 active:scale-95 lg:hidden cursor-pointer"
      >
        <FilledIcon name="add" size={26} />
      </button>
    </AppShell>
  );
}

export default function ConfessionsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <ConfessionsInner />
    </Suspense>
  );
}
