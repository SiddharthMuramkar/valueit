import type { MetadataRoute } from "next";
import { routes } from "@/site/content/routes";
import { absoluteUrl } from "./metadata";

/**
 * Every public page by its absolute address, in the order of routes.ts.
 * src/app/sitemap.ts returns this as it is.
 */
export function sitemapEntries(): MetadataRoute.Sitemap {
  return routes.map((candidate) => ({ url: absoluteUrl(candidate.path) }));
}
