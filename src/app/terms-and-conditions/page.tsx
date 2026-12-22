import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { AppFooter } from "@/components/ui/AppFooter";

export default function TermsPage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[840px] pb-16 pt-1 sm:pt-6">
        <article className="space-y-4 border-y border-x-0 sm:border sm:rounded-[24px] border-[rgba(19,21,18,0.11)] bg-white px-3.5 py-5 sm:p-10">
          <h1 className="font-heading text-3xl font-extrabold text-[#131512]">
            Terms &amp; Conditions
          </h1>
          <p className="text-xs font-bold text-[#555d4e]">Last updated: 2026</p>
          <p className="text-sm leading-relaxed text-[#555d4e]">
            By accessing or creating an account on KnotSpot, you agree to be at least 18 years old,
            represent yourself accurately as a college student, and follow our Community Guidelines.
          </p>
          <h2 className="font-heading text-lg font-extrabold text-[#131512]">
            Acceptable Use
          </h2>
          <p className="text-sm leading-relaxed text-[#555d4e]">
            Harassment, impersonation, doxxing, non-consensual sharing of private conversations,
            or automated scraping/spamming is strictly prohibited and may result in permanent account
            and device-level bans.
          </p>
        </article>
        <AppFooter />
      </div>
    </AppShell>
  );
}
