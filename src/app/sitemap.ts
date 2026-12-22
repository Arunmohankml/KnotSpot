import { MetadataRoute } from "next";
import { CAMPUSES, ORG_SEO_SLUGS, getCampusSeoSlug } from "@/lib/campus-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://knotspot.online";
  const staticPaths = [
    "",
    "/login",
    "/knots",
    "/confessions",
    "/events",
    "/roomfinder",
    "/spotlights",
    "/about",
    "/contact",
    "/privacy-policy",
    "/terms-and-conditions",
    "/community-guidelines",
    "/campuses",
    "/student-matching",
    "/college-roommate-finder",
    "/knots-campus-discussions",
    "/anonymous-campus-confessions",
    "/campus-events",
    "/founder",
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${baseUrl}${p || "/"}`,
    changeFrequency: "daily",
    priority: p === "" ? 1 : 0.8,
  }));

  for (const orgSlug of Object.keys(ORG_SEO_SLUGS)) {
    entries.push({
      url: `${baseUrl}/campus/${orgSlug}`,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  for (const campus of CAMPUSES) {
    if (!campus.active) continue;
    entries.push({
      url: `${baseUrl}/campus/${getCampusSeoSlug(campus)}`,
      changeFrequency: "weekly",
      priority: 0.6,
    });
  }

  return entries;
}
