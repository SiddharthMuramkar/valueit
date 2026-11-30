import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { chrome } from "@/site/content/chrome";
import { accessButton } from "@/site/content/status";
import { SiteFrame } from "@/site/ui/SiteFrame";

vi.mock("next/navigation", () => ({ usePathname: () => null }));

/** Where each part of the frame starts, in the order a visitor meets them. */
function partsOf(html: string): number[] {
  return [
    html.search(new RegExp(`<a href="#main"[^>]*>${chrome.skipLink}</a>`)),
    html.indexOf("<header"),
    html.indexOf('<main id="main" tabindex="-1"'),
    html.indexOf("<footer"),
  ];
}

test("a page sits in the frame: the skip link, the header, the page in main, then the footer", () => {
  const html = renderToStaticMarkup(
    <SiteFrame>
      <p>The page</p>
    </SiteFrame>,
  );
  const parts = partsOf(html);

  expect(parts.every((at) => at >= 0)).toBe(true);
  expect(parts).toEqual([...parts].sort((a, b) => a - b));
  expect(html.slice(parts[2], parts[3])).toContain("<p>The page</p>");
  expect(html).toContain(accessButton.label);
});

test("the signed-in frame is the same, with Sign out in the place of Sign in and the button", () => {
  const html = renderToStaticMarkup(
    <SiteFrame signOut={<button type="submit">Sign out</button>}>
      <p>The page</p>
    </SiteFrame>,
  );
  const parts = partsOf(html);
  const header = html.slice(parts[1], parts[2]);

  expect(parts.every((at) => at >= 0)).toBe(true);
  expect(header).toMatch(
    /<a [^>]*href="\/"[^>]*>.*?ValueIt<\/span><\/span><\/a>/s,
  );
  expect(header).toContain(chrome.theme.toDark);
  expect(header).toContain('<button type="submit">Sign out</button>');
  expect(header).not.toContain("Sign in");
  expect(header).not.toContain(accessButton.label);
  expect(html.slice(parts[3])).toContain(chrome.theme.device);
});
