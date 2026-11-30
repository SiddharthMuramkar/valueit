import { expect, test } from "vitest";
import { route, routes } from "@/site/content/routes";
import { absoluteUrl, pageMetadata, shareImage } from "@/site/seo/metadata";
import { sitemapEntries } from "@/site/seo/sitemap";

test("addresses are absolute on value-it.xyz", () => {
  expect(absoluteUrl("/")).toBe("https://value-it.xyz/");
  expect(absoluteUrl("/course")).toBe("https://value-it.xyz/course");
});

test.each(routes.map((candidate) => candidate.key))(
  "the %s page shares one title and description everywhere",
  (key) => {
    const { title, description, path } = route(key);
    const metadata = pageMetadata(key);
    expect(metadata.title).toBe(title);
    expect(metadata.description).toBe(description);
    expect(metadata.alternates?.canonical).toBe(absoluteUrl(path));
    expect(metadata.openGraph).toMatchObject({
      title,
      description,
      url: absoluteUrl(path),
      siteName: "ValueIt",
      images: [shareImage],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title,
      description,
      images: [shareImage],
    });
  },
);

test("the sitemap has one absolute entry per route", () => {
  expect(sitemapEntries()).toEqual(
    routes.map((candidate) => ({ url: absoluteUrl(candidate.path) })),
  );
});

test("the share image is absolute on value-it.xyz and named", () => {
  expect(shareImage.url).toBe("https://value-it.xyz/opengraph-image");
  expect(shareImage.alt.length).toBeGreaterThan(0);
});
