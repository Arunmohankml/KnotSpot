"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";
import { getCached, setCached } from "@/lib/swr-cache";

interface LandingPulsePayload {
  total_students: number;
  confessions: Array<{
    id: number;
    content: string;
    campusDisplay: string;
    likesCount: number;
  }>;
  knots: Array<{
    id: number;
    slug: string;
    title: string;
    campusDisplay: string;
    upvoteCount: number;
    commentCount: number;
  }>;
}

const SEO_FEATURES = [
  {
    icon: "hub",
    title: "Knots",
    desc: "Reddit-style campus discussion threads for questions, advice & links.",
    href: "/knots",
  },
  {
    icon: "theater_comedy",
    title: "Anonymous Confessions",
    desc: "Share campus thoughts safely with built-in moderation & zero identity leaks.",
    href: "/confessions",
  },
  {
    icon: "bed",
    title: "Roommate Finder",
    desc: "Browse student-posted flats, PGs, shared rooms & room requests with no brokers.",
    href: "/roomfinder",
  },
  {
    icon: "handshake",
    title: "Match & Discover",
    desc: "Personality quiz + shared vibes compatibility across SRM, VIT & Amrita.",
    href: "/student-matching",
  },
  {
    icon: "event",
    title: "Upcoming College Events",
    desc: "Fests, workshops, club meets & hackathons submitted by students.",
    href: "/events",
  },
];

const CAPABILITIES = [
  "Connect with verified students on your campus and across sister campuses",
  "Answer fun personality quiz prompts to unlock compatibility matches",
  "Chat 1-on-1 in real time with Spin the Bottle, XOX & Daily Sparks",
  "Join campus communities and hang out in live Voice Lounge rooms",
  "Post or read anonymous campus confessions with moderation safety",
  "Find verified student roommates, flats, PGs & shared rooms without brokers",
  "Discover campus creators on Spotlight and enter live student giveaways",
];

const POPULAR_SEARCHES = [
  { label: "SRM KTR Community", href: "/campus/srm-ktr" },
  { label: "SRM Ramapuram", href: "/campus/srm-ramapuram" },
  { label: "VIT Vellore Hub", href: "/campus/vit-vellore" },
  { label: "VIT Chennai", href: "/campus/vit-chennai" },
  { label: "Amrita Coimbatore", href: "/campus/amrita-coimbatore" },
  { label: "Campus Confessions", href: "/anonymous-campus-confessions" },
  { label: "Roommate Finder", href: "/college-roommate-finder" },
  { label: "Knots Threads", href: "/knots-campus-discussions" },
  { label: "Student Matching", href: "/student-matching" },
  { label: "Campus Events", href: "/campus-events" },
];

const LOGIN_FAQS = [
  {
    q: "Is KnotSpot free for students?",
    a: "Yes. KnotSpot is 100% free — no subscriptions or hidden fees for matching, confessions, roommate finder, events, or communities.",
  },
  {
    q: "Can I use my personal Gmail to sign in?",
    a: "Yes! You can sign in using your personal Gmail account via Google Sign-In.",
  },
  {
    q: "How does AI selfie verification keep the community safe?",
    a: "Before entering discovery, students complete a quick face scan check so real students connect with real students.",
  },
  {
    q: "Is KnotSpot affiliated with SRM, VIT, or Amrita?",
    a: "No. KnotSpot is an independent, student-built social hub and is not affiliated with any university administration.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { authenticated, basicComplete, config, refreshMe, showAlert } = useApp();
  const [signingIn, setSigningIn] = useState(false);
  const [pulse, setPulse] = useState<LandingPulsePayload | null>(null);

  useEffect(() => {
    const cached = getCached<LandingPulsePayload>("landing_pulse_v1", 10 * 60 * 1000);
    if (cached) setPulse(cached);
    fetch("/api/landing-pulse")
      .then((r) => r.json())
      .then((d) => {
        if (d?.success) {
          setPulse(d);
          setCached("landing_pulse_v1", d);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (authenticated) {
      router.replace(basicComplete ? "/" : "/complete-profile");
    }
  }, [authenticated, basicComplete, router]);

  const handleGoogleLogin = async () => {
    if (!config?.firebase?.apiKey) {
      showAlert("Firebase configuration is still loading. Please try again.");
      return;
    }
    setSigningIn(true);
    try {
      const { initializeApp, getApps } = await import("firebase/app");
      const { getAuth, GoogleAuthProvider, signInWithPopup } = await import(
        "firebase/auth"
      );
      const app =
        getApps().length > 0 ? getApps()[0] : initializeApp(config.firebase);
      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });

      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();

      const res = await fetch("/api/verify-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (data.success) {
        await refreshMe();
        router.push(data.profile_complete ? "/" : "/complete-profile");
      } else {
        showAlert(data.error || "Login failed.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Login failed.";
      if (msg.includes("Cross-Origin") || msg.includes("popup")) {
        showAlert(
          "Login popup was blocked by browser security. If you are using Brave, disable Shields for this site or try Chrome/Safari.",
          "Popup Blocked"
        );
      } else {
        showAlert(msg, "Sign-In Error");
      }
    } finally {
      setSigningIn(false);
    }
  };

  const quickPublicEntries = (
    <div className="divide-y divide-[rgba(19,21,18,0.08)] rounded-[18px] border border-[rgba(19,21,18,0.1)] bg-white overflow-hidden">
      <Link
        href="/confessions"
        className="p-4 flex items-center justify-between gap-3 no-underline hover:bg-[#f7f9f2] transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-[#c5eb52] text-[#131512] flex items-center justify-center shrink-0">
            <FilledIcon name="theater_comedy" size={21} />
          </div>
          <div>
            <div className="text-[14.5px] font-extrabold text-[#131512]">
              Anonymous Confessions
            </div>
            <div className="text-[12px] font-semibold text-[#555d4e]">
              Read &amp; post without logging in
            </div>
          </div>
        </div>
        <FilledIcon name="chevron_right" size={20} className="text-[#131512]" />
      </Link>

      <Link
        href="/knots"
        className="p-4 flex items-center justify-between gap-3 no-underline hover:bg-[#f7f9f2] transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-[#eff4e4] text-[#131512] flex items-center justify-center shrink-0">
            <FilledIcon name="hub" size={21} />
          </div>
          <div>
            <div className="text-[14.5px] font-extrabold text-[#131512]">
              Read Public Knots
            </div>
            <div className="text-[12px] font-semibold text-[#555d4e]">
              Campus Q&amp;A, advice &amp; discussions
            </div>
          </div>
        </div>
        <FilledIcon name="chevron_right" size={20} className="text-[#131512]" />
      </Link>
    </div>
  );

  const signInCard = (
    <div className="ks-card p-6 lg:p-7">
      <h2 className="text-[22px] font-extrabold text-[#131512] tracking-tight mb-1.5">
        Sign in to KnotSpot
      </h2>
      <p className="text-[13.5px] text-[#555d4e] mb-5 leading-relaxed">
        Create your campus profile in 30 seconds and start matching,
        chatting, and joining communities.
      </p>

      <button
        type="button"
        disabled={signingIn}
        onClick={handleGoogleLogin}
        className="ks-btn-primary w-full py-3.5 px-5 text-[15px] flex items-center justify-center gap-3"
      >
        <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0">
          <svg viewBox="0 0 24 24" className="w-4 h-4">
            <path
              fill="#EA4335"
              d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.2 8.9 5 12 5z"
            />
            <path
              fill="#4285F4"
              d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
            />
            <path
              fill="#FBBC05"
              d="M5.3 14.7c-.2-.8-.4-1.7-.4-2.7s.2-1.9.4-2.7L1.6 6.4C.6 8.3 0 10.1 0 12s.6 3.7 1.6 5.6l3.7-2.9z"
            />
            <path
              fill="#34A853"
              d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.9C3.5 20.4 7.4 23 12 23z"
            />
          </svg>
        </span>
        <span>{signingIn ? "Signing in..." : "Sign in with Google"}</span>
      </button>

      <div className="mt-4 flex items-center justify-center gap-2 text-[12px] font-semibold text-[#555d4e]">
        <FilledIcon name="lock" size={15} className="text-[#466109]" />
        <span>You can use your personal mail to login.</span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full max-w-[1140px] mx-auto px-3 sm:px-5 py-6 lg:py-10">
      {/* Main 2-col split on PC */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-6 lg:gap-8 items-start">
        {/* Left: Hero & Features */}
        <div className="space-y-5">
          <div className="rounded-[22px] bg-gradient-to-br from-[#122616] via-[#18331c] to-[#0f1f12] border border-[#2a4d2f]/40 p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <img
                  src="/static/logo.png"
                  alt="KnotSpot"
                  className="w-10 h-10 rounded-[12px] object-contain shrink-0"
                />
                <span className="text-[16px] font-extrabold tracking-tight text-[#e8f0d6]">
                  KnotSpot
                </span>
              </div>
              {pulse?.total_students ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-extrabold text-[#c5eb52]">
                  <span className="h-2 w-2 rounded-full bg-[#c5eb52]" />
                  {pulse.total_students.toLocaleString()}+ students
                </span>
              ) : null}
            </div>
            <h1 className="text-[26px] lg:text-[36px] font-extrabold tracking-[-0.03em] text-[#e8f0d6] leading-tight">
              Your Campus Social Hub.
            </h1>
            <p className="text-[13.5px] sm:text-[14.5px] font-semibold text-[#9dc236] mt-1.5 leading-snug">
              Match with verified peers, drop confessions, find roommates &amp; join campus threads.
            </p>
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={signingIn}
              className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-extrabold text-[#c5eb52] tracking-wide uppercase cursor-pointer hover:opacity-85"
            >
              <span>LET&apos;S CONNECT</span>
              <FilledIcon name="north_east" size={17} />
            </button>
          </div>

          {/* Mobile: Sign In Card + Public Confessions & Knots right below hero */}
          <div className="lg:hidden space-y-4">
            {signInCard}
            {quickPublicEntries}
          </div>

          {/* Live Pulse Preview */}
          {pulse && (pulse.confessions.length > 0 || pulse.knots.length > 0) && (
            <div className="rounded-[20px] border border-[rgba(19,21,18,0.1)] bg-white p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#466109]">
                  <span className="h-2 w-2 rounded-full bg-[#466109]" />
                  Live on Campus Right Now
                </span>
                <Link
                  href="/campuses"
                  className="text-xs font-extrabold text-[#131512] no-underline hover:underline"
                >
                  All Campuses →
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {pulse.confessions[0] && (
                  <Link
                    href={`/confessions/${pulse.confessions[0].id}`}
                    className="rounded-2xl border border-[rgba(19,21,18,0.08)] bg-[#f7f9f2] p-3.5 no-underline hover:border-[#131512]/25 transition"
                  >
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#466109]">
                      Confession • {pulse.confessions[0].campusDisplay}
                    </span>
                    <p className="mt-1 text-[12.5px] font-medium text-[#131512] line-clamp-3 leading-relaxed">
                      &ldquo;{pulse.confessions[0].content}&rdquo;
                    </p>
                  </Link>
                )}
                {pulse.knots[0] && (
                  <Link
                    href={`/knots/${pulse.knots[0].id}/${pulse.knots[0].slug}`}
                    className="rounded-2xl border border-[rgba(19,21,18,0.08)] bg-[#f7f9f2] p-3.5 no-underline hover:border-[#131512]/25 transition"
                  >
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#466109]">
                      Knots • {pulse.knots[0].campusDisplay}
                    </span>
                    <p className="mt-1 text-[13px] font-extrabold text-[#131512] line-clamp-2 leading-snug">
                      {pulse.knots[0].title}
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-[#555d4e]">
                      ★ {pulse.knots[0].upvoteCount} • 💬 {pulse.knots[0].commentCount} replies
                    </p>
                  </Link>
                )}
              </div>
            </div>
          )}

          <p className="text-[15px] text-[#2b2e29] leading-relaxed font-medium">
            Meet students, share anonymous confessions, discuss campus life on
            Knots, find verified roommates, and explore events across{" "}
            <span className="font-extrabold text-[#131512]">SRM, VIT &amp; Amrita</span>.
          </p>

          {/* Feature Grid (clean divider list on mobile, 2-col cards on desktop) */}
          <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-[rgba(19,21,18,0.08)] sm:border-0 sm:divide-y-0 sm:grid sm:grid-cols-2 sm:gap-3">
            {SEO_FEATURES.map((f) => (
              <Link
                key={f.title}
                href={f.href}
                className="py-3.5 sm:ks-card sm:p-4 flex items-start gap-3 no-underline hover:-translate-y-0.5 transition-all"
              >
                <div className="w-10 h-10 rounded-[12px] bg-[#e8f0d6] text-[#131512] flex items-center justify-center shrink-0">
                  <FilledIcon name={f.icon} size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-extrabold text-[#131512]">
                    {f.title}
                  </h3>
                  <p className="text-[12.5px] text-[#555d4e] leading-snug mt-0.5">
                    {f.desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          {/* What you can do */}
          <div className="pt-3 lg:ks-card lg:p-6">
            <h2 className="text-[17px] font-extrabold text-[#131512] mb-3">
              What you can do on KnotSpot
            </h2>
            <ul className="space-y-2.5">
              {CAPABILITIES.map((c) => (
                <li
                  key={c}
                  className="flex items-start gap-2.5 text-[13.5px] font-medium text-[#2b2e29]"
                >
                  <FilledIcon
                    name="check_circle"
                    size={18}
                    className="text-[#466109] shrink-0 mt-0.5"
                  />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Why Students Use KnotSpot */}
          <div className="rounded-[18px] border border-[rgba(19,21,18,0.12)] bg-[#e8f0d6] p-5">
            <h3 className="text-[15px] font-extrabold text-[#131512] mb-1.5">
              Why Students Use KnotSpot
            </h3>
            <p className="text-[13.5px] text-[#2b2e29] leading-relaxed">
              Instead of juggling spammy WhatsApp groups, anonymous Instagram
              pages, and housing brokers, KnotSpot brings real campus connections,
              moderated confessions, student housing, and events into one clean,
              verified hub.
            </p>
          </div>
        </div>

        {/* Right Sticky Action Column */}
        <div className="lg:sticky lg:top-8 space-y-4">
          {/* Desktop: Sign In Card & Quick Public Entries */}
          <div className="hidden lg:block space-y-4">
            {signInCard}
            {quickPublicEntries}
          </div>

          {/* Popular Searches */}
          <div className="pt-2 lg:ks-card lg:p-5">
            <h3 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#555d4e] mb-2.5">
              Popular Searches
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_SEARCHES.map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  className="px-3 py-1.5 rounded-full bg-[#e8f0d6] hover:bg-[#c5eb52] text-[12px] font-bold text-[#131512] no-underline transition-colors"
                >
                  {s.label}
                </Link>
              ))}
            </div>
          </div>

          {/* FAQ Accordion */}
          <div className="ks-card p-5 space-y-2">
            <h3 className="text-[14px] font-extrabold text-[#131512] mb-2">
              Frequently Asked Questions
            </h3>
            {LOGIN_FAQS.map((f) => (
              <details
                key={f.q}
                className="group rounded-[12px] bg-[#f7f9f2] border border-[rgba(19,21,18,0.09)] px-3.5 py-2.5"
              >
                <summary className="flex items-center justify-between gap-2 text-[13px] font-bold text-[#131512] cursor-pointer list-none">
                  <span>{f.q}</span>
                  <FilledIcon
                    name="expand_circle_down"
                    size={18}
                    className="text-[#466109] shrink-0 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="text-[12.5px] text-[#555d4e] leading-relaxed mt-2">
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>

      <AppFooter />
    </div>
  );
}
