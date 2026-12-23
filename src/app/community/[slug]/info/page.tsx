"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { useApp } from "@/components/providers/AppProvider";

interface MemberRow {
  user_id: number;
  name: string;
  avatar: string;
  student_details: string;
  is_me: boolean;
}

interface CommInfoPayload {
  community: {
    id: number;
    name: string;
    slug: string;
    description: string;
    image: string;
    is_anonymous: boolean;
    member_count: number;
    is_muted: boolean;
  };
  members: MemberRow[];
}

export default function CommunityInfoPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params.slug;
  const { showConfirm, showToast } = useApp();

  const [data, setData] = useState<CommInfoPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    fetch(`/api/community/${slug}/info`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setData(d);
        else router.replace(`/community/${slug}`);
      })
      .finally(() => setLoading(false));
  }, [slug, router]);

  const handleToggleMute = async () => {
    if (!data || toggling) return;
    setToggling(true);
    try {
      const res = await fetch(`/api/community/${slug}/toggle-mute`, {
        method: "POST",
      });
      const resData = await res.json();
      if (resData.success) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                community: { ...prev.community, is_muted: resData.is_muted },
              }
            : null
        );
        showToast(
          resData.is_muted
            ? "Community notifications muted"
            : "Community notifications enabled"
        );
      }
    } finally {
      setToggling(false);
    }
  };

  const handleLeave = async () => {
    const ok = await showConfirm(
      `Leave ${data?.community.name || "this community"}?`,
      "Leave Community",
      "Leave",
      "Cancel"
    );
    if (!ok) return;
    const res = await fetch(`/api/community/${slug}/leave`, { method: "POST" });
    const resData = await res.json();
    if (resData.success) {
      showToast("Left community");
      router.replace("/community");
    }
  };

  return (
    <AppShell forceHideNav requireAuth>
      <div className="max-w-[820px] mx-auto space-y-3 sm:space-y-4">
        <header className="flex items-center gap-3 px-2.5 sm:px-0">
          <Link
            href={`/community/${slug}`}
            className="w-10 h-10 rounded-full bg-white border border-[rgba(19,21,18,0.12)] flex items-center justify-center text-[#131512] no-underline hover:bg-[#eff4e4]"
          >
            <FilledIcon name="arrow_back" size={20} />
          </Link>
          <h1 className="text-[22px] font-extrabold text-[#131512] tracking-tight">
            Group Info
          </h1>
        </header>

        {loading || !data ? (
          <div className="space-y-4 py-2">
            <div className="p-6 text-center space-y-3 lg:ks-card">
              <div className="w-20 h-20 rounded-full ks-shimmer mx-auto" />
              <div className="h-5 w-40 rounded-full ks-shimmer mx-auto" />
              <div className="h-3.5 w-56 rounded-full ks-shimmer mx-auto" />
            </div>
            <div className="space-y-2.5 p-4 lg:ks-card">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full ks-shimmer shrink-0" />
                  <div className="h-3.5 w-36 rounded-full ks-shimmer" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Hero */}
            <div className="pt-2 pb-4 px-3 text-center space-y-2.5 lg:ks-card lg:p-6">
              {data.community.is_anonymous ? (
                <div className="w-20 h-20 rounded-full bg-[#2b2e29] text-[#c5eb52] flex items-center justify-center mx-auto">
                  <FilledIcon name="visibility_off" size={38} />
                </div>
              ) : (
                <img
                  src={
                    data.community.image ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      data.community.name
                    )}&background=e8f0d6&color=131512&size=256`
                  }
                  alt={data.community.name}
                  className="w-20 h-20 rounded-full object-cover mx-auto border border-[rgba(19,21,18,0.12)]"
                />
              )}
              <h2 className="text-[22px] font-extrabold text-[#131512]">
                {data.community.name}
              </h2>
              {data.community.description && (
                <p className="text-[14px] text-[#555d4e] max-w-[440px] mx-auto">
                  {data.community.description}
                </p>
              )}
              <div className="flex items-center justify-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e8f0d6] text-[#131512] text-[12px] font-extrabold">
                  <FilledIcon name="group" size={15} className="text-[#466109]" />
                  {data.community.member_count} members
                </span>
                {data.community.is_anonymous && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eff4e4] text-[#555d4e] text-[12px] font-bold">
                    <FilledIcon name="visibility_off" size={15} />
                    Anonymous
                  </span>
                )}
              </div>
            </div>

            {/* Mute Toggle */}
            <div className="bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] px-3.5 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[12px] bg-[#eff4e4] text-[#131512] flex items-center justify-center">
                  <FilledIcon
                    name={
                      data.community.is_muted ? "notifications_off" : "notifications_active"
                    }
                    size={20}
                  />
                </div>
                <div>
                  <div className="text-[15px] font-extrabold text-[#131512]">
                    Mute notifications
                  </div>
                  <div className="text-[12px] text-[#555d4e]">
                    Silence push notifications from this group
                  </div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={data.community.is_muted}
                disabled={toggling}
                onClick={handleToggleMute}
                className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                  data.community.is_muted ? "bg-[#c5eb52]" : "bg-[#e8f0d6]"
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full transition-transform ${
                    data.community.is_muted
                      ? "bg-[#131512] translate-x-5"
                      : "bg-white translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* Members List (Clean edge-to-edge hairline list — NO stacked boxes!) */}
            {!data.community.is_anonymous && (
              <div className="bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] overflow-hidden">
                <div className="px-4 py-3 border-b border-[rgba(19,21,18,0.08)]">
                  <h3 className="text-[14px] font-extrabold text-[#131512]">
                    Members ({data.members.length})
                  </h3>
                </div>
                <div className="divide-y divide-[rgba(19,21,18,0.08)]">
                  {data.members.map((m) => (
                    <Link
                      key={m.user_id}
                      href={`/profile/${m.user_id}`}
                      className="px-4 py-3 flex items-center justify-between gap-3 no-underline hover:bg-[#f7f9f2] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={m.avatar}
                          alt={m.name}
                          className="w-10 h-10 rounded-full object-cover shrink-0 border border-[rgba(19,21,18,0.1)]"
                        />
                        <div className="min-w-0">
                          <div className="text-[14px] font-extrabold text-[#131512] truncate flex items-center gap-1.5">
                            <span>{m.name}</span>
                            {m.is_me && (
                              <span className="px-2 py-0.5 rounded-full bg-[#c5eb52] text-[#131512] text-[10px] font-extrabold">
                                You
                              </span>
                            )}
                          </div>
                          {m.student_details && (
                            <div className="text-[11.5px] text-[#555d4e] truncate">
                              {m.student_details}
                            </div>
                          )}
                        </div>
                      </div>
                      <FilledIcon name="chevron_right" size={18} className="text-[#555d4e]" />
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Leave Community */}
            <button
              type="button"
              onClick={handleLeave}
              className="w-full py-3.5 rounded-full bg-[#fdecec] border border-[#f5c2c2] text-[#d9383a] font-extrabold text-[15px] flex items-center justify-center gap-2 cursor-pointer hover:bg-[#fad5d5]"
            >
              <FilledIcon name="logout" size={19} />
              <span>Leave Community</span>
            </button>
          </>
        )}
      </div>
    </AppShell>
  );
}
