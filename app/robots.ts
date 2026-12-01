import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/pricing", "/terms", "/privacy", "/refunds", "/contact"],
      disallow: [
        "/home",
        "/upload",
        "/account",
        "/experience",
        "/api",
        "/scan",
        "/s",
      ],
    },
    sitemap: "https://alive-ar.vercel.app/sitemap.xml",
  };
}
