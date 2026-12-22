import React from "react";
import type { Metadata } from "next";
import { SeoFeaturePage } from "@/components/seo/SeoFeaturePage";
import { FEATURE_PAGES } from "@/lib/seo-config";

const cfg = FEATURE_PAGES.anonymous_campus_confessions;

export const metadata: Metadata = {
  title: cfg.title,
  description: cfg.meta_description,
};

export default function AnonymousConfessionsSeoPage() {
  return <SeoFeaturePage config={cfg} />;
}
