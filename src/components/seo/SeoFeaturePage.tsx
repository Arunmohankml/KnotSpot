import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { FilledIcon } from "@/components/ui/FilledIcon";
import { AppFooter } from "@/components/ui/AppFooter";
import {
  INTERNAL_LINKS,
  getFaqForPage,
  type FeaturePageConfig,
} from "@/lib/seo-config";
import {
  CAMPUS_SEO_SLUGS,
  ORG_SEO_SLUGS,
  getOrgGroups,
} from "@/lib/campus-config";

export function SeoFeaturePage({
  config,
  showCampusDirectory = false,
}: {
  config: FeaturePageConfig;
  showCampusDirectory?: boolean;
}) {
  const faqs = getFaqForPage(config.page_key);
  const links = INTERNAL_LINKS[config.page_key] || [];
  const orgEntries = showCampusDirectory ? Object.entries(getOrgGroups()) : [];

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-[1040px] pb-16 pt-0 sm:pt-2">
        {/* Hero */}
        <section className="sm:rounded-[24px] bg-[#e8f0d6] border-y border-x-0 sm:border border-[rgba(19,21,18,0.12)] px-3.5 py-5 text-[#131512] sm:p-10">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-[#131512]">
            {config.h1}
          </h1>
          <p className="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-[#555d4e] sm:text-base">
            {config.subtitle}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={config.primaryCta.href}
              className="ks-btn-primary inline-flex items-center gap-1.5 px-6 py-3 text-xs font-extrabold no-underline"
            >
              <FilledIcon name="bolt" size={17} />
              {config.primaryCta.label}
            </Link>
            <Link
              href={config.secondaryCta.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(19,21,18,0.14)] bg-white px-6 py-3 text-xs font-extrabold text-[#131512] no-underline hover:bg-[#eff4e4]"
            >
              {config.secondaryCta.label}
            </Link>
          </div>
        </section>

        {/* Sections */}
        <div className="mt-4 space-y-3 sm:space-y-4">
          {config.sections.map((sec) => (
            <section
              key={sec.heading}
              className="border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3.5 py-4 sm:p-6"
            >
              <h2 className="text-xl font-extrabold text-[#131512]">
                {sec.heading}
              </h2>
              <div className="mt-2.5 space-y-2.5 text-sm leading-relaxed text-[#555d4e]">
                {sec.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* Supported Campuses Directory */}
        {showCampusDirectory && (
          <section className="mt-4 border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3.5 py-4 sm:p-6">
            <h2 className="mb-4 font-heading text-xl font-extrabold text-[#131512]">
              Explore Campus Hubs
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {orgEntries.map(([orgCode, campuses]) => {
                const orgSlug = Object.entries(ORG_SEO_SLUGS).find(
                  ([, val]) => val === orgCode
                )?.[0];
                return (
                  <div key={orgCode} className="rounded-2xl bg-[#f7f9f2] border border-[rgba(19,21,18,0.08)] p-4">
                    <Link
                      href={orgSlug ? `/campus/${orgSlug}` : "/campuses"}
                      className="inline-flex items-center gap-1.5 font-heading text-base font-extrabold text-[#466109] hover:underline no-underline"
                    >
                      {orgCode}
                      <FilledIcon name="chevron_right" size={17} />
                    </Link>
                    <ul className="mt-3 space-y-1.5">
                      {campuses.map((c) => {
                        const slug = Object.entries(CAMPUS_SEO_SLUGS).find(
                          ([code]) => code === c.code
                        )?.[1];
                        return (
                          <li key={c.code}>
                            <Link
                              href={slug ? `/campus/${slug}` : "/campuses"}
                              className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#131512] hover:text-[#466109] no-underline"
                            >
                              <span>{c.name}</span>
                              <FilledIcon name="arrow_forward" size={14} />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Internal Links */}
        {links.length > 0 && (
          <section className="mt-4 px-2.5 sm:px-0">
            <h2 className="mb-3 font-heading text-lg font-extrabold text-[#131512]">
              Related Campus Features
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {links.map((lk) => (
                <Link
                  key={lk.href}
                  href={lk.href}
                  className="rounded-2xl border border-[rgba(19,21,18,0.11)] bg-white p-4 transition hover:border-[#131512]/35 no-underline"
                >
                  <p className="font-heading text-sm font-extrabold text-[#131512]">
                    {lk.title}
                  </p>
                  <p className="mt-1 text-xs text-[#555d4e]">{lk.desc}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* FAQ */}
        <section className="mt-4 border-y border-x-0 sm:border sm:rounded-[22px] border-[rgba(19,21,18,0.11)] bg-white px-3.5 py-4 sm:p-6">
          <h2 className="mb-4 font-heading text-xl font-extrabold text-[#131512]">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {faqs.map((faq) => (
              <details
                key={faq.question}
                className="rounded-2xl border border-[rgba(19,21,18,0.09)] bg-[#f7f9f2] p-4"
              >
                <summary className="cursor-pointer font-heading text-sm font-extrabold text-[#131512]">
                  {faq.question}
                </summary>
                <p className="mt-2 text-xs leading-relaxed text-[#555d4e]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <AppFooter />
      </div>
    </AppShell>
  );
}
