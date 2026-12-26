import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import {
  getCampusBySeoSlug,
  getCampusesByOrg,
  getOrgBySeoSlug,
  getCampusSeoSlug,
} from "@/lib/campus-config";
import { ORG_PAGE_CONTENT, getFaqForPage } from "@/lib/seo-config";
import { getPublicLandingPulse } from "@/lib/public-landing";

export const revalidate = 120;

const ORG_BANNER: Record<"SRM" | "VIT" | "Amrita", string> = {
  SRM: "/campuses/srm.jpg",
  VIT: "/campuses/vit.jpg",
  Amrita: "/campuses/amrita.jpg",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const org = getOrgBySeoSlug(slug);
  const campus = org ? null : getCampusBySeoSlug(slug);
  if (!org && !campus) return { title: "Campus Hub | KnotSpot" };

  if (org) {
    const cfg = ORG_PAGE_CONTENT[org];
    return {
      title: cfg.title,
      description: cfg.meta_description,
    };
  }
  return {
    title: `${campus!.name} Students, Confessions & Roommates | KnotSpot`,
    description: `Join verified ${campus!.name} students on KnotSpot. Read anonymous campus confessions, browse Knots Q&A, find zero-broker roommates, and match with peers.`,
  };
}

export default async function CampusSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const org = getOrgBySeoSlug(slug);
  const campus = org ? null : getCampusBySeoSlug(slug);

  if (!org && !campus) {
    notFound();
  }

  const activeOrg = org || campus!.org;
  const orgContent = org ? ORG_PAGE_CONTENT[org] : null;
  const displayName = org ? org : campus!.name;
  const title = orgContent ? orgContent.h1 : `${campus!.name} Student Hub`;
  const subtitle = orgContent
    ? orgContent.subtitle
    : `Meet verified ${campus!.name} students, read anonymous confessions, ask campus questions on Knots, and find zero-broker roommates.`;
  const orgCampuses = getCampusesByOrg(activeOrg);
  const faqs = getFaqForPage("campuses");
  const bannerImg = ORG_BANNER[activeOrg];

  const pulse = await getPublicLandingPulse({
    org: activeOrg,
    campusName: campus?.name ?? null,
    campusCode: campus?.code ?? null,
  });

  const features = [
    {
      href: "/match",
      icon: "handshake",
      title: "Student Matching",
      desc: "Quiz-based friend & vibe discovery with verified peers.",
      accent: "bg-[#c5eb52] text-[#131512]",
    },
    {
      href: "/confessions",
      icon: "theater_comedy",
      title: "Confessions",
      desc: "Read & drop moderated anonymous campus stories.",
      accent: "bg-[#e8f0d6] text-[#131512]",
    },
    {
      href: "/knots",
      icon: "hub",
      title: "Knots Threads",
      desc: "Hostel, mess, placements & college Q&A threads.",
      accent: "bg-[#e8f0d6] text-[#131512]",
    },
    {
      href: "/roomfinder",
      icon: "bed",
      title: "RoomFinder",
      desc: "Flats, PGs & roommates posted by real students.",
      accent: "bg-[#e8f0d6] text-[#131512]",
    },
  ];

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1060px] pb-16 pt-0 sm:pt-2 space-y-5">
        {/* Top Breadcrumb + Quick Sign In */}
        <div className="flex items-center justify-between gap-2 px-3 pt-2 sm:px-0 sm:pt-0">
          <Link
            href="/campuses"
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[rgba(19,21,18,0.12)] px-3.5 py-1.5 text-xs font-extrabold text-[#131512] hover:bg-[#eff4e4] no-underline"
          >
            <FilledIcon name="arrow_back" size={14} />
            All Campuses
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f0d6] px-3 py-1.5 text-xs font-extrabold text-[#131512]">
            <span className="h-2 w-2 rounded-full bg-[#466109]" />
            {pulse.totalStudents.toLocaleString()}+ students
          </span>
        </div>

        {/* Hero Card with Campus Banner */}
        <section className="relative overflow-hidden sm:rounded-[26px] border-y sm:border border-[#2a4d2f]/40 bg-[#122616] text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={bannerImg}
            alt={displayName}
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#0e2012]/95 via-[#132917]/88 to-[#122616]/80" />

          <div className="relative z-10 px-4 py-7 sm:p-10">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#c5eb52]">
              <FilledIcon name="verified" size={14} />
              {activeOrg} Campus Community
            </div>

            <h1 className="mt-3 text-[28px] sm:text-[40px] font-extrabold tracking-tight text-white leading-[1.12] max-w-2xl">
              {title}
            </h1>
            <p className="mt-2.5 max-w-xl text-sm sm:text-[15.5px] font-medium leading-relaxed text-[#d9e7c8]">
              {subtitle}
            </p>

            {/* Primary 1-Tap Google Sign-In + Public Preview */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <GoogleSignInButton
                label={`Join ${campus ? campus.code : activeOrg} Free with Google`}
                variant="lime"
                className="px-6 py-3.5 text-sm shadow-md"
              />
              <Link
                href="/confessions"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 backdrop-blur-sm px-5 py-3.5 text-xs sm:text-sm font-extrabold text-white no-underline hover:bg-white/20 transition"
              >
                <FilledIcon name="theater_comedy" size={16} />
                Read Confessions
              </Link>
              <Link
                href="/knots"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-transparent px-4 py-3.5 text-xs sm:text-sm font-bold text-[#d9e7c8] no-underline hover:text-white transition"
              >
                Browse Knots →
              </Link>
            </div>

            {/* Trust Micro-Badges */}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-semibold text-[#b9d49c]">
              <span className="inline-flex items-center gap-1.5">
                <FilledIcon name="check_circle" size={15} className="text-[#c5eb52]" />
                Free for all students
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FilledIcon name="check_circle" size={15} className="text-[#c5eb52]" />
                Personal Gmail works
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FilledIcon name="check_circle" size={15} className="text-[#c5eb52]" />
                30-second setup
              </span>
            </div>
          </div>
        </section>

        {/* 4 Scannable Features */}
        <section className="px-3 sm:px-0 grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
          {features.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-[20px] border border-[rgba(19,21,18,0.1)] bg-white p-4 sm:p-5 transition hover:-translate-y-0.5 hover:border-[#131512]/30 no-underline flex flex-col justify-between"
            >
              <div>
                <div
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.accent}`}
                >
                  <FilledIcon name={card.icon} size={21} />
                </div>
                <h2 className="mt-3 text-[15px] font-extrabold text-[#131512]">
                  {card.title}
                </h2>
                <p className="mt-1 text-[12.5px] leading-snug text-[#555d4e] font-medium">
                  {card.desc}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-extrabold text-[#131512] group-hover:translate-x-0.5 transition-transform">
                Explore <FilledIcon name="arrow_forward" size={13} />
              </span>
            </Link>
          ))}
        </section>

        {/* Live Pulse: Real Confessions & Knots */}
        {(pulse.confessions.length > 0 || pulse.knots.length > 0) && (
          <section className="px-3 sm:px-0 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Latest Confessions */}
            <div className="rounded-[22px] border border-[rgba(19,21,18,0.1)] bg-white p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#c5eb52] text-[#131512]">
                    <FilledIcon name="theater_comedy" size={18} />
                  </span>
                  <h2 className="text-[16px] font-extrabold text-[#131512]">
                    Latest Campus Confessions
                  </h2>
                </div>
                <Link
                  href="/confessions"
                  className="text-xs font-extrabold text-[#131512] no-underline hover:underline"
                >
                  See all →
                </Link>
              </div>
              <div className="space-y-2.5">
                {pulse.confessions.map((c) => (
                  <Link
                    key={c.id}
                    href={`/confessions/${c.id}`}
                    className="block rounded-2xl border border-[rgba(19,21,18,0.08)] bg-[#f7f9f2] p-3.5 no-underline hover:border-[#131512]/25 transition"
                  >
                    <p className="text-[13.5px] font-medium text-[#131512] leading-relaxed">
                      &ldquo;{c.content}&rdquo;
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-[#555d4e]">
                      <span>{c.campusDisplay}</span>
                      <span>❤️ {c.likesCount} reactions</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Latest Knots */}
            <div className="rounded-[22px] border border-[rgba(19,21,18,0.1)] bg-white p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#e8f0d6] text-[#131512]">
                    <FilledIcon name="hub" size={18} />
                  </span>
                  <h2 className="text-[16px] font-extrabold text-[#131512]">
                    Trending on Knots
                  </h2>
                </div>
                <Link
                  href="/knots"
                  className="text-xs font-extrabold text-[#131512] no-underline hover:underline"
                >
                  See all →
                </Link>
              </div>
              <div className="space-y-2.5">
                {pulse.knots.map((k) => (
                  <Link
                    key={k.id}
                    href={`/knots/${k.id}/${k.slug}`}
                    className="block rounded-2xl border border-[rgba(19,21,18,0.08)] bg-[#f7f9f2] p-3.5 no-underline hover:border-[#131512]/25 transition"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#131512] border border-[rgba(19,21,18,0.08)]">
                        {k.category}
                      </span>
                      <span className="text-[11px] font-semibold text-[#555d4e]">
                        {k.campusDisplay}
                      </span>
                    </div>
                    <p className="text-[13.5px] font-extrabold text-[#131512] leading-snug">
                      {k.title}
                    </p>
                    <div className="mt-1.5 flex items-center gap-3 text-[11px] font-bold text-[#555d4e]">
                      <span>★ {k.upvoteCount} stars</span>
                      <span>💬 {k.commentCount} replies</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Conversion Banner */}
        <section className="mx-3 sm:mx-0 rounded-[22px] border border-[rgba(19,21,18,0.12)] bg-[#e8f0d6] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#131512]">
              Ready to meet students at {displayName}?
            </h2>
            <p className="mt-1 text-xs sm:text-sm font-medium text-[#2b2e29]">
              Unlock quiz matching, 1-on-1 chats, Voice Lounge, and posting on Confessions &amp; Knots.
            </p>
          </div>
          <GoogleSignInButton
            label="Sign in with Google"
            variant="dark"
            className="px-6 py-3 text-xs sm:text-sm shrink-0"
          />
        </section>

        {/* Campus Switcher */}
        <section className="border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3.5 py-5 sm:p-6">
          <h2 className="mb-3 text-lg font-extrabold text-[#131512]">
            {org ? `${org} Campuses` : `More ${campus?.org} Campuses`}
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
            {orgCampuses.map((c) => {
              const s = getCampusSeoSlug(c);
              return (
                <Link
                  key={c.code}
                  href={s ? `/campus/${s}` : "/campuses"}
                  className={`flex items-center justify-between rounded-xl px-4 py-3 text-xs font-bold no-underline transition ${
                    campus?.code === c.code
                      ? "bg-[#c5eb52] text-[#131512]"
                      : "bg-[#f7f9f2] text-[#131512] hover:bg-[#e8f0d6]"
                  }`}
                >
                  <span>{c.name}</span>
                  <FilledIcon name="chevron_right" size={16} />
                </Link>
              );
            })}
          </div>
        </section>

        {/* Compact FAQ */}
        <section className="border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3.5 py-5 sm:p-6">
          <h2 className="mb-3.5 font-heading text-lg font-extrabold text-[#131512]">
            Quick Answers
          </h2>
          <div className="space-y-2.5">
            {faqs.slice(0, 5).map((f) => (
              <details
                key={f.question}
                className="group rounded-2xl border border-[rgba(19,21,18,0.09)] bg-[#f7f9f2] p-3.5"
              >
                <summary className="flex items-center justify-between gap-2 cursor-pointer text-xs sm:text-[13px] font-extrabold text-[#131512] list-none">
                  <span>{f.question}</span>
                  <FilledIcon
                    name="expand_circle_down"
                    size={18}
                    className="text-[#131512] shrink-0 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-2 text-xs leading-relaxed text-[#555d4e]">{f.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <AppFooter />
      </div>
    </AppShell>
  );
}
