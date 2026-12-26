import React from "react";
import type { Metadata } from "next";
import { SeoFeaturePage } from "@/components/seo/SeoFeaturePage";
import { FEATURE_PAGES } from "@/lib/seo-config";
import { getCampusStudentCounts, getPublicLandingPulse } from "@/lib/public-landing";

export const revalidate = 120;

const cfg = FEATURE_PAGES.campuses;

export const metadata: Metadata = {
  title: cfg.title,
  description: cfg.meta_description,
};

export default async function CampusesSeoPage() {
  const [pulse, orgCounts] = await Promise.all([
    getPublicLandingPulse(),
    getCampusStudentCounts(),
  ]);
  return (
    <SeoFeaturePage
      config={cfg}
      showCampusDirectory
      pulse={pulse}
      orgCounts={orgCounts}
    />
  );
}
