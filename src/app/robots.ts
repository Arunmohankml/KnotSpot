import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/login",
          "/knots",
          "/confessions",
          "/events",
          "/roomfinder",
          "/spotlights",
          "/campuses",
          "/campus/",
          "/student-matching",
          "/college-roommate-finder",
          "/knots-campus-discussions",
          "/anonymous-campus-confessions",
          "/campus-events",
          "/founder",
          "/about",
          "/contact",
          "/privacy-policy",
          "/terms-and-conditions",
          "/community-guidelines",
        ],
        disallow: ["/api/", "/master/", "/chat/", "/chats/", "/settings/"],
      },
    ],
    sitemap: "https://knotspot.online/sitemap.xml",
  };
}
