"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";

export default function MasterSpotlightsPage() {
  const { showToast, showConfirm } = useApp();
  const [spotlights, setSpotlights] = useState<
    Array<{
      id: number;
      name: string;
      instagramHandle: string;
      contentType: string;
      note: string;
      coverImage: string;
    }>
  >([]);
  const [exitingIds, setExitingIds] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/master/spotlights", { cache: "no-store" });
      const data = await res.json();
      if (data.success) setSpotlights(data.spotlights || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDelete = async (id: number) => {
    const ok = await showConfirm("Remove this creator spotlight?", "Delete Spotlight", "Delete");
    if (!ok) return;
    const res = await fetch("/api/master/spotlights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id }),
    });
    if (res.ok) {
      showToast("Spotlight removed.");
      setExitingIds((prev) => ({ ...prev, [id]: true }));
      setTimeout(() => {
        setSpotlights((prev) => prev.filter((item) => item.id !== id));
      }, 260);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1160px] pb-16 pt-0 sm:pt-1">
        <h1 className="mb-3 px-2.5 sm:px-0 font-heading text-2xl font-extrabold text-[#131512]">Spotlights Manager</h1>
        <MasterNav />

        {loading ? (
          <MasterLoadingSkeleton label="Loading spotlights..." variant="cards" />
        ) : (
        <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-y-0 sm:divide-y-0 sm:grid sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {spotlights.map((s) => (
            <div
              key={s.id}
              className={`ks-item-transition bg-white px-3 py-4 sm:p-4 sm:rounded-2xl sm:border sm:border-[rgba(19,21,18,0.11)] ${
                exitingIds[s.id] ? "ks-item-exiting" : ""
              }`}
            >
              {s.coverImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={s.coverImage}
                  alt={s.name}
                  className="mb-3 h-36 w-full rounded-xl object-cover"
                />
              )}
              <p className="text-sm font-extrabold text-[#131512]">{s.name}</p>
              <p className="text-xs font-bold text-[#466109]">@{s.instagramHandle}</p>
              <p className="mt-1 line-clamp-2 text-xs text-[#555d4e]">{s.note}</p>
              <button
                type="button"
                onClick={() => handleDelete(s.id)}
                className="mt-3 w-full rounded-xl bg-[#fef2f2] py-2 text-xs font-extrabold text-[#dc2626] cursor-pointer"
              >
                Delete Spotlight
              </button>
            </div>
          ))}
        </div>
        )}
      </div>
    </AppShell>
  );
}
