"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { useApp } from "@/components/providers/AppProvider";

interface ChatSummary {
  partner_id: number;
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
  const [communities, setCommunities] = useState<CommunitySummary[]>([]);
  const [commUnread, setCommUnread] = useState(0);
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingComms, setLoadingComms] = useState(false);
  const [joiningSlug, setJoiningSlug] = useState<string | null>(null);

  const loadChats = useCallback(async () => {
    setLoadingChats(true);
    try {
      const res = await fetch("/api/chats");
      const data = await res.json();
      if (data.success) {
        const list: ChatSummary[] = data.chats || [];
        setChats(list);
        setUnreadCount(list.reduce((acc, c) => acc + c.unread_count, 0));
      }
    } finally {
      setLoadingChats(false);
    }
  }, [setUnreadCount]);

  const loadCommunities = useCallback(async () => {
    setLoadingComms(true);
    try {
      const res = await fetch("/api/communities/list");
      const data = await res.json();
      if (data.success) {
        setCommunities(data.communities || []);
        setCommUnread(data.total_unread || 0);
      }
    } finally {
      setLoadingComms(false);
    }
  }, []);

  useEffect(() => {
    loadChats();
    loadCommunities();
  }, [loadChats, loadCommunities]);

  const handleDeleteChat = async (partnerId: number, name: string) => {
    const ok = await showConfirm(
      `Clear your chat history with ${name}?`,
      "Delete Chat",
      "Delete",
      "Cancel"
    );
    if (!ok) return;
    const res = await fetch(`/api/chat/delete/${partnerId}`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      showToast("Chat deleted");
      loadChats();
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
              {chats.length}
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
            {chats.length} conversations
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
            <div className="py-12 text-center">
              <div className="w-9 h-9 rounded-full border-3 border-[#e8f0d6] border-t-[#131512] animate-spin mx-auto" />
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
            <div className="divide-y divide-[rgba(19,21,18,0.08)] bg-white border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-[18px] lg:border-0 lg:bg-transparent lg:divide-y-0 lg:grid lg:grid-cols-2 lg:gap-3.5">
              {chats.map((c) => (
                <div
                  key={c.partner_id}
                  onClick={() => router.push(`/chat/${c.partner_id}?from=chats`)}
                  className="px-3.5 py-3 lg:ks-card lg:p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#f7f9f2] lg:hover:bg-white transition-colors"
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
          )
        ) : loadingComms ? (
          <div className="py-12 text-center">
            <div className="w-9 h-9 rounded-full border-3 border-[#e8f0d6] border-t-[#131512] animate-spin mx-auto" />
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
