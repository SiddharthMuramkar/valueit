import type { Metadata } from "next";
import { type RouteKey, route, siteUrl } from "@/site/content/routes";
import { shareImage as shareWords } from "@/site/content/share";
import { shared } from "@/site/content/shared";

/** The absolute address of a path on the public site. */
export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl).href;
}

/**
 * The share image every page's link preview carries. Named here because a
 * page's own `openGraph` replaces the root's whole, so the file-based
 * opengraph-image would otherwise drop out of every public page.
 */
export const shareImage = {
  url: absoluteUrl("/opengraph-image"),
  width: 1200,
  height: 630,
  type: "image/png",
  alt: shareWords.alt,
} as const;

/** Where relative metadata addresses resolve: the live site, never localhost. */
export const metadataBase = new URL(siteUrl);

/**
 * The title, description and canonical address of one public page, with the
 * same title, description and share image for link previews.
 */
export function pageMetadata(key: RouteKey): Metadata {
  const { title, description, path } = route(key);
  const url = absoluteUrl(path);
  return {
    metadataBase,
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
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [shareImage],
    },
  };
}
