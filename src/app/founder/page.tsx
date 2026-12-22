import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";
import { FOUNDER_PAGE } from "@/lib/seo-config";

export const metadata: Metadata = {
  title: FOUNDER_PAGE.title,
  description: FOUNDER_PAGE.meta_description,
};

export default function FounderPage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[820px] pb-16 pt-0 sm:pt-2">
        <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-3.5 py-5 sm:p-10">
          <h1 className="font-heading text-3xl font-extrabold text-[#131512]">
            {FOUNDER_PAGE.h1}
          </h1>
          <p className="mt-1 text-sm font-bold text-[#466109]">{FOUNDER_PAGE.subtitle}</p>
          <p className="mt-4 text-sm leading-relaxed text-[#555d4e]">
            Arun Mohan K is a Computer Science and Engineering student at SRM Institute of Science
            and Technology, Ramapuram Campus, originally from Malappuram, Kerala. He created
            KnotSpot to give college students across India a safe, modern, and distraction-free
            campus social hub for genuine friendships, housing discovery, anonymous confessions,
            and campus discussions.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={FOUNDER_PAGE.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="ks-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-extrabold no-underline"
            >
              <FilledIcon name="open_in_new" size={16} />
              Instagram ({FOUNDER_PAGE.instagram_handle})
            </a>
            <Link
              href="/about"
              className="rounded-full border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-5 py-2.5 text-xs font-extrabold text-[#131512] no-underline"
            >
              About KnotSpot
            </Link>
          </div>
        </div>
        <AppFooter />
      </div>
    </AppShell>
  );
}
