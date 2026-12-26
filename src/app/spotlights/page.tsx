"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";
import {
  SpotlightFormModal,
  type EditableSpotlight,
} from "@/components/spotlights/SpotlightFormModal";
import { CONTENT_TYPES } from "@/lib/campus-config";

interface SpotlightItem extends EditableSpotlight {
  user_id: number;
  name: string;
  profile_pic: string;
  is_owner: boolean;
  created_at: string;
}

export default function SpotlightsPage() {
  const router = useRouter();
  const { authenticated, showToast, showConfirm } = useApp();

  const [items, setItems] = useState<SpotlightItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [q, setQ] = useState("");
  const [selectedType, setSelectedType] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [editing, setEditing] = useState<EditableSpotlight | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [exitingIds, setExitingIds] = useState<Record<number, boolean>>({});

  const loadSpotlights = useCallback(async (p = page, silent = false) => {
    const append = p > 1 && !silent;
    if (append) setLoadingMore(true);
    else if (!silent) setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(p) });
      if (selectedType) qs.set("type", selectedType);
      if (q.trim()) qs.set("q", q.trim());
      const res = await fetch(`/api/spotlights/list?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        const incoming: SpotlightItem[] = data.spotlights || [];
        setItems((prev) => {
          if (!append) return incoming;
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...incoming.filter((x) => !seen.has(x.id))];
        });
        setTotalPages(data.total_pages || 1);
      }
    } finally {
      if (!silent) setLoading(false);
      setLoadingMore(false);
    }
  }, [page, selectedType, q]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSpotlights(page);
    }, 180);
    return () => clearTimeout(t);
  }, [page, loadSpotlights]);

  const handleDelete = async (id: number) => {
    const ok = await showConfirm(
      "Remove your creator spotlight from the showcase?",
      "Delete Spotlight?",
      "Delete"
    );
    if (!ok) return;
    const res = await fetch("/api/spotlights/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spotlight_id: id }),
    });
    const data = await res.json();
    if (data.success) {
      showToast("Spotlight removed.");
      setExitingIds((prev) => ({ ...prev, [id]: true }));
      setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, 260);
    } else {
      showToast(data.error || "Could not remove spotlight");
    }
  };

  const openCreateModal = () => {
    if (!authenticated) {
      router.push("/login?next=/spotlights");
      return;
    }
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1220px] pb-24 sm:pb-16 pt-0 sm:pt-1">
        <MobilePageHeader title="Spotlights" showBack />

        {/* PC Header */}
        <div className="mb-3 px-2.5 sm:px-0 hidden lg:flex items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-[#131512]">
              Campus Spotlights
            </h1>
            <p className="mt-0.5 text-xs font-semibold text-[#555d4e]">
              Artists, developers, vloggers, musicians &amp; student creators across campus.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="ks-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold"
          >
            <FilledIcon name="add_circle" size={18} />
            Feature Yourself
          </button>
        </div>

        {/* Sticky Search & Filter Bar */}
        <div className="sticky top-[56px] lg:top-0 z-20 mb-4 bg-[#f7f9f2]/95 backdrop-blur-md px-2.5 py-2.5 sm:px-0 border-b border-[rgba(19,21,18,0.06)] lg:border-b-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <FilledIcon
                name="search"
                size={18}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#555d4e]"
              />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search creators, handles, skills..."
                className="h-11 w-full rounded-2xl border border-[rgba(19,21,18,0.12)] bg-white pl-10 pr-4 text-sm font-semibold text-[#131512] outline-none focus:border-[#131512]"
              />
            </div>

            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              aria-label="Filter spotlights"
              title="Filter"
              className={`relative inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-3 sm:px-4 text-xs font-extrabold cursor-pointer ${
                selectedType
                  ? "border-[#9dc236] bg-[#c5eb52] text-[#131512]"
                  : "border-[rgba(19,21,18,0.12)] bg-white text-[#131512]"
              }`}
            >
              <FilledIcon name="tune" size={19} className="text-[#131512]" />
              <span className="hidden sm:inline">
                {selectedType
                  ? CONTENT_TYPES.find((c) => c.value === selectedType)?.label || "Filter"
                  : "Filter"}
              </span>
              {selectedType && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#131512] px-1 text-[10px] text-[#c5eb52] sm:hidden">
                  1
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="hidden sm:inline-flex lg:hidden ks-btn-primary h-11 shrink-0 items-center gap-1.5 px-4 text-xs font-extrabold"
            >
              <FilledIcon name="add_circle" size={18} />
              Submit
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 px-2.5 sm:px-0 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-[340px] animate-pulse rounded-[22px] border border-[rgba(19,21,18,0.08)] bg-white"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="mx-2.5 sm:mx-0 rounded-[22px] border border-[rgba(19,21,18,0.1)] bg-white p-10 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f0d6] text-[#131512]">
              <FilledIcon name="auto_awesome" size={28} />
            </div>
            <h2 className="font-heading text-lg font-extrabold text-[#131512]">
              No spotlights found
            </h2>
            <p className="mt-1 text-sm text-[#555d4e]">
              {q || selectedType
                ? "Try clearing your search or category filter."
                : "Be the first creator featured in Campus Spotlights!"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 px-2.5 sm:px-0 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {items.map((item) => {
              const typeLabel =
                CONTENT_TYPES.find((c) => c.value === item.content_type)?.label ||
                item.content_type;
              const isUrl =
                item.instagram_handle.startsWith("http://") ||
                item.instagram_handle.startsWith("https://");
              const cleanHandle = item.instagram_handle.replace(/^@/, "");
              const targetHref = isUrl
                ? item.instagram_handle
                : `https://instagram.com/${cleanHandle}`;

              return (
                <article
                  key={item.id}
                  className={`ks-item-transition group flex flex-col overflow-hidden rounded-[22px] border border-[rgba(19,21,18,0.11)] bg-white transition-all hover:border-[rgba(19,21,18,0.28)] ${
                    exitingIds[item.id] ? "ks-item-exiting" : ""
                  }`}
                >
                  {/* Strict Uniform Cover Photo Size (16:10) */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#eff4e4]">
                    {item.cover_image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.cover_image}
                        alt={item.name}
                        onClick={() => setLightboxSrc(item.cover_image || null)}
                        className="h-full w-full cursor-zoom-in object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#7a8272]">
                        <FilledIcon name="auto_awesome" size={44} />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-[#131512]/90 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#c5eb52]">
                      {typeLabel}
                    </span>

                    {item.is_owner && (
                      <div className="absolute right-3 top-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item);
                            setFormOpen(true);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#131512] shadow-sm cursor-pointer hover:bg-[#c5eb52]"
                          title="Edit"
                        >
                          <FilledIcon name="edit" size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#dc2626] shadow-sm cursor-pointer hover:bg-[#fef2f2]"
                          title="Delete"
                        >
                          <FilledIcon name="delete" size={16} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <Link
                      href={`/profile/${item.user_id}`}
                      className="flex min-w-0 items-center gap-3 no-underline"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.profile_pic}
                        alt={item.name}
                        className="h-11 w-11 shrink-0 rounded-full border-2 border-[#e8f0d6] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-extrabold text-[#131512] group-hover:text-[#131512]">
                          {item.name}
                        </p>
                        <p className="truncate text-xs font-bold text-[#131512]">
                          {isUrl ? "Website / Portfolio" : `@${cleanHandle}`}
                        </p>
                      </div>
                    </Link>

                    <p className="mt-3 line-clamp-2 min-h-[38px] text-[13px] font-medium leading-relaxed text-[#555d4e]">
                      {item.note || "Campus creator featured on KnotSpot."}
                    </p>

                    <div className="mt-auto flex items-center gap-2 pt-3.5">
                      <a
                        href={targetHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#c5eb52] py-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#b5df3c] no-underline"
                      >
                        <FilledIcon name="open_in_new" size={15} />
                        {isUrl ? "Visit Link" : "View Instagram"}
                      </a>
                      <Link
                        href={`/profile/${item.user_id}`}
                        className="inline-flex items-center justify-center rounded-full border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-4 py-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#eff4e4] no-underline"
                      >
                        Profile
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Mobile Floating Action Button (Icon-only) */}
        <button
          type="button"
          onClick={openCreateModal}
          aria-label="Submit Spotlight"
          className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#c5eb52] text-[#131512] shadow-lg border border-[rgba(19,21,18,0.12)] sm:hidden cursor-pointer"
        >
          <FilledIcon name="add" size={26} />
        </button>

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
                "Show More"
              )}
            </button>
          </div>
        )}

        <AppFooter />
      </div>

      {filterOpen && (
        <div
          className="fixed inset-0 z-[10040] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setFilterOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[26px] bg-white p-5 sm:rounded-[26px] sm:p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-heading text-lg font-extrabold text-[#131512]">
                Filter Spotlights
              </h3>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedType("");
                  setPage(1);
                  setFilterOpen(false);
                }}
                className={`rounded-full px-4 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
                  selectedType === ""
                    ? "bg-[#c5eb52] text-[#131512]"
                    : "border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] text-[#131512] hover:bg-[#eff4e4]"
                }`}
              >
                All Creators
              </button>
              {CONTENT_TYPES.map((ct) => (
                <button
                  key={ct.value}
                  type="button"
                  onClick={() => {
                    setSelectedType(ct.value);
                    setPage(1);
                    setFilterOpen(false);
                  }}
                  className={`rounded-full px-4 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
                    selectedType === ct.value
                      ? "bg-[#c5eb52] text-[#131512]"
                      : "border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] text-[#131512] hover:bg-[#eff4e4]"
                  }`}
                >
                  {ct.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <SpotlightFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSuccess={() => {
          setFormOpen(false);
          setEditing(null);
          void loadSpotlights(page, true);
        }}
        editingSpotlight={editing}
      />

      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxSrc(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxSrc}
            alt="Spotlight cover"
            className="max-h-[90vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </AppShell>
  );
}
