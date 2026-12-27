"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FilledIcon } from "@/components/ui/FilledIcon";

const LINKS = [
  { href: "/master/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/master/confessions", label: "Confessions", icon: "theater_comedy" },
  { href: "/master/automated-confessions", label: "Auto Bot", icon: "smart_toy" },
  { href: "/master/qotd", label: "Daily QOTD", icon: "quiz" },
  { href: "/master/analytics", label: "Analytics", icon: "analytics" },
  { href: "/master/allusers", label: "Users", icon: "group" },
  { href: "/master/verification", label: "Face Verify", icon: "verified_user" },
  { href: "/master/events", label: "Events", icon: "celebration" },
  { href: "/master/spotlights", label: "Spotlights", icon: "star" },
  { href: "/master/ads", label: "Ads", icon: "campaign" },
  { href: "/master/feedback", label: "Feedback", icon: "support_agent" },
  { href: "/master/giveaway/control", label: "Giveaway", icon: "redeem" },
  { href: "/master/staffs", label: "Staff", icon: "admin_panel_settings" },
];

export function MasterNav() {
  const pathname = usePathname();
  return (
    <nav className="mb-3 sm:mb-4 flex flex-wrap gap-1.5 border-y border-x-0 sm:border border-[rgba(19,21,18,0.1)] sm:rounded-2xl bg-[#eff4e4] px-2.5 py-1.5 sm:p-1.5">
      {LINKS.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition no-underline ${
              active
                ? "bg-[#c5eb52] text-[#131512]"
                : "text-[#555d4e] hover:bg-white hover:text-[#131512]"
            }`}
          >
            <FilledIcon name={item.icon} size={16} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
