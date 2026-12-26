import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";

export default function ContactPage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[780px] pb-16 pt-0 sm:pt-2">
        <div className="border-y border-x-0 sm:border border-[rgba(19,21,18,0.11)] sm:rounded-[24px] bg-white px-3.5 py-5 sm:p-10">
          <h1 className="font-heading text-3xl font-extrabold text-[#131512]">
            Contact &amp; Support
          </h1>
          <p className="mt-2 text-sm font-medium text-[#555d4e]">
            Need help with your account, campus verification, event listing, or safety reports?
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.08)] p-5">
              <FilledIcon name="support_agent" size={26} className="text-[#131512]" />
              <h2 className="mt-2 font-heading text-base font-extrabold text-[#131512]">In-App Support Ticket</h2>
              <p className="mt-1 text-xs text-[#555d4e]">
                Fastest response — get direct replies from our moderation &amp; engineering team.
              </p>
              <Link
                href="/feedback"
                className="ks-btn-primary mt-3 inline-flex items-center gap-1 px-4 py-2 text-xs font-extrabold no-underline"
              >
                Open Ticket
              </Link>
            </div>

            <div className="rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.08)] p-5">
              <FilledIcon name="mail" size={26} className="text-[#131512]" />
              <h2 className="mt-2 font-heading text-base font-extrabold text-[#131512]">Direct Email &amp; IG</h2>
              <p className="mt-1 text-xs text-[#555d4e]">
                Reach us via Instagram <span className="font-bold text-[#131512]">@knotspott</span>{" "}
                or <span className="font-bold text-[#131512]">support@knotspot.in</span>.
              </p>
            </div>
          </div>
        </div>
        <AppFooter />
      </div>
    </AppShell>
  );
}
