"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { QotdWidget, type QotdData } from "@/components/home/QotdWidget";
import { VoiceLounge, type VoiceRoomSummary } from "@/components/home/VoiceLounge";
import { SpotlightFormModal } from "@/components/spotlights/SpotlightFormModal";
import { getCached, setCached } from "@/lib/swr-cache";
import { CONTENT_TYPES } from "@/lib/campus-config";
import LoginPage from "@/app/login/page";

interface HomePayload {
  spark_reward_earned: boolean;
  total_users: number;
  qotd: QotdData | null;
  voice: {
    rooms: VoiceRoomSummary[];
    friend_ids: number[];
    pending_sent_ids: number[];
    pending_received_ids: number[];
    me: { id: number; name: string; profile_pic: string; is_admin: boolean };
  };
  upcoming_events: Array<{
    id: number;
    slug: string;
    title: string;
    poster: string;
    campus_display: string;
    event_date: string;
    fee_type: string;
    fee_amount: string | null;
    is_past: boolean;
  }>;
  giveaway: {
    is_active: boolean;
    count: number;
    show_timer: boolean;
    timer_end_time: string | null;
  };
  spotlights: Array<{
    id: number;
    user_id: number;
    name: string;
    profile_pic: string;
    instagram_handle: string;
    content_type: string;
    note: string;
    cover_image: string;
  }>;
  ads?: Array<{
    id: number;
    title: string;
    image_url: string;
    link_url: string;
  }>;
  latest_confession: {
    id: number;
    content: string;
    likes_count: number;
    comments_count: number;
    campus_display: string;
    created_at: string;
  } | null;
  latest_announcement: {
    id: number;
    text: string;
    created_at: string;
  } | null;
}

function getContentBadgeColor(type: string): string {
  const hit = CONTENT_TYPES.find((c) => c.value === type);
  return hit?.color || "#64748b";
}

export default function HomePage() {
  const router = useRouter();
  const {
    authenticated,
    basicComplete,
    skippedVerification,
    user,
    loading,
    triggerDailySparkReward,
  } = useApp();

  const [homeData, setHomeData] = useState<Partial<HomePayload> | null>(null);
  const [spotIdx, setSpotIdx] = useState(0);
  const [spotModalOpen, setSpotModalOpen] = useState(false);
  const [countdownText, setCountdownText] = useState("");

  useEffect(() => {
    const cached = getCached<Partial<HomePayload>>("home_v1", 30 * 60 * 1000);
    if (cached) {
      setHomeData((prev) => prev || cached);
    }
  }, []);

  const userId = user?.id;
  const isFaceVerified = Boolean(user?.profile?.is_face_verified);
  const hasProfile = Boolean(user?.profile);

  useEffect(() => {
    if (loading || !authenticated) return;
    if (!basicComplete) {
      router.replace("/complete-profile");
      return;
    }
    if (hasProfile && !isFaceVerified && !skippedVerification) {
      router.replace("/verify");
      return;
    }

    let cancelled = false;
    // Progressive loading: fetch fast per-user core and cached global feed independently.
    // Whichever resolves first renders immediately into its own slots without blocking!
    const mergeHome = (patch: Partial<HomePayload>) => {
      if (cancelled) return;
      setHomeData((prev) => {
        const next = { ...(prev || {}), ...patch };
        setCached("home_v1", next);
        return next;
      });
    };

    fetch("/api/home?part=feed")
      .then((r) => r.json())
      .then((d) => {
        if (d.total_users !== undefined) mergeHome(d);
      })
      .catch(() => {});

    fetch("/api/home?part=core")
      .then((r) => r.json())
      .then((d) => {
        if (d.voice !== undefined) {
          mergeHome(d);
          if (d.spark_reward_earned) {
            triggerDailySparkReward();
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [
    loading,
    authenticated,
    basicComplete,
    skippedVerification,
    userId,
    hasProfile,
    isFaceVerified,
    router,
    triggerDailySparkReward,
  ]);

  // Spotlight auto-rotate (4.5s)
  useEffect(() => {
    const len = homeData?.spotlights?.length || 0;
    if (len <= 1) return;
    const t = setInterval(() => {
      setSpotIdx((prev) => (prev + 1) % len);
    }, 4500);
    return () => clearInterval(t);
  }, [homeData?.spotlights?.length]);

  // Giveaway countdown
  useEffect(() => {
    const endIso = homeData?.giveaway?.timer_end_time;
    if (!homeData?.giveaway?.show_timer || !endIso) {
      setCountdownText("");
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(endIso).getTime() - Date.now()) / 1000));
      const m = Math.floor(diff / 60);
      const s = diff % 60;
      setCountdownText(diff > 0 ? `${m}m ${s.toString().padStart(2, "0")}s` : "Drawing soon");
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [homeData?.giveaway?.show_timer, homeData?.giveaway?.timer_end_time]);

  if (!loading && !authenticated) {
    return <LoginPage />;
  }

  const spotlights = (homeData?.spotlights || []).slice(0, 4);

  return (
    <AppShell>
      <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.15fr)] lg:gap-5 lg:items-start">
        {/* Mobile Home App Bar */}
        <header className="sticky top-0 z-30 -mt-1.5 -mb-0.5 flex h-12 items-center justify-between gap-2 border-b border-[rgba(19,21,18,0.09)] bg-white/95 px-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/static/logo.png"
              alt="KnotSpot"
              className="h-8 w-8 rounded-lg object-contain shrink-0"
            />
            <span className="font-heading text-[18px] font-extrabold tracking-tight text-[#131512]">
              KnotSpot
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4e4] border border-[rgba(19,21,18,0.08)] px-3 py-1 text-[11.5px] font-extrabold text-[#131512]">
            <FilledIcon name="group" size={14} className="text-[#466109]" />
            {homeData?.total_users ?? "—"} students
          </span>
        </header>

        {/* Row 1: Topbar QOTD / User Count */}
        <div className="flex lg:col-span-2 items-start justify-between px-2.5 lg:px-0">
          <QotdWidget
            qotd={homeData?.qotd ?? null}
            totalUsers={homeData?.total_users ?? 0}
          />
        </div>

        {/* Desktop Left Column (Match+Roomie + Voice Lounge); flat on mobile via contents */}
        <div className="contents lg:flex lg:flex-col lg:gap-5 lg:min-w-0">
          {/* Row 2 Left: Match + Roomie 2-Col Hero Grid */}
          <div className="order-1 lg:order-none grid grid-cols-2 gap-2.5 px-2.5 lg:px-0 sm:gap-3.5 items-stretch">
          {/* Match Card (Vibrant Dark Forest Green + Acid Lime Accent) */}
          <Link
            href="/match"
            className="ks-tap group relative overflow-hidden flex flex-col justify-between p-4 sm:p-5 rounded-[20px] bg-gradient-to-br from-[#132917] via-[#19381e] to-[#0f1f12] border border-[#2a4d2f]/60 no-underline hover:-translate-y-0.5 transition-all shadow-sm"
          >
            <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-[#c5eb52]/15 blur-xl" />
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="w-11 h-11 rounded-[14px] flex items-center justify-center bg-[#c5eb52] text-[#131512] shadow-sm">
                <FilledIcon name="handshake" size={23} />
              </div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#c5eb52] transition-transform group-hover:translate-x-0.5">
                <FilledIcon name="arrow_forward" size={16} />
              </span>
            </div>
            <div>
              <h3 className="text-[20px] font-extrabold tracking-tight text-white leading-tight">
                Match
              </h3>
              <p className="text-[12px] leading-[1.35] text-[#d5e8bd] mt-1">
                Quiz-matched campus connections
              </p>
            </div>
          </Link>

          {/* Roomie Card (Crisp Sage-Cream Card with Bold Lime Pill) */}
          <Link
            href="/roomfinder"
            className="ks-tap group relative overflow-hidden flex flex-col justify-between p-4 sm:p-5 rounded-[20px] bg-gradient-to-br from-white to-[#eef4e1] border border-[#cfe0ad] no-underline hover:border-[#9dc236] hover:-translate-y-0.5 transition-all shadow-sm"
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="w-11 h-11 rounded-[14px] flex items-center justify-center bg-[#131512] text-[#c5eb52] shadow-sm">
                <FilledIcon name="bed" size={22} />
              </div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#e8f0d6] text-[#131512] transition-transform group-hover:translate-x-0.5">
                <FilledIcon name="arrow_forward" size={16} />
              </span>
            </div>
            <div>
              <h3 className="text-[20px] font-extrabold tracking-tight text-[#131512] leading-tight">
                Roomie
              </h3>
              <p className="text-[12px] leading-[1.35] text-[#555d4e] mt-1">
                Flats, PGs &amp; verified roommates
              </p>
            </div>
          </Link>
        </div>

        {/* Ad Banner right below Match & Roomie */}
        {(homeData?.ads?.length ?? 0) > 0 && (
          <section className="order-2 lg:order-none px-2.5 lg:px-0">
            <div
              className={`flex gap-3 overflow-x-auto scrollbar-hide snap-x snap-mandatory sm:grid sm:overflow-visible ${
                (homeData?.ads?.length ?? 0) === 1 ? "sm:grid-cols-1" : "sm:grid-cols-2"
              }`}
            >
              {(homeData?.ads || []).map((ad) => (
                <a
                  key={ad.id}
                  href={ad.link_url || "#"}
                  target={ad.link_url?.startsWith("http") ? "_blank" : undefined}
                  rel={ad.link_url?.startsWith("http") ? "noopener noreferrer" : undefined}
                  className={`group snap-start relative block h-[140px] sm:h-[156px] rounded-[18px] overflow-hidden border border-[rgba(19,21,18,0.1)] bg-white no-underline transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(19,21,18,0.28)] ${
                    (homeData?.ads?.length ?? 0) === 1
                      ? "w-full min-w-full sm:min-w-0"
                      : "min-w-[88%] sm:min-w-0"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ad.image_url}
                    alt={ad.title || "Featured"}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  {ad.title && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3.5 py-2.5">
                      <p className="truncate text-[13px] font-extrabold text-white">
                        {ad.title}
                      </p>
                    </div>
                  )}
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Row 3 Left: Voice Lounge */}
        <div className="order-3 lg:order-none">
          <VoiceLounge
            initialRooms={homeData?.voice?.rooms ?? []}
            initialFriendIds={homeData?.voice?.friend_ids ?? []}
            initialPendingSentIds={homeData?.voice?.pending_sent_ids ?? []}
            initialPendingReceivedIds={homeData?.voice?.pending_received_ids ?? []}
            me={homeData?.voice?.me}
            loading={!homeData?.voice}
          />
        </div>
        </div>

        {/* Desktop Right Column (Communities + Upcoming Events); flat on mobile via contents */}
        <div className="contents lg:flex lg:flex-col lg:gap-5 lg:min-w-0">
        <section className="order-2 lg:order-none min-w-0 px-3 pt-3.5 border-t border-[rgba(19,21,18,0.09)] lg:border-t-0 lg:ks-card lg:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2.5 mb-3">
            <h2 className="inline-flex items-center gap-2 text-[17px] font-extrabold tracking-tight text-[#131512]">
              <FilledIcon name="groups" size={20} className="text-[#466109]" />
              Communities
            </h2>
            <Link
              href="/community"
              aria-label="Explore communities"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] transition hover:bg-[#c5eb52] no-underline"
            >
              <FilledIcon name="chevron_right" size={19} />
            </Link>
          </div>

          <div
            className="flex gap-3 overflow-x-auto pb-1 pr-6 snap-x snap-mandatory scrollbar-hide"
            style={{
              maskImage: "linear-gradient(to right, black 84%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to right, black 84%, transparent 100%)",
            }}
          >
              {[
                { name: "SRM", tag: "Campus Chat", image: "/campuses/srm.jpg", icon: "school" },
                { name: "VIT", tag: "Campus Chat", image: "/campuses/vit.jpg", icon: "school" },
                { name: "Amrita", tag: "Campus Chat", image: "/campuses/amrita.jpg", icon: "school" },
                { name: "KnotSpot", tag: "All Campuses", image: null, icon: "hub" },
                { name: "Anonymous", tag: "Secret Room", image: null, icon: "visibility_off" },
              ].map((cm) => (
                <Link
                  key={cm.name}
                  href="/community"
                  className="group relative h-[176px] w-[152px] shrink-0 snap-start overflow-hidden rounded-[20px] bg-[#131512] no-underline transition-transform hover:-translate-y-0.5"
                >
                  {cm.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cm.image}
                      alt={cm.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#1e241a] text-[#c5eb52]/30">
                      <FilledIcon name={cm.icon} size={64} />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-[#131512]/55 transition-colors group-hover:bg-[#131512]/45" />
                  <div className="absolute inset-x-3 bottom-3">
                    <p className="truncate font-heading text-[20px] font-black leading-tight tracking-tight text-white">
                      {cm.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] font-extrabold text-[#c5eb52]">
                      {cm.tag}
                    </p>
                  </div>
                </Link>
              ))}

              <Link
                href="/community"
                className="flex h-[176px] w-[124px] shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-[20px] border border-[rgba(19,21,18,0.12)] bg-[#eff4e4] p-3 text-center text-[#131512] no-underline transition hover:bg-[#c5eb52]"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#131512] text-[#c5eb52]">
                  <FilledIcon name="arrow_forward" size={20} />
                </span>
                <span className="text-xs font-extrabold">View More</span>
              </Link>
            </div>
        </section>

        {/* Row 3 Right: Upcoming Events */}
        <section className="order-4 lg:order-none min-w-0 px-3 pt-3.5 border-t border-[rgba(19,21,18,0.09)] lg:border-t-0 lg:ks-card lg:p-5">
          <div className="flex items-center justify-between gap-2.5 mb-3">
            <h2 className="inline-flex items-center gap-2 text-[17px] font-extrabold tracking-tight text-[#131512]">
              <FilledIcon name="event" size={20} className="text-[#466109]" />
              Upcoming Events
            </h2>
            <Link
              href="/events"
              aria-label="View all events"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] transition hover:bg-[#c5eb52] no-underline"
            >
              <FilledIcon name="chevron_right" size={19} />
            </Link>
          </div>

          {!homeData ? (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="w-[155px] shrink-0 rounded-[14px] bg-white border border-[rgba(19,21,18,0.08)] overflow-hidden"
                >
                  <div className="w-full aspect-[16/10] ks-shimmer" />
                  <div className="p-2.5 space-y-2">
                    <div className="h-3.5 w-4/5 rounded-full ks-shimmer" />
                    <div className="h-2.5 w-3/5 rounded-full ks-shimmer" />
                  </div>
                </div>
              ))}
            </div>
          ) : !homeData.upcoming_events?.length ? (
            <div className="py-4 text-[13px] text-[#555d4e]">
              No upcoming events right now.{" "}
              <Link href="/events" className="text-[#131512] font-bold underline">
                Explore events →
              </Link>
            </div>
          ) : (
            <div className="flex gap-2.5 overflow-x-auto scrollbar-hide pb-1">
              {homeData.upcoming_events.map((ev) => (
                <Link
                  key={ev.id}
                  href={`/events/${ev.slug}`}
                  className={`w-[155px] shrink-0 rounded-[14px] bg-white border border-[rgba(19,21,18,0.1)] overflow-hidden no-underline transition-transform hover:-translate-y-0.5 ${
                    ev.is_past ? "opacity-55 grayscale-[0.7]" : ""
                  }`}
                >
                  <div className="w-full aspect-[16/10] bg-[#eff4e4] relative flex items-center justify-center overflow-hidden">
                    {ev.poster ? (
                      <img
                        src={ev.poster}
                        alt={ev.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FilledIcon name="event" size={26} className="text-[#466109]" />
                    )}
                    <span
                      className={`absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        ev.fee_type === "free"
                          ? "bg-[#c5eb52] text-[#131512]"
                          : "bg-[#131512] text-[#e8f0d6]"
                      }`}
                    >
                      {ev.fee_type === "free" ? "Free" : `₹${ev.fee_amount || "Paid"}`}
                    </span>
                  </div>
                  <div className="p-2.5">
                    <div className="text-[13px] font-extrabold text-[#131512] truncate">
                      {ev.title}
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#555d4e]">
                      <FilledIcon name="calendar_month" size={12} className="text-[#466109]" />
                      <span>{ev.event_date}</span>
                    </div>
                    {ev.campus_display && (
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#555d4e] truncate">
                        <FilledIcon name="location_on" size={12} className="text-[#466109]" />
                        <span className="truncate">{ev.campus_display}</span>
                      </div>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
        </div>

        {/* Row 4 Left: Giveaway Card (if active) */}
        {homeData?.giveaway?.is_active && (
          <section className="order-5 lg:order-none px-3 pt-3.5 border-t border-[rgba(19,21,18,0.09)] lg:border-t-0 lg:ks-card lg:p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3 mb-3.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[#e8f0d6] text-[#131512] flex items-center justify-center shrink-0">
                  <FilledIcon name="celebration" size={24} />
                </div>
                <div>
                  <h3 className="text-[17px] font-extrabold text-[#131512]">
                    KnotSpot Giveaway
                  </h3>
                  <p className="text-[12.5px] font-semibold text-[#555d4e]">
                    {homeData.giveaway.count} students joined
                  </p>
                </div>
              </div>
              {countdownText && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#131512] text-[#c5eb52] text-[11.5px] font-extrabold">
                  <FilledIcon name="schedule" size={13} />
                  {countdownText}
                </span>
              )}
            </div>
            <Link
              href="/giveaway"
              className="ks-btn-primary w-full py-3 text-[13.5px] flex items-center justify-center gap-2 no-underline"
            >
              <span>Go to Giveaway</span>
              <FilledIcon name="arrow_forward" size={17} />
            </Link>
          </section>
        )}

        {/* Row 4 Right: Spotlights Panel */}
        <section
          className={`order-6 lg:order-none px-3 pt-3.5 border-t border-[rgba(19,21,18,0.09)] lg:border-t-0 lg:ks-card lg:p-5 ${
            homeData?.giveaway?.is_active ? "" : "lg:col-span-2"
          }`}
        >
          <div className="flex items-center justify-between gap-2.5 mb-3">
            <h2 className="inline-flex items-center gap-2 text-[17px] font-extrabold tracking-tight text-[#131512]">
              <FilledIcon name="stars" size={20} className="text-[#466109]" />
              Campus Spotlights
            </h2>
            <Link
              href="/spotlights"
              aria-label="View all spotlights"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] transition hover:bg-[#c5eb52] no-underline"
            >
              <FilledIcon name="chevron_right" size={19} />
            </Link>
          </div>

          {!homeData?.spotlights ? (
            <div className="relative h-[252px] w-full flex items-center justify-center">
              <div className="hidden sm:block w-[28%] h-[200px] rounded-[16px] ks-shimmer opacity-60 -mr-6" />
              <div className="w-[82%] sm:w-[46%] h-[244px] rounded-[18px] ks-shimmer z-10 shadow-sm" />
              <div className="hidden sm:block w-[28%] h-[200px] rounded-[16px] ks-shimmer opacity-60 -ml-6" />
            </div>
          ) : spotlights.length > 0 ? (
            <div className="space-y-2.5">
              <div className="relative h-[252px] w-full overflow-hidden">
                {spotlights.map((sp, i) => {
                  const len = spotlights.length;
                  const rel = (i - (spotIdx % len) + len) % len;
                  const isCenter = rel === 0;
                  const isRight = len > 1 && rel === 1;
                  const isLeft = len > 2 && rel === len - 1;

                  let tx = "translate-x-[140%] scale-[0.72] opacity-0 pointer-events-none z-[1]";
                  if (isCenter) {
                    tx = "left-1/2 -translate-x-1/2 w-[78%] sm:w-[48%] scale-100 opacity-100 z-[3] shadow-md";
                  } else if (isRight) {
                    tx = "left-1/2 translate-x-[24%] sm:translate-x-[36%] w-[56%] sm:w-[34%] scale-[0.82] opacity-65 z-[2]";
                  } else if (isLeft) {
                    tx = "left-1/2 -translate-x-[124%] sm:-translate-x-[136%] w-[56%] sm:w-[34%] scale-[0.82] opacity-65 z-[2]";
                  } else {
                    tx = "left-1/2 -translate-x-1/2 w-[46%] scale-[0.7] opacity-0 pointer-events-none z-[1]";
                  }

                  const href = sp.instagram_handle.startsWith("http")
                    ? sp.instagram_handle
                    : `https://instagram.com/${sp.instagram_handle.replace(/^@/, "")}`;

                  return (
                    <a
                      key={sp.id}
                      href={isCenter ? href : "#"}
                      target={isCenter ? "_blank" : undefined}
                      rel={isCenter ? "noopener noreferrer" : undefined}
                      onClick={(e) => {
                        if (!isCenter) {
                          e.preventDefault();
                          setSpotIdx(i);
                        }
                      }}
                      className={`absolute top-1 h-[240px] rounded-[18px] overflow-hidden bg-white border border-[rgba(19,21,18,0.12)] no-underline flex flex-col transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${tx}`}
                    >
                      <div className="h-[164px] bg-[#eff4e4] relative overflow-hidden shrink-0">
                        {sp.cover_image ? (
                          <img
                            src={sp.cover_image}
                            alt={sp.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#e8f0d6] text-[#131512]">
                            <FilledIcon name="stars" size={32} />
                          </div>
                        )}
                        <span
                          className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold text-white uppercase"
                          style={{ backgroundColor: getContentBadgeColor(sp.content_type) }}
                        >
                          {sp.content_type}
                        </span>
                      </div>
                      <div className="p-3 flex items-center gap-2.5 bg-white">
                        <img
                          src={sp.profile_pic}
                          alt={sp.name}
                          className="w-9 h-9 rounded-full object-cover shrink-0 border border-[rgba(19,21,18,0.12)]"
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-extrabold text-[#131512] truncate">
                            {sp.name}
                          </div>
                          <div className="text-[11px] font-bold text-[#466109] truncate">
                            @{sp.instagram_handle.replace(/^@/, "")}
                          </div>
                          {sp.note && (
                            <p className="text-[11px] text-[#555d4e] truncate mt-0.5">
                              {sp.note}
                            </p>
                          )}
                        </div>
                      </div>
                    </a>
                  );
                })}
              </div>
              {spotlights.length > 1 && (
                <div className="flex items-center justify-center gap-1.5">
                  {spotlights.map((sp, i) => (
                    <button
                      key={sp.id}
                      type="button"
                      aria-label={`Spotlight ${i + 1}`}
                      onClick={() => setSpotIdx(i)}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        spotIdx % spotlights.length === i
                          ? "w-5 bg-[#131512]"
                          : "w-1.5 bg-[rgba(19,21,18,0.2)] hover:bg-[rgba(19,21,18,0.4)]"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="py-4">
              <p className="text-[13px] text-[#555d4e] mb-3">
                Feature your Instagram page, art, photography, or club.
              </p>
              <button
                type="button"
                onClick={() => setSpotModalOpen(true)}
                className="ks-btn-primary px-5 py-2.5 text-[13px]"
              >
                Showcase your skill
              </button>
            </div>
          )}
        </section>

        {/* Row 5 Left: Latest Confession */}
        <section className="order-7 lg:order-none px-3 pt-3.5 border-t border-[rgba(19,21,18,0.09)] lg:border-t-0 lg:ks-card lg:p-5">
          <div className="flex items-center justify-between gap-2.5 mb-3">
            <h2 className="inline-flex items-center gap-2 text-[17px] font-extrabold tracking-tight text-[#131512]">
              <FilledIcon name="record_voice_over" size={20} className="text-[#466109]" />
              Latest Confession
            </h2>
            <Link
              href="/confessions"
              aria-label="Open confessions feed"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] transition hover:bg-[#c5eb52] no-underline"
            >
              <FilledIcon name="chevron_right" size={19} />
            </Link>
          </div>

          {!homeData ? (
            <div className="rounded-[16px] p-4 bg-white border border-[rgba(19,21,18,0.08)] space-y-2.5">
              <div className="h-3.5 w-full rounded-full ks-shimmer" />
              <div className="h-3.5 w-5/6 rounded-full ks-shimmer" />
              <div className="h-3.5 w-2/3 rounded-full ks-shimmer" />
              <div className="pt-2 flex items-center justify-between">
                <div className="h-3 w-16 rounded-full ks-shimmer" />
                <div className="h-5 w-16 rounded-full ks-shimmer" />
              </div>
            </div>
          ) : homeData?.latest_confession ? (
            <Link
              href={`/confessions/${homeData.latest_confession.id}`}
              className="block no-underline rounded-[16px] p-4 bg-white border border-[rgba(19,21,18,0.1)] hover:border-[#131512]/40 transition-colors"
            >
              <p className="text-[14px] leading-relaxed text-[#131512] italic line-clamp-3">
                “{homeData.latest_confession.content}”
              </p>
              <div className="flex items-center justify-between text-[12px] font-bold text-[#555d4e] pt-3 mt-2 border-t border-[rgba(19,21,18,0.07)]">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-[#d9383a]">
                    <FilledIcon name="favorite" size={15} />
                    {homeData.latest_confession.likes_count}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#131512]">
                    <FilledIcon name="chat_bubble" size={15} />
                    {homeData.latest_confession.comments_count}
                  </span>
                </div>
                {homeData.latest_confession.campus_display && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#e8f0d6] text-[#131512] text-[11px] font-extrabold">
                    {homeData.latest_confession.campus_display}
                  </span>
                )}
              </div>
            </Link>
          ) : (
            <p className="text-[13px] text-[#555d4e] py-3">
              No confessions yet.
            </p>
          )}
        </section>

        {/* Row 5 Right: Updates / Announcements */}
        <section className="order-8 lg:order-none px-3 pt-3.5 border-t border-[rgba(19,21,18,0.09)] lg:border-t-0 lg:ks-card lg:p-5">
          <div className="flex items-center justify-between gap-2.5 mb-3">
            <h2 className="inline-flex items-center gap-2 text-[17px] font-extrabold tracking-tight text-[#131512]">
              <FilledIcon name="campaign" size={20} className="text-[#466109]" />
              Updates
            </h2>
            <Link
              href="/announcements"
              aria-label="All announcements"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff4e4] text-[#131512] transition hover:bg-[#c5eb52] no-underline"
            >
              <FilledIcon name="chevron_right" size={19} />
            </Link>
          </div>

          <Link
            href="/announcements"
            className="flex items-start gap-3 p-3.5 rounded-[16px] bg-white border border-[rgba(19,21,18,0.1)] no-underline hover:border-[#131512]/40 transition-colors"
          >
            <div className="w-9 h-9 rounded-full bg-[#e8f0d6] text-[#131512] flex items-center justify-center shrink-0">
              <FilledIcon name="done_all" size={18} />
            </div>
            <div className="min-w-0 flex-1">
              {!homeData ? (
                <div className="space-y-2 py-0.5">
                  <div className="h-3.5 w-4/5 rounded-full ks-shimmer" />
                  <div className="h-3 w-1/3 rounded-full ks-shimmer" />
                </div>
              ) : (
                <>
                  <p className="text-[13.5px] font-semibold text-[#131512] leading-snug line-clamp-3">
                    {homeData?.latest_announcement?.text ||
                      "Welcome to KnotSpot! Check announcements for new campus updates."}
                  </p>
                  {homeData?.latest_announcement?.created_at && (
                    <span className="block text-[11px] font-bold text-[#555d4e] mt-1">
                      {new Date(homeData.latest_announcement.created_at).toLocaleDateString()}
                    </span>
                  )}
                </>
              )}
            </div>
          </Link>
        </section>
      </div>

      <SpotlightFormModal
        open={spotModalOpen}
        onClose={() => setSpotModalOpen(false)}
        onSuccess={() => {
          fetch("/api/home")
            .then((r) => r.json())
            .then((d) => d.total_users !== undefined && setHomeData(d))
            .catch(() => {});
        }}
      />
    </AppShell>
  );
}
