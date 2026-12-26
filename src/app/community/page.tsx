"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";
import { getCached, setCached } from "@/lib/swr-cache";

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

function getCampusBanner(cm: CommunityItem): string | null {
  const key = `${cm.slug} ${cm.name}`.toLowerCase();
  if (key.includes("srm")) return "/campuses/srm.jpg";
  if (key.includes("vit")) return "/campuses/vit.jpg";
  if (key.includes("amrita")) return "/campuses/amrita.jpg";
  return null;
}

export default function CommunityListPage() {
  const router = useRouter();
  const { user, showToast, showAlert } = useApp();
  const [communities, setCommunities] = useState<CommunityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningSlug, setJoiningSlug] = useState<string | null>(null);

  const load = useCallback(async () => {
    const cached = getCached<{ communities: CommunityItem[] }>("comms_list", 15 * 60 * 1000);
    if (cached) {
      setCommunities(cached.communities || []);
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      const res = await fetch("/api/communities/list");
      const data = await res.json();
      if (data.success) {
        const list = data.communities || [];
        setCommunities(list);
        setCached("comms_list", {
          communities: list,
          total_unread: data.total_unread || 0,
        });
      }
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

        <header className="hidden lg:flex items-center justify-between gap-3 mb-2">
          <div>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#131512] tracking-tight">
              Campus Communities
            </h1>
            <p className="text-xs font-semibold text-[#555d4e] mt-0.5">
              Join live campus rooms, anonymous chats &amp; student hangouts.
            </p>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-[#e8f0d6] text-xs font-extrabold text-[#131512]">
            {communities.length} rooms
          </span>
        </header>

        {loading ? (
          <div className="grid grid-cols-1 gap-3.5 px-2.5 sm:px-0 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-60 animate-pulse rounded-[22px] border border-[rgba(19,21,18,0.08)] bg-white"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 px-2.5 sm:px-0 sm:grid-cols-2 lg:grid-cols-3">
            {communities.map((cm) => {
              const bannerImg = getCampusBanner(cm);
              return (
                <div
                  key={cm.id}
                  onClick={() =>
                    cm.is_member && router.push(`/community/${cm.slug}?from=communities`)
                  }
                  className={`group flex flex-col overflow-hidden rounded-[22px] border border-[rgba(19,21,18,0.11)] bg-white transition-all hover:border-[rgba(19,21,18,0.28)] ${
                    cm.is_member ? "cursor-pointer" : ""
                  }`}
                >
                  {/* Visual Campus / Room Banner */}
                  <div className="relative h-32 sm:h-36 w-full overflow-hidden bg-[#131512]">
                    {bannerImg ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={bannerImg}
                        alt={cm.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#1e241a] text-[#c5eb52]/25">
                        <FilledIcon
                          name={cm.is_anonymous ? "visibility_off" : "hub"}
                          size={68}
                        />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-[#131512]/55 transition-colors group-hover:bg-[#131512]/45" />

                    {/* Top Badges */}
                    <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#131512]/80 px-2.5 py-1 text-[11px] font-extrabold text-white backdrop-blur-sm">
                        <FilledIcon name="group" size={13} className="text-[#c5eb52]" />
                        {cm.member_count}
                      </span>

                      {cm.is_member && cm.unread_count > 0 && (
                        <span className="rounded-full bg-[#c5eb52] px-2.5 py-1 text-[11px] font-extrabold text-[#131512]">
                          {cm.unread_count} new
                        </span>
                      )}
                    </div>

                    {/* Room Title + Avatar */}
                    <div className="absolute inset-x-3.5 bottom-3 flex items-center gap-2.5">
                      <div className="relative shrink-0">
                        {cm.is_anonymous ? (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#131512] text-[#c5eb52]">
                            <FilledIcon name="visibility_off" size={19} />
                          </div>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={
                              cm.image ||
                              `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                cm.name
                              )}&background=e8f0d6&color=131512&size=128`
                            }
                            alt={cm.name}
                            className="h-10 w-10 rounded-full border-2 border-white object-cover"
                          />
                        )}
                        {user?.is_moderator && !cm.is_anonymous && (
                          <label
                            onClick={(e) => e.stopPropagation()}
                            className="absolute inset-0 flex cursor-pointer items-center justify-center rounded-full bg-black/65 text-white opacity-0 transition-opacity group-hover:opacity-100"
                          >
                            <FilledIcon name="photo_camera" size={17} />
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
                      <h3 className="truncate font-heading text-xl font-extrabold tracking-tight text-white">
                        {cm.name}
                      </h3>
                    </div>
                  </div>

                  {/* Description & CTA */}
                  <div className="flex flex-1 flex-col p-4">
                    <p className="line-clamp-2 min-h-[36px] text-xs font-medium leading-relaxed text-[#555d4e]">
                      {cm.description}
                    </p>

                    <div className="mt-auto flex items-center justify-between pt-3.5">
                      <span className="text-[11px] font-bold text-[#555d4e]">
                        {cm.is_member ? "Joined room" : "Open to campus"}
                      </span>

                      {cm.is_member ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#eff4e4] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] group-hover:bg-[#c5eb52] transition-colors">
                          Open
                          <FilledIcon name="arrow_forward" size={15} />
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={joiningSlug === cm.slug}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleJoin(cm.slug);
                          }}
                          className="ks-btn-primary px-4 py-1.5 text-xs font-extrabold"
                        >
                          {joiningSlug === cm.slug ? "Joining..." : "Join"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
