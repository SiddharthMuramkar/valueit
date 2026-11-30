import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { shared } from "@/site/content/shared";
import { status } from "@/site/content/status";
import { SiteFooter } from "@/site/ui/SiteFooter";
import { writtenDate } from "@/site/ui/written-date";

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

test("a day is written out the same on any server", () => {
  expect(writtenDate("2026-11-30")).toBe("30 November 2026");
  expect(writtenDate("2027-01-01")).toBe("1 January 2027");
  expect(() => writtenDate("30/11/2026")).toThrow();
});
