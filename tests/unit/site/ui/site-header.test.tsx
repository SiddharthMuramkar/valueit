import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { navRoutes } from "@/site/content/routes";
import { accessButton, signInLink } from "@/site/content/status";
import { SiteHeader } from "@/site/ui/SiteHeader";

function linksIn(html: string): { href: string; text: string }[] {
  return [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g)].map(
    ([, href, inner]) => ({ href, text: inner.replace(/<[^>]+>/g, "") }),
  );
}

test("the header links the wordmark home, then every page, then the two ways in", () => {
  const links = linksIn(renderToStaticMarkup(<SiteHeader />));

  expect(links).toEqual([
    { href: "/", text: "ValueIt" },
    ...navRoutes.map((page) => ({ href: page.path, text: page.nav })),
    { href: "/sign-in", text: "Sign in" },
    { href: accessButton.href, text: "Ask for access" },
  ]);
});

test("only the quiet link says Sign in", () => {
  const links = linksIn(renderToStaticMarkup(<SiteHeader />));

  expect(signInLink).not.toBeNull();
  expect(links.filter((link) => /sign in/i.test(link.text))).toEqual([
    { href: "/sign-in", text: "Sign in" },
  ]);
});

test("with no sign-in address the quiet link is left out", () => {
  const html = renderToStaticMarkup(
    <SiteHeader
      signIn={null}
      button={{ label: "How access works", href: "/access" }}
    />,
  );

  expect(html).not.toMatch(/sign in/i);
  expect(linksIn(html).at(-1)).toEqual({
    href: "/access",
    text: "How access works",
  });
});

test("on the server no page is marked as the one being read", () => {
  expect(renderToStaticMarkup(<SiteHeader />)).not.toContain("aria-current");
});
