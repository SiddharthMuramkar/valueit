// Guard: links in running text, the focus ring, selection, cursors and the
// flash of an in-page jump are the ones the Ledger spec gives (docs/design-
// spec.md §6.2, §4.7 and §4.5): in TextLink's stylesheet, and in the base
// rules of src/app/globals.css that every page shares.

import { describe, expect, test } from "vitest";
import { readSource } from "../content/source-scan";
import { cssRules, declared } from "./css-rules";

const textLink = cssRules(readSource("src/site/ui/TextLink.module.css"));
const globals = readSource("src/app/globals.css");
const base = cssRules(
  [...globals.matchAll(/@layer base \{([\s\S]*?)\n\}/g)]
    .map((block) => block[1])
    .join("\n"),
);

const hoverMedia = "(hover: hover)";

describe("a link in running text (§6.2)", () => {
  const looks = [
    { name: "TextLink", rules: textLink, link: ".link" },
    { name: "a plain <a>", rules: base, link: "a:not([class])" },
  ];

  for (const { name, rules, link } of looks) {
    const at = (state: string, media?: string) =>
      declared(rules, (selector, inside) => {
        return selector === `${link}${state}` && inside === media;
      });

    test(`${name}: ink, underlined 1px in the edge colour, 0.22em below`, () => {
      expect(Object.fromEntries(at(""))).toMatchObject({
        color: "var(--color-accent-text)",
        "text-decoration-line": "underline",
        "text-decoration-color": "var(--color-edge)",
        "text-decoration-thickness": "1px",
        "text-underline-offset": "0.22em",
      });
    });

    test(`${name}: under a pointer the underline turns ink and 2px`, () => {
      expect(Object.fromEntries(at(":hover", hoverMedia))).toEqual({
        "text-decoration-color": "var(--color-ink)",
        "text-decoration-thickness": "2px",
      });
    });

    test(`${name}: the same once visited, quiet ink while pressed`, () => {
      expect(at(":visited").get("color")).toBe("var(--color-accent-text)");
      expect(at(":active").get("color")).toBe("var(--color-ink-quiet)");
    });
  }

  test("the colour of links in running text is ink", () => {
    expect(readSource("src/styles/royal.css")).toMatch(
      /--color-accent-text: var\(--color-ink\);/,
    );
  });
});

describe("focus, selection and cursors (§4.7)", () => {
  test("one focus ring everywhere: 2px of ink, 2px off", () => {
    expect(
      Object.fromEntries(
        declared(base, (selector, media) => {
          return selector === ":focus-visible" && media === undefined;
        }),
      ),
    ).toEqual({
      outline: "2px solid var(--color-ink)",
      "outline-offset": "2px",
    });
  });

  test("no part of the page colours a ring of its own, as stages once did", () => {
    const rings = base
      .filter((rule) => rule.media === undefined)
      .filter((rule) => {
        const outline = rule.declarations.get("outline");
        return (
          rule.declarations.has("outline-color") ||
          (outline !== undefined && outline !== "none")
        );
      })
      .flatMap((rule) => rule.selectors);
    expect(rings).toEqual([":focus-visible"]);
  });

  test("selection takes the strong wash and leaves the words their colour", () => {
    expect(
      Object.fromEntries(
        declared(base, (selector) => selector === "::selection"),
      ),
    ).toEqual({ "background-color": "var(--color-wash-strong)" });
  });

  test("anything pressable shows the pointer, and an unavailable one the default cursor", () => {
    const pointer = base.filter(
      (rule) => rule.declarations.get("cursor") === "pointer",
    );
    const pressable = pointer.flatMap((rule) => rule.selectors).join(" ");
    for (const thing of [
      "button",
      '[role="button"]',
      '[role="tab"]',
      "summary",
    ]) {
      expect(pressable).toContain(thing);
    }
    const unavailable = base.filter(
      (rule) => rule.declarations.get("cursor") === "default",
    );
    expect(unavailable.flatMap((rule) => rule.selectors).join(" ")).toMatch(
      /:disabled, \[aria-disabled="true"\]/,
    );
  });

  test("not-allowed is left to the recording's message box", () => {
    const owned = [
      "src/app/globals.css",
      "src/site/ui/ButtonLink.module.css",
      "src/site/ui/TextLink.module.css",
      "src/site/ui/Tag.module.css",
      "src/components/ui/button.tsx",
      "src/components/ui/card.tsx",
    ];
    for (const file of owned) {
      expect(readSource(file), file).not.toMatch(/not-allowed/);
    }
  });
});

describe("an in-page jump (§4.5)", () => {
  const flash = declared(base, (selector) => selector.includes(":target"));

  test("flashes its heading: from the strong wash to clear over 1.2s", () => {
    expect(flash.get("animation")).toMatch(/^target-flash 1\.2s /);
    const keyframes = /@keyframes target-flash \{([\s\S]*?)\n\}/.exec(
      globals,
    )?.[1];
    expect(keyframes?.replace(/\s+/g, " ").trim()).toBe(
      "from { background-color: var(--color-wash-strong); }",
    );
  });

  test("lands on a heading or a question, or the h2 of a section, never the whole page", () => {
    const targets = base
      .filter((rule) => rule.selectors.some((s) => s.includes(":target")))
      .flatMap((rule) => rule.selectors);
    expect(targets).toEqual([
      ":is(h1, h2, h3, h4, dt):target",
      "section:target h2:not([data-stage] *)",
    ]);
  });
});
