import type { Metadata } from "next";
import { type RouteKey, route, siteUrl } from "@/site/content/routes";
import { shared } from "@/site/content/shared";

/** The absolute address of a path on the public site. */
export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl).href;
}

/**
 * The title, description and canonical address of one public page, with the
 * same title and description for link previews. The share image comes from
 * the file-based opengraph-image, which Next.js adds on its own.
 */
export function pageMetadata(key: RouteKey): Metadata {
  const { title, description, path } = route(key);
  const url = absoluteUrl(path);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: shared.product,
      locale: "en_GB",
      url,
      title,
      description,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
