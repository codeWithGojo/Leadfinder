import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/research", "/leads", "/crm", "/pitches", "/settings", "/admin", "/demo"] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
