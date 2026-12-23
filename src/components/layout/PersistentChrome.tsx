"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { FilledIcon } from "@/components/ui/FilledIcon";

const HIDE_NAV_EXACT = new Set([
  "/login",
  "/complete-profile",
  "/complete_profile",
  "/verify",
  "/connections",
  "/check-match",
  "/check_match",
  "/events",
  "/spotlights",
  "/about",
  "/contact",
  "/privacy-policy",
  "/terms-and-conditions",
  "/community-guidelines",
  "/campuses",
  "/student-matching",
  "/college-roommate-finder",
  "/knots-campus-discussions",
  "/anonymous-campus-confessions",
  "/campus-events",
  "/founder",
]);

export function shouldHideNav(pathname: string): boolean {
  if (HIDE_NAV_EXACT.has(pathname)) return true;
  if (pathname.startsWith("/campus/")) return true;
  if (/^\/confessions\/\d+/.test(pathname)) return true;
  if (/^\/events\/[^/]+/.test(pathname)) return true;
  if (/^\/feedback\/ticket\/\d+/.test(pathname)) return true;
  if (/^\/master\/(ads|events|staff|feedback\/ticket|user\/\d+\/chats)/.test(pathname)) {
    return true;
  }
  return false;
}

export function shouldHideMobileNav(pathname: string): boolean {
  return /^\/chat\/\d+/.test(pathname) || /^\/community\/[^/]+/.test(pathname);
}

export function PersistentChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, authenticated, unreadCount, canInstallPwa, triggerPwaInstall } = useApp();

  const hideNav = !authenticated || shouldHideNav(pathname);
  const hideMobileNav = hideNav || shouldHideMobileNav(pathname);

  const pcItems = [
    { label: "Home", icon: "home", href: "/", active: pathname === "/" || pathname === "/home" },
    {
      label: "Match",
      icon: "handshake",
      href: "/match",
      active: pathname.startsWith("/match") || pathname.startsWith("/check"),
    },
    {
      label: "Roomie",
      icon: "bed",
      href: "/roomfinder",
      active: pathname.startsWith("/roomfinder") || pathname.startsWith("/roomrequest"),
    },
    {
      label: "Chats",
      icon: "chat_bubble",
      href: "/chats",
      active: pathname.startsWith("/chats") || pathname.startsWith("/chat/"),
      badge: unreadCount > 0,
    },
    {
      label: "Confessions",
      icon: "record_voice_over",
      href: "/confessions",
      active: pathname.startsWith("/confessions"),
    },
    { label: "Knots", icon: "hub", href: "/knots", active: pathname.startsWith("/knots") },
    {
      label: "Communities",
      icon: "groups",
      href: "/community",
      active: pathname.startsWith("/community"),
    },
    { label: "Events", icon: "event", href: "/events", active: pathname.startsWith("/events") },
  ];

  const mobileItems = [
    { label: "Home", icon: "home", href: "/", active: pathname === "/" || pathname === "/home" },
    {
      label: "Chat",
      icon: "chat_bubble",
      href: pathname.startsWith("/match")
        ? "/chats?from=match"
        : pathname === "/"
        ? "/chats?from=home"
        : "/chats",
      active: pathname.startsWith("/chats") || pathname.startsWith("/chat/"),
      badge: unreadCount > 0,
    },
    {
      label: "Confess",
      icon: "record_voice_over",
      href: "/confessions",
      active: pathname.startsWith("/confessions"),
    },
    { label: "Knots", icon: "hub", href: "/knots", active: pathname.startsWith("/knots") },
    {
      label: "Profile",
      icon: "person",
      href: "/edit-profile",
      active: pathname === "/profile" || pathname.startsWith("/edit-profile"),
      isProfile: true,
    },
    {
      label: "More",
      icon: "apps",
      href: "/more",
      active: pathname.startsWith("/more") || pathname.startsWith("/settings"),
    },
  ];

  const profilePic = user?.profile?.profile_pic_thumb || user?.profile?.profile_pic_url;
  const profileName = user?.profile?.name || "Profile";
  const shortProfileName =
    profileName.length > 18 ? `${profileName.slice(0, 17)}…` : profileName;

  return (
    <div className={hideNav ? "no-sidebar-layout" : "has-pc-sidebar-layout"}>
      {!hideNav && (
        <aside className="pc-sidebar" aria-label="Desktop Navigation">
          <Link
            href="/"
            className="flex items-center gap-3 px-3 pt-1 pb-4 mb-3 border-b border-[rgba(19,21,18,0.08)] no-underline"
          >
            <img
              src="/static/favicon.png"
              alt="KnotSpot"
              className="w-9 h-9 rounded-[10px] object-cover border border-[rgba(19,21,18,0.12)] shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-[19px] font-extrabold tracking-[-0.04em] text-[#131512] leading-tight">
                KnotSpot
              </span>
              <span className="text-[10px] font-bold tracking-[0.06em] uppercase text-[#466109] mt-0.5">
                Campus Network
              </span>
            </div>
          </Link>

          <div className="flex flex-col gap-1 flex-1">
            {pcItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-[14px] no-underline transition-all duration-150 relative ${
                  item.active
                    ? "bg-[#c5eb52] text-[#131512] font-extrabold"
                    : "text-[#555d4e] font-semibold hover:bg-[#eff4e4] hover:text-[#131512]"
                }`}
              >
                <FilledIcon name={item.icon} size={21} className="shrink-0" />
                <span>{item.label}</span>
                {item.badge && (
                  <span
                    className={`ml-auto w-2.5 h-2.5 rounded-full ${
                      item.active ? "bg-[#131512]" : "bg-[#d9383a]"
                    }`}
                  />
                )}
              </Link>
            ))}
          </div>

          <div className="flex flex-col gap-1 pt-3 mt-3 border-t border-[rgba(19,21,18,0.08)]">
            <Link
              href="/edit-profile"
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-[14px] no-underline transition-all duration-150 ${
                pathname === "/edit-profile" || pathname === "/profile"
                  ? "bg-[#c5eb52] text-[#131512] font-extrabold"
                  : "text-[#555d4e] font-semibold hover:bg-[#eff4e4] hover:text-[#131512]"
              }`}
            >
              {profilePic ? (
                <img
                  src={profilePic}
                  alt="Profile"
                  className={`w-6 h-6 rounded-full object-cover shrink-0 ${
                    pathname === "/edit-profile"
                      ? "ring-2 ring-[#131512]"
                      : "ring-1 ring-[rgba(19,21,18,0.16)]"
                  }`}
                />
              ) : (
                <FilledIcon name="person" size={21} className="shrink-0" />
              )}
              <span className="truncate">{shortProfileName}</span>
            </Link>

            <Link
              href="/more"
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-[14px] no-underline transition-all duration-150 ${
                pathname.startsWith("/more") || pathname.startsWith("/settings")
                  ? "bg-[#c5eb52] text-[#131512] font-extrabold"
                  : "text-[#555d4e] font-semibold hover:bg-[#eff4e4] hover:text-[#131512]"
              }`}
            >
              <FilledIcon name="apps" size={21} className="shrink-0" />
              <span>More &amp; Settings</span>
            </Link>

            {canInstallPwa && (
              <button
                type="button"
                onClick={triggerPwaInstall}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-[14px] font-bold text-[#466109] hover:bg-[#eff4e4] transition-all cursor-pointer text-left"
              >
                <FilledIcon name="download" size={21} className="shrink-0" />
                <span>Install App</span>
              </button>
            )}
          </div>
        </aside>
      )}

      {children}

      {!hideMobileNav && (
        <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
          <div className="flex justify-around items-center w-full gap-[2px]">
            {mobileItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={`flex flex-col items-center justify-center flex-1 no-underline rounded-full transition-all duration-150 active:scale-[0.94] ${
                  canInstallPwa ? "gap-0.5 text-[10px] py-1 px-0.5" : "gap-1 text-[11px] py-1 px-0.5"
                } font-bold tracking-[0.01em] ${
                  item.active ? "text-[#131512]" : "text-[#555d4e]"
                }`}
              >
                <div
                  className={`relative rounded-full flex items-center justify-center transition-colors duration-150 ${
                    canInstallPwa ? "w-[44px] h-[28px]" : "w-[48px] h-[28px]"
                  } ${item.active ? "bg-[#c5eb52] text-[#131512]" : "bg-transparent"}`}
                >
                  {item.isProfile && profilePic ? (
                    <img
                      src={profilePic}
                      alt="Profile"
                      className={`rounded-full object-cover ${
                        canInstallPwa ? "w-5 h-5" : "w-[22px] h-[22px]"
                      } ${item.active ? "ring-2 ring-[#131512]" : ""}`}
                    />
                  ) : (
                    <FilledIcon name={item.icon} size={canInstallPwa ? 18 : 20} />
                  )}
                  {item.badge && (
                    <span className="absolute top-0 right-2 w-2.5 h-2.5 rounded-full bg-[#d9383a] border-2 border-white" />
                  )}
                </div>
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            ))}

            {canInstallPwa && (
              <button
                type="button"
                onClick={triggerPwaInstall}
                className="flex flex-col items-center justify-center flex-1 gap-0.5 text-[10px] font-bold tracking-[0.01em] py-1 px-0.5 text-[#466109] cursor-pointer active:scale-[0.94]"
              >
                <div className="w-[44px] h-[28px] rounded-full flex items-center justify-center text-[#466109]">
                  <FilledIcon name="download" size={18} />
                </div>
                <span className="whitespace-nowrap">Install</span>
              </button>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
