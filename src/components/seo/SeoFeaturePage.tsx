import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import {
  INTERNAL_LINKS,
  getFaqForPage,
  type FeaturePageConfig,
} from "@/lib/seo-config";
import {
  CAMPUS_SEO_SLUGS,
  ORG_SEO_SLUGS,
  getOrgGroups,
} from "@/lib/campus-config";
import type { PublicLandingPulse } from "@/lib/public-landing";

const ORG_BANNERS: Record<string, string> = {
  SRM: "/campuses/srm.jpg",
  VIT: "/campuses/vit.jpg",
  Amrita: "/campuses/amrita.jpg",
};

const ORG_TAGLINES: Record<string, string> = {
  SRM: "KTR, Ramapuram, Vadapalani, AP & more",
  VIT: "Vellore, Chennai, Bhopal, Bangalore & AP",
  Amrita: "Coimbatore, Kochi, Amritapuri, Bengaluru & more",
};

export function SeoFeaturePage({
  config,
  showCampusDirectory = false,
  pulse,
  orgCounts,
}: {
  config: FeaturePageConfig;
  showCampusDirectory?: boolean;
  pulse?: PublicLandingPulse;
  orgCounts?: Record<"SRM" | "VIT" | "Amrita", number>;
}) {
  const faqs = getFaqForPage(config.page_key);
  const links = INTERNAL_LINKS[config.page_key] || [];
  const orgEntries = showCampusDirectory ? Object.entries(getOrgGroups()) : [];

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1060px] pb-16 pt-0 sm:pt-2 space-y-5">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 px-3 pt-2 sm:px-0 sm:pt-0">
          <Link
            href="/"
            className="inline-flex items-center gap-2 no-underline"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/static/logo.png"
              alt="KnotSpot"
              className="h-8 w-8 rounded-lg object-contain"
            />
            <span className="font-heading text-base font-extrabold text-[#131512]">
              KnotSpot
            </span>
          </Link>
          {pulse && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f0d6] px-3 py-1.5 text-xs font-extrabold text-[#131512]">
              <span className="h-2 w-2 rounded-full bg-[#466109]" />
              {pulse.totalStudents.toLocaleString()}+ students
            </span>
          )}
        </div>

        {/* High-Contrast Hero */}
        <section className="relative overflow-hidden sm:rounded-[26px] bg-gradient-to-br from-[#122616] via-[#18331c] to-[#0f1f12] border-y sm:border border-[#2a4d2f]/40 px-4 py-7 text-white sm:p-10">
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#c5eb52]/15 blur-2xl" />
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#c5eb52]">
              <FilledIcon name="school" size={14} />
              India&apos;s Student Campus Hub
            </span>
            <h1 className="mt-3 text-[28px] sm:text-[40px] font-extrabold tracking-tight text-white leading-[1.12] max-w-2xl">
              {config.h1}
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm sm:text-[15.5px] font-medium leading-relaxed text-[#d9e7c8]">
              {config.subtitle}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <GoogleSignInButton
                label="Join Free with Google"
                variant="lime"
                className="px-6 py-3.5 text-xs sm:text-sm shadow-md"
              />
              <Link
                href="/confessions"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-5 py-3.5 text-xs sm:text-sm font-extrabold text-white no-underline hover:bg-white/20 transition"
              >
                <FilledIcon name="theater_comedy" size={16} />
                Read Confessions
              </Link>
              <Link
                href={config.secondaryCta.href}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-3.5 text-xs sm:text-sm font-bold text-[#d9e7c8] no-underline hover:text-white transition"
              >
                {config.secondaryCta.label} →
              </Link>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-semibold text-[#b9d49c]">
              <span className="inline-flex items-center gap-1.5">
                <FilledIcon name="check_circle" size={15} className="text-[#c5eb52]" />
                100% Free
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FilledIcon name="check_circle" size={15} className="text-[#c5eb52]" />
                Personal Gmail works
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FilledIcon name="check_circle" size={15} className="text-[#c5eb52]" />
                Moderated &amp; Verified
              </span>
            </div>
          </div>
        </section>

        {/* Supported Campuses Directory (Right below Hero for instant navigation!) */}
        {showCampusDirectory && (
          <section className="px-3 sm:px-0">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#131512]">
                  Pick Your Campus Hub
                </h2>
                <p className="text-xs sm:text-sm font-medium text-[#555d4e]">
                  Tap your campus to see matching, confessions, roommates &amp; Knots threads.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {orgEntries.map(([orgCode, campuses]) => {
                const orgSlug = Object.entries(ORG_SEO_SLUGS).find(
                  ([, val]) => val === orgCode
                )?.[0];
                const banner = ORG_BANNERS[orgCode] || "/campuses/srm.jpg";
                const orgCount =
                  orgCounts?.[orgCode as "SRM" | "VIT" | "Amrita"] ?? 0;

                return (
                  <div
                    key={orgCode}
                    className="overflow-hidden rounded-[22px] border border-[rgba(19,21,18,0.11)] bg-white flex flex-col"
                  >
                    <Link
                      href={orgSlug ? `/campus/${orgSlug}` : "/campuses"}
                      className="relative block h-32 overflow-hidden no-underline group"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={banner}
                        alt={orgCode}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0f1f12]/90 via-[#122616]/45 to-transparent" />
                      <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 text-lg font-extrabold text-white leading-tight">
                            <span>{orgCode}</span>
                            <FilledIcon name="arrow_forward" size={16} className="text-[#c5eb52]" />
                          </div>
                          <p className="text-[11px] font-medium text-[#d9e7c8] line-clamp-1">
                            {ORG_TAGLINES[orgCode] || `${campuses.length} campuses`}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#c5eb52] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#131512]">
                          {orgCount > 0 ? `${orgCount} joined` : `${campuses.length} hubs`}
                        </span>
                      </div>
                    </Link>

                    <div className="p-3.5 flex-1">
                      <ul className="space-y-1.5">
                        {campuses.map((c) => {
                          const slug = Object.entries(CAMPUS_SEO_SLUGS).find(
                            ([code]) => code === c.code
                          )?.[1];
                          return (
                            <li key={c.code}>
                              <Link
                                href={slug ? `/campus/${slug}` : "/campuses"}
                                className="flex items-center justify-between rounded-xl bg-[#f7f9f2] px-3 py-2.5 text-xs font-bold text-[#131512] hover:bg-[#e8f0d6] hover:text-[#466109] no-underline transition"
                              >
                                <span className="truncate pr-2">{c.name}</span>
                                <FilledIcon name="chevron_right" size={15} className="shrink-0 text-[#466109]" />
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Live Pulse if provided */}
        {pulse && (pulse.confessions.length > 0 || pulse.knots.length > 0) && (
          <section className="px-3 sm:px-0 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-[22px] border border-[rgba(19,21,18,0.1)] bg-white p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-extrabold text-[#131512] flex items-center gap-2">
                  <FilledIcon name="theater_comedy" size={19} className="text-[#466109]" />
                  Live Campus Confessions
                </h2>
                <Link href="/confessions" className="text-xs font-extrabold text-[#466109] no-underline hover:underline">
                  Open Feed →
                </Link>
              </div>
              <div className="space-y-2.5">
                {pulse.confessions.slice(0, 2).map((c) => (
                  <Link
                    key={c.id}
                    href={`/confessions/${c.id}`}
                    className="block rounded-2xl border border-[rgba(19,21,18,0.08)] bg-[#f7f9f2] p-3.5 no-underline hover:border-[#131512]/25 transition"
                  >
                    <p className="text-[13px] font-medium text-[#131512] leading-relaxed">
                      &ldquo;{c.content}&rdquo;
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-[#555d4e]">
                      <span>{c.campusDisplay}</span>
                      <span>❤️ {c.likesCount}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-[22px] border border-[rgba(19,21,18,0.1)] bg-white p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-extrabold text-[#131512] flex items-center gap-2">
                  <FilledIcon name="hub" size={19} className="text-[#466109]" />
                  Latest Knots Discussions
                </h2>
                <Link href="/knots" className="text-xs font-extrabold text-[#466109] no-underline hover:underline">
                  Open Knots →
                </Link>
              </div>
              <div className="space-y-2.5">
                {pulse.knots.slice(0, 2).map((k) => (
                  <Link
                    key={k.id}
                    href={`/knots/${k.id}/${k.slug}`}
                    className="block rounded-2xl border border-[rgba(19,21,18,0.08)] bg-[#f7f9f2] p-3.5 no-underline hover:border-[#131512]/25 transition"
                  >
                    <p className="text-[13.5px] font-extrabold text-[#131512] leading-snug">
                      {k.title}
                    </p>
                    <div className="mt-1.5 flex items-center gap-3 text-[11px] font-bold text-[#555d4e]">
                      <span>{k.campusDisplay}</span>
                      <span>★ {k.upvoteCount}</span>
                      <span>💬 {k.commentCount}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Scannable Sections */}
        <div className="px-3 sm:px-0 grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3">
          {config.sections.map((sec) => (
            <section
              key={sec.heading}
              className="rounded-[22px] border border-[rgba(19,21,18,0.1)] bg-white p-4 sm:p-5"
            >
              <h2 className="text-base sm:text-lg font-extrabold text-[#131512]">
                {sec.heading}
              </h2>
              <div className="mt-2 space-y-2 text-xs sm:text-[13px] leading-relaxed text-[#555d4e]">
                {sec.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* Conversion Strip */}
        <section className="mx-3 sm:mx-0 rounded-[22px] border border-[rgba(19,21,18,0.12)] bg-[#e8f0d6] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#131512]">
              Create your campus profile in 30 seconds
            </h2>
            <p className="mt-1 text-xs sm:text-sm font-medium text-[#2b2e29]">
              Match with verified peers, join Voice Lounge, post confessions &amp; find roommates.
            </p>
          </div>
          <GoogleSignInButton
            label="Sign in with Google"
            variant="dark"
            className="px-6 py-3 text-xs sm:text-sm shrink-0"
          />
        </section>

        {/* Internal Links */}
        {links.length > 0 && (
          <section className="px-3 sm:px-0">
            <h2 className="mb-3 font-heading text-lg font-extrabold text-[#131512]">
              Explore KnotSpot Features
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {links.map((lk) => (
                <Link
                  key={lk.href}
                  href={lk.href}
                  className="rounded-2xl border border-[rgba(19,21,18,0.11)] bg-white p-4 transition hover:border-[#131512]/35 no-underline"
                >
                  <p className="font-heading text-sm font-extrabold text-[#131512]">
                    {lk.title}
                  </p>
                  <p className="mt-1 text-xs text-[#555d4e]">{lk.desc}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* FAQ */}
        <section className="border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3.5 py-5 sm:p-6">
          <h2 className="mb-4 font-heading text-lg font-extrabold text-[#131512]">
            Frequently Asked Questions
          </h2>
          <div className="space-y-2.5">
            {faqs.slice(0, 6).map((faq) => (
              <details
                key={faq.question}
                className="group rounded-2xl border border-[rgba(19,21,18,0.09)] bg-[#f7f9f2] p-3.5"
              >
                <summary className="flex items-center justify-between gap-2 cursor-pointer font-heading text-xs sm:text-sm font-extrabold text-[#131512] list-none">
                  <span>{faq.question}</span>
                  <FilledIcon
                    name="expand_circle_down"
                    size={18}
                    className="text-[#466109] shrink-0 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-2 text-xs leading-relaxed text-[#555d4e]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <AppFooter />
      </div>
    </AppShell>
  );
}
