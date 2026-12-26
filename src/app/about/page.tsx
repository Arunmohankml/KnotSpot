import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";

export default function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[920px] pb-16 pt-0 sm:pt-2">
        <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-3.5 py-5 sm:p-10">
          <h1 className="font-heading text-3xl font-extrabold text-[#131512]">
            Where Campus Connections Begin
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#555d4e]">
            KnotSpot is India&apos;s verified college social discovery network — built for SRM, VIT,
            Amrita, and multi-campus university communities to find compatible friends, study
            partners, roommates, campus clubs, and anonymous discussions in one trusted space.
          </p>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                icon: "verified_user",
                title: "Face-Verified Students",
                desc: "Every discoverable profile passes automated AI liveness & safety checks.",
              },
              {
                icon: "psychology",
                title: "Quiz-Powered Matching",
                desc: "Go beyond bios with 50/30/20 weighted compatibility across campus quizzes & shared interests.",
              },
              {
                icon: "apartment",
                title: "Campus Utilities",
                desc: "From RoomFinder and Confessions to Knots threads, Events & Live Voice Lounge.",
              },
            ].map((f) => (
              <div key={f.title} className="rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.08)] p-4">
                <FilledIcon name={f.icon} size={24} className="text-[#131512]" />
                <h2 className="mt-2 font-heading text-sm font-extrabold text-[#131512]">
                  {f.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#555d4e]">{f.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/founder"
              className="ks-btn-primary px-5 py-2.5 text-xs font-extrabold no-underline"
            >
              Meet the Founder
            </Link>
            <Link
              href="/campuses"
              className="rounded-full border border-[rgba(19,21,18,0.14)] bg-[#f7f9f2] px-5 py-2.5 text-xs font-extrabold text-[#131512] no-underline"
            >
              Supported Campuses
            </Link>
          </div>
        </div>
        <AppFooter />
      </div>
    </AppShell>
  );
}
