"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { USER_REPORT_REASONS } from "@/lib/campus-config";
import { getCached, setCached } from "@/lib/swr-cache";

interface ChatMessage {
  id: number;
  text: string;
  image: string | null;
  sender_id: number;
  is_mine: boolean;
  is_read: boolean;
  timestamp: string;
  reply_to?: { id: number; text: string; sender_name: string } | null;
  _pending?: boolean;
  _clientKey?: string;
}

interface PartnerInfo {
  id: number | null;
  name: string;
  profile_pic: string;
  campus_display: string;
  is_face_verified: boolean;
  is_blurred?: boolean;
  is_revealed?: boolean;
  i_revealed?: boolean;
  my_note?: string;
}

function getDateLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const yest = new Date(Date.now() - 86400000);
  if (d.toDateString() === now.toDateString()) return "Today";
  if (d.toDateString() === yest.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export default function ChatDetailPage() {
  const params = useParams<{ partnerId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawPartnerId = String(params.partnerId || "");
  const isAnonChat = rawPartnerId.startsWith("anon-");
  const anonConvId = isAnonChat ? Number(rawPartnerId.slice(5)) : 0;
  const partnerId = isAnonChat ? 0 : Number(rawPartnerId);
  const chatApiBase = isAnonChat
    ? `/api/chat/anon/${anonConvId}`
    : `/api/chat/${partnerId}`;

  const {
    user,
    pusher,
    showToast,
    showAlert,
    showConfirm,
    checkAndShowWarning,
    setUnreadCount,
  } = useApp();

  const [partner, setPartner] = useState<PartnerInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streak, setStreak] = useState(0);
  const [sparkedToday, setSparkedToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [myPrivacyMode, setMyPrivacyMode] = useState(false);
  const [iRevealedToPartner, setIRevealedToPartner] = useState(false);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [plusOpen, setPlusOpen] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [menuMsg, setMenuMsg] = useState<{ msg: ChatMessage; x: number; y: number } | null>(null);

  // Games
  const [bottleOpen, setBottleOpen] = useState(false);
  const [bottleAngle, setBottleAngle] = useState(0);
  const [bottleResult, setBottleResult] = useState("");
  const [xoxOpen, setXoxOpen] = useState(false);
  const [xoxBoard, setXoxBoard] = useState<Array<"X" | "O" | null>>(Array(9).fill(null));
  const [xoxTurn, setXoxTurn] = useState<"X" | "O">("X");
  const [xoxMySymbol, setXoxMySymbol] = useState<"X" | "O" | null>(null);
  const [xoxInvited, setXoxInvited] = useState(false);

  // Truth or Dare Deck
  const [todOpen, setTodOpen] = useState(false);
  const [todType, setTodType] = useState<"truth" | "dare">("truth");
  const [todPrompt, setTodPrompt] = useState("");

  // Would You Rather (Live Sync)
  const [wyrOpen, setWyrOpen] = useState(false);
  const [wyrRound, setWyrRound] = useState<{
    id: number;
    question: string;
    optionA: string;
    optionB: string;
  } | null>(null);
  const [wyrMyPick, setWyrMyPick] = useState<"A" | "B" | null>(null);
  const [wyrPartnerPick, setWyrPartnerPick] = useState<"A" | "B" | null>(null);

  // Report modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReasons, setReportReasons] = useState<string[]>([]);
  const [reportOther, setReportOther] = useState("");
  const [reporting, setReporting] = useState(false);

  // Anonymous note editor + mobile keyboard viewport tracking
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [vvBox, setVvBox] = useState<{ height: number; top: number } | null>(null);

  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return;
    const syncVv = () => {
      if (window.innerWidth >= 1024) {
        setVvBox(null);
        return;
      }
      setVvBox({ height: Math.round(vv.height), top: Math.round(vv.offsetTop) });
    };
    syncVv();
    vv.addEventListener("resize", syncVv);
    vv.addEventListener("scroll", syncVv);
    return () => {
      vv.removeEventListener("resize", syncVv);
      vv.removeEventListener("scroll", syncVv);
    };
  }, []);

  const chatBoxRef = useRef<HTMLDivElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const initialDoneRef = useRef(false);
  const lastTypingSentRef = useRef(0);
  const typingHideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      if (chatBoxRef.current) {
        chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
      }
    }, 50);
  }, []);

  const loadChat = useCallback(async () => {
    const cacheKey = `chat_thread_${partnerId}`;
    const cached = getCached<{
      partner: PartnerInfo;
      messages: ChatMessage[];
      has_more: boolean;
      streak: number;
      sparked_today: boolean;
    }>(cacheKey, 15 * 60 * 1000);
    if (cached) {
      setPartner(cached.partner);
      setMessages(cached.messages);
      setHasMore(cached.has_more);
      setStreak(cached.streak);
      setSparkedToday(cached.sparked_today);
      setLoading(false);
      scrollToBottom();
    }
    try {
      const res = await fetch(`${chatApiBase}?limit=20`);
      const data = await res.json();
      if (!data.success) {
        router.replace(isAnonChat ? "/chats" : "/connections");
        return;
      }
      setPartner(data.partner);
      setMyPrivacyMode(Boolean(data.my_privacy_mode));
      setIRevealedToPartner(Boolean(data.i_revealed_to_partner));
      setMessages(data.messages || []);
      setHasMore(Boolean(data.has_more));
      setStreak(data.streak || 0);
      setSparkedToday(Boolean(data.sparked_today));
      setCached(cacheKey, {
        partner: data.partner,
        messages: data.messages || [],
        has_more: Boolean(data.has_more),
        streak: data.streak || 0,
        sparked_today: Boolean(data.sparked_today),
      });
      scrollToBottom();
      setTimeout(() => {
        initialDoneRef.current = true;
      }, 250);
    } finally {
      setLoading(false);
    }
  }, [chatApiBase, isAnonChat, partnerId, router, scrollToBottom]);

  const loadOlderMessages = useCallback(async () => {
    if (!hasMore || loadingOlder || messages.length === 0) return;
    const oldestId = messages[0].id;
    const el = chatBoxRef.current;
    const prevHeight = el?.scrollHeight || 0;
    const prevTop = el?.scrollTop || 0;
    setLoadingOlder(true);
    try {
      const res = await fetch(`${chatApiBase}?before=${oldestId}&limit=20`);
      const data = await res.json();
      if (data.success) {
        const older: ChatMessage[] = data.messages || [];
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
  }, [hasMore, loadingOlder, messages, partnerId]);

  useEffect(() => {
    if (!hasMore || loading || loadingOlder) return;
    const root = chatBoxRef.current;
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
    loadChat();
    if (isAnonChat) {
      checkAndShowWarning(
        "anon_chat_warning",
        "Anonymous Chat Guidelines",
        "Both identities are hidden here. Be respectful, kind, and stay safe — never harass anyone or share personal info unless you choose to reveal yourself.",
        "I Understand"
      );
    } else {
      checkAndShowWarning(
        "chat_warning",
        "Stay Safe!",
        "Be respectful, never share financial info or sensitive personal details, and report any inappropriate behavior immediately.",
        "Got it"
      );
    }
  }, [loadChat, isAnonChat, checkAndShowWarning]);

  // Pusher subscriptions (incoming messages, deletions, partner typing)
  useEffect(() => {
    if (!pusher || !user?.id) return;

    if (isAnonChat && anonConvId) {
      const anonCh = pusher.subscribe(`anon-chat-${anonConvId}`);
      const onAnonMsg = (data: { message?: ChatMessage }) => {
        const msg = data?.message;
        if (!msg) return;
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, { ...msg, is_mine: false }]
        );
        scrollToBottom();
      };
      const onRevealed = () => {
        void loadChat();
      };
      anonCh.bind("new-message", onAnonMsg);
      anonCh.bind("partner-revealed", onRevealed);
      return () => {
        anonCh.unbind("new-message", onAnonMsg);
        anonCh.unbind("partner-revealed", onRevealed);
        pusher.unsubscribe(`anon-chat-${anonConvId}`);
      };
    }

    if (!partnerId) return;

    const myCh = pusher.channel(`chat_${user.id}`);
    const partnerCh = pusher.subscribe(`chat_${partnerId}`);

    const onNewMsg = (data: ChatMessage) => {
      if (data.sender_id === partnerId) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.id) ? prev : [...prev, { ...data, is_mine: false }]
        );
        fetch(`/api/chat/read/${partnerId}`, { method: "POST" }).catch(() => {});
        setUnreadCount((c) => Math.max(0, c - 1));
        scrollToBottom();
      }
    };

    const onDeleted = (data: { id: number }) => {
      setMessages((prev) => prev.filter((m) => m.id !== data.id));
    };

    const onTyping = () => {
      setPartnerTyping(true);
      if (typingHideRef.current) clearTimeout(typingHideRef.current);
      typingHideRef.current = setTimeout(() => setPartnerTyping(false), 2600);
    };

    const onXoxEvent = (data: {
      sender_id?: number;
      action?: string;
      board?: Array<"X" | "O" | null>;
      turn?: "X" | "O";
      angle?: number;
      target_is_sender?: boolean;
      wyr?: {
        id: number;
        question: string;
        optionA: string;
        optionB: string;
        choice?: "A" | "B";
      };
    }) => {
      if (data.sender_id !== partnerId) return;
      if (data.action === "invite") {
        setXoxBoard(data.board || Array(9).fill(null));
        setXoxTurn("X");
        setXoxMySymbol("O");
        setXoxInvited(true);
      } else if (data.action === "move" || data.action === "reset") {
        if (Array.isArray(data.board)) setXoxBoard(data.board);
        if (data.turn === "X" || data.turn === "O") setXoxTurn(data.turn);
      } else if (data.action === "leave") {
        setXoxInvited(false);
        showToast(`${partner?.name || "Partner"} left XOX`);
      } else if (data.action === "bottle") {
        setBottleOpen(true);
        setBottleResult("");
        setBottleAngle(data.angle ?? 1440);
        setTimeout(() => {
          setBottleResult(
            data.target_is_sender
              ? `Points at ${partner?.name || "Partner"}!`
              : "Points at You! Your turn to answer or dare."
          );
        }, 3000);
      } else if (data.action === "wyr_start" && data.wyr) {
        setWyrRound({
          id: data.wyr.id,
          question: data.wyr.question,
          optionA: data.wyr.optionA,
          optionB: data.wyr.optionB,
        });
        setWyrMyPick(null);
        setWyrPartnerPick(null);
        setWyrOpen(true);
      } else if (data.action === "wyr_pick" && data.wyr?.choice) {
        setWyrPartnerPick(data.wyr.choice);
      }
    };

    myCh?.bind("new_message", onNewMsg);
    myCh?.bind("message_deleted", onDeleted);
    myCh?.bind("xox_event", onXoxEvent);
    partnerCh.bind("typing", onTyping);

    return () => {
      myCh?.unbind("new_message", onNewMsg);
      myCh?.unbind("message_deleted", onDeleted);
      myCh?.unbind("xox_event", onXoxEvent);
      partnerCh.unbind("typing", onTyping);
      pusher.unsubscribe(`chat_${partnerId}`);
    };
  }, [pusher, user?.id, partnerId, isAnonChat, anonConvId, loadChat, scrollToBottom, setUnreadCount]);

  // Fallback polling every 10s for deletions & sync (skip when tab is hidden)
  useEffect(() => {
    const id = setInterval(async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const realMsgs = messages.filter((m) => m.id > 0);
        const lastId = realMsgs.length > 0 ? realMsgs[realMsgs.length - 1].id : 0;
        const res = await fetch(`${chatApiBase}?after=${lastId}&sync=1`);
        const data = await res.json();
        if (!data.success) return;
        if (isAnonChat && data.partner) setPartner(data.partner);
        const incoming: ChatMessage[] = data.messages || [];
        const allIdSet = data.all_ids ? new Set<number>(data.all_ids) : null;
        setMessages((prev) => {
          const next = allIdSet
            ? prev.filter((m) => m._pending || allIdSet.has(m.id))
            : [...prev];
          for (const m of incoming) {
            if (!next.some((x) => x.id === m.id)) next.push(m);
          }
          return next;
        });
      } catch {
        // ignore
      }
    }, 10000);
    return () => clearInterval(id);
  }, [chatApiBase, isAnonChat, messages]);

  const sendMessage = async (overrideText?: string) => {
    const bodyText = (overrideText ?? text).trim();
    if (!bodyText && !imageFile) return;

    const currentReply = replyTo;
    const currentImageFile = imageFile;
    const currentImagePreview = imagePreview;
    const tempId = -Date.now() - Math.floor(Math.random() * 1000);

    const optimistic: ChatMessage = {
      id: tempId,
      text: bodyText,
      image: currentImagePreview || null,
      sender_id: 0,
      is_mine: true,
      is_read: false,
      timestamp: new Date().toISOString(),
      reply_to: currentReply
        ? {
            id: currentReply.id,
            text: currentReply.text,
            sender_name: currentReply.is_mine ? "You" : partner?.name || "Them",
          }
        : null,
      _pending: true,
      _clientKey: String(tempId),
    };

    setMessages((prev) => [...prev, optimistic]);
    if (!overrideText) {
      setText("");
      if (inputRef.current) inputRef.current.style.height = "auto";
    }
    setReplyTo(null);
    setImageFile(null);
    setImagePreview("");
    scrollToBottom();
    inputRef.current?.focus();

    try {
      let res: Response;
      if (currentImageFile) {
        const fd = new FormData();
        fd.append("text", bodyText);
        if (currentReply) fd.append("parent_id", String(currentReply.id));
        fd.append("image", currentImageFile);
        res = await fetch(chatApiBase, { method: "POST", body: fd });
      } else {
        res = await fetch(chatApiBase, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: bodyText,
            parent_id: currentReply?.id ?? null,
          }),
        });
      }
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
        if (!overrideText && bodyText) setText(bodyText);
        showAlert(data.error || "Could not send message.");
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      if (!overrideText && bodyText) setText(bodyText);
      showAlert("Could not send message.");
    }
  };

  const handleDeleteMsg = async (msg: ChatMessage) => {
    setMenuMsg(null);
    const res = await fetch(`/api/chat/message/${msg.id}/delete`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    }
  };

  const handleDailySpark = async () => {
    if (sparkedToday) {
      showToast("Today's spark already given!");
      return;
    }
    const res = await fetch(`/api/spark/send/${partnerId}`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      setSparkedToday(true);
      setStreak(data.streak || streak + 1);
      showToast(`⚡ Spark sent! ${data.streak} day streak!`);
    } else {
      showAlert(data.error || "Could not send spark.");
    }
  };

  const triggerSpinBottle = async () => {
    setPlusOpen(false);
    setBottleOpen(true);
    const targetSelf = Math.random() > 0.5;
    const nextAngle = bottleAngle + 1440 + (targetSelf ? 0 : 180) + Math.floor(Math.random() * 40 - 20);
    setBottleAngle(nextAngle);
    setBottleResult("");
    fetch(`/api/chat/xox/${partnerId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "bottle",
        angle: nextAngle,
        target_is_sender: targetSelf,
      }),
    }).catch(() => {});
    setTimeout(() => {
      setBottleResult(
        targetSelf
          ? "Points at You! Your turn to answer or dare."
          : `Points at ${partner?.name || "Partner"}!`
      );
    }, 3000);
    await sendMessage("🎯 A bottle was spun!");
  };

  const pushXox = useCallback(
    async (action: string, board?: Array<"X" | "O" | null>, turn?: "X" | "O", index?: number) => {
      try {
        await fetch(`/api/chat/xox/${partnerId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, board, turn, index }),
        });
      } catch {
        // ignore network hiccup
      }
    },
    [partnerId]
  );

  const startXox = async () => {
    setPlusOpen(false);
    const fresh = Array(9).fill(null);
    setXoxBoard(fresh);
    setXoxTurn("X");
    setXoxMySymbol("X");
    setXoxInvited(false);
    setXoxOpen(true);
    void pushXox("invite", fresh, "X");
    await sendMessage("🎮 Started a Tic-Tac-Toe (XOX) game!");
  };

  const handleXoxCellClick = (index: number) => {
    if (xoxBoard[index] || xoxWinner) return;
    if (xoxMySymbol && xoxTurn !== xoxMySymbol) return;
    const nextBoard = [...xoxBoard];
    const placed = xoxMySymbol || xoxTurn;
    nextBoard[index] = placed;
    const nextTurn: "X" | "O" = placed === "X" ? "O" : "X";
    setXoxBoard(nextBoard);
    setXoxTurn(nextTurn);
    void pushXox("move", nextBoard, nextTurn, index);
  };

  const TRUTHS = [
    "Who was your very first campus crush and why?",
    "What's the most embarrassing thing you did during a lecture?",
    "Have you ever bunked an 8 AM class just to sleep? What excuse did you give?",
    "What's one secret on your hostel floor or PG that nobody knows?",
    "If you had to date someone from a different campus, who's your type?",
    "What's your biggest green flag and biggest red flag?",
    "What's the last DM you sent that you regretted?",
    "Who in your friend group is most likely to end up famous?",
  ];

  const DARES = [
    "Send a voice-style all-caps hype message right now!",
    "Share the last meme or screenshot in your gallery (no cheating!).",
    "Describe me in 3 words — no filtering!",
    "Type your next message with your eyes closed.",
    "Confess your weirdest midnight hostel snack combo.",
    "Pick a song that describes your mood today and drop the title.",
  ];

  const WYR_DECK = [
    {
      question: "Campus life choice:",
      optionA: "8 AM classes with your crush",
      optionB: "11 AM classes with zero friends",
    },
    {
      question: "Hostel & food:",
      optionA: "Unlimited free night canteen",
      optionB: "100% attendance for a whole sem",
    },
    {
      question: "Weekend vibe:",
      optionA: "Late-night beach drive with 3 friends",
      optionB: "Cozy movie marathon + pizza in room",
    },
    {
      question: "College superpowers:",
      optionA: "Know who has a crush on you",
      optionB: "Ace every exam without studying",
    },
    {
      question: "Social dilemma:",
      optionA: "Reply instantly to everyone",
      optionB: "Leave everyone on read for 2 days",
    },
  ];

  const drawTod = (kind: "truth" | "dare") => {
    const pool = kind === "truth" ? TRUTHS : DARES;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setTodType(kind);
    setTodPrompt(pick);
  };

  const openTodDeck = () => {
    setPlusOpen(false);
    drawTod("truth");
    setTodOpen(true);
  };

  const startWyr = async () => {
    setPlusOpen(false);
    const chosen = WYR_DECK[Math.floor(Math.random() * WYR_DECK.length)];
    const round = { id: Date.now(), ...chosen };
    setWyrRound(round);
    setWyrMyPick(null);
    setWyrPartnerPick(null);
    setWyrOpen(true);
    fetch(`/api/chat/xox/${partnerId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "wyr_start", wyr: round }),
    }).catch(() => {});
    await sendMessage("⚡ Started Would You Rather!");
  };

  const pickWyrOption = (choice: "A" | "B") => {
    if (!wyrRound || wyrMyPick) return;
    setWyrMyPick(choice);
    fetch(`/api/chat/xox/${partnerId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "wyr_pick",
        wyr: { ...wyrRound, choice },
      }),
    }).catch(() => {});
  };

  const resetXox = () => {
    const fresh = Array(9).fill(null);
    setXoxBoard(fresh);
    setXoxTurn("X");
    void pushXox("reset", fresh, "X");
  };

  const xoxWinner = (() => {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6],
    ];
    for (const [a, b, c] of lines) {
      if (xoxBoard[a] && xoxBoard[a] === xoxBoard[b] && xoxBoard[a] === xoxBoard[c]) {
        return xoxBoard[a];
      }
    }
    return xoxBoard.every(Boolean) ? "draw" : null;
  })();

  useEffect(() => {
    if (!xoxOpen || !xoxWinner) return;
    if (xoxMySymbol && xoxMySymbol !== "X") return; // initiator broadcasts synchronized reset
    const t = setTimeout(() => {
      const fresh = Array(9).fill(null);
      setXoxBoard(fresh);
      setXoxTurn("X");
      void pushXox("reset", fresh, "X");
    }, 2200);
    return () => clearTimeout(t);
  }, [xoxOpen, xoxWinner, xoxMySymbol, pushXox]);

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportReasons.length === 0 && !reportOther.trim()) {
      showAlert("Select at least one reason or add details.");
      return;
    }
    setReporting(true);
    try {
      const res = await fetch(`/api/report/user/${partnerId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reasons: reportReasons, other_reason: reportOther }),
      });
      const data = await res.json();
      if (data.success) {
        setReportOpen(false);
        setReportReasons([]);
        setReportOther("");
        showToast("Report submitted. Thank you for keeping KnotSpot safe.");
      } else {
        showAlert(data.error || "Failed to submit report.");
      }
    } finally {
      setReporting(false);
    }
  };

  const handleBlockFromReport = async () => {
    const ok = await showConfirm(
      `Block ${partner?.name || "this user"}? They won't be able to message or see you.`,
      "Block User",
      "Block",
      "Cancel"
    );
    if (!ok) return;
    const res = await fetch(`/api/block/${partnerId}`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      showToast("User blocked");
      router.replace("/chats");
    }
  };

  const backHref =
    searchParams.get("from") === "connections" ? "/connections" : "/chats";

  return (
    <div
      style={vvBox ? { height: `${vvBox.height}px`, top: `${vvBox.top}px`, bottom: "auto" } : undefined}
      className="fixed inset-0 lg:left-[var(--pc-sidebar-w)] flex flex-col bg-[#f7f9f2] max-w-[960px] mx-auto border-x border-[rgba(19,21,18,0.08)]"
    >
      {/* Sticky Header */}
      <header className="shrink-0 px-3.5 py-3 bg-white border-b border-[rgba(19,21,18,0.09)] flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={backHref}
            className="w-9 h-9 rounded-full bg-[#eff4e4] flex items-center justify-center text-[#131512] no-underline shrink-0 hover:bg-[#e8f0d6]"
          >
            <FilledIcon name="arrow_back" size={20} />
          </Link>
          {partner &&
            (isAnonChat && !partner.is_revealed ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={partner.profile_pic}
                  alt={partner.name}
                  className={`w-10 h-10 rounded-full object-cover shrink-0 border border-[rgba(19,21,18,0.12)] ${
                    partner.is_blurred ? "blur-[5px]" : ""
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[15px] font-extrabold text-[#131512] truncate">
                      {partner.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNoteDraft(partner.my_note || "");
                        setNoteOpen(true);
                      }}
                      title={partner.my_note ? `${partner.my_note} (tap to edit)` : "Set a personal note"}
                      className={`inline-flex items-center gap-1 rounded-full bg-[#eff4e4] border border-[rgba(19,21,18,0.1)] text-[#131512] text-[10.5px] font-bold hover:bg-[#e8f0d6] cursor-pointer transition active:scale-95 ${
                        partner.my_note ? "px-2 py-0.5" : "h-6 w-6 justify-center sm:h-auto sm:w-auto sm:px-2 sm:py-0.5"
                      }`}
                    >
                      <FilledIcon name="edit" size={11} className="text-[#131512] shrink-0" />
                      {partner.my_note ? (
                        <span>
                          {partner.my_note.length > 15
                            ? `${partner.my_note.slice(0, 15)}…`
                            : partner.my_note}
                        </span>
                      ) : (
                        <span className="hidden sm:inline">Set a note</span>
                      )}
                    </button>
                  </div>
                  <div className="hidden sm:block text-[11px] font-semibold text-[#555d4e] truncate">
                    Identity hidden
                  </div>
                </div>
              </div>
            ) : (
              <Link
                href={`/profile/${partner.id}`}
                className="flex items-center gap-2.5 min-w-0 no-underline"
              >
                <img
                  src={partner.profile_pic}
                  alt={partner.name}
                  className={`w-10 h-10 rounded-full object-cover shrink-0 border border-[rgba(19,21,18,0.12)] ${
                    partner.is_blurred ? "blur-[5px]" : ""
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-[15px] font-extrabold text-[#131512] truncate">
                      {partner.name}
                    </span>
                    {partner.is_face_verified && (
                      <FilledIcon name="verified" size={15} className="text-[#131512]" />
                    )}
                  </div>
                  <div className="text-[11px] font-semibold text-[#555d4e] truncate">
                    {partnerTyping ? (
                      <span className="text-[#131512] font-extrabold">typing...</span>
                    ) : (
                      partner.campus_display || "Connected"
                    )}
                  </div>
                </div>
              </Link>
            ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAnonChat ? (
            partner?.i_revealed ? (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#e8f0d6] text-[#131512] text-[11.5px] font-extrabold">
                <FilledIcon name="verified" size={14} />
                Revealed
              </span>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  const ok = await showConfirm(
                    "Once you reveal yourself, they will see your real name, photo, and profile. They will still stay anonymous unless they also reveal themselves.",
                    "Reveal Yourself?",
                    "Reveal"
                  );
                  if (!ok) return;
                  const res = await fetch(`/api/chat/anon/${anonConvId}/reveal`, {
                    method: "POST",
                  });
                  const d = await res.json();
                  if (d.success) {
                    setPartner((prev) => (prev ? { ...prev, i_revealed: true } : prev));
                    showToast("You revealed your identity!");
                  } else {
                    showToast(d.error || "Could not reveal");
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full bg-[#c5eb52] text-[#131512] text-[10.5px] sm:text-[11.5px] font-extrabold cursor-pointer active:scale-95 transition"
              >
                <FilledIcon name="visibility" size={13} />
                Reveal Yourself
              </button>
            )
          ) : (
            <>
              {myPrivacyMode && !iRevealedToPartner && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await showConfirm(
                      "Once you reveal yourself, they will see your real name and unblurred photo.",
                      "Reveal Yourself?",
                      "Reveal"
                    );
                    if (!ok) return;
                    const res = await fetch("/api/profile/reveal", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ target_user_id: partnerId }),
                    });
                    const d = await res.json();
                    if (d.success) {
                      setIRevealedToPartner(true);
                      showToast("You revealed yourself in this chat!");
                    } else {
                      showToast(d.error || "Could not reveal");
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full bg-[#c5eb52] text-[#131512] text-[10.5px] sm:text-[11.5px] font-extrabold cursor-pointer active:scale-95 transition"
                >
                  <FilledIcon name="visibility" size={13} />
                  Reveal Yourself
                </button>
              )}
              <button
                type="button"
                onClick={handleDailySpark}
                title={sparkedToday ? "Today's spark already given" : "Send Daily Spark"}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-extrabold cursor-pointer transition-all ${
                  sparkedToday
                    ? "bg-[#e8f0d6] text-[#131512]"
                    : "bg-[#c5eb52] text-[#131512]"
                }`}
              >
                <FilledIcon name="bolt" size={16} />
                {streak > 0 && <span>{streak}</span>}
              </button>

              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="w-9 h-9 rounded-full bg-[#fdecec] text-[#d9383a] flex items-center justify-center cursor-pointer"
                title="Report user"
              >
                <FilledIcon name="flag" size={18} />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Live XOX Invite Banner */}
      {xoxInvited && !xoxOpen && (
        <div className="px-4 py-2 bg-[#e8f0d6] border-b border-[#c5eb52] flex items-center justify-between gap-2 z-10">
          <span className="text-[12.5px] font-bold text-[#131512] truncate">
            🎮 {partner?.name || "Partner"} invited you to play XOX!
          </span>
          <button
            type="button"
            onClick={() => {
              setXoxInvited(false);
              setXoxMySymbol((prev) => prev || "O");
              setXoxOpen(true);
            }}
            className="px-3 py-1 rounded-full bg-[#c5eb52] text-[#131512] border border-[#131512]/15 text-[11.5px] font-extrabold cursor-pointer shrink-0"
          >
            Join Game
          </button>
        </div>
      )}

      {/* Message Feed */}
      <div
        ref={chatBoxRef}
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
        onClick={() => {
          setPlusOpen(false);
          setMenuMsg(null);
        }}
        className="flex-1 overflow-y-auto px-3 py-3.5 space-y-2"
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
            {[false, true, false, true, true, false].map((mine, idx) => (
              <div key={idx} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`h-10 rounded-[18px] ks-shimmer ${
                    idx % 2 === 0 ? "w-48" : "w-60"
                  }`}
                />
              </div>
            ))}
          </div>
        ) : (
          messages.map((m, idx) => {
            const label = getDateLabel(m.timestamp);
            const prevLabel = idx > 0 ? getDateLabel(messages[idx - 1].timestamp) : "";
            const showDate = idx === 0 || label !== prevLabel;

            const isGameSystem =
              m.text.startsWith("🎯 A bottle was spun") ||
              m.text.startsWith("🎮 Started a Tic-Tac-Toe");

            return (
              <React.Fragment key={m._clientKey ?? m.id}>
                {showDate && (
                  <div className="text-center my-3">
                    <span className="px-3 py-1 rounded-full bg-white border border-[rgba(19,21,18,0.08)] text-[11px] font-bold text-[#555d4e]">
                      {label}
                    </span>
                  </div>
                )}

                {isGameSystem ? (
                  <div className="text-center my-2">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#e8f0d6] border border-[#c5eb52] text-[12.5px] font-bold text-[#131512]">
                      <span>{m.text}</span>
                      {m.text.includes("XOX") && (
                        <button
                          type="button"
                          onClick={() => {
                            setXoxMySymbol((prev) => prev || (m.is_mine ? "X" : "O"));
                            setXoxOpen(true);
                          }}
                          className="px-2.5 py-0.5 rounded-full bg-[#131512] text-[#c5eb52] text-[11px] font-extrabold cursor-pointer"
                        >
                          Open
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div
                    id={`msg-${m.id}`}
                    className={`flex ${m.is_mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setMenuMsg({ msg: m, x: e.clientX, y: e.clientY });
                      }}
                      onTouchStart={(e) => {
                        const t = e.touches[0];
                        longPressTimerRef.current = setTimeout(() => {
                          setMenuMsg({ msg: m, x: t.clientX, y: t.clientY });
                        }, 500);
                      }}
                      onTouchEnd={() => {
                        if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                      }}
                      className={`max-w-[82%] sm:max-w-[65%] rounded-[18px] px-3.5 py-2.5 select-none transition-opacity duration-200 ${
                        m._clientKey ? "ks-msg-in" : ""
                      } ${
                        m._pending ? "opacity-55" : "opacity-100"
                      } ${
                        m.is_mine
                          ? "bg-[#131512] text-[#e8f0d6] rounded-br-[4px]"
                          : "bg-white text-[#131512] rounded-bl-[4px] border border-[rgba(19,21,18,0.09)]"
                      }`}
                    >
                      {m.reply_to && (
                        <div
                          onClick={() => {
                            const el = document.getElementById(`msg-${m.reply_to!.id}`);
                            el?.scrollIntoView({ behavior: "smooth", block: "center" });
                          }}
                          className={`mb-1.5 px-2.5 py-1.5 rounded-[10px] text-[11.5px] cursor-pointer border-l-[3px] ${
                            m.is_mine
                              ? "bg-white/10 border-[#c5eb52] text-[#e8f0d6]"
                              : "bg-[#f7f9f2] border-[#131512] text-[#131512]"
                          }`}
                        >
                          <div className="font-extrabold">{m.reply_to.sender_name}</div>
                          <div className="truncate opacity-80">{m.reply_to.text}</div>
                        </div>
                      )}

                      {m.image && (
                        <img
                          src={m.image}
                          alt="Chat attachment"
                          onClick={() => setLightboxUrl(m.image)}
                          className="max-w-full max-h-[260px] rounded-[12px] mb-1.5 object-cover cursor-pointer"
                        />
                      )}

                      {m.text && (
                        <p className="text-[14.5px] font-medium leading-snug break-words whitespace-pre-wrap">
                          {m.text}
                        </p>
                      )}

                      <div
                        className={`flex items-center justify-end gap-1 text-[10px] mt-1 font-bold ${
                          m.is_mine ? "text-[#e8f0d6]/65" : "text-[#555d4e]"
                        }`}
                      >
                        <span>
                          {new Date(m.timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {m.is_mine && (
                          <FilledIcon
                            name={m.is_read ? "done_all" : "done"}
                            size={13}
                            className={m.is_read ? "text-[#c5eb52]" : "text-[#e8f0d6]/55"}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })
        )}
        {partnerTyping && (
          <div className="flex justify-start">
            <div className="px-3.5 py-1.5 rounded-full bg-white border border-[rgba(19,21,18,0.1)] text-[12px] font-bold text-[#131512]">
              typing...
            </div>
          </div>
        )}
      </div>

      {/* Input Dock */}
      <div className="shrink-0 bg-white border-t border-[rgba(19,21,18,0.09)] px-3 py-2.5 pb-[calc(10px+env(safe-area-inset-bottom,0px))] relative z-20">
        {replyTo && (
          <div className="mb-2 px-3 py-2 rounded-[12px] bg-[#eff4e4] border-l-4 border-[#131512] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-[#131512]">
                Replying to {replyTo.is_mine ? "yourself" : partner?.name}
              </div>
              <div className="text-[12px] text-[#555d4e] truncate">
                {replyTo.text || "Photo"}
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

        {imagePreview && (
          <div className="mb-2 relative inline-block">
            <img
              src={imagePreview}
              alt="Preview"
              className="h-20 rounded-[12px] object-cover border border-[rgba(19,21,18,0.14)]"
            />
            <button
              type="button"
              onClick={() => {
                setImageFile(null);
                setImagePreview("");
              }}
              className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#d9383a] text-white flex items-center justify-center cursor-pointer"
            >
              <FilledIcon name="close" size={14} />
            </button>
          </div>
        )}

        {plusOpen && (
          <div className="absolute bottom-[calc(100%+8px)] left-3 bg-white rounded-[18px] shadow-2xl border border-[rgba(19,21,18,0.14)] p-1.5 w-[210px] space-y-1 animate-slide-up z-30">
            <button
              type="button"
              onClick={triggerSpinBottle}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] hover:bg-[#eff4e4] text-[13.5px] font-bold text-[#131512] cursor-pointer"
            >
              <FilledIcon name="sync_alt" size={18} className="text-[#131512]" />
              Spin Bottle
            </button>
            <button
              type="button"
              onClick={startXox}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] hover:bg-[#eff4e4] text-[13.5px] font-bold text-[#131512] cursor-pointer"
            >
              <FilledIcon name="grid_3x3" size={18} className="text-[#131512]" />
              Start XOX
            </button>
            <button
              type="button"
              onClick={openTodDeck}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] hover:bg-[#eff4e4] text-[13.5px] font-bold text-[#131512] cursor-pointer"
            >
              <FilledIcon name="casino" size={18} className="text-[#131512]" />
              Truth or Dare
            </button>
            <button
              type="button"
              onClick={startWyr}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] hover:bg-[#eff4e4] text-[13.5px] font-bold text-[#131512] cursor-pointer"
            >
              <FilledIcon name="compare_arrows" size={18} className="text-[#131512]" />
              Would You Rather
            </button>
            <label className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] hover:bg-[#eff4e4] text-[13.5px] font-bold text-[#131512] cursor-pointer">
              <FilledIcon name="image" size={18} className="text-[#131512]" />
              Send Image
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setImageFile(f);
                    setImagePreview(URL.createObjectURL(f));
                  }
                  e.currentTarget.value = "";
                  setPlusOpen(false);
                }}
              />
            </label>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center gap-2"
        >
          <button
            type="button"
            onClick={() => setPlusOpen((p) => !p)}
            className="w-10 h-10 rounded-full bg-[#eff4e4] text-[#131512] flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#e8f0d6]"
          >
            <FilledIcon name="add" size={22} />
          </button>

          <textarea
            ref={inputRef}
            autoFocus
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              e.currentTarget.style.height = "auto";
              e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 112)}px`;
              const now = Date.now();
              if (now - lastTypingSentRef.current > 2000) {
                lastTypingSentRef.current = now;
                fetch(`/api/chat/typing/${partnerId}`, { method: "POST" }).catch(() => {});
              }
            }}
            placeholder="Message..."
            className="flex-1 min-h-[42px] max-h-28 resize-none px-4 py-2.5 rounded-[22px] bg-[#f7f9f2] border border-[rgba(19,21,18,0.12)] text-[14.5px] font-medium text-[#131512] placeholder-[#555d4e] focus:outline-none focus:border-[#131512] leading-snug"
          />

          <button
            type="submit"
            disabled={!text.trim() && !imageFile}
            className="w-10 h-10 rounded-full bg-[#c5eb52] text-[#131512] border border-[rgba(19,21,18,0.12)] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
          >
            <FilledIcon name="send" size={19} />
          </button>
        </form>
      </div>

      {/* Message Long-Press / Context Menu */}
      {menuMsg && (
        <div
          className="fixed inset-0 z-[9800]"
          onClick={() => setMenuMsg(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              top: Math.min(window.innerHeight - 120, Math.max(20, menuMsg.y)),
              left: Math.min(window.innerWidth - 180, Math.max(16, menuMsg.x - 80)),
            }}
            className="fixed bg-white rounded-[16px] shadow-2xl border border-[rgba(19,21,18,0.14)] p-1.5 w-[160px] animate-pop-in"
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
            {menuMsg.msg.is_mine && (
              <button
                type="button"
                onClick={() => handleDeleteMsg(menuMsg.msg)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] hover:bg-[#fdecec] text-[13px] font-bold text-[#d9383a] cursor-pointer"
              >
                <FilledIcon name="delete" size={17} />
                Delete
              </button>
            )}
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 bg-black/90 z-[10000] flex items-center justify-center p-4"
        >
          <img
            src={lightboxUrl}
            alt="Full view"
            className="max-w-full max-h-[90vh] rounded-[16px] object-contain"
          />
        </div>
      )}

      {/* Truth or Dare Deck Modal */}
      {todOpen && (
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-sm z-[9700] flex items-end sm:items-center justify-center p-0 sm:p-5"
          onClick={() => setTodOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[rgba(19,21,18,0.14)] rounded-t-[26px] sm:rounded-[24px] p-6 max-w-[380px] w-full space-y-4 animate-slide-up shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-extrabold text-[#131512]">Truth or Dare</h3>
              <button
                type="button"
                onClick={() => setTodOpen(false)}
                className="w-8 h-8 rounded-full bg-[#eff4e4] flex items-center justify-center text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => drawTod("truth")}
                className={`py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                  todType === "truth"
                    ? "bg-[#131512] text-[#c5eb52]"
                    : "bg-[#eff4e4] text-[#131512]"
                }`}
              >
                Truth
              </button>
              <button
                type="button"
                onClick={() => drawTod("dare")}
                className={`py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                  todType === "dare"
                    ? "bg-[#131512] text-[#c5eb52]"
                    : "bg-[#eff4e4] text-[#131512]"
                }`}
              >
                Dare
              </button>
            </div>
            <div className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-4">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#131512]">
                {todType} Card
              </span>
              <p className="mt-1.5 text-[15px] font-extrabold text-[#131512] leading-snug">
                {todPrompt}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => drawTod(todType)}
                className="px-4 py-3 rounded-full bg-[#eff4e4] text-[#131512] text-xs font-extrabold cursor-pointer"
              >
                Shuffle
              </button>
              <button
                type="button"
                onClick={async () => {
                  const label = todType === "truth" ? "TRUTH" : "DARE";
                  setTodOpen(false);
                  await sendMessage(`🃏 ${label}: ${todPrompt}`);
                }}
                className="ks-btn-primary flex-1 py-3 text-xs font-extrabold"
              >
                Drop in Chat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Would You Rather (Live Sync) Modal */}
      {wyrOpen && wyrRound && (
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-sm z-[9700] flex items-end sm:items-center justify-center p-0 sm:p-5"
          onClick={() => setWyrOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[rgba(19,21,18,0.14)] rounded-t-[26px] sm:rounded-[24px] p-6 max-w-[400px] w-full space-y-4 animate-slide-up shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[18px] font-extrabold text-[#131512]">Would You Rather</h3>
                <p className="text-[11.5px] font-semibold text-[#555d4e]">
                  {wyrMyPick && wyrPartnerPick
                    ? wyrMyPick === wyrPartnerPick
                      ? "You both picked the same!"
                      : "Different vibes!"
                    : "Reveals when both lock in"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWyrOpen(false)}
                className="w-8 h-8 rounded-full bg-[#eff4e4] flex items-center justify-center text-[#131512] cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>

            <p className="text-xs font-extrabold uppercase tracking-wider text-[#131512]">
              {wyrRound.question}
            </p>

            <div className="space-y-2.5">
              {(["A", "B"] as const).map((opt) => {
                const textVal = opt === "A" ? wyrRound.optionA : wyrRound.optionB;
                const isMine = wyrMyPick === opt;
                const bothDone = Boolean(wyrMyPick && wyrPartnerPick);
                const isPartner = bothDone && wyrPartnerPick === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(wyrMyPick)}
                    onClick={() => pickWyrOption(opt)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isMine
                        ? "border-[#131512] bg-[#c5eb52] text-[#131512]"
                        : "border-[rgba(19,21,18,0.12)] bg-[#f7f9f2] text-[#131512] hover:border-[#131512]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-extrabold">{textVal}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        {isMine && (
                          <span className="rounded-full bg-[#131512] text-[#c5eb52] px-2 py-0.5 text-[10px] font-extrabold">
                            You
                          </span>
                        )}
                        {isPartner && (
                          <span className="rounded-full bg-white border border-[#131512]/20 text-[#131512] px-2 py-0.5 text-[10px] font-extrabold">
                            {partner?.name?.split(" ")[0] || "Them"}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {wyrMyPick && !wyrPartnerPick && (
              <p className="text-center text-xs font-bold text-[#555d4e]">
                Locked in! Waiting for {partner?.name?.split(" ")[0] || "partner"}...
              </p>
            )}

            {wyrMyPick && wyrPartnerPick && (
              <button
                type="button"
                onClick={startWyr}
                className="ks-btn-primary w-full py-3 text-xs font-extrabold"
              >
                Next Question
              </button>
            )}
          </div>
        </div>
      )}

      {/* Spin Bottle Overlay */}
      {bottleOpen && (
        <div className="fixed inset-0 bg-black/55 z-[9700] flex items-center justify-center p-5">
          <div className="bg-white border border-[rgba(19,21,18,0.14)] rounded-[24px] p-7 max-w-[340px] w-full text-center space-y-4 animate-pop-in shadow-2xl">
            <h3 className="text-[19px] font-extrabold text-[#131512]">
              Spin the Bottle
            </h3>
            <div className="py-4 flex justify-center">
              <img
                src="/static/bottle.webp"
                alt="Bottle"
                className="w-28 h-28 object-contain transition-transform duration-[3000ms] ease-out"
                style={{ transform: `rotate(${bottleAngle}deg)` }}
              />
            </div>
            <p className="text-[13.5px] font-bold text-[#131512] min-h-[20px]">
              {bottleResult || "Spinning..."}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={triggerSpinBottle}
                className="ks-btn-primary flex-1 py-2.5 text-[13px]"
              >
                Spin Again
              </button>
              <button
                type="button"
                onClick={() => setBottleOpen(false)}
                className="flex-1 py-2.5 rounded-full bg-[#eff4e4] text-[#131512] font-bold text-[13px] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Multiplayer XOX 3x3 Game Overlay */}
      {xoxOpen && (
        <div className="fixed inset-0 bg-black/55 z-[9700] flex items-center justify-center p-5">
          <div className="bg-white border border-[rgba(19,21,18,0.14)] rounded-[24px] p-6 max-w-[350px] w-full text-center space-y-4 animate-pop-in shadow-2xl">
            <div>
              <h3 className="text-[19px] font-extrabold text-[#131512]">
                Tic-Tac-Toe (XOX)
              </h3>
              {xoxMySymbol && (
                <p className="text-[11.5px] font-bold text-[#555d4e] mt-0.5">
                  You are <span className="text-[#131512] font-extrabold">{xoxMySymbol}</span>
                </p>
              )}
            </div>

            <p className="text-[13.5px] font-extrabold text-[#131512]">
              {xoxWinner === "draw"
                ? "It's a Draw! Resetting..."
                : xoxWinner
                ? xoxMySymbol && xoxWinner === xoxMySymbol
                  ? "You Win! Resetting..."
                  : `${xoxWinner} Wins! Resetting...`
                : xoxMySymbol
                ? xoxTurn === xoxMySymbol
                  ? "Your Turn"
                  : `${partner?.name || "Partner"}'s Turn (${xoxTurn})...`
                : `Turn: ${xoxTurn}`}
            </p>

            <div className="grid grid-cols-3 gap-2.5 max-w-[240px] mx-auto">
              {xoxBoard.map((cell, i) => {
                const blockedByTurn = Boolean(xoxMySymbol && xoxTurn !== xoxMySymbol);
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={Boolean(cell) || Boolean(xoxWinner) || blockedByTurn}
                    onClick={() => handleXoxCellClick(i)}
                    className={`aspect-square rounded-[14px] border text-[28px] font-extrabold flex items-center justify-center transition-transform active:scale-95 ${
                      cell
                        ? cell === "X"
                          ? "bg-[#c5eb52] border-[#131512]/20 text-[#131512]"
                          : "bg-[#131512] border-[#131512] text-[#e8f0d6]"
                        : "bg-[#f7f9f2] border-[rgba(19,21,18,0.14)]"
                    } ${
                      !cell && !xoxWinner && !blockedByTurn
                        ? "cursor-pointer hover:border-[#131512]"
                        : "cursor-default"
                    }`}
                  >
                    {cell}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetXox}
                className="flex-1 py-2.5 rounded-full bg-[#eff4e4] text-[#131512] font-bold text-[13px] cursor-pointer hover:bg-[#e8f0d6]"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setXoxOpen(false);
                  void pushXox("leave");
                }}
                className="flex-1 py-2.5 rounded-full bg-[#fdecec] text-[#d9383a] font-bold text-[13px] cursor-pointer"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Slide-up Modal */}
      {reportOpen && (
        <div className="fixed inset-0 bg-black/50 z-[9700] flex items-end md:items-center justify-center p-0 md:p-5">
          <div className="bg-white border border-[rgba(19,21,18,0.14)] w-full max-w-[460px] rounded-t-[24px] md:rounded-[24px] p-6 animate-slide-up max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[18px] font-extrabold text-[#131512]">
                Report {partner?.name}
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="w-8 h-8 rounded-full bg-[#eff4e4] text-[#131512] flex items-center justify-center cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <div className="space-y-2">
                {USER_REPORT_REASONS.map((r) => {
                  const checked = reportReasons.includes(r);
                  return (
                    <label
                      key={r}
                      className={`flex items-center gap-3 p-3 rounded-[14px] border cursor-pointer ${
                        checked
                          ? "border-[#d9383a] bg-[#fdecec]"
                          : "border-[rgba(19,21,18,0.12)] bg-[#f7f9f2]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setReportReasons((prev) =>
                            checked ? prev.filter((x) => x !== r) : [...prev, r]
                          )
                        }
                        className="accent-[#d9383a] w-4 h-4"
                      />
                      <span className="text-[13.5px] font-bold text-[#131512]">
                        {r}
                      </span>
                    </label>
                  );
                })}
              </div>

              <textarea
                value={reportOther}
                onChange={(e) => setReportOther(e.target.value)}
                rows={2}
                placeholder="More details (optional)..."
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-[#f7f9f2] border border-[rgba(19,21,18,0.14)] text-[#131512] text-[13.5px]"
              />

              <p className="text-[11.5px] text-[#555d4e]">
                A snapshot of the last 50 messages is securely included for moderation
                review.
              </p>

              <button
                type="submit"
                disabled={reporting}
                className="w-full py-3 rounded-full bg-[#d9383a] text-white font-bold text-[14px] cursor-pointer"
              >
                {reporting ? "Submitting..." : "Submit Report"}
              </button>

              <button
                type="button"
                onClick={handleBlockFromReport}
                className="w-full py-2 text-[13px] font-bold text-[#d9383a] hover:underline cursor-pointer"
              >
                Block {partner?.name}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Personal Note Modal for Anonymous Chat */}
      {noteOpen && isAnonChat && (
        <div
          className="fixed inset-0 z-[10060] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setNoteOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingNote(true);
              try {
                const res = await fetch(`/api/chat/anon/${anonConvId}/note`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ note: noteDraft }),
                });
                const d = await res.json();
                if (d.success) {
                  setPartner((prev) => (prev ? { ...prev, my_note: d.my_note } : prev));
                  setNoteOpen(false);
                  showToast(d.my_note ? "Note saved!" : "Note cleared");
                }
              } finally {
                setSavingNote(false);
              }
            }}
            className="animate-pop-in w-full max-w-sm rounded-t-[24px] sm:rounded-[24px] bg-white p-5 border border-[rgba(19,21,18,0.12)] shadow-2xl space-y-3"
          >
            <div>
              <h3 className="text-base font-extrabold text-[#131512]">
                Private Note
              </h3>
              <p className="text-xs font-medium text-[#555d4e]">
                Only visible to you (e.g. which confession or class they&apos;re from).
              </p>
            </div>
            <input
              autoFocus
              maxLength={60}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="e.g. Maths class confession"
              className="h-11 w-full rounded-xl border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-3.5 text-sm font-semibold text-[#131512] outline-none focus:border-[#131512]"
            />
            {noteDraft.trim().length > 15 && (
              <p className="text-[11px] font-semibold text-[#555d4e]">
                Preview in header/list: <strong className="text-[#131512]">{noteDraft.trim().slice(0, 15)}…</strong> (hover/tap shows full note)
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setNoteOpen(false)}
                className="flex-1 rounded-xl bg-[#eff4e4] py-2.5 text-xs font-extrabold text-[#131512] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNote}
                className="ks-btn-primary flex-1 py-2.5 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {savingNote ? "Saving..." : "Save Note"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
