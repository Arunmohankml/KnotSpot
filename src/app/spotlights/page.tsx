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

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EditableSpotlight | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [exitingIds, setExitingIds] = useState<Record<number, boolean>>({});

  const loadSpotlights = useCallback(async (p = page, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/spotlights/list?page=${p}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setItems(data.spotlights || []);
        setTotalPages(data.total_pages || 1);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadSpotlights(page);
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

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1200px] pb-16 pt-0 sm:pt-1">
        <MobilePageHeader title="Spotlights" showBack />

        <div className="mb-3 px-2.5 sm:px-0 flex flex-wrap items-center justify-between gap-3">
          <div className="hidden lg:block">
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#131512] sm:text-3xl">
              Campus Spotlights
            </h1>
            <p className="mt-0.5 text-xs font-medium text-[#555d4e]">
              Artists, developers, vloggers, musicians &amp; student creators across campus.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!authenticated) {
                router.push("/login?next=/spotlights");
                return;
              }
              setEditing(null);
              setFormOpen(true);
            }}
            className="ks-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold"
          >
            <FilledIcon name="add_circle" size={18} />
            Submit Spotlight
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-[20px] border border-[rgba(19,21,18,0.08)] bg-white"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="ks-card p-10 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f0d6] text-[#131512]">
              <FilledIcon name="auto_awesome" size={28} />
            </div>
            <h2 className="font-heading text-lg font-extrabold text-[#131512]">
              No spotlights yet
            </h2>
            <p className="mt-1 text-sm text-[#555d4e]">
              Be the first creator featured in Campus Spotlights!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.1)] border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:grid sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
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
                  className={`ks-item-transition flex flex-col overflow-hidden bg-white sm:rounded-[22px] sm:border sm:border-[rgba(19,21,18,0.11)] ${
                    exitingIds[item.id] ? "ks-item-exiting" : ""
                  }`}
                >
                  <div className="relative aspect-[16/10] bg-[#eff4e4]">
                    {item.cover_image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.cover_image}
                        alt={item.name}
                        onClick={() => setLightboxSrc(item.cover_image || null)}
                        className="h-full w-full cursor-zoom-in object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[#7a8272]">
                        <FilledIcon name="auto_awesome" size={48} />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-[#131512]/90 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#c5eb52]">
                      {typeLabel}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/profile/${item.user_id}`}
                        className="flex min-w-0 items-center gap-2.5 no-underline"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.profile_pic}
                          alt={item.name}
                          className="h-10 w-10 shrink-0 rounded-full border border-[rgba(19,21,18,0.14)] object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-[#131512] hover:text-[#466109]">
                            {item.name}
                          </p>
                          <p className="truncate text-xs font-bold text-[#466109]">
                            {isUrl ? "Website / Portfolio" : `@${cleanHandle}`}
                          </p>
                        </div>
                      </Link>

                      {item.is_owner && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(item);
                              setFormOpen(true);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#eff4e4] text-[#131512] cursor-pointer"
                            title="Edit"
                          >
                            <FilledIcon name="edit" size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fef2f2] text-[#dc2626] cursor-pointer"
                            title="Delete"
                          >
                            <FilledIcon name="delete" size={16} />
                          </button>
                        </div>
                      )}
                    </div>

                    {item.note && (
                      <p className="mt-3 line-clamp-3 text-sm font-medium leading-relaxed text-[#555d4e]">
                        {item.note}
                      </p>
                    )}

                    <div className="mt-auto flex gap-2 pt-4">
                      <a
                        href={targetHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#c5eb52] py-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#b5df3c] no-underline"
                      >
                        <FilledIcon name="open_in_new" size={15} />
                        {isUrl ? "Visit Link" : "View Instagram"}
                      </a>
                      <Link
                        href={`/profile/${item.user_id}`}
                        className="inline-flex items-center justify-center rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 py-2.5 text-xs font-extrabold text-[#131512] no-underline"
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

        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512] disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="text-xs font-extrabold text-[#555d4e]">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-xl border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        )}

        <AppFooter />
      </div>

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
