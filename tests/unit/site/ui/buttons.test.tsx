// One button look in three strengths, two sizes (docs/design-spec.md §6.1):
// the link that looks like a button, and the button the signed-in pages and
// the Lesson share, drawn from one stylesheet.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { Button, buttonLook } from "@/components/ui/button";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { readSource, siteSourceFiles } from "../content/source-scan";

function classesOf(html: string): string[] {
  return (/class="([^"]*)"/.exec(html)?.[1] ?? "").split(" ");
}

/** The look's own classes, by name: "primary" for _primary_x1y2. */
function looksOf(html: string): string[] {
  return classesOf(html)
    .map((name) => /^_([a-z]+)_/.exec(name)?.[1])
    .filter((name) => name !== undefined)
    .sort();
}

describe("a link that looks like a button", () => {
  test("is primary and regular unless asked otherwise", () => {
    expect(
      looksOf(renderToStaticMarkup(<ButtonLink href="/access">Go</ButtonLink>)),
    ).toEqual(["button", "primary", "regular"]);
  });

  test("comes in three strengths: primary, secondary and quiet", () => {
    const strength = (variant: "primary" | "secondary" | "quiet") =>
      looksOf(
        renderToStaticMarkup(
          <ButtonLink href="/access" variant={variant}>
            Go
          </ButtonLink>,
        ),
      );

    expect(strength("primary")).toEqual(["button", "primary", "regular"]);
    expect(strength("secondary")).toEqual(["button", "outline", "regular"]);
    expect(strength("quiet")).toEqual(["button", "quiet", "regular"]);
  });

  test("outline is the older name for secondary", () => {
    expect(
      renderToStaticMarkup(
        <ButtonLink href="/access" variant="outline">
          Go
        </ButtonLink>,
      ),
    ).toBe(
      renderToStaticMarkup(
        <ButtonLink href="/access" variant="secondary">
          Go
        </ButtonLink>,
      ),
    );
  });

  test("is regular, 44px, or compact, 36px with the 44px press area", () => {
    expect(
      looksOf(
        renderToStaticMarkup(
          <ButtonLink href="/access" size="compact">
            Go
          </ButtonLink>,
        ),
      ),
    ).toEqual(["button", "compact", "primary"]);
  });
});

describe("the button the signed-in pages and the Lesson share", () => {
  test("wears the same look as the link, strength for strength and size for size", () => {
    const pairs = [
      [
        <Button key="b">Go</Button>,
        <ButtonLink key="l" href="/">
          Go
        </ButtonLink>,
      ],
      [
        <Button key="b" variant="outline">
          Go
        </Button>,
        <ButtonLink key="l" href="/" variant="outline">
          Go
        </ButtonLink>,
      ],
      [
        <Button key="b" variant="secondary">
          Go
        </Button>,
        <ButtonLink key="l" href="/" variant="secondary">
          Go
        </ButtonLink>,
      ],
      [
        <Button key="b" variant="quiet" size="compact">
          Go
        </Button>,
        <ButtonLink key="l" href="/" variant="quiet" size="compact">
          Go
        </ButtonLink>,
      ],
    ];
    for (const [button, link] of pairs) {
      expect(looksOf(renderToStaticMarkup(button))).toEqual(
        looksOf(renderToStaticMarkup(link)),
      );
    }
  });

  test("lends its look to a link that should look like a button", () => {
    expect(looksOf(`<a class="${buttonLook("outline", "compact")}">`)).toEqual([
      "button",
      "compact",
      "outline",
    ]);
  });

  test("keeps the page's own classes beside its look", () => {
    expect(
      classesOf(renderToStaticMarkup(<Button className="shrink-0">Go</Button>)),
    ).toContain("shrink-0");
  });

  test("when busy keeps its words, becomes unavailable, and shows the thinking mark before them", () => {
    const html = renderToStaticMarkup(<Button busy>Send</Button>);

    expect(html).toMatch(/^<button [^>]*aria-disabled="true"/);
    expect(html).toMatch(
      /<span class="_mark_[^"]*" aria-hidden="true"><span><\/span><span><\/span><span><\/span><\/span>Send<\/button>$/,
    );
  });

  test("shows no mark and stays available until it is busy", () => {
    const html = renderToStaticMarkup(<Button>Send</Button>);

    expect(html).not.toContain("aria-disabled");
    expect(html).not.toContain("_mark_");
  });
});

describe("an arrow after a button's words (§4.6)", () => {
  test("a link out of the site carries the north-east arrow and says so to a screen reader", () => {
    const html = renderToStaticMarkup(
      <ButtonLink href="https://example.com/" variant="secondary">
        His classes
      </ButtonLink>,
    );

    expect(html).toMatch(/^<a [^>]*href="https:\/\/example\.com\/"/);
    expect(html).toContain('rel="noopener"');
    expect(html).toMatch(
      /<span>His classes<\/span><svg [^>]*aria-hidden="true"[^>]*><path d="M7 17 17 7M8.5 7H17v8.5"><\/path><\/svg><span class="sr-only"> \(another site\)<\/span><\/a>$/,
    );
  });

  test("a link within the site draws nothing after its words", () => {
    expect(
      renderToStaticMarkup(
        <ButtonLink href="/access">Ask for access</ButtonLink>,
      ),
    ).toMatch(/<span>Ask for access<\/span><\/a>$/);
  });

  test("no button link within the site is given an arrow: only Next and Go on, which move the Lesson forward, carry one", () => {
    const given = siteSourceFiles()
      .filter((file) => file.endsWith(".tsx"))
      .flatMap((file) =>
        [...readSource(file).matchAll(/<ButtonLink\b[^>]*?icon=\{<Arrow/g)].map(
          () => file,
        ),
      );
    expect(given).toEqual([]);
  });
});
