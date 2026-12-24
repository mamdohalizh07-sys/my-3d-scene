import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_URL) return [];
  return ["", "/pricing", "/signup", "/login", "/privacy", "/terms"].flatMap((p) =>
    ["ar", "en"].map((l) => ({ url: `${SITE_URL}/${l}${p}`, alternates: { languages: { ar: `${SITE_URL}/ar${p}`, en: `${SITE_URL}/en${p}` } } })));
}
