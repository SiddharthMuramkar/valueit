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

/** What a visitor can press, in order, each by the words it carries. */
function controlsIn(html: string): string[] {
  return [...html.matchAll(/<(a|button)\b([^>]*)>(.*?)<\/\1>/gs)].map(
    ([, , attributes, inner]) =>
      /aria-label="([^"]*)"/.exec(attributes)?.[1] ??
      inner.replace(/<[^>]+>/g, ""),
  );
}

/** The bar alone: everything before the phone menu's sheet. */
function barOf(html: string): string {
  return html.slice(0, html.indexOf('id="site-menu"'));
}

/** The phone menu's sheet alone. */
function menuOf(html: string): string {
  return html.slice(html.indexOf('id="site-menu"'));
}

const pages = navRoutes.map((page) => ({ href: page.path, text: page.nav }));

/** The theme button carries both of its names; the page's theme shows one. */
const themeButton = chrome.theme.toDark + chrome.theme.toLight;

test("the bar links the wordmark home, then every page, then the two ways in", () => {
  const links = linksIn(renderToStaticMarkup(<SiteHeader />));

  expect(links.slice(0, pages.length + 3)).toEqual([
    { href: "/", text: "ValueIt" },
    ...pages,
    { href: "/sign-in", text: "Sign in" },
    { href: accessButton.href, text: "Ask for access" },
  ]);
});

test("the mark and the wordmark are one link home, and the mark is hidden from assistive technology", () => {
  const home =
    /<a [^>]*href="\/"[^>]*>(.*?)<\/a>/s.exec(
      renderToStaticMarkup(<SiteHeader />),
    )?.[1] ?? "";

  // The mark comes first and is hidden, so the word alone names the link.
  expect(home).toMatch(/^(?:<span[^>]*>)?<svg [^>]*aria-hidden="true"/);
  expect(home.replace(/<svg.*<\/svg>/s, "").replace(/<[^>]+>/g, "")).toBe(
    "ValueIt",
  );
});

test("on a laptop the theme button, Sign in and the button end the bar; on a phone the button, the theme button and Menu", () => {
  const bar = controlsIn(barOf(renderToStaticMarkup(<SiteHeader />)));

  expect(bar).toEqual([
    "ValueIt",
    ...pages.map((page) => page.text),
    themeButton,
    "Sign in",
    "Ask for access",
    themeButton,
    chrome.menuButton,
  ]);
});

test("the theme button holds a moon and a sun, each with the name of what it will do, and no pressed state", () => {
  const button =
    /<button [^>]*>(?:(?!<\/button>).)*Use the dark theme.*?<\/button>/s.exec(
      renderToStaticMarkup(<SiteHeader />),
    )?.[0] ?? "";

  expect(button).toMatch(/^<button type="button"/);
  expect(button).not.toContain("aria-pressed");
  expect(button.match(/<svg [^>]*aria-hidden="true"/g)).toHaveLength(2);
  expect(controlsIn(button)).toEqual([themeButton]);
});

test("the phone menu holds every page, Sign in and the theme group, behind a named control", () => {
  const html = renderToStaticMarkup(<SiteHeader />);
  const menu = menuOf(html);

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
    // The bar's button, shown in the menu only when the bar has no room for it.
    { href: accessButton.href, text: accessButton.label },
  ]);
  // As in the bar, the pages' navigation holds the pages and nothing else.
  const nav = /<nav [^>]*aria-label="Pages"[^>]*>(.*?)<\/nav>/s.exec(menu);
  expect(linksIn(nav?.[1] ?? "")).toEqual(pages);
  const group = /<fieldset[^>]*>.*<\/fieldset>/s.exec(menu)?.[0] ?? "";
  expect(menu.indexOf(group)).toBeGreaterThan(menu.lastIndexOf("</a>"));
  expect(group).toMatch(/<legend[^>]*>Theme<\/legend>/);
  expect(
    [...group.matchAll(/<label[^>]*>(.*?)<\/label>/gs)].map(([, label]) => [
      /<input type="radio" [^>]*value="([a-z]+)"/.exec(label)?.[1],
      label.replace(/<[^>]+>/g, ""),
    ]),
  ).toEqual([
    ["light", "Light"],
    ["dark", "Dark"],
    ["device", "Match the device"],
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

test("on a signed-in page, Sign out takes the place of Sign in and the button", () => {
  const html = renderToStaticMarkup(
    <SiteHeader signOut={<button type="submit">Sign out</button>} />,
  );

  expect(controlsIn(barOf(html))).toEqual([
    "ValueIt",
    ...pages.map((page) => page.text),
    themeButton,
    "Sign out",
    themeButton,
    chrome.menuButton,
  ]);
  expect(html).not.toContain("Sign in");
  expect(html).not.toContain(accessButton.label);
  // In the menu too, for when large text crowds it out of the bar.
  expect(controlsIn(menuOf(html))).toEqual([
    ...pages.map((page) => page.text),
    "Sign out",
  ]);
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
