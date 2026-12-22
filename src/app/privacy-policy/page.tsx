import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { AppFooter } from "@/components/ui/AppFooter";

export default function PrivacyPolicyPage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[840px] pb-16 pt-1 sm:pt-6">
        <article className="space-y-4 border-y border-x-0 sm:border sm:rounded-[24px] border-[rgba(19,21,18,0.11)] bg-white px-3.5 py-5 sm:p-10">
          <h1 className="font-heading text-3xl font-extrabold text-[#131512]">
            Privacy Policy
          </h1>
          <p className="text-xs font-bold text-[#555d4e]">Last updated: 2026</p>
          <p className="text-sm leading-relaxed text-[#555d4e]">
            KnotSpot respects student privacy. We collect only the profile details, campus
            verification metadata, quiz preferences, and media you voluntarily provide to power
            matching, messaging, and campus community tools.
          </p>
          <h2 className="font-heading text-lg font-extrabold text-[#131512]">
            Face Verification &amp; Safety
          </h2>
          <p className="text-sm leading-relaxed text-[#555d4e]">
            Face liveness checks run directly in your browser using on-device vision models. Only
            your verification status and chosen profile photos are stored securely on our media CDN.
          </p>
          <h2 className="font-heading text-lg font-extrabold text-[#131512]">
            Data Deletion &amp; Control
          </h2>
          <p className="text-sm leading-relaxed text-[#555d4e]">
            You can pause Match Discovery at any time from Edit Profile or permanently delete your
            account and associated records from Settings.
          </p>
        </article>
        <AppFooter />
      </div>
    </AppShell>
  );
}
