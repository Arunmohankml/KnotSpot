import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";
import {
  getCampusBySeoSlug,
  getCampusesByOrg,
  getOrgBySeoSlug,
  getCampusSeoSlug,
} from "@/lib/campus-config";
import { ORG_PAGE_CONTENT, getFaqForPage } from "@/lib/seo-config";

export default async function CampusSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const org = getOrgBySeoSlug(slug);
  const campus = org ? null : getCampusBySeoSlug(slug);

  if (!org && !campus) {
    notFound();
  }

  const orgContent = org ? ORG_PAGE_CONTENT[org] : null;
  const title = orgContent ? orgContent.h1 : `${campus!.name} — KnotSpot Campus Hub`;
  const subtitle = orgContent
    ? orgContent.subtitle
    : `Find verified students, roommate listings, anonymous confessions, Knots threads, and campus events at ${campus!.name}.`;
  const orgCampuses = org ? getCampusesByOrg(org) : getCampusesByOrg(campus!.org);
  const faqs = getFaqForPage("campuses");

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1040px] pb-16 pt-0 sm:pt-2">
        <section className="sm:rounded-[24px] bg-[#e8f0d6] border-y border-x-0 sm:border border-[rgba(19,21,18,0.12)] px-3.5 py-5 text-[#131512] sm:p-10">
          <Link
            href="/campuses"
            className="inline-flex items-center gap-1 rounded-full bg-white border border-[rgba(19,21,18,0.12)] px-3 py-1 text-xs font-extrabold text-[#131512] hover:bg-[#eff4e4] no-underline"
          >
            <FilledIcon name="arrow_back" size={14} />
            All Campuses
          </Link>
          <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl text-[#131512]">{title}</h1>
          <p className="mt-2 max-w-2xl text-sm font-medium text-[#555d4e] sm:text-base">
            {subtitle}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="ks-btn-primary inline-flex items-center gap-1.5 px-6 py-3 text-xs font-extrabold no-underline"
            >
              <FilledIcon name="bolt" size={17} />
              Join {org || campus?.name}
            </Link>
            <Link
              href="/knots"
              className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-6 py-3 text-xs font-extrabold text-[#131512] no-underline"
            >
              Browse Knots
            </Link>
          </div>
        </section>

        <section className="mt-4 px-2.5 sm:px-0 grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-4">
          {[
            { href: "/match", icon: "favorite", title: "Student Matching" },
            { href: "/knots", icon: "hub", title: "Knots Threads" },
            { href: "/confessions", icon: "theater_comedy", title: "Confessions" },
            { href: "/roomfinder", icon: "apartment", title: "RoomFinder" },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="rounded-2xl border border-[rgba(19,21,18,0.11)] bg-white p-4 hover:border-[#131512]/40 no-underline"
            >
              <FilledIcon name={card.icon} size={24} className="text-[#466109]" />
              <p className="mt-2 text-sm font-extrabold text-[#131512]">
                {card.title}
              </p>
            </Link>
          ))}
        </section>

        <section className="mt-4 border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3.5 py-4 sm:p-6">
          <h2 className="mb-3 text-lg font-extrabold text-[#131512]">
            {org ? `${org} Campuses` : `More ${campus?.org} Campuses`}
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
            {orgCampuses.map((c) => {
              const s = getCampusSeoSlug(c);
              return (
                <Link
                  key={c.code}
                  href={s ? `/campus/${s}` : "/campuses"}
                  className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-xs font-bold no-underline ${
                    campus?.code === c.code
                      ? "bg-[#c5eb52] text-[#131512]"
                      : "bg-[#f7f9f2] text-[#131512] hover:bg-[#e8f0d6]"
                  }`}
                >
                  <span>{c.name}</span>
                  <FilledIcon name="chevron_right" size={16} />
                </Link>
              );
            })}
          </div>
        </section>

        <section className="mt-4 border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3.5 py-4 sm:p-6">
          <h2 className="mb-4 font-heading text-lg font-extrabold text-[#131512]">FAQ</h2>
          <div className="space-y-2.5">
            {faqs.slice(0, 5).map((f) => (
              <details
                key={f.question}
                className="rounded-2xl border border-[rgba(19,21,18,0.1)] bg-[#f7f9f2] p-3.5"
              >
                <summary className="cursor-pointer text-xs font-extrabold text-[#131512]">
                  {f.question}
                </summary>
                <p className="mt-1.5 text-xs text-[#555d4e]">{f.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <AppFooter />
      </div>
    </AppShell>
  );
}
