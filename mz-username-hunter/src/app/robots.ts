import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/", "/*/admin", "/*/dashboard", "/*/account"] }, ...(SITE_URL && { sitemap: `${SITE_URL}/sitemap.xml` }) };
}
