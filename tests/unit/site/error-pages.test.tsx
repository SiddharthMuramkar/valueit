import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import ErrorPage from "@/app/error";
import GlobalError from "@/app/global-error";
import NotFound from "@/app/not-found";
import { ButtonLink } from "@/site/ui/ButtonLink";

vi.mock("next/navigation", () => ({ usePathname: () => "/about" }));

/** The text a visitor reads, each element's words between bars. */
function textOf(html: string): string {
  return html
    .replace(/<[^>]+>/g, "|")
    .replace(/\|+/g, "|")
    .replaceAll("&#x27;", "'");
}

function linksIn(html: string): { href: string; text: string }[] {
  return [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g)].map(
    ([, href, inner]) => ({ href, text: inner.replace(/<[^>]+>/g, "") }),
  );
}

function classesOf(tag: string): string[] {
  return (/class="([^"]*)"/.exec(tag)?.[1] ?? "").split(" ");
}

type Pressable = ReactElement<{ children?: ReactNode; onClick?: () => void }>;

/** The button with these words, found in what a part returns, unrendered. */
function buttonIn(node: ReactNode, words: string): Pressable | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = buttonIn(child, words);
      if (found) return found;
    }
    return undefined;
  }
  if (!isValidElement<Pressable["props"]>(node)) return undefined;
  if (node.type === "button" && node.props.children === words) return node;
  return buttonIn(node.props.children, words);
}

const failed = renderToStaticMarkup(
  <ErrorPage error={new Error("A page failed")} retry={() => {}} />,
);

test("a page that fails keeps the site's frame: skip link, header, main and footer", () => {
  const order = [
    failed.indexOf('href="#main"'),
    failed.indexOf("<header"),
    failed.indexOf('<main id="main"'),
    failed.indexOf("<footer"),
  ];

  expect(order.every((at) => at >= 0)).toBe(true);
  expect(order).toEqual([...order].sort((a, b) => a - b));
});

test("it says the page did not load, at the headline size, and why in one sentence", () => {
  expect(failed.match(/<h1 /g)).toHaveLength(1);
  expect(failed).toMatch(/<h1 [^>]*class="[^"]*headline/);
  expect(textOf(failed)).toContain(
    "|This page did not load.|Something went wrong on the server.|Try again|Go to the home page|",
  );
});

test("Try again asks for the page again", () => {
  const retry = vi.fn();
  const press = buttonIn(
    ErrorPage({ error: new Error("A page failed"), retry }),
    "Try again",
  )?.props.onClick;

  press?.();
  expect(retry).toHaveBeenCalledOnce();
});

test("Try again wears the secondary button look, and the other way on is a link home", () => {
  const button = /<button [^>]*>Try again<\/button>/.exec(failed)?.[0] ?? "";
  const secondary = renderToStaticMarkup(
    <ButtonLink href="/" variant="outline">
      Any
    </ButtonLink>,
  );

  expect(button).toMatch(/^<button type="button"/);
  expect(classesOf(button)).toEqual(
    expect.arrayContaining(classesOf(secondary)),
  );
  expect(linksIn(failed)).toContainEqual({
    href: "/",
    text: "Go to the home page",
  });
});

describe("when the root layout itself fails", () => {
  const draw = () =>
    renderToStaticMarkup(
      <GlobalError
        error={new Error("The root layout failed")}
        retry={() => {}}
      />,
    );

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("the same screen comes in a document of its own", () => {
    const document = draw();
    const body =
      /<body class="bg-background font-sans text-foreground">(.*)<\/body><\/html>$/s.exec(
        document,
      )?.[1];

    expect(document).toMatch(/^<html lang="en"><head>/);
    expect(document).toContain("<title>This page did not load.</title>");
    expect(document).toContain(
      '<meta name="viewport" content="width=device-width, initial-scale=1"/>',
    );
    expect(body).toBe(failed);
  });

  test("the document brings the site's styles, as the root layout does", () => {
    const source = readFileSync(
      join(import.meta.dirname, "../../../src/app/global-error.tsx"),
      "utf8",
    );

    expect(source).toMatch(/^import "\.\/globals\.css";$/m);
  });

  test.each([
    ["light", ' data-theme="light"'],
    ["dark", ' data-theme="dark"'],
    ["sepia", ""],
    [null, ""],
  ])("a stored theme of %s gives <html%s>", (stored, attribute) => {
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => (key === "valueit-theme" ? stored : null),
    });

    expect(draw()).toMatch(new RegExp(`^<html lang="en"${attribute}>`));
  });

  test("with storage blocked, the device's scheme decides", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new DOMException("Storage is blocked", "SecurityError");
      },
    });

    expect(draw()).toMatch(/^<html lang="en">/);
  });
});

describe("Not found", () => {
  const page = renderToStaticMarkup(<NotFound />);
  const picture = /<figure [^>]*>.*<\/figure>/s.exec(page)?.[0] ?? "";

  test("says there is nothing here and offers two ways on", () => {
    expect(page.match(/<h1 /g)).toHaveLength(1);
    expect(textOf(page)).toContain(
      "|There is no page here.|Nothing is recorded at this address, so both sides come to 0.|Home|A Lesson|",
    );
    expect(linksIn(page)).toEqual(
      expect.arrayContaining([
        { href: "/", text: "Home" },
        { href: "/sample-lesson", text: "A Lesson" },
      ]),
    );
  });

  test("draws a balance sheet of nothing: two dashed plans, 0 = 0, read as one picture", () => {
    expect(picture).toMatch(
      /^<figure [^>]*role="img" aria-label="Two empty stacks, both 0."/,
    );
    expect(textOf(picture)).toBe("|Owns|0|=|Owes + what's left|0|");
    expect(picture.match(/data-plan/g)).toHaveLength(2);
  });
});
