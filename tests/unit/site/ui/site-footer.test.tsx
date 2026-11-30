import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { navRoutes } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { status } from "@/site/content/status";
import { SiteFooter } from "@/site/ui/SiteFooter";
import { SiteHeader } from "@/site/ui/SiteHeader";
import { writtenDate } from "@/site/ui/written-date";

vi.mock("next/navigation", () => ({ usePathname: () => null }));

function linksIn(html: string): { href: string; text: string }[] {
  return [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g)].map(
    ([, href, inner]) => ({ href, text: inner.replace(/<[^>]+>/g, "") }),
  );
}

/** The text a visitor reads, each element's words between bars. */
function textOf(html: string): string {
  return html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
}

test("the footer dates the status line, with the day written out", () => {
  const html = renderToStaticMarkup(
    <SiteFooter statusLine="Opening, by invitation." asOf="2026-11-30" />,
  );

  expect(html).toContain("Opening, by invitation.");
  expect(html).toContain('<time dateTime="2026-11-30">30 November 2026</time>');
});

test("the footer says ValueIt is independent and built for learning", () => {
  const html = renderToStaticMarkup(<SiteFooter />);

  expect(html).toContain(status.line);
  expect(html).toContain(shared.independence);
  expect(html).toContain(shared.notAdvice);
  expect(html).toMatch(/href="\/access"[^>]*>Access</);
  expect(html).toMatch(/href="\/privacy"[^>]*>Privacy</);
});

test("the left column opens with the mark and the wordmark, which are not a second link home", () => {
  const html = renderToStaticMarkup(<SiteFooter />);

  expect(textOf(html)).toMatch(
    new RegExp(
      `^\\|ValueIt\\|${status.line} \\|As of \\|30 November 2026\\|.\\|${shared.independence}\\|${shared.notAdvice}\\|`,
    ),
  );
  expect(linksIn(html).map((link) => link.href)).not.toContain("/");
});

test("the footer draws the mark and the wordmark as the header's link home does", () => {
  const home = /<a [^>]*href="\/"[^>]*>(.*?)<\/a>/s.exec(
    renderToStaticMarkup(<SiteHeader />),
  )?.[1];
  const brand = /<p [^>]*>(.*?)<\/p>/s.exec(
    renderToStaticMarkup(<SiteFooter />),
  )?.[1];

  expect(brand).toMatch(/<svg [^>]*aria-hidden="true"/);
  expect(brand).toBe(home);
});

test("the four pages are not a second navigation: the footer's one is About access and privacy", () => {
  const html = renderToStaticMarkup(<SiteFooter />);
  const navs = [
    ...html.matchAll(/<nav [^>]*aria-label="([^"]*)"[^>]*>(.*?)<\/nav>/gs),
  ];

  expect(navs.map(([, label]) => label)).toEqual(["About access and privacy"]);
  expect(linksIn(navs[0]?.[2] ?? "").map((link) => link.text)).toEqual([
    "Access",
    "Privacy",
  ]);
});

test("from the split line: the four pages, then Access and Privacy, then the theme group", () => {
  const html = renderToStaticMarkup(<SiteFooter />);

  expect(linksIn(html)).toEqual([
    ...navRoutes.map((page) => ({ href: page.path, text: page.nav })),
    { href: "/access", text: "Access" },
    { href: "/privacy", text: "Privacy" },
  ]);
  const group = /<fieldset[^>]*>.*<\/fieldset>/s.exec(html)?.[0] ?? "";
  expect(html.indexOf(group)).toBeGreaterThan(html.lastIndexOf("</a>"));
  expect(group).toMatch(/<legend[^>]*>Theme<\/legend>/);
  expect(
    [...group.matchAll(/<label([^>]*)>(.*?)<\/label>/gs)].map(
      ([, attributes, label]) => [
        /data-choice="([a-z]+)"/.exec(attributes)?.[1],
        label.replace(/<[^>]+>/g, ""),
        /checked=""/.test(label),
      ],
    ),
  ).toEqual([
    // Each choice is named for CSS, which fills the kept one from <html>.
    ["light", "Light", false],
    ["dark", "Dark", false],
    // The server cannot know a visitor's choice; the radios learn it once the
    // page runs.
    ["device", "Match the device", true],
  ]);
});

test("a day is written out the same on any server", () => {
  expect(writtenDate("2026-11-30")).toBe("30 November 2026");
  expect(writtenDate("2027-01-01")).toBe("1 January 2027");
  expect(() => writtenDate("30/11/2026")).toThrow();
});
