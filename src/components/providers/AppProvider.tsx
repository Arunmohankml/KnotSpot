"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import Pusher from "pusher-js";
import { FilledIcon } from "@/components/ui/FilledIcon";
import {
  clearAllCached,
  ensureCacheUserScope,
  getCached,
  getCacheTimestamp,
  setCached,
} from "@/lib/swr-cache";

export interface MeUser {
  id: number;
  username: string;
  email: string;
  is_admin: boolean;
  is_moderator: boolean;
  favorite_movies: Array<{
    id: number;
    title: string;
    poster_url: string | null;
    release_year: string;
  }>;
  favorite_songs: Array<{
    id: string;
    title: string;
    artist: string;
    album: string;
    artwork_url: string | null;
  }>;
  profile: {
    id: number;
    name: string;
    display_name: string;
    profile_pic: string | null;
    profile_pic_url: string;
    profile_pic_thumb: string;
    campus: string;
    campus_display: string;
    is_face_verified: boolean;
    verification_status: string;
    is_discoverable: boolean;
    hide_name?: boolean;
    privacy_mode?: boolean;
    age: number | null;
    gender: string;
    bio: string;
    prompts?: Array<{ prompt: string; answer: string }>;
    native_place: string;
    living_place: string;
    course: string;
    clg_year: number | null;
    looking_for: string;
    interest_tags: string;
    interest_tags_list: string[];
    languages: string;
    languages_list: string[];
    mother_tongues: string;
    mother_tongues_list: string[];
    pref_gender: string;
    pref_age_min: number;
    pref_age_max: number;
    pref_languages: string;
    pref_languages_list: string[];
    pref_campus: string;
    liked_songs: string;
    liked_movies: string;
    fav_shows: string;
    images: Array<{ id: number; image: string; get_image_url: string }>;
    sparks: number;
    created_at: string;
  } | null;
}

export interface RuntimeConfig {
  pusherKey: string;
  pusherCluster: string;
  firebase: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    measurementId: string;
    vapidKey: string;
  };
}

interface ToastItem {
  id: string;
  text: string;
  url?: string | null;
}

interface AlertState {
  title: string;
  message: string;
}

interface ConfirmState {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  resolve: (v: boolean) => void;
}

interface WarningState {
  key: string;
  title: string;
  body: string;
  btnText: string;
  onConfirm?: () => void;
}

interface AppContextValue {
  user: MeUser | null;
  authenticated: boolean;
  basicComplete: boolean;
  skippedVerification: boolean;
  isBanned: boolean;
  loading: boolean;
  unreadCount: number;
  setUnreadCount: React.Dispatch<React.SetStateAction<number>>;
  config: RuntimeConfig | null;
  pusher: Pusher | null;
  refreshMe: () => Promise<void>;
  showToast: (text: string, url?: string | null) => void;
  showAlert: (message: string, title?: string) => void;
  showConfirm: (
    message: string,
    title?: string,
    confirmText?: string,
    cancelText?: string
  ) => Promise<boolean>;
  checkAndShowWarning: (
    key: string,
    title: string,
    body: string,
    btnText: string,
    onConfirm?: () => void
  ) => void;
  triggerPwaInstall: () => Promise<void>;
  canInstallPwa: boolean;
  requestPushPermission: (forced?: boolean) => Promise<void>;
  triggerDailySparkReward: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

export function getFingerprint(): string {
  if (typeof window === "undefined") return "";
  let fp = localStorage.getItem("device_fingerprint");
  if (!fp) {
    fp =
      "fp_" +
      Math.random().toString(36).slice(2, 11) +
      "_" +
      Date.now().toString(36);
    localStorage.setItem("device_fingerprint", fp);
  }
  document.cookie = `fp=${encodeURIComponent(fp)}; path=/; max-age=31536000; SameSite=Lax`;
  return fp;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<MeUser | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [basicComplete, setBasicComplete] = useState(false);
  const [skippedVerification, setSkippedVerification] = useState(false);
  const [isBanned, setIsBanned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [config, setConfig] = useState<RuntimeConfig | null>(null);
  const [pusher, setPusher] = useState<Pusher | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [alertState, setAlertState] = useState<AlertState | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [warningState, setWarningState] = useState<WarningState | null>(null);
  const [showNotifPrompt, setShowNotifPrompt] = useState(false);
  const [showSparkReward, setShowSparkReward] = useState(false);
  const [matchPopup, setMatchPopup] = useState<{
    req_id: number;
    receiver_id: number;
    receiver_name: string;
    receiver_pic: string;
  } | null>(null);
  const [matchPopupClosing, setMatchPopupClosing] = useState(false);
  const [canInstallPwa, setCanInstallPwa] = useState(false);
  const [showMiniPwa, setShowMiniPwa] = useState(false);

  const getSeenMatchSet = useCallback((uid: number): Set<string> => {
    if (typeof window === "undefined") return new Set();
    try {
      const raw = localStorage.getItem(`ks_seen_matches_${uid}`);
      if (!raw) return new Set();
      return new Set(JSON.parse(raw) as string[]);
    } catch {
      return new Set();
    }
  }, []);

  const markMatchSeen = useCallback(
    (uid: number, reqId: number, receiverId: number) => {
      if (typeof window === "undefined") return;
      try {
        const set = getSeenMatchSet(uid);
        if (reqId) set.add(`r:${reqId}`);
        if (receiverId) set.add(`u:${receiverId}`);
        localStorage.setItem(`ks_seen_matches_${uid}`, JSON.stringify(Array.from(set).slice(-100)));
      } catch {}
    },
    [getSeenMatchSet]
  );

  const deferredPromptRef = useRef<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  } | null>(null);

  const showToast = useCallback((text: string, url?: string | null) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, url }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const showAlert = useCallback((message: string, title = "Notice") => {
    setAlertState({ title, message });
  }, []);

  const showConfirm = useCallback(
    (
      message: string,
      title = "Are you sure?",
      confirmText = "Confirm",
      cancelText = "Cancel"
    ) => {
      return new Promise<boolean>((resolve) => {
        setConfirmState({
          title,
          message,
          confirmText,
          cancelText,
          resolve,
        });
      });
    },
    []
  );

  const checkAndShowWarning = useCallback(
    (
      key: string,
      title: string,
      body: string,
      btnText: string,
      onConfirm?: () => void
    ) => {
      if (typeof window !== "undefined" && localStorage.getItem(key)) {
        onConfirm?.();
        return;
      }
      setWarningState({ key, title, body, btnText, onConfirm });
    },
    []
  );

  const triggerDailySparkReward = useCallback(() => {
    setShowSparkReward(true);
    setTimeout(() => setShowSparkReward(false), 2600);
  }, []);

  const applyMePayload = useCallback(
    (data: {
      authenticated?: boolean;
      user?: MeUser | null;
      config?: RuntimeConfig | null;
      basic_complete?: boolean;
      skipped_verification?: boolean;
      is_banned?: boolean;
      unread_count?: number;
    }) => {
      setConfig(data.config || null);
      if (data.authenticated && data.user) {
        ensureCacheUserScope(data.user.id);
        setUser(data.user);
        setAuthenticated(true);
        setBasicComplete(Boolean(data.basic_complete));
        setSkippedVerification(Boolean(data.skipped_verification));
        setIsBanned(Boolean(data.is_banned));
        setUnreadCount(Number(data.unread_count || 0));
      } else {
        setUser(null);
        setAuthenticated(false);
        setBasicComplete(false);
        setIsBanned(false);
        setUnreadCount(0);
      }
    },
    []
  );

  const refreshMe = useCallback(async () => {
    try {
      const res = await fetch("/api/me", { credentials: "include" });
      const data = await res.json();
      if (!data.authenticated) {
        clearAllCached();
      } else {
        setCached("me_v1", data);
        if (data.user?.id && Array.isArray(data.recent_accepted_matches)) {
          const seen = getSeenMatchSet(data.user.id);
          const unseen = (
            data.recent_accepted_matches as Array<{
              req_id: number;
              receiver_id: number;
              receiver_name: string;
              receiver_pic: string;
            }>
          ).find(
            (m) =>
              !seen.has(`r:${m.req_id}`) &&
              !seen.has(`u:${m.receiver_id}`) &&
              !window.location.pathname.startsWith(`/chat/${m.receiver_id}`)
          );
          if (unseen) {
            setMatchPopup(unseen);
          }
        }
      }
      applyMePayload(data);
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, [applyMePayload, getSeenMatchSet]);

  const prefetchedForUserRef = useRef<number | null>(null);

  // Idle background prefetch of core navigation tabs & API payloads for instant 0ms tab switches
  useEffect(() => {
    if (!authenticated || !basicComplete || !user?.id) return;
    if (prefetchedForUserRef.current === user.id) return;
    prefetchedForUserRef.current = user.id;

    const timer = setTimeout(() => {
      const routes = ["/chats", "/confessions", "/knots", "/match", "/roomfinder"];
      for (const r of routes) {
        try {
          router.prefetch(r);
        } catch {}
      }

      const staleOrMissing = (key: string, maxAgeMs = 90 * 1000) => {
        const ts = getCacheTimestamp(key);
        return !ts || Date.now() - ts > maxAgeMs;
      };

      if (staleOrMissing("chats_p0")) {
        fetch("/api/chats?limit=10&offset=0")
          .then((r) => r.json())
          .then((d) => {
            if (d?.success) {
              setCached("chats_p0", {
                chats: d.chats || [],
                total: d.total ?? (d.chats?.length || 0),
                has_more: Boolean(d.has_more),
              });
            }
          })
          .catch(() => {});
      }

      let savedCollege = "";
      try {
        savedCollege = localStorage.getItem("ks_conf_college") || "";
      } catch {}
      const confKey = `conf_latest_${savedCollege}_p1`;
      if (staleOrMissing(confKey)) {
        const qs = new URLSearchParams({ sort: "latest", college: savedCollege, page: "1" });
        fetch(`/api/confessions?${qs.toString()}`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.success) {
              setCached(confKey, {
                items: d.confessions || [],
                total_pages: d.total_pages || 1,
                has_next: Boolean(d.has_next),
              });
            }
          })
          .catch(() => {});
      }

      if (staleOrMissing("knots_feed_p1")) {
        fetch("/api/knots?sort=newest&page=1")
          .then((r) => r.json())
          .then((d) => {
            if (d?.success) {
              setCached("knots_feed_p1", {
                posts: d.posts || [],
                total_pages: d.total_pages || 1,
              });
            }
          })
          .catch(() => {});
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [authenticated, basicComplete, user?.id, router]);

  useEffect(() => {
    getFingerprint();
    const cachedMe = getCached<{
      authenticated?: boolean;
      user?: MeUser | null;
      config?: RuntimeConfig | null;
      basic_complete?: boolean;
      skipped_verification?: boolean;
      is_banned?: boolean;
      unread_count?: number;
    }>("me_v1", 24 * 60 * 60 * 1000);
    if (cachedMe?.authenticated && cachedMe.user) {
      applyMePayload(cachedMe);
      setLoading(false);
    }
    refreshMe();
  }, [applyMePayload, refreshMe]);

  // Register Service Worker & PWA install handling
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ||
      localStorage.getItem("pwaInstalled") === "true";

    if (!isStandalone) {
      setCanInstallPwa(true);
      if (localStorage.getItem("pwaDismissed") !== "true") {
        setShowMiniPwa(true);
      }
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as unknown as typeof deferredPromptRef.current;
      if (!isStandalone) setCanInstallPwa(true);
    };
    const onInstalled = () => {
      localStorage.setItem("pwaInstalled", "true");
      setCanInstallPwa(false);
      setShowMiniPwa(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const triggerPwaInstall = useCallback(async () => {
    const promptObj = deferredPromptRef.current;
    if (promptObj) {
      await promptObj.prompt();
      const { outcome } = await promptObj.userChoice;
      if (outcome === "accepted") {
        localStorage.setItem("pwaInstalled", "true");
        setCanInstallPwa(false);
      }
      setShowMiniPwa(false);
      deferredPromptRef.current = null;
      return;
    }
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS) {
      showAlert(
        "To install on iOS: Tap the Share button in Safari, then scroll down and select 'Add to Home Screen'.",
        "Install Guide"
      );
      return;
    }
    const inApp = /FBAN|FBAV|Instagram|LinkedIn|Twitter|MicroMessenger/.test(
      navigator.userAgent
    );
    if (inApp) {
      showAlert(
        "You are using an in-app browser. Tap the menu (⋮) and choose 'Open in Chrome' or 'Open in Browser' to install.",
        "In-App Browser Detected"
      );
    } else {
      showAlert(
        "Use Chrome or Edge and choose 'Install App' from your browser address bar or menu.",
        "Manual Install"
      );
    }
  }, [showAlert]);

  const registerPushToken = useCallback(async () => {
    if (!config?.firebase?.apiKey || typeof window === "undefined") return;
    try {
      const { initializeApp, getApps } = await import("firebase/app");
      const { getMessaging, getToken } = await import("firebase/messaging");
      const app =
        getApps().length > 0 ? getApps()[0] : initializeApp(config.firebase);
      const messaging = getMessaging(app);
      const swReg = await navigator.serviceWorker.ready;
      const token = await getToken(messaging, {
        vapidKey: config.firebase.vapidKey,
        serviceWorkerRegistration: swReg,
      });
      if (token) {
        await fetch("/api/save-fcm-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, device_type: "web" }),
        });
      }
    } catch {
      // ignore if blocked or unsupported
    }
  }, [config]);

  const requestPushPermission = useCallback(
    async (forced = false) => {
      if (typeof window === "undefined" || !("Notification" in window)) {
        if (forced) {
          showAlert("Notifications are not supported in this browser.", "Not Supported");
        }
        return;
      }
      if (Notification.permission === "granted") {
        await registerPushToken();
        if (forced) {
          showAlert("Notifications are already enabled!", "Notifications Enabled");
        }
        return;
      }
      if (Notification.permission === "denied") {
        if (forced) {
          showAlert(
            "Notifications are currently blocked. Enable them in your browser's site settings to receive direct chats, community messages, match requests, and Knots replies.",
            "Notifications Blocked"
          );
        }
        return;
      }
      if (!forced && sessionStorage.getItem("customNotifPromptDismissed") === "true") {
        return;
      }
      setShowNotifPrompt(true);
    },
    [registerPushToken, showAlert]
  );

  // Auto-prompt notifications on chat/community pages
  useEffect(() => {
    if (!authenticated || typeof window === "undefined" || !("Notification" in window)) return;
    const isChatRoute =
      pathname.startsWith("/chat") ||
      pathname.startsWith("/chats") ||
      pathname.startsWith("/community");
    if (Notification.permission === "granted") {
      registerPushToken();
    } else if (Notification.permission === "default" && isChatRoute) {
      requestPushPermission(false);
    }
  }, [authenticated, pathname, registerPushToken, requestPushPermission]);

  // Global Pusher subscription on chat_${user.id}
  useEffect(() => {
    if (!user?.id || !config?.pusherKey) return;
    const client = new Pusher(config.pusherKey, {
      cluster: config.pusherCluster || "ap2",
    });
    setPusher(client);

    const ch = client.subscribe(`chat_${user.id}`);
    ch.bind("new_message", (data: { sender_id: number; sender_name?: string }) => {
      const currentPath = window.location.pathname;
      if (!currentPath.startsWith(`/chat/${data.sender_id}`)) {
        setUnreadCount((c) => c + 1);
        showToast(
          `New message from ${data.sender_name || "someone"}`,
          `/chat/${data.sender_id}`
        );
      }
    });
    ch.bind("knot_activity", (data: { title?: string; body?: string; url?: string }) => {
      const msg = data.body ? `${data.title || "New Knots activity"} — ${data.body}` : data.title || "New Knots activity";
      showToast(msg, data.url || "/knots");
    });
    ch.bind("confession_activity", (data: { title?: string; body?: string; url?: string }) => {
      const msg = data.body ? `${data.title || "New confession activity"} — ${data.body}` : data.title || "New confession activity";
      showToast(msg, data.url || "/confessions");
    });
    ch.bind(
      "profile_nudge",
      (data: { from_name?: string; type?: string; prompt_text?: string; url?: string }) => {
        const msg =
          data.type === "prompt_like"
            ? `❤️ ${data.from_name || "Someone"} liked your prompt${data.prompt_text ? `: "${data.prompt_text}"` : "!"}`
            : `👀 ${data.from_name || "Someone"} checked out your profile`;
        showToast(msg, data.url || "/match");
      }
    );
    ch.bind("new_connection", (data: { sender_name?: string }) => {
      showToast(
        `Connection request from ${data.sender_name || "someone"}`,
        "/connections"
      );
    });
    ch.bind(
      "connection_accepted",
      (data: {
        req_id?: number;
        receiver_id?: number;
        receiver_name?: string;
        receiver_pic?: string;
      }) => {
        if (data.receiver_id && user?.id) {
          const seen = getSeenMatchSet(user.id);
          if (
            (data.req_id && seen.has(`r:${data.req_id}`)) ||
            seen.has(`u:${data.receiver_id}`)
          ) {
            return;
          }
          setMatchPopup({
            req_id: Number(data.req_id || 0),
            receiver_id: Number(data.receiver_id),
            receiver_name: data.receiver_name || "Someone",
            receiver_pic:
              data.receiver_pic ||
              `https://ui-avatars.com/api/?name=${encodeURIComponent(data.receiver_name || "M")}&background=e8f0d6&color=131512&size=256`,
          });
        } else {
          showToast(
            `${data.receiver_name || "Someone"} accepted your request!`,
            "/connections"
          );
        }
      }
    );
    ch.bind("connection_removed", (data: { user_name?: string }) => {
      showToast(`${data.user_name || "Someone"} disconnected`, null);
    });

    return () => {
      client.unsubscribe(`chat_${user.id}`);
      client.disconnect();
      setPusher(null);
    };
  }, [user?.id, config?.pusherKey, config?.pusherCluster, showToast, getSeenMatchSet]);

  if (isBanned) {
    return (
      <div className="min-h-screen bg-[#0f172a] text-[#f1f5f9] flex items-center justify-center p-6">
        <div className="text-center max-w-[420px] p-8">
          <div className="w-16 h-16 rounded-full bg-red-500/20 text-[#ef4444] flex items-center justify-center mx-auto mb-4">
            <FilledIcon name="block" size={34} />
          </div>
          <h1 className="text-[22px] font-extrabold text-[#ef4444] mb-2">
            You have been banned
          </h1>
          <p className="text-[14px] text-[#94a3b8] leading-relaxed">
            Your access to KnotSpot has been suspended due to a violation of our
            community rules. If you believe this is a mistake, please contact the
            admin team.
          </p>
        </div>
      </div>
    );
  }

  return (
    <AppContext.Provider
      value={{
        user,
        authenticated,
        basicComplete,
        skippedVerification,
        isBanned,
        loading,
        unreadCount,
        setUnreadCount,
        config,
        pusher,
        refreshMe,
        showToast,
        showAlert,
        showConfirm,
        checkAndShowWarning,
        triggerPwaInstall,
        canInstallPwa,
        requestPushPermission,
        triggerDailySparkReward,
      }}
    >
      {children}

      {/* Global Toasts */}
      {toasts.length > 0 && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[10000] w-[92%] max-w-[400px] flex flex-col gap-2.5 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              onClick={() => {
                if (t.url) router.push(t.url);
              }}
              className={`pointer-events-auto bg-white px-5 py-3.5 rounded-[14px] border border-[rgba(19,21,18,0.12)] border-l-4 border-l-[#c5eb52] shadow-[0_12px_30px_rgba(19,21,18,0.12)] flex items-center gap-3 text-[14px] font-semibold text-[#131512] animate-toast-in ${
                t.url ? "cursor-pointer hover:bg-[#f7f9f2]" : ""
              }`}
            >
              <span className="flex-1 leading-snug">{t.text}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setToasts((prev) => prev.filter((x) => x.id !== t.id));
                }}
                className="text-[#555d4e] hover:text-[#131512] p-1 cursor-pointer"
              >
                <FilledIcon name="close" size={18} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Unauthenticated Mini PWA Prompt */}
      {!authenticated && showMiniPwa && canInstallPwa && (
        <div className="fixed bottom-7 left-1/2 -translate-x-1/2 z-[10001] bg-white py-1.5 pl-1.5 pr-3 rounded-full shadow-[0_10px_28px_rgba(19,21,18,0.14)] border border-[rgba(19,21,18,0.14)] flex items-center gap-2.5 animate-slide-up">
          <button
            type="button"
            onClick={triggerPwaInstall}
            className="flex items-center gap-2 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-[#c5eb52] text-[#131512] flex items-center justify-center">
              <FilledIcon name="download" size={16} />
            </div>
            <span className="text-[13px] font-bold text-[#131512] whitespace-nowrap pr-1">
              Install App
            </span>
          </button>
          <div className="w-[1px] h-4 bg-[rgba(19,21,18,0.14)]" />
          <button
            type="button"
            onClick={() => {
              setShowMiniPwa(false);
              localStorage.setItem("pwaDismissed", "true");
            }}
            className="text-[#555d4e] hover:text-[#131512] flex items-center justify-center cursor-pointer"
          >
            <FilledIcon name="close" size={16} />
          </button>
        </div>
      )}

      {/* Custom Alert Modal */}
      {alertState && (
        <div className="fixed inset-0 bg-black/50 z-[11000] flex items-center justify-center p-5 animate-fade-in">
          <div className="bg-white border border-[rgba(19,21,18,0.12)] p-7 rounded-[24px] max-w-[350px] w-full text-center animate-pop-in shadow-2xl">
            <div className="w-[50px] h-[50px] rounded-full bg-[#e8f0d6] text-[#131512] flex items-center justify-center mx-auto mb-4">
              <FilledIcon name="info" size={26} />
            </div>
            <h3 className="text-[20px] font-extrabold text-[#131512] mb-2">
              {alertState.title}
            </h3>
            <p className="text-[14px] text-[#555d4e] leading-relaxed mb-6">
              {alertState.message}
            </p>
            <button
              type="button"
              onClick={() => setAlertState(null)}
              className="ks-btn-primary w-full py-3.5 text-[15px]"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Custom Confirm Modal */}
      {confirmState && (
        <div className="fixed inset-0 bg-black/50 z-[11000] flex items-center justify-center p-5 animate-fade-in">
          <div className="bg-white border border-[rgba(19,21,18,0.12)] p-7 rounded-[24px] max-w-[360px] w-full text-center animate-pop-in shadow-2xl">
            <div className="w-[50px] h-[50px] rounded-full bg-[#fdecec] text-[#d9383a] flex items-center justify-center mx-auto mb-4">
              <FilledIcon name="help" size={26} />
            </div>
            <h3 className="text-[20px] font-extrabold text-[#131512] mb-2">
              {confirmState.title}
            </h3>
            <p className="text-[14px] text-[#555d4e] leading-relaxed mb-6">
              {confirmState.message}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  confirmState.resolve(false);
                  setConfirmState(null);
                }}
                className="flex-1 py-3.5 rounded-full bg-[#eff4e4] text-[#131512] font-bold text-[14px] cursor-pointer hover:bg-[#e8f0d6]"
              >
                {confirmState.cancelText}
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmState.resolve(true);
                  setConfirmState(null);
                }}
                className="ks-btn-primary flex-[1.4] py-3.5 text-[14px]"
              >
                {confirmState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* First-Visit Warning Sheet */}
      {warningState && (
        <div className="fixed inset-0 bg-black/50 z-[10500] flex items-center justify-center p-5 animate-fade-in">
          <div className="bg-white border border-[rgba(19,21,18,0.12)] p-7 rounded-[24px] max-w-[400px] w-full text-center animate-pop-in shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-[#e8f0d6] text-[#131512] flex items-center justify-center mx-auto mb-3.5">
              <FilledIcon name="shield" size={26} />
            </div>
            <h2 className="text-[20px] font-extrabold text-[#131512] mb-3">
              {warningState.title}
            </h2>
            <p className="text-[14px] text-[#555d4e] leading-relaxed mb-6">
              {warningState.body}
            </p>
            <button
              type="button"
              onClick={() => {
                localStorage.setItem(warningState.key, "true");
                const cb = warningState.onConfirm;
                setWarningState(null);
                cb?.();
              }}
              className="ks-btn-primary w-full py-3.5 text-[15px]"
            >
              {warningState.btnText}
            </button>
          </div>
        </div>
      )}

      {/* FCM Push Notification Permission Modal */}
      {showNotifPrompt && (
        <div className="fixed inset-0 bg-black/50 z-[11000] flex items-center justify-center p-5 animate-fade-in">
          <div className="bg-white border border-[rgba(19,21,18,0.12)] p-7 rounded-[24px] max-w-[380px] w-full text-center animate-pop-in shadow-2xl">
            <div
              className="w-16 h-16 rounded-full bg-[#e8f0d6] text-[#131512] flex items-center justify-center mx-auto mb-5"
              style={{ animation: "pulseRing 2s infinite" }}
            >
              <FilledIcon name="notifications_active" size={30} />
            </div>
            <h3 className="text-[21px] font-extrabold text-[#131512] mb-2.5">
              Enable Notifications
            </h3>
            <p className="text-[14px] text-[#555d4e] leading-relaxed mb-6">
              Enable notifications for direct chats, messages from communities you
              join, match requests, and Knots replies.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  setShowNotifPrompt(false);
                  try {
                    const perm = await Notification.requestPermission();
                    if (perm === "granted") {
                      await registerPushToken();
                      showAlert("Notification permissions successfully enabled!", "Success");
                    } else if (perm === "denied") {
                      showAlert(
                        "Notifications were blocked. You can enable them in your browser settings.",
                        "Notifications Blocked"
                      );
                    }
                  } catch {
                    // ignore
                  }
                }}
                className="ks-btn-primary w-full py-3.5 text-[15px]"
              >
                Enable Notifications
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNotifPrompt(false);
                  sessionStorage.setItem("customNotifPromptDismissed", "true");
                }}
                className="w-full py-3 text-[#555d4e] hover:text-[#131512] font-semibold text-[14px] cursor-pointer"
              >
                Not Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Daily Spark Reward Overlay */}
      {showSparkReward && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/45 pointer-events-none animate-fade-in">
          <div
            className="rounded-[28px] px-9 py-10 text-center max-w-[320px] w-[90%] bg-[#131512] border-2 border-[#c5eb52] shadow-2xl"
            style={{
              animation: "sparkRewardScale 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <div className="w-[72px] h-[72px] rounded-full bg-[#c5eb52] flex items-center justify-center mx-auto mb-5 text-[#131512]">
              <FilledIcon name="bolt" size={38} />
            </div>
            <div className="text-[24px] font-extrabold text-[#e8f0d6] tracking-tight mb-2">
              Daily Spark Earned!
            </div>
            <div className="text-[15px] font-semibold text-[#c5eb52] leading-snug">
              You received 1 Spark for today&apos;s login.
            </div>
          </div>
        </div>
      )}

      {/* Owner-only UI Preview Bar (arunmohankml@gmail.com only) */}
      {authenticated && user?.email?.toLowerCase() === "arunmohankml@gmail.com" && (
        <div className="fixed bottom-[76px] right-3 lg:bottom-4 lg:right-4 z-[9000] flex items-center gap-1.5 rounded-full border border-[#131512]/20 bg-[#131512]/90 px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => router.push(`/check-match?preview=1&t=${Date.now()}`)}
            className="rounded-full bg-[#c5eb52] px-2.5 py-1 text-[#131512] hover:bg-[#b8e33b] cursor-pointer"
          >
            Found Match
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await fetch("/api/check-match?preview=1", { cache: "no-store" });
                const d = await res.json();
                if (d?.candidate) {
                  setMatchPopup({
                    req_id: 0,
                    receiver_id: d.candidate.user_id,
                    receiver_name: d.candidate.name,
                    receiver_pic:
                      d.candidate.photos?.[0] ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(d.candidate.name || "M")}&background=e8f0d6&color=131512&size=256`,
                  });
                }
              } catch {}
            }}
            className="rounded-full bg-white/15 px-2.5 py-1 text-white hover:bg-white/25 cursor-pointer"
          >
            Match Popup
          </button>
        </div>
      )}

      {/* You Matched! Celebration Overlay */}
      {matchPopup && (
        <div
          className={`fixed inset-0 z-[105000] flex items-center justify-center bg-black/55 backdrop-blur-md p-5 transition-opacity duration-200 ${
            matchPopupClosing ? "opacity-0" : "opacity-100 animate-fade-in"
          }`}
        >
          <div
            className={`relative w-full max-w-[350px] overflow-hidden rounded-[32px] bg-gradient-to-b from-[#e8f0d6] via-[#f6f9f0] to-white border border-white/80 px-6 pb-7 pt-6 text-center shadow-[0_24px_60px_rgba(19,21,18,0.28)] transition-all duration-200 ${
              matchPopupClosing ? "opacity-0 scale-95 translate-y-2" : "opacity-100 scale-100 translate-y-0"
            }`}
          >
            <button
              type="button"
              aria-label="Close match popup"
              onClick={() => {
                if (matchPopupClosing) return;
                if (user?.id) {
                  markMatchSeen(user.id, matchPopup.req_id, matchPopup.receiver_id);
                }
                setMatchPopupClosing(true);
                setTimeout(() => {
                  setMatchPopup(null);
                  setMatchPopupClosing(false);
                }, 220);
              }}
              className="absolute left-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#131512] shadow-sm transition hover:scale-105 cursor-pointer"
            >
              <FilledIcon name="close" size={18} />
            </button>

            {/* Overlapping Tilted Photo Cards */}
            <div className="relative mx-auto mt-6 mb-7 flex h-[178px] w-[240px] items-center justify-center">
              <div
                className="relative z-10 -mr-4 h-[156px] w-[122px] overflow-hidden rounded-[22px] border-[3px] border-white bg-[#e8f0d6] shadow-[0_14px_30px_rgba(19,21,18,0.18)]"
                style={{
                  animation: "matchCardLeft 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    user?.profile?.profile_pic_url ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.profile?.name || "You")}&background=131512&color=c5eb52&size=256`
                  }
                  alt="You"
                  className="h-full w-full object-cover"
                />
              </div>

              <div
                className="relative z-10 -ml-4 mt-4 h-[156px] w-[122px] overflow-hidden rounded-[22px] border-[3px] border-white bg-[#e8f0d6] shadow-[0_14px_30px_rgba(19,21,18,0.18)]"
                style={{
                  animation: "matchCardRight 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={matchPopup.receiver_pic}
                  alt={matchPopup.receiver_name}
                  className="h-full w-full object-cover"
                />
              </div>

              {/* Center Heart Badge */}
              <div
                className="absolute z-20 flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-white bg-[#c5eb52] text-[#131512] shadow-lg"
                style={{
                  animation: "matchHeartPop 0.6s 0.15s cubic-bezier(0.22, 1, 0.36, 1) both",
                }}
              >
                <FilledIcon name="favorite" size={24} />
              </div>
            </div>

            <h2 className="font-heading text-[28px] font-extrabold tracking-tight text-[#131512] leading-tight">
              You matched!
            </h2>
            <p className="mt-1.5 text-[13.5px] font-semibold text-[#555d4e] leading-snug">
              You and <span className="font-extrabold text-[#131512]">{matchPopup.receiver_name}</span> are now connected. Make the first move!
            </p>

            <button
              type="button"
              onClick={() => {
                if (matchPopupClosing) return;
                const targetId = matchPopup.receiver_id;
                if (user?.id) {
                  markMatchSeen(user.id, matchPopup.req_id, targetId);
                }
                setMatchPopupClosing(true);
                setTimeout(() => {
                  setMatchPopup(null);
                  setMatchPopupClosing(false);
                  router.push(`/chat/${targetId}`);
                }, 200);
              }}
              className="ks-btn-primary mt-6 inline-flex w-full items-center justify-center gap-2 py-3.5 px-6 text-[14.5px] shadow-md"
            >
              <FilledIcon name="chat_bubble" size={18} />
              <span>Start Chatting</span>
            </button>
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
}
