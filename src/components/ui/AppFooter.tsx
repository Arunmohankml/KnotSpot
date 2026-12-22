"use client";

import Link from "next/link";
import { useApp } from "@/components/providers/AppProvider";

const FOOTER_LINKS = [
  { label: "Campuses", href: "/campuses" },
  { label: "Knots", href: "/knots" },
  { label: "Student Matching", href: "/student-matching" },
  { label: "Roommate Finder", href: "/college-roommate-finder" },
  { label: "Campus Confessions", href: "/anonymous-campus-confessions" },
  { label: "Campus Events", href: "/campus-events" },
  { label: "About", href: "/about" },
  { label: "Founder", href: "/founder" },
  { label: "Privacy", href: "/privacy-policy" },
  { label: "Terms", href: "/terms-and-conditions" },
  { label: "Contact", href: "/contact" },
];

export function AppFooter() {
  const { authenticated } = useApp();

  return (
    <footer
      className={`mt-10 pt-6 pb-8 border-t border-[rgba(19,21,18,0.1)] text-center ${
        authenticated ? "hidden lg:block" : ""
      }`}
    >
      <div className="flex items-center justify-center gap-2.5 mb-3">
        <img
          src="/favicon.ico"
          alt="KnotSpot"
          className="w-6 h-6 rounded-md object-cover"
        />
        <span className="font-extrabold text-[15px] tracking-tight text-[#131512]">
          KnotSpot
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 max-w-[680px] mx-auto px-4">
        {FOOTER_LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="text-[12px] font-semibold text-[#555d4e] hover:text-[#131512] transition-colors no-underline"
          >
            {l.label}
          </Link>
        ))}
      </div>
      <p className="mt-3 text-[11px] font-medium text-[#555d4e]">
        Student-built campus platform · Not affiliated with any university administration
      </p>
    </footer>
  );
}
