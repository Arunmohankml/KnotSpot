"use client";

import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { MobilePageHeader } from "@/components/layout/MobilePageHeader";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";

const FEATURE_TILES = [
  {
    href: "/knots",
    title: "Campus Knots",
    desc: "Questions, advice & hostel notes",
    icon: "hub",
  },
  {
    href: "/confessions",
    title: "Confessions",
    desc: "Anonymous crushes & campus tea",
    icon: "theater_comedy",
  },
  {
    href: "/events",
    title: "Campus Events",
    desc: "Fests, hackathons & workshops",
    icon: "celebration",
  },
  {
    href: "/roomfinder",
    title: "RoomFinder",
    desc: "Flats, PGs & roommate requests",
    icon: "apartment",
  },
  {
    href: "/spotlights",
    title: "Spotlights",
    desc: "Student creators & artists",
    icon: "auto_awesome",
  },
  {
    href: "/giveaway",
    title: "Giveaway",
    desc: "Live campus prize drops",
    icon: "redeem",
  },
  {
    href: "/announcements",
    title: "Announcements",
    desc: "Latest updates from KnotSpot",
    icon: "campaign",
  },
  {
    href: "/feedback",
    title: "Help & Feedback",
    desc: "Report bugs, suggest features & tickets",
    icon: "support_agent",
  },
];

export default function MoreMenuPage() {
  const { user, authenticated } = useApp();

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1040px] pb-16 pt-0 sm:pt-1">
        <MobilePageHeader
          title="Explore"
          rightSlot={
            authenticated ? (
              <Link
                href="/settings"
                aria-label="Account Settings"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#f7f9f2] border border-[rgba(19,21,18,0.1)] px-3 text-xs font-extrabold text-[#131512] no-underline"
              >
                <FilledIcon name="settings" size={17} />
                Settings
              </Link>
            ) : null
          }
        />

        <div className="hidden lg:flex mb-4 items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#131512] sm:text-3xl">
              Explore KnotSpot
            </h1>
            <p className="text-xs font-medium text-[#555d4e]">
              Every campus space, utility &amp; account shortcut in one place.
            </p>
          </div>
          {authenticated && (
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[rgba(19,21,18,0.14)] bg-white px-4 py-2 text-xs font-extrabold text-[#131512] no-underline hover:bg-[#eff4e4]"
            >
              <FilledIcon name="settings" size={18} />
              Settings
            </Link>
          )}
        </div>

        {/* Feature Grid (Edge-to-edge divider list on mobile, clean grid on sm+) */}
        <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border sm:rounded-[20px] border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:grid sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4">
          {FEATURE_TILES.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex items-center gap-3.5 bg-white px-4 py-3.5 sm:block sm:rounded-[20px] sm:border sm:border-[rgba(19,21,18,0.1)] sm:p-4 transition hover:border-[#131512]/35 no-underline"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8f0d6] text-[#131512] sm:mb-3 sm:h-11 sm:w-11 sm:rounded-2xl">
                <FilledIcon name={item.icon} size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-heading text-sm font-extrabold text-[#131512] group-hover:text-[#131512]">
                  {item.title}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[#555d4e] truncate sm:whitespace-normal">
                  {item.desc}
                </p>
              </div>
              <FilledIcon name="chevron_right" size={18} className="text-[#7a8272] sm:hidden shrink-0" />
            </Link>
          ))}
        </div>

        {/* Admin Shortcut */}
        {user?.is_moderator && (
          <div className="mt-4">
            <h2 className="mb-2 px-3 sm:px-0 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#131512]">
              <FilledIcon name="admin_panel_settings" size={16} />
              Staff &amp; Admin Tools
            </h2>
            <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border sm:rounded-[20px] border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:grid sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-4">
              {[
                {
                  href: "/master/dashboard",
                  title: "Master Dashboard",
                  desc: "Platform overview & controls",
                  icon: "dashboard",
                },
                {
                  href: "/master/analytics",
                  title: "Analytics",
                  desc: "Traffic, growth & engagement",
                  icon: "analytics",
                },
                {
                  href: "/master/allusers",
                  title: "Users Directory",
                  desc: "Inspect & manage accounts",
                  icon: "group",
                },
                {
                  href: "/master/feedback",
                  title: "Support Inbox",
                  desc: "Review tickets & bug reports",
                  icon: "inbox",
                },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-center gap-3.5 bg-white px-4 py-3.5 sm:block sm:rounded-[20px] sm:border sm:border-[rgba(19,21,18,0.1)] sm:p-4 transition hover:border-[#131512]/35 no-underline"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#131512] text-[#c5eb52] sm:mb-3 sm:h-11 sm:w-11 sm:rounded-2xl">
                    <FilledIcon name={item.icon} size={21} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-heading text-sm font-extrabold text-[#131512] group-hover:text-[#131512]">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[#555d4e] truncate sm:whitespace-normal">
                      {item.desc}
                    </p>
                  </div>
                  <FilledIcon name="chevron_right" size={18} className="text-[#7a8272] sm:hidden shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Legal & Info Row */}
        <div className="mt-4">
          <h2 className="mb-2 px-3 sm:px-0 text-[11px] font-extrabold uppercase tracking-wider text-[#555d4e]">
            About &amp; Legal
          </h2>
          <div className="divide-y divide-[rgba(19,21,18,0.08)] border-y border-x-0 sm:border sm:rounded-[20px] border-[rgba(19,21,18,0.1)] bg-white sm:bg-transparent sm:border-0 sm:divide-y-0 sm:grid sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-5">
            {[
              { href: "/about", title: "About Us", desc: "Our story & mission", icon: "info" },
              { href: "/campuses", title: "Campuses", desc: "Supported colleges", icon: "school" },
              { href: "/community-guidelines", title: "Guidelines", desc: "Community rules", icon: "gavel" },
              { href: "/privacy-policy", title: "Privacy Policy", desc: "How we protect data", icon: "lock" },
              { href: "/terms-and-conditions", title: "Terms", desc: "Terms of service", icon: "description" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center gap-3.5 bg-white px-4 py-3.5 sm:block sm:rounded-[20px] sm:border sm:border-[rgba(19,21,18,0.1)] sm:p-4 transition hover:border-[#131512]/35 no-underline"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8f0d6] text-[#131512] sm:mb-3 sm:h-11 sm:w-11 sm:rounded-2xl">
                  <FilledIcon name={item.icon} size={21} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-heading text-sm font-extrabold text-[#131512] group-hover:text-[#131512]">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[#555d4e] truncate sm:whitespace-normal">
                    {item.desc}
                  </p>
                </div>
                <FilledIcon name="chevron_right" size={18} className="text-[#7a8272] sm:hidden shrink-0" />
              </Link>
            ))}
          </div>
        </div>

        <AppFooter />
      </div>
    </AppShell>
  );
}
