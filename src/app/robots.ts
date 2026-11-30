import type { MetadataRoute } from "next";
import { topics } from "@/course/course";
import { absoluteUrl } from "@/site/seo/metadata";

/** The signed-in areas and the sign-in pages: nothing for a search engine. */
const privatePaths = [
  "/admin",
  ...topics.map(({ key }) => `/${key}`),
  "/notes",
  "/waiting",
  "/sign-in",
  "/api",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: privatePaths },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
