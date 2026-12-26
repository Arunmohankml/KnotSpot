import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";

const RULES = [
  {
    title: "Real Students Only",
    desc: "No catfishing, memes/screenshots as profile pictures, or fake campus identities.",
  },
  {
    title: "Consent & Respect",
    desc: "Respect boundaries in chats, Voice Lounge, and campus meetups. Unwanted harassment results in immediate bans.",
  },
  {
    title: "Zero Doxxing in Confessions & Knots",
    desc: "Never post full names, phone numbers, room numbers, or private photos without explicit consent.",
  },
  {
    title: "Keep RoomFinder Honest",
    desc: "Only post verified room vacancies, accurate rents, and genuine roommate requests.",
  },
];

export default function CommunityGuidelinesPage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[840px] pb-16 pt-0 sm:pt-2">
        <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-3.5 py-5 sm:p-10">
          <h1 className="font-heading text-3xl font-extrabold text-[#131512]">
            Community Guidelines
          </h1>
          <p className="mt-2 text-sm text-[#555d4e]">
            KnotSpot thrives when students feel safe, respected, and genuinely connected.
          </p>
          <div className="mt-6 space-y-3">
            {RULES.map((r) => (
              <div key={r.title} className="flex gap-3 rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.08)] p-4">
                <FilledIcon name="verified_user" size={22} className="shrink-0 text-[#131512]" />
                <div>
                  <h2 className="font-heading text-sm font-extrabold text-[#131512]">
                    {r.title}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-[#555d4e]">{r.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <AppFooter />
      </div>
    </AppShell>
  );
}
