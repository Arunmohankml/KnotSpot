"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";

interface CommunityItem {
  id: number;
  name: string;
  slug: string;
  description: string;
  image: string;
  is_anonymous: boolean;
  is_member: boolean;
  member_count: number;
  unread_count: number;
}

export default function CommunityListPage() {
  const router = useRouter();
  const { user, showToast, showAlert } = useApp();
  const [communities, setCommunities] = useState<CommunityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningSlug, setJoiningSlug] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/communities/list");
      const data = await res.json();
      if (data.success) setCommunities(data.communities || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleJoin = async (slug: string) => {
    setJoiningSlug(slug);
    try {
      const res = await fetch(`/api/community/${slug}/join`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        showToast("Joined community!");
        router.push(`/community/${slug}?from=communities`);
      } else {
        showAlert(data.error || "Could not join.");
      }
    } finally {
      setJoiningSlug(null);
    }
  };

  const handleAdminUploadImage = async (slug: string, file: File) => {
    const fd = new FormData();
    fd.append("image", file);
    const res = await fetch(`/api/community/${slug}/upload-image`, {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (data.success) {
      showToast("Community avatar updated!");
      load();
    } else {
      showAlert(data.error || "Upload failed");
    }
  };

  return (
    <AppShell requireAuth>
      <div className="space-y-3 sm:space-y-4">
        <MobilePageHeader
          title="Communities"
          showBack
          rightSlot={
            <span className="px-2.5 py-1 rounded-full bg-[#eff4e4] text-[11px] font-bold text-[#2b2e29]">
              {communities.length} groups
            </span>
          }
        />

        <header className="hidden lg:flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-10 h-10 rounded-full bg-white border border-[rgba(19,21,18,0.12)] flex items-center justify-center text-[#131512] no-underline hover:bg-[#eff4e4]"
            >
              <FilledIcon name="arrow_back" size={20} />
            </Link>
            <h1 className="text-[22px] font-extrabold text-[#131512] tracking-tight">
              Community
            </h1>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#eff4e4] text-[12px] font-bold text-[#2b2e29]">
            {communities.length} groups
          </span>
        </header>

        {loading ? (
          <div className="py-12 text-center">
            <div className="w-9 h-9 rounded-full border-3 border-[#e8f0d6] border-t-[#131512] animate-spin mx-auto" />
          </div>
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] md:border-0 md:bg-transparent md:divide-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-4">
            {communities.map((cm) => (
              <div
                key={cm.id}
                onClick={() =>
                  cm.is_member && router.push(`/community/${cm.slug}?from=communities`)
                }
                className={`px-3.5 py-3.5 md:ks-card md:p-5 flex md:flex-col justify-between gap-3 md:gap-4 ${
                  cm.is_member ? "cursor-pointer hover:bg-[#f7f9f2] md:hover:bg-white transition-colors" : ""
                }`}
              >
                <div className="flex items-center md:items-start gap-3 min-w-0 flex-1">
                  <div className="relative group shrink-0">
                    {cm.is_anonymous ? (
                      <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-[#2b2e29] text-[#c5eb52] flex items-center justify-center">
                        <FilledIcon name="visibility_off" size={24} />
                      </div>
                    ) : (
                      <img
                        src={
                          cm.image ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            cm.name
                          )}&background=e8f0d6&color=131512&size=128`
                        }
                        alt={cm.name}
                        className="w-12 h-12 md:w-14 md:h-14 rounded-full object-cover border border-[rgba(19,21,18,0.1)]"
                      />
                    )}
                    {user?.is_moderator && !cm.is_anonymous && (
                      <label
                        onClick={(e) => e.stopPropagation()}
                        className="absolute inset-0 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity"
                      >
                        <FilledIcon name="photo_camera" size={20} />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleAdminUploadImage(cm.slug, f);
                          }}
                        />
                      </label>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15.5px] md:text-[17px] font-extrabold text-[#131512] truncate">
                      {cm.name}
                    </h3>
                    <p className="text-[12.5px] text-[#555d4e] line-clamp-1 md:line-clamp-2 mt-0.5">
                      {cm.description}
                    </p>
                    <span className="md:hidden text-[11px] font-bold text-[#466109]">
                      {cm.member_count} members
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between md:pt-2 md:border-t md:border-[rgba(19,21,18,0.08)] shrink-0">
                  <span className="hidden md:inline text-[12px] font-bold text-[#555d4e]">
                    {cm.member_count} members
                  </span>

                  {cm.is_member ? (
                    <div className="flex items-center gap-1.5">
                      {cm.unread_count > 0 ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#c5eb52] text-[#131512] text-[11px] font-extrabold">
                          {cm.unread_count} new
                        </span>
                      ) : (
                        <span className="text-[12.5px] font-extrabold text-[#466109]">
                          Open
                        </span>
                      )}
                      <FilledIcon name="chevron_right" size={19} className="text-[#131512]" />
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={joiningSlug === cm.slug}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleJoin(cm.slug);
                      }}
                      className="ks-btn-primary px-4 py-1.5 text-[12.5px]"
                    >
                      {joiningSlug === cm.slug ? "Joining..." : "Join"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
