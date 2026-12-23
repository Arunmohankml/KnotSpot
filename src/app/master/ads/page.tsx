"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { MasterNav } from "@/components/master/MasterNav";
import { MasterLoadingSkeleton } from "@/components/master/MasterLoadingSkeleton";

interface AdItem {
  id: number;
  title: string;
  imageUrl: string;
  linkUrl: string;
  isActive: boolean;
}

export default function MasterAdsPage() {
  const { showToast, showAlert, showConfirm } = useApp();
  const [ads, setAds] = useState<AdItem[]>([]);
  const [title, setTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [exitingIds, setExitingIds] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadAds = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/master/ads", { cache: "no-store" });
      const data = await res.json();
      if (data.success) setAds(data.ads || []);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAds();
  }, [loadAds]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const form = new FormData();
      form.append("title", title);
      form.append("link_url", linkUrl);
      if (imageUrl) form.append("image_url", imageUrl);
      if (file) form.append("image", file);
      const res = await fetch("/api/master/ads", { method: "POST", body: form });
      const data = await res.json();
      if (data.success) {
        setTitle("");
        setLinkUrl("");
        setImageUrl("");
        setFile(null);
        showToast("Banner ad saved!");
        void loadAds(true);
      } else {
        showAlert(data.error || "Could not save ad");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    const ok = await showConfirm("Delete this advertisement?", "Delete Ad", "Delete");
    if (!ok) return;
    const res = await fetch("/api/master/ads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id }),
    });
    if (res.ok) {
      showToast("Ad removed.");
      setExitingIds((prev) => ({ ...prev, [id]: true }));
      setTimeout(() => {
        setAds((prev) => prev.filter((item) => item.id !== id));
      }, 260);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="mx-auto w-full max-w-[1100px] pb-16 pt-0 sm:pt-1">
        <h1 className="mb-3 px-2.5 sm:px-0 font-heading text-2xl font-extrabold text-[#131512]">Promotional Banners &amp; Ads</h1>
        <MasterNav />

        <form
          onSubmit={handleSave}
          className="mb-5 grid grid-cols-1 gap-3 border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3 py-4 sm:p-5 sm:grid-cols-2"
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Campaign title"
            className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
          />
          <input
            required
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="Destination Link https://..."
            className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
          />
          <input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Image URL (or upload file)"
            className="h-10 rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3 text-sm text-[#131512]"
          />
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-xs font-bold text-[#131512]"
          />
          <button
            type="submit"
            disabled={saving}
            className="ks-btn-primary inline-flex items-center justify-center gap-2 py-2.5 text-xs font-extrabold sm:col-span-2 disabled:opacity-60"
          >
            {saving && (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
            )}
            {saving ? "Publishing..." : "Publish Ad Banner"}
          </button>
        </form>

        {loading ? (
          <MasterLoadingSkeleton label="Loading ad banners..." variant="cards" />
        ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {ads.map((ad) => (
            <div
              key={ad.id}
              className={`ks-item-transition overflow-hidden rounded-2xl border border-[rgba(19,21,18,0.11)] bg-white ${
                exitingIds[ad.id] ? "ks-item-exiting" : ""
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ad.imageUrl} alt={ad.title} className="h-40 w-full object-cover" />
              <div className="flex items-center justify-between p-4 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-extrabold text-[#131512]">{ad.title || "Banner Ad"}</p>
                  <p className="truncate text-[#555d4e]">{ad.linkUrl}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(ad.id)}
                  className="rounded-xl bg-[#fef2f2] px-3 py-1.5 font-extrabold text-[#dc2626] cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
        )}
      </div>
    </AppShell>
  );
}
