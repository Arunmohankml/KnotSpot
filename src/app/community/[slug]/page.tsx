"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { getCached, setCached } from "@/lib/swr-cache";

interface CommMessage {
  id: number;
  text: string;
  kind: "message" | "join" | "leave";
  sender_id: number | null;
  sender_name: string;
  sender_avatar: string;
  is_mine: boolean;
  timestamp: string;
  reply_to?: { id: number; text: string; sender_name: string } | null;
  _pending?: boolean;
  _clientKey?: string;
}

interface CommInfo {
  id: number;
  name: string;
  slug: string;
  description: string;
  image: string;
  is_anonymous: boolean;
  member_count: number;
}

function getDateLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const yest = new Date(Date.now() - 86400000);
  if (d.toDateString() === now.toDateString()) return "Today";
  if (d.toDateString() === yest.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export default function CommunityChatPage() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = params.slug;

  const { user, showConfirm, showToast, showAlert } = useApp();

  const [community, setCommunity] = useState<CommInfo | null>(null);
  const [messages, setMessages] = useState<CommMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<CommMessage | null>(null);
  const [menuMsg, setMenuMsg] = useState<{ msg: CommMessage; x: number; y: number } | null>(null);

  const boxRef = useRef<HTMLDivElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);
  const initialDoneRef = useRef(false);
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
    }, 50);
  }, []);

  const loadInitial = useCallback(async () => {
    const cacheKey = `comm_thread_${slug}`;
    const cached = getCached<{
      community: CommInfo;
      messages: CommMessage[];
      has_more: boolean;
    }>(cacheKey, 15 * 60 * 1000);
    if (cached) {
      setCommunity(cached.community);
      setMessages(cached.messages);
      setHasMore(cached.has_more);
      setLoading(false);
      scrollToBottom();
    }
    try {
      const res = await fetch(`/api/community/${slug}/messages?limit=20`);
      const data = await res.json();
      if (!data.success) {
        showAlert(data.error || "Please join this community first.");
        router.replace("/community");
        return;
      }
      setCommunity(data.community);
      setMessages(data.messages || []);
      setHasMore(Boolean(data.has_more));
      setCached(cacheKey, {
        community: data.community,
        messages: data.messages || [],
        has_more: Boolean(data.has_more),
      });
      scrollToBottom();
      setTimeout(() => {
        initialDoneRef.current = true;
      }, 250);
    } finally {
      setLoading(false);
    }
  }, [slug, router, showAlert, scrollToBottom]);

  const loadOlderMessages = useCallback(async () => {
    if (!hasMore || loadingOlder || messages.length === 0) return;
    const oldestId = messages[0].id;
    const el = boxRef.current;
    const prevHeight = el?.scrollHeight || 0;
    const prevTop = el?.scrollTop || 0;
    setLoadingOlder(true);
    try {
      const res = await fetch(`/api/community/${slug}/messages?before=${oldestId}&limit=20`);
      const data = await res.json();
      if (data.success) {
        const older: CommMessage[] = data.messages || [];
        setHasMore(Boolean(data.has_more));
        if (older.length > 0) {
          setMessages((prev) => {
            const existing = new Set(prev.map((m) => m.id));
            return [...older.filter((m) => !existing.has(m.id)), ...prev];
          });
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (el) {
                el.scrollTop = el.scrollHeight - prevHeight + prevTop;
              }
            });
          });
        }
      }
    } finally {
      setLoadingOlder(false);
    }
  }, [hasMore, loadingOlder, messages, slug]);

  useEffect(() => {
    if (!hasMore || loading || loadingOlder) return;
    const root = boxRef.current;
    const target = topSentinelRef.current;
    if (!root || !target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && initialDoneRef.current) {
          void loadOlderMessages();
        }
      },
      { root, rootMargin: "120px 0px 0px 0px", threshold: 0.01 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingOlder, loadOlderMessages]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  // Poll every 5s
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const lastId = messages.length > 0 ? messages[messages.length - 1].id : 0;
        const res = await fetch(`/api/community/${slug}/messages?after=${lastId}&sync=1`);
        const data = await res.json();
        if (!data.success) return;
        const incoming: CommMessage[] = data.messages || [];
        const allIds = data.all_ids ? new Set<number>(data.all_ids) : null;
        if (incoming.length > 0 || allIds) {
          setMessages((prev) => {
            const next = allIds ? prev.filter((m) => allIds.has(m.id)) : [...prev];
            for (const m of incoming) {
              if (!next.some((x) => x.id === m.id)) next.push(m);
            }
            return next;
          });
          if (incoming.length > 0) scrollToBottom();
        }
      } catch {
        // ignore
      }
    }, 5000);
    return () => clearInterval(id);
  }, [slug, messages, scrollToBottom]);

  const handleSend = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const bodyText = text.trim();
    if (!bodyText) return;

    const currentReply = replyTo;
    const tempId = -Date.now() - Math.floor(Math.random() * 1000);

    const optimisticMsg: CommMessage = {
      id: tempId,
      text: bodyText,
      kind: "message",
      sender_id: null,
      sender_name: "You",
      sender_avatar: "",
      is_mine: true,
      timestamp: new Date().toISOString(),
      reply_to: currentReply
        ? {
            id: currentReply.id,
            text: currentReply.text,
            sender_name: currentReply.sender_name,
          }
        : null,
      _pending: true,
      _clientKey: String(tempId),
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setText("");
    setReplyTo(null);
    const ta = e.currentTarget.querySelector("textarea");
    if (ta) {
      ta.style.height = "auto";
      ta.focus();
    }
    scrollToBottom();

    try {
      const res = await fetch(`/api/community/${slug}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: bodyText,
          reply_to_id: currentReply?.id ?? null,
        }),
      });
      const data = await res.json();
      if (data.success && data.message) {
        setMessages((prev) => {
          const withoutDup = prev.filter((m) => m.id !== data.message.id);
          return withoutDup.map((m) =>
            m.id === tempId ? { ...data.message, _clientKey: m._clientKey } : m
          );
        });
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setText(bodyText);
        showAlert(data.error || "Could not send message.");
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setText(bodyText);
      showAlert("Network error sending message.");
    }
  };

  const handleDeleteMsg = async (msgId: number) => {
    setMenuMsg(null);
    const res = await fetch(`/api/community/message/${msgId}/delete`, {
      method: "POST",
    });
    const data = await res.json();
    if (data.success) {
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
    }
  };

  const handleClearChat = async () => {
    const ok = await showConfirm(
      "Clear ALL messages in this community? This cannot be undone.",
      "Clear Community Chat",
      "Clear All",
      "Cancel"
    );
    if (!ok) return;
    const res = await fetch(`/api/community/${slug}/clear-chat`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      setMessages([]);
      showToast("Community chat cleared");
    }
  };

  const backHref =
    searchParams.get("from") === "chats" ? "/chats?tab=communities" : "/community";

  return (
    <div className="fixed inset-0 lg:left-[var(--pc-sidebar-w)] flex flex-col bg-[#f7f9f2] max-w-[960px] mx-auto border-x border-[rgba(19,21,18,0.08)]">
      {/* Header */}
      <header className="shrink-0 px-3.5 py-3 bg-white border-b border-[rgba(19,21,18,0.09)] flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={backHref}
            className="w-9 h-9 rounded-full bg-[#eff4e4] flex items-center justify-center text-[#131512] no-underline shrink-0 hover:bg-[#e8f0d6]"
          >
            <FilledIcon name="arrow_back" size={20} />
          </Link>

          {community && (
            <Link
              href={`/community/${slug}/info`}
              className="flex items-center gap-2.5 min-w-0 no-underline"
            >
              {community.is_anonymous ? (
                <div className="w-10 h-10 rounded-full bg-[#2b2e29] text-[#c5eb52] flex items-center justify-center shrink-0">
                  <FilledIcon name="visibility_off" size={20} />
                </div>
              ) : (
                <img
                  src={
                    community.image ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      community.name
                    )}&background=e8f0d6&color=131512&size=128`
                  }
                  alt={community.name}
                  className="w-10 h-10 rounded-full object-cover shrink-0 border border-[rgba(19,21,18,0.12)]"
                />
              )}
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold text-[#131512] truncate">
                  {community.name}
                </div>
                <div className="text-[11px] font-semibold text-[#555d4e] truncate">
                  {community.member_count} member(s) · tap for info
                </div>
              </div>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user?.is_moderator && (
            <button
              type="button"
              onClick={handleClearChat}
              className="w-9 h-9 rounded-full bg-[#fdecec] text-[#d9383a] flex items-center justify-center cursor-pointer"
              title="Clear Chat"
            >
              <FilledIcon name="delete_sweep" size={20} />
            </button>
          )}
          <Link
            href={`/community/${slug}/info`}
            className="w-9 h-9 rounded-full bg-[#eff4e4] text-[#131512] flex items-center justify-center no-underline"
            title="Group Info"
          >
            <FilledIcon name="info" size={20} />
          </Link>
        </div>
      </header>

      {/* Message List */}
      <div
        ref={boxRef}
        onScroll={(e) => {
          if (
            initialDoneRef.current &&
            e.currentTarget.scrollTop < 100 &&
            hasMore &&
            !loadingOlder
          ) {
            void loadOlderMessages();
          }
        }}
        onClick={() => setMenuMsg(null)}
        className="flex-1 overflow-y-auto px-3 py-3.5 space-y-1.5"
      >
        <div ref={topSentinelRef} className="h-1 w-full" />
        {loadingOlder && (
          <div className="py-2 flex justify-center">
            <div className="w-5 h-5 rounded-full border-2 border-[#e8f0d6] border-t-[#131512] animate-spin" />
          </div>
        )}
        {!loadingOlder && hasMore && !loading && (
          <div className="py-1 flex justify-center">
            <button
              type="button"
              onClick={() => void loadOlderMessages()}
              className="px-3 py-1 rounded-full bg-white border border-[rgba(19,21,18,0.12)] text-[11px] font-bold text-[#131512] cursor-pointer"
            >
              Load older messages
            </button>
          </div>
        )}
        {loading ? (
          <div className="space-y-3 py-4">
            {[false, true, false, false, true, false].map((mine, idx) => (
              <div key={idx} className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
                {!mine && <div className="w-7 h-7 rounded-full ks-shimmer shrink-0" />}
                <div
                  className={`h-11 rounded-[18px] ks-shimmer ${
                    idx % 2 === 0 ? "w-52" : "w-64"
                  }`}
                />
              </div>
            ))}
          </div>
        ) : (
          messages.map((m, idx) => {
            const label = getDateLabel(m.timestamp);
            const prev = idx > 0 ? messages[idx - 1] : null;
            const next = idx < messages.length - 1 ? messages[idx + 1] : null;
            const showDate = !prev || getDateLabel(prev.timestamp) !== label;

            if (m.kind !== "message") {
              return (
                <React.Fragment key={m.id}>
                  {showDate && (
                    <div className="text-center my-3">
                      <span className="px-3 py-1 rounded-full bg-white border border-[rgba(19,21,18,0.08)] text-[11px] font-bold text-[#555d4e]">
                        {label}
                      </span>
                    </div>
                  )}
                  <div className="text-center my-2">
                    <span className="px-3.5 py-1 rounded-full bg-[#e8f0d6] text-[11.5px] font-bold text-[#131512]">
                      {m.text}
                    </span>
                  </div>
                </React.Fragment>
              );
            }

            const samePrev =
              !showDate &&
              prev &&
              prev.kind === "message" &&
              prev.sender_name === m.sender_name &&
              prev.is_mine === m.is_mine;
            const sameNext =
              next &&
              next.kind === "message" &&
              getDateLabel(next.timestamp) === label &&
              next.sender_name === m.sender_name &&
              next.is_mine === m.is_mine;

            const showSenderHeader = !m.is_mine && !samePrev;

            return (
              <React.Fragment key={m._clientKey ?? m.id}>
                {showDate && (
                  <div className="text-center my-3">
                    <span className="px-3 py-1 rounded-full bg-white border border-[rgba(19,21,18,0.08)] text-[11px] font-bold text-[#555d4e]">
                      {label}
                    </span>
                  </div>
                )}

                <div
                  id={`cmsg-${m.id}`}
                  className={`flex items-end gap-2 ${
                    m.is_mine ? "justify-end" : "justify-start"
                  } ${!samePrev ? "mt-2.5" : ""}`}
                >
                  {!m.is_mine && (
                    <div className="w-7 shrink-0">
                      {!sameNext && (
                        <img
                          src={m.sender_avatar}
                          alt={m.sender_name}
                          className="w-7 h-7 rounded-full object-cover"
                        />
                      )}
                    </div>
                  )}

                  <div
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setMenuMsg({ msg: m, x: e.clientX, y: e.clientY });
                    }}
                    onTouchStart={(e) => {
                      const t = e.touches[0];
                      longPressRef.current = setTimeout(() => {
                        setMenuMsg({ msg: m, x: t.clientX, y: t.clientY });
                      }, 500);
                    }}
                    onTouchEnd={() => {
                      if (longPressRef.current) {
                        clearTimeout(longPressRef.current);
                        longPressRef.current = null;
                      }
                    }}
                    className={`max-w-[82%] sm:max-w-[65%] px-3.5 py-2 select-none transition-opacity duration-200 ${
                      m._clientKey ? "ks-msg-in" : ""
                    } ${
                      m._pending ? "opacity-55" : "opacity-100"
                    } ${
                      m.is_mine
                        ? `bg-[#131512] text-[#e8f0d6] ${
                            samePrev && sameNext
                              ? "rounded-[18px] rounded-r-[6px]"
                              : samePrev
                              ? "rounded-[18px] rounded-tr-[6px]"
                              : sameNext
                              ? "rounded-[18px] rounded-br-[6px]"
                              : "rounded-[18px] rounded-br-[4px]"
                          }`
                        : `bg-white text-[#131512] border border-[rgba(19,21,18,0.09)] ${
                            samePrev && sameNext
                              ? "rounded-[18px] rounded-l-[6px]"
                              : samePrev
                              ? "rounded-[18px] rounded-tl-[6px]"
                              : sameNext
                              ? "rounded-[18px] rounded-bl-[6px]"
                              : "rounded-[18px] rounded-bl-[4px]"
                          }`
                    }`}
                  >
                    {showSenderHeader && (
                      <div className="text-[11px] font-extrabold text-[#131512] mb-0.5">
                        {m.sender_id && !community?.is_anonymous ? (
                          <Link
                            href={`/profile/${m.sender_id}`}
                            className="no-underline text-[#131512] hover:underline"
                          >
                            {m.sender_name}
                          </Link>
                        ) : (
                          m.sender_name
                        )}
                      </div>
                    )}

                    {m.reply_to && (
                      <div
                        className={`mb-1 px-2.5 py-1 rounded-[10px] text-[11px] border-l-[3px] ${
                          m.is_mine
                            ? "bg-white/10 border-[#c5eb52] text-[#e8f0d6]"
                            : "bg-[#f7f9f2] border-[#131512] text-[#131512]"
                        }`}
                      >
                        <div className="font-extrabold">{m.reply_to.sender_name}</div>
                        <div className="truncate opacity-80">{m.reply_to.text}</div>
                      </div>
                    )}

                    <p className="text-[14.5px] font-medium leading-snug break-words whitespace-pre-wrap">
                      {m.text}
                    </p>
                    <div
                      className={`text-[10px] mt-0.5 text-right font-bold ${
                        m.is_mine ? "text-[#e8f0d6]/65" : "text-[#555d4e]"
                      }`}
                    >
                      {new Date(m.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
      </div>

      {/* Input Dock */}
      <div className="shrink-0 bg-white border-t border-[rgba(19,21,18,0.09)] px-3 py-2.5 pb-[calc(10px+env(safe-area-inset-bottom,0px))] z-20">
        {replyTo && (
          <div className="mb-2 px-3 py-2 rounded-[12px] bg-[#eff4e4] border-l-4 border-[#131512] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-[#131512]">
                Replying to {replyTo.sender_name}
              </div>
              <div className="text-[12px] text-[#555d4e] truncate">
                {replyTo.text}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-[#555d4e] hover:text-[#131512] cursor-pointer"
            >
              <FilledIcon name="close" size={18} />
            </button>
          </div>
        )}

        <form onSubmit={handleSend} className="flex items-end gap-2">
          <textarea
            autoFocus
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              e.currentTarget.style.height = "auto";
              e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 112)}px`;
            }}
            placeholder={`Message ${community?.name || "community"}...`}
            className="flex-1 min-h-[42px] max-h-28 resize-none px-4 py-2.5 rounded-[22px] bg-[#f7f9f2] border border-[rgba(19,21,18,0.12)] text-[14.5px] font-medium text-[#131512] placeholder-[#555d4e] focus:outline-none focus:border-[#131512] leading-snug"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="w-10 h-10 rounded-full bg-[#c5eb52] text-[#131512] border border-[rgba(19,21,18,0.12)] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
          >
            <FilledIcon name="send" size={19} />
          </button>
        </form>
      </div>

      {/* Context Menu */}
      {menuMsg && (
        <div
          className="fixed inset-0 z-[9800]"
          onClick={() => setMenuMsg(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              top: Math.min(window.innerHeight - 130, Math.max(20, menuMsg.y)),
              left: Math.min(window.innerWidth - 190, Math.max(16, menuMsg.x - 80)),
            }}
            className="fixed bg-white rounded-[16px] shadow-2xl border border-[rgba(19,21,18,0.14)] p-1.5 w-[175px] animate-pop-in"
          >
            <button
              type="button"
              onClick={() => {
                setReplyTo(menuMsg.msg);
                setMenuMsg(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] hover:bg-[#eff4e4] text-[13px] font-bold text-[#131512] cursor-pointer"
            >
              <FilledIcon name="reply" size={17} className="text-[#131512]" />
              Reply
            </button>
            {(menuMsg.msg.is_mine || user?.is_moderator) && (
              <button
                type="button"
                onClick={() => handleDeleteMsg(menuMsg.msg.id)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] hover:bg-[#fdecec] text-[13px] font-bold text-[#d9383a] cursor-pointer"
              >
                <FilledIcon name="delete" size={17} />
                {user?.is_moderator && !menuMsg.msg.is_mine
                  ? "Delete for All"
                  : "Delete"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
