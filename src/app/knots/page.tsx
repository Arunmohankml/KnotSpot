"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";
import { KnotPostCard, type KnotPostItem } from "@/components/knots/KnotPostCard";
import { KNOT_FEED_TABS, KNOT_REPORT_REASONS, getCampusesByOrg, getOrgGroups } from "@/lib/campus-config";
import { getCached, setCached } from "@/lib/swr-cache";

const SORT_OPTIONS = [
  { code: "newest", label: "Newest", icon: "schedule" },
  { code: "hot", label: "Hot", icon: "local_fire_department" },
  { code: "top", label: "Top Stars", icon: "star" },
  { code: "oldest", label: "Oldest", icon: "history" },
] as const;

export default function KnotsFeedPage() {
  const router = useRouter();
  const { authenticated, showToast, showConfirm } = useApp();

  const [posts, setPosts] = useState<KnotPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<string>("newest");
  const [category, setCategory] = useState<string>("");
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [colleges, setColleges] = useState<string[]>([]);
  const [campuses, setCampuses] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const bottomSentinelRef = useRef<HTMLDivElement>(null);

  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftColleges, setDraftColleges] = useState<string[]>([]);
  const [draftCampuses, setDraftCampuses] = useState<string[]>([]);
  const [draftCategory, setDraftCategory] = useState<string>("");

  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [reportPostId, setReportPostId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState("spam");
  const [reportDetails, setReportDetails] = useState("");

  const orgEntries = Object.entries(getOrgGroups());

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 320);
    return () => clearTimeout(t);
  }, [q]);

  const fetchPosts = useCallback(async () => {
    const append = page > 1;
    const isDefaultFeed = !debouncedQ && !category && sort === "newest" && colleges.length === 0 && campuses.length === 0 && page === 1;
    const cached = isDefaultFeed ? getCached<{ posts: KnotPostItem[]; total_pages: number }>("knots_feed_p1", 5 * 60 * 1000) : null;
    if (cached && !append) {
      setPosts(cached.posts);
      setTotalPages(cached.total_pages);
      setLoading(false);
    } else if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    try {
      const qs = new URLSearchParams();
      if (debouncedQ) qs.set("q", debouncedQ);
      if (category) qs.set("category", category);
      if (sort) qs.set("sort", sort);
      if (colleges.length > 0 || campuses.length > 0) {
        qs.set("filters", "1");
      }
      if (colleges.length > 0) qs.set("colleges", colleges.join(","));
      if (campuses.length > 0) qs.set("campuses", campuses.join(","));
      qs.set("page", String(page));

      const res = await fetch(`/api/knots?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        const incoming: KnotPostItem[] = data.posts || [];
        try {
          incoming.forEach((p) => {
            sessionStorage.setItem(`ks_knot_preview_${p.id}`, JSON.stringify(p));
          });
        } catch {}
        setPosts((prev) => {
          if (!append) return incoming;
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...incoming.filter((x) => !seen.has(x.id))];
        });
        setTotalPages(data.total_pages || 1);
        if (isDefaultFeed) {
          setCached("knots_feed_p1", { posts: incoming, total_pages: data.total_pages || 1 });
        }
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [debouncedQ, category, sort, colleges, campuses, page]);

  useEffect(() => {
    void fetchPosts();
  }, [fetchPosts]);

  useEffect(() => {
    if (page >= totalPages || loading || loadingMore) return;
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
  }, [page, totalPages, loading, loadingMore]);

  const handleVote = async (post: KnotPostItem) => {
    if (!authenticated) {
      setLoginPromptOpen(true);
      return;
    }
    const nextVoted = !post.is_voted;
    const nextCount = nextVoted
      ? post.upvote_count + 1
      : Math.max(0, post.upvote_count - 1);

    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id ? { ...p, is_voted: nextVoted, upvote_count: nextCount } : p
      )
    );

    try {
      const res = await fetch(`/api/knots/${post.id}/vote`, { method: "POST" });
      const data = await res.json();
      if (data.success && data.data) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id
              ? { ...p, is_voted: data.data.active, upvote_count: data.data.count }
              : p
          )
        );
      } else {
        setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
      }
    } catch {
      setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
    }
  };

  const handleDelete = async (postId: number) => {
    const ok = await showConfirm(
      "This discussion thread will be permanently removed.",
      "Delete Knot?",
      "Delete"
    );
    if (!ok) return;
    const res = await fetch(`/api/knots/${postId}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      showToast("Knot deleted.");
    } else {
      showToast(data.error || "Failed to delete Knot");
    }
  };

  const handleShare = async (post: KnotPostItem) => {
    const url = `${window.location.origin}/knots/${post.id}/${post.slug || "thread"}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title, url });
        return;
      } catch {
        // cancelled
      }
    }
    await navigator.clipboard.writeText(url);
    showToast("Link copied to clipboard!");
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportPostId) return;
    const res = await fetch(`/api/knots/${reportPostId}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reportReason, details: reportDetails }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Report submitted.");
      setReportPostId(null);
      setReportDetails("");
    } else {
      showToast(data.error || "Could not report Knot");
    }
  };

  const activeFilterCount = colleges.length + campuses.length + (category ? 1 : 0);

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1160px] pb-20 pt-0 sm:pt-1">
        <MobilePageHeader title="Knots" />

        {/* Top Banner */}
        <div className="hidden lg:flex mb-3 items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#131512] sm:text-3xl">
              Campus Threads &amp; Discussions
            </h1>
          </div>
        </div>

        {/* Search + Sort + Filter Controls + Sticky Category Tabs */}
        <div className="sticky top-[52px] lg:top-0 z-20 mb-2 bg-[#f7f9f2]/95 px-2.5 pt-2 pb-1.5 backdrop-blur-md lg:mb-3 lg:px-0 space-y-2">
          <div className="flex flex-nowrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <FilledIcon
              name="search"
              size={19}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7a8272]"
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search campus questions, notes, guides..."
              className="h-11 w-full rounded-2xl border border-[rgba(19,21,18,0.14)] bg-white pl-10 pr-4 text-sm font-medium text-[#131512] placeholder-[#7a8272] outline-none focus:border-[#131512]"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Sort Dropdown */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setSortOpen((v) => !v)}
                aria-label="Sort knots"
                title={SORT_OPTIONS.find((s) => s.code === sort)?.label || "Sort"}
                className="inline-flex h-11 shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-2xl border border-[rgba(19,21,18,0.14)] bg-white px-3 text-xs font-extrabold text-[#131512] sm:px-3.5 cursor-pointer"
              >
                <FilledIcon name="sort" size={19} className="text-[#131512]" />
                <span className="hidden sm:inline">
                  {SORT_OPTIONS.find((s) => s.code === sort)?.label || "Newest"}
                </span>
              </button>
              {sortOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setSortOpen(false)} />
                  <div className="absolute right-0 top-12 z-30 w-44 rounded-2xl border border-[rgba(19,21,18,0.12)] bg-white p-1.5 shadow-xl">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          setSort(opt.code);
                          setPage(1);
                          setSortOpen(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold cursor-pointer ${
                          sort === opt.code
                            ? "bg-[#c5eb52] text-[#131512]"
                            : "text-[#131512] hover:bg-[#eff4e4]"
                        }`}
                      >
                        <FilledIcon name={opt.icon} size={16} />
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setDraftColleges(colleges);
                setDraftCampuses(campuses);
                setDraftCategory(category);
                setFilterOpen(true);
              }}
              aria-label="Filter knots"
              title="Filter"
              className={`relative inline-flex h-11 shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-extrabold sm:px-3.5 cursor-pointer ${
                activeFilterCount > 0
                  ? "border-[#c5eb52] bg-[#c5eb52] text-[#131512]"
                  : "border-[rgba(19,21,18,0.14)] bg-white text-[#131512]"
              }`}
            >
              <FilledIcon name="tune" size={19} className="text-[#131512]" />
              <span className="hidden sm:inline">Filter</span>
              {activeFilterCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#131512] px-1 text-[10px] text-[#c5eb52] sm:static sm:h-auto sm:min-w-0 sm:px-1.5 sm:py-0.5">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <Link
              href={authenticated ? "/knots/create" : "/login?next=/knots/create"}
              className="hidden lg:inline-flex h-11 shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-2xl bg-[#c5eb52] px-4 text-xs font-extrabold text-[#131512] shadow-sm transition hover:brightness-95 active:scale-95 no-underline"
            >
              <FilledIcon name="add_circle" size={18} />
              <span>Create Knot</span>
            </Link>
          </div>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeFilterCount > 0 && (
          <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center gap-2">
            {category && (
              <button
                type="button"
                onClick={() => {
                  setCategory("");
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#131512] px-3 py-1 text-xs font-extrabold text-[#c5eb52] cursor-pointer"
              >
                {KNOT_FEED_TABS.find((t) => t.value === category)?.label || category}
                <FilledIcon name="close" size={14} />
              </button>
            )}
            {colleges.map((c) => (
              <button
                key={`col-${c}`}
                type="button"
                onClick={() => {
                  setColleges((prev) => prev.filter((x) => x !== c));
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#131512] px-3 py-1 text-xs font-extrabold text-[#c5eb52] cursor-pointer"
              >
                {c}
                <FilledIcon name="close" size={14} />
              </button>
            ))}
            {campuses.map((c) => (
              <button
                key={`cam-${c}`}
                type="button"
                onClick={() => {
                  setCampuses((prev) => prev.filter((x) => x !== c));
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#e8f0d6] px-3 py-1 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                {c}
                <FilledIcon name="close" size={14} />
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setCategory("");
                setColleges([]);
                setCampuses([]);
                setPage(1);
              }}
              className="text-xs font-extrabold text-[#555d4e] underline hover:text-[#131512] cursor-pointer"
            >
              Clear All
            </button>
          </div>
        )}

        {/* Posts Stream / Desktop 2-col grid */}
        {loading ? (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 bg-white lg:border-0 lg:bg-transparent lg:divide-y-0 lg:grid lg:grid-cols-2 lg:gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="bg-white p-4 lg:rounded-[20px] lg:border lg:border-[rgba(19,21,18,0.09)] space-y-3"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-full ks-shimmer shrink-0" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3.5 w-28 rounded-full ks-shimmer" />
                    <div className="h-2.5 w-20 rounded-full ks-shimmer" />
                  </div>
                </div>
                <div className="h-4 w-3/4 rounded-full ks-shimmer" />
                <div className="space-y-1.5">
                  <div className="h-3 w-full rounded-full ks-shimmer" />
                  <div className="h-3 w-5/6 rounded-full ks-shimmer" />
                </div>
                <div className="flex gap-2 pt-1">
                  <div className="h-7 w-16 rounded-full ks-shimmer" />
                  <div className="h-7 w-16 rounded-full ks-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="ks-card p-10 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f0d6] text-[#131512]">
              <FilledIcon name="hub" size={28} />
            </div>
            <h2 className="font-heading text-lg font-extrabold text-[#131512]">
              No Knots matched your search
            </h2>
            <p className="mt-1 text-sm text-[#555d4e]">
              Try clearing filters or start a brand new thread for your campus.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.1)] border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.1)] bg-white lg:bg-transparent lg:border-0 lg:divide-y-0 lg:grid lg:grid-cols-2 lg:gap-4">
            {posts.map((post) => (
              <KnotPostCard
                key={post.id}
                post={post}
                onVote={handleVote}
                onDelete={handleDelete}
                onReport={(id) => {
                  if (!authenticated) {
                    setLoginPromptOpen(true);
                    return;
                  }
                  setReportPostId(id);
                }}
                onShare={handleShare}
              />
            ))}
          </div>
        )}

        {/* Infinite Scroll Loader */}
        <div ref={bottomSentinelRef} className="h-2 w-full" />
        {loadingMore && (
          <div className="mt-4 flex justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#e8f0d6] border-t-[#131512]" />
          </div>
        )}
        {!loading && !loadingMore && page < totalPages && (
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              className="rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-5 py-2 text-xs font-extrabold text-[#131512] cursor-pointer"
            >
              Load more knots
            </button>
          </div>
        )}

        <AppFooter />
      </div>

      {/* Mobile Floating Create FAB */}
      <Link
        href={authenticated ? "/knots/create" : "/login?next=/knots/create"}
        className="ks-btn-primary fixed bottom-24 right-4 z-40 flex h-13 w-13 items-center justify-center rounded-full shadow-lg transition hover:scale-105 lg:hidden no-underline"
        aria-label="Create Knot"
      >
        <FilledIcon name="add" size={26} />
      </Link>

      {/* Filter Bottom Sheet / Modal */}
      {filterOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setFilterOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[24px] bg-white border border-[rgba(19,21,18,0.12)] sm:rounded-[24px]"
          >
            <div className="shrink-0 flex items-center justify-between border-b border-[rgba(19,21,18,0.08)] bg-white px-6 py-4">
              <h3 className="font-heading text-lg font-extrabold text-[#131512]">
                Filter Knots
              </h3>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>

            <div className="scrollbar-hide flex-1 overflow-y-auto px-6 py-4 space-y-4">
              <div>
                <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                  Category
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {KNOT_FEED_TABS.map((t) => {
                    const active = draftCategory === t.value;
                    return (
                      <button
                        key={t.value || "all"}
                        type="button"
                        onClick={() => setDraftCategory(t.value)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                          active
                            ? "bg-[#131512] text-[#c5eb52] shadow-sm"
                            : "bg-[#f7f9f2] border border-[rgba(19,21,18,0.1)] text-[#555d4e] hover:text-[#131512]"
                        }`}
                      >
                        <FilledIcon name={t.icon} size={14} />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[rgba(19,21,18,0.08)] pt-4 space-y-3">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
                  Campus
                </p>
              {orgEntries.map(([orgCode]) => {
                const orgChecked = draftColleges.includes(orgCode);
                const subCampuses = getCampusesByOrg(orgCode);
                return (
                  <div
                    key={orgCode}
                    className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3.5"
                  >
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-sm font-extrabold text-[#131512]">{orgCode}</span>
                      <input
                        type="checkbox"
                        checked={orgChecked}
                        onChange={(e) =>
                          setDraftColleges((prev) =>
                            e.target.checked
                              ? [...prev, orgCode]
                              : prev.filter((c) => c !== orgCode)
                          )
                        }
                        className="h-4 w-4 accent-[#131512]"
                      />
                    </label>
                    <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                      {subCampuses.map((sc) => {
                        const checked = draftCampuses.includes(sc.name);
                        return (
                          <label
                            key={sc.code}
                            className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-bold ${
                              checked
                                ? "border-[#c5eb52] bg-[#e8f0d6] text-[#131512]"
                                : "border-[rgba(19,21,18,0.08)] bg-white text-[#555d4e]"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setDraftCampuses((prev) =>
                                  e.target.checked
                                    ? [...prev, sc.name]
                                    : prev.filter((x) => x !== sc.name)
                                )
                              }
                              className="h-3.5 w-3.5 accent-[#131512]"
                            />
                            <span className="truncate">{sc.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              </div>
            </div>

            <div className="shrink-0 flex gap-2.5 border-t border-[rgba(19,21,18,0.08)] bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => {
                  setDraftCategory("");
                  setDraftColleges([]);
                  setDraftCampuses([]);
                }}
                className="flex-1 rounded-xl bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setCategory(draftCategory);
                  setColleges(draftColleges);
                  setCampuses(draftCampuses);
                  setPage(1);
                  setFilterOpen(false);
                }}
                className="flex-1 rounded-xl bg-[#c5eb52] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Sheet */}
      {reportPostId && (
        <div
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setReportPostId(null)}
        >
          <form
            onSubmit={submitReport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6 sm:rounded-[24px]"
          >
            <h3 className="mb-3 font-heading text-lg font-extrabold text-[#131512]">Report Knot</h3>
            <div className="space-y-2">
              {KNOT_REPORT_REASONS.map((r) => (
                <label
                  key={r.value}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] p-3 text-xs font-bold text-[#131512]"
                >
                  <input
                    type="radio"
                    name="knot_list_report"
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
              className="mt-3 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] p-3 text-xs text-[#131512] outline-none focus:border-[#131512]"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setReportPostId(null)}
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

      {/* Login Prompt Modal */}
      {loginPromptOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setLoginPromptOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[24px] bg-white border border-[rgba(19,21,18,0.12)] p-6 text-center"
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8f0d6] text-[#131512]">
              <FilledIcon name="lock" size={24} />
            </div>
            <h3 className="font-heading text-lg font-extrabold text-[#131512]">
              Sign in to interact
            </h3>
            <p className="mt-1 text-xs font-medium text-[#555d4e]">
              Sign in with your account to upvote, reply, or report Knots.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setLoginPromptOpen(false)}
                className="flex-1 rounded-xl bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => router.push("/login?next=/knots")}
                className="flex-1 rounded-xl bg-[#c5eb52] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
