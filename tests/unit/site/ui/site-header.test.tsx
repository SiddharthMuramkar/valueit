import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { chrome } from "@/site/content/chrome";
import { navRoutes } from "@/site/content/routes";
import { accessButton, signInLink } from "@/site/content/status";
import { SiteHeader } from "@/site/ui/SiteHeader";

const where = vi.hoisted(() => ({ path: null as string | null }));
vi.mock("next/navigation", () => ({ usePathname: () => where.path }));

beforeEach(() => {
  where.path = null;
});

function linksIn(html: string): { href: string; text: string }[] {
  return [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g)].map(
    ([, href, inner]) => ({ href, text: inner.replace(/<[^>]+>/g, "") }),
  );
}

const pages = navRoutes.map((page) => ({ href: page.path, text: page.nav }));

test("the bar links the wordmark home, then every page, then the two ways in", () => {
  const links = linksIn(renderToStaticMarkup(<SiteHeader />));

  expect(links.slice(0, pages.length + 3)).toEqual([
    { href: "/", text: "ValueIt" },
    ...pages,
    { href: "/sign-in", text: "Sign in" },
    { href: accessButton.href, text: "Ask for access" },
  ]);
});

test("the phone menu holds every page and Sign in, behind a named control", () => {
  const html = renderToStaticMarkup(<SiteHeader />);
  const menu = html.slice(html.indexOf('id="site-menu"'));

  expect(html).toMatch(
    new RegExp(
      `<button [^>]*popoverTarget="site-menu"[^>]*aria-label="${chrome.menuButton}"`,
      "i",
    ),
  );
  expect(menu).toMatch(/^id="site-menu" popover="auto"/);
  expect(linksIn(menu)).toEqual([
    ...pages,
    { href: "/sign-in", text: "Sign in" },
    // The bar's button, shown in the menu only when large text crowds it out.
    { href: accessButton.href, text: accessButton.label },
  ]);
});

test("only the quiet link says Sign in", () => {
  const links = linksIn(renderToStaticMarkup(<SiteHeader />));

  expect(signInLink).not.toBeNull();
  const saySignIn = links.filter((link) => /sign in/i.test(link.text));
  expect(saySignIn.length).toBeGreaterThan(0);
  for (const link of saySignIn) {
    expect(link).toEqual({ href: "/sign-in", text: "Sign in" });
  }
});

test("with no sign-in address the quiet link is left out", () => {
  const html = renderToStaticMarkup(
    <SiteHeader
      signIn={null}
      button={{ label: "How access works", href: "/access" }}
    />,
  );

  expect(html).not.toMatch(/sign in/i);
  expect(linksIn(html)[pages.length + 1]).toEqual({
    href: "/access",
    text: "How access works",
  });
});

test("the page being read is marked, in the bar and in the menu", () => {
  where.path = "/widgets";
  const html = renderToStaticMarkup(<SiteHeader />);

  const current = [...html.matchAll(/<a [^>]*>/g)]
    .map(([tag]) => tag)
    .filter((tag) => tag.includes('aria-current="page"'))
    .map((tag) => tag.match(/href="([^"]*)"/)?.[1]);
  expect(current).toEqual(["/widgets", "/widgets"]);
});

test("away from the router no page is marked", () => {
  expect(renderToStaticMarkup(<SiteHeader />)).not.toContain("aria-current");
});
