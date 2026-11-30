import type { Metadata } from "next";
import { type RouteKey, route } from "@/site/content/routes";

/** The title, description and canonical address of one public page. */
export function pageMetadata(key: RouteKey): Metadata {
  const { title, description, path } = route(key);
  return {
    title,
    description,
    alternates: { canonical: path },
  };
}
