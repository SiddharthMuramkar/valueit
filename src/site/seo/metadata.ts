import type { Metadata } from "next";
import { type RouteKey, route, siteUrl } from "@/site/content/routes";
import { shareImage } from "@/site/content/share";
import { shared } from "@/site/content/shared";

/** The absolute address of a path on the public site. */
export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl).href;
}

/**
 * The title, description and canonical address of one public page, with the
 * same title and description and the share picture (app/opengraph-image)
 * for link previews. A page's own openGraph replaces the one Next.js builds
 * from that file, so the picture is named here.
 */
export function pageMetadata(key: RouteKey): Metadata {
  const { title, description, path } = route(key);
  const url = absoluteUrl(path);
  const images = [
    { url: "/opengraph-image", width: 1200, height: 630, alt: shareImage.alt },
  ];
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
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
