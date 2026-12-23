"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { useApp } from "@/components/providers/AppProvider";
import { getCached, setCached } from "@/lib/swr-cache";

interface ChatSummary {
  partner_id: number | string;
  is_anonymous_chat?: boolean;
  is_revealed?: boolean;
  my_note?: string;
  name: string;
  profile_pic: string;
  is_face_verified: boolean;
  streak: number;
  unread_count: number;
  last_message: {
    id: number;
    text: string;
    image: string | null;
    is_mine: boolean;
    timestamp: string;
  } | null;
}

interface CommunitySummary {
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

function formatSnippetTime(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function ChatListInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showConfirm, showToast, showAlert, setUnreadCount } = useApp();

  const initialTab = searchParams.get("tab") === "communities" ? "communities" : "chats";
  const [tab, setTab] = useState<"chats" | "communities">(initialTab);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [totalChats, setTotalChats] = useState(0);
  const [hasMoreChats, setHasMoreChats] = useState(false);
  const [loadingMoreChats, setLoadingMoreChats] = useState(false);
  const [communities, setCommunities] = useState<CommunitySummary[]>([]);
  const [commUnread, setCommUnread] = useState(0);
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingComms, setLoadingComms] = useState(false);
  const [joiningSlug, setJoiningSlug] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const loadChatsPage = useCallback(
    async (opts: { offset: number; append: boolean }) => {
      if (opts.append) {
        setLoadingMoreChats(true);
      } else {
        const cached = getCached<{ chats: ChatSummary[]; total: number; has_more: boolean }>("chats_p0", 3 * 60 * 1000);
        if (cached) {
          setChats(cached.chats);
          setTotalChats(cached.total);
          setHasMoreChats(cached.has_more);
          setLoadingChats(false);
        } else {
          setLoadingChats(true);
        }
      }
      try {
        const res = await fetch(`/api/chats?limit=10&offset=${opts.offset}`);
        const data = await res.json();
        if (data.success) {
          const list: ChatSummary[] = data.chats || [];
          setChats((prev) => {
            if (!opts.append) return list;
            const seen = new Set(prev.map((x) => x.partner_id));
            return [...prev, ...list.filter((x) => !seen.has(x.partner_id))];
          });
          setTotalChats(data.total ?? list.length);
          setHasMoreChats(Boolean(data.has_more));
          if (!opts.append && opts.offset === 0) {
            setCached("chats_p0", {
              chats: list,
              total: data.total ?? list.length,
              has_more: Boolean(data.has_more),
            });
          }
          if (typeof data.total_unread === "number") {
            setUnreadCount(data.total_unread);
          }
        }
      } finally {
        setLoadingChats(false);
        setLoadingMoreChats(false);
      }
    },
    [setUnreadCount]
  );

  const loadCommunities = useCallback(async () => {
    const cached = getCached<{ communities: CommunitySummary[]; total_unread: number }>("comms_list", 5 * 60 * 1000);
    if (cached) {
      setCommunities(cached.communities);
      setCommUnread(cached.total_unread);
      setLoadingComms(false);
    } else {
      setLoadingComms(true);
    }
    try {
      const res = await fetch("/api/communities/list");
      const data = await res.json();
      if (data.success) {
        const comms = data.communities || [];
        const totalUnread = data.total_unread || 0;
        setCommunities(comms);
        setCommUnread(totalUnread);
        setCached("comms_list", { communities: comms, total_unread: totalUnread });
      }
    } finally {
      setLoadingComms(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "chats") {
      void loadChatsPage({ offset: 0, append: false });
    }
  }, [tab, loadChatsPage]);

  useEffect(() => {
    if (tab === "communities" && communities.length === 0) {
      void loadCommunities();
    }
  }, [tab, communities.length, loadCommunities]);

  // Mobile dynamic 10-by-10 infinite scroll
  useEffect(() => {
    if (tab !== "chats" || !hasMoreChats || loadingChats || loadingMoreChats) return;
    if (typeof window !== "undefined" && window.innerWidth >= 1024) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadChatsPage({ offset: chats.length, append: true });
        }
      },
      { rootMargin: "120px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [tab, hasMoreChats, loadingChats, loadingMoreChats, chats.length, loadChatsPage]);

  const handleDeleteChat = async (partnerId: number | string, name: string) => {
    const ok = await showConfirm(
      `Clear your chat history with ${name}?`,
      "Delete Chat",
      "Delete",
      "Cancel"
    );
    if (!ok) return;
    const isAnon = String(partnerId).startsWith("anon-");
    const res = isAnon
      ? await fetch(`/api/chat/anon/${String(partnerId).slice(5)}`, { method: "DELETE" })
      : await fetch(`/api/chat/delete/${partnerId}`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      showToast("Chat deleted");
      setChats((prev) => prev.filter((c) => c.partner_id !== partnerId));
      setTotalChats((t) => Math.max(0, t - 1));
    } else {
      showAlert(data.error || "Could not delete chat.");
    }
  };

  const handleJoinCommunity = async (slug: string) => {
    setJoiningSlug(slug);
    try {
      const res = await fetch(`/api/community/${slug}/join`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        showToast("Joined community!");
        router.push(`/community/${slug}?from=chats`);
      } else {
        showAlert(data.error || "Could not join.");
      }
    } finally {
      setJoiningSlug(null);
    }
  };

  return (
    <AppShell requireAuth>
      <div className="space-y-3 sm:space-y-4">
        <MobilePageHeader
          title="Chats"
          rightSlot={
            <span className="px-2.5 py-1 rounded-full bg-[#eff4e4] text-[11px] font-bold text-[#2b2e29]">
              {totalChats || chats.length}
            </span>
          }
        />

        <header className="hidden lg:flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#e8f0d6] text-[#131512] flex items-center justify-center">
              <FilledIcon name="chat_bubble" size={20} />
            </div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-[#131512]">
              Chats
            </h1>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#eff4e4] text-[12px] font-bold text-[#2b2e29]">
            {totalChats || chats.length} conversations
          </span>
        </header>

        {/* Pill Tabs */}
        <div className="px-2.5 sm:px-0">
          <SegmentedTabs
            activeId={tab}
            onChange={(next) => {
              setTab(next);
              if (next === "communities") loadCommunities();
            }}
            className="max-w-[420px]"
            items={[
              { id: "chats", label: "Chats", icon: "chat_bubble" },
              {
                id: "communities",
                label: "Communities",
                icon: "groups",
                badge: commUnread,
              },
            ]}
          />
        </div>

        {tab === "chats" ? (
          loadingChats ? (
            <div className="divide-y divide-[rgba(19,21,18,0.08)] bg-white border-y border-x-0 lg:border-0 lg:bg-transparent lg:divide-y-0 lg:grid lg:grid-cols-2 lg:gap-3.5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="px-4 py-4 lg:ks-card lg:p-4 flex items-center gap-3 bg-white"
                >
                  <div className="h-[52px] w-[52px] rounded-full ks-shimmer shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-32 rounded-full ks-shimmer" />
                    <div className="h-3 w-48 rounded-full ks-shimmer" />
                  </div>
                </div>
              ))}
            </div>
          ) : chats.length === 0 ? (
            <div className="ks-card p-10 text-center space-y-3">
              <FilledIcon name="forum" size={40} className="text-[#466109] mx-auto" />
              <h2 className="text-[18px] font-extrabold text-[#131512]">
                No conversations yet
              </h2>
              <p className="text-[13.5px] text-[#555d4e]">
                Match with students or message someone from Roomie to start chatting.
              </p>
              <Link
                href="/match"
                className="ks-btn-primary inline-flex items-center gap-2 px-6 py-3 text-[14px] no-underline"
              >
                Find Matches
              </Link>
            </div>
          ) : (
            <>
            <div className="divide-y divide-[rgba(19,21,18,0.08)] bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] lg:border-0 lg:bg-transparent lg:divide-y-0 lg:grid lg:grid-cols-2 lg:gap-3.5">
              {chats.map((c) => (
                <div
                  key={c.partner_id}
                  onClick={() => router.push(`/chat/${c.partner_id}?from=chats`)}
                  className="px-4 py-4 lg:ks-card lg:p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#f7f9f2] lg:hover:bg-white transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <img
                        src={c.profile_pic}
                        alt={c.name}
                        className="w-[50px] h-[50px] rounded-full object-cover border border-[rgba(19,21,18,0.1)]"
                      />
                      {c.unread_count > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-[#c5eb52] text-[#131512] text-[11px] font-extrabold flex items-center justify-center border-2 border-white">
                          {c.unread_count}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[15px] font-extrabold text-[#131512] truncate">
                            {c.name}
                          </span>
                          {c.is_anonymous_chat && c.my_note && (
                            <span
                              title={c.my_note}
                              onClick={(e) => {
                                if (c.my_note && c.my_note.length > 15) {
                                  e.stopPropagation();
                                  showToast(c.my_note);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#eff4e4] border border-[rgba(19,21,18,0.1)] text-[#131512] text-[10px] font-bold shrink-0 max-w-[130px]"
                            >
                              <FilledIcon name="edit" size={10} className="text-[#466109] shrink-0" />
                              <span className="truncate">
                                {c.my_note.length > 15
                                  ? `${c.my_note.slice(0, 15)}…`
                                  : c.my_note}
                              </span>
                            </span>
                          )}
                          {c.is_face_verified && (
                            <FilledIcon
                              name="verified"
                              size={15}
                              className="text-[#466109] shrink-0"
                            />
                          )}
                          {c.streak > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#e8f0d6] text-[#131512] text-[10px] font-extrabold shrink-0">
                              <FilledIcon name="bolt" size={11} className="text-[#466109]" />
                              {c.streak}d
                            </span>
                          )}
                        </div>
                        {c.last_message && (
                          <span className="text-[11px] font-bold text-[#555d4e] shrink-0">
                            {formatSnippetTime(c.last_message.timestamp)}
                          </span>
                        )}
                      </div>

                      <p
                        className={`text-[13px] truncate mt-0.5 ${
                          c.unread_count > 0
                            ? "font-bold text-[#131512]"
                            : "font-medium text-[#555d4e]"
                        }`}
                      >
                        {!c.last_message
                          ? "No messages yet"
                          : c.last_message.image && !c.last_message.text
                          ? c.last_message.is_mine
                            ? "You sent an image"
                            : "📷 Photo"
                          : `${c.last_message.is_mine ? "You: " : ""}${
                              c.last_message.text
                            }`}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteChat(c.partner_id, c.name);
                    }}
                    className="w-8 h-8 rounded-full text-[#555d4e] hover:bg-[#fdecec] hover:text-[#d9383a] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    title="Delete chat"
                  >
                    <FilledIcon name="delete" size={18} />
                  </button>
                </div>
              ))}
            </div>
            {/* Mobile Infinite Scroll Sentinel & Loader */}
            {hasMoreChats && (
              <div ref={sentinelRef} className="py-4 text-center lg:hidden">
                {loadingMoreChats ? (
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-[#555d4e]">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#e8f0d6] border-t-[#131512]" />
                    Loading more chats...
                  </div>
                ) : (
                  <span className="text-[11px] font-semibold text-[#7a8272]">Scroll for more</span>
                )}
              </div>
            )}

            {/* PC Show More */}
            {hasMoreChats && (
              <div className="hidden lg:flex items-center justify-center pt-3">
                <button
                  type="button"
                  disabled={loadingMoreChats}
                  onClick={() => void loadChatsPage({ offset: chats.length, append: true })}
                  className="inline-flex items-center gap-2 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-6 py-2.5 text-xs font-extrabold text-[#131512] hover:bg-[#c5eb52] disabled:opacity-50 cursor-pointer"
                >
                  {loadingMoreChats ? (
                    <>
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#131512] border-t-transparent" />
                      Loading...
                    </>
                  ) : (
                    <>Show More ({Math.max(0, totalChats - chats.length)} left)</>
                  )}
                </button>
              </div>
            )}
            </>
          )
        ) : loadingComms ? (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] bg-white border-y border-x-0 lg:border-0 lg:bg-transparent lg:divide-y-0 lg:grid lg:grid-cols-2 lg:gap-3.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="px-4 py-4 lg:ks-card lg:p-4 flex items-center gap-3 bg-white"
              >
                <div className="h-12 w-12 rounded-full ks-shimmer shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-28 rounded-full ks-shimmer" />
                  <div className="h-3 w-44 rounded-full ks-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-[rgba(19,21,18,0.08)] bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] lg:border-0 lg:bg-transparent lg:divide-y-0 lg:grid lg:grid-cols-2 lg:gap-3.5">
            {communities.map((cm) => (
              <div
                key={cm.id}
                onClick={() =>
                  cm.is_member && router.push(`/community/${cm.slug}?from=chats`)
                }
                className={`px-3.5 py-3 lg:ks-card lg:p-4 flex items-center justify-between gap-3 ${
                  cm.is_member ? "cursor-pointer hover:bg-[#f7f9f2] lg:hover:bg-white transition-colors" : ""
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {cm.is_anonymous ? (
                    <div className="w-12 h-12 rounded-full bg-[#2b2e29] text-[#c5eb52] flex items-center justify-center shrink-0">
                      <FilledIcon name="visibility_off" size={22} />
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
                      className="w-12 h-12 rounded-full object-cover shrink-0 border border-[rgba(19,21,18,0.1)]"
                    />
                  )}
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-extrabold text-[#131512] truncate">
                      {cm.name}
                    </h3>
                    <p className="text-[12px] text-[#555d4e] truncate">
                      {cm.description}
                    </p>
                    <span className="text-[11px] font-bold text-[#466109]">
                      {cm.member_count} members
                    </span>
                  </div>
                </div>

                {cm.is_member ? (
                  <div className="flex items-center gap-2 shrink-0">
                    {cm.unread_count > 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-[#c5eb52] text-[#131512] text-[11px] font-extrabold">
                        {cm.unread_count} new
                      </span>
                    )}
                    <FilledIcon name="chevron_right" size={20} className="text-[#555d4e]" />
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={joiningSlug === cm.slug}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleJoinCommunity(cm.slug);
                    }}
                    className="ks-btn-primary px-4 py-2 text-[12.5px] shrink-0"
                  >
                    {joiningSlug === cm.slug ? "Joining..." : "Join"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function ChatListPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <ChatListInner />
    </Suspense>
  );
}
