import React from "react";
import type { Metadata } from "next";
import { SeoFeaturePage } from "@/components/seo/SeoFeaturePage";
import { FEATURE_PAGES } from "@/lib/seo-config";

const cfg = FEATURE_PAGES.student_matching;

export const metadata: Metadata = {
  title: cfg.title,
  description: cfg.meta_description,
};

export default function StudentMatchingSeoPage() {
  return <SeoFeaturePage config={cfg} />;
}
