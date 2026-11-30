import type { MetadataRoute } from "next";
import { sitemapEntries } from "@/site/seo/sitemap";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries();
}
