// Guard: every action's look is the one the Ledger spec gives (docs/design-
// spec.md §6.1 and §6.10), in the stylesheet the site's buttons, the shared
// Button and the Lesson's buttons follow: src/site/ui/ButtonLink.module.css.
// The browser check of the same look is tests/e2e/site/buttons-and-links.spec.ts.

import { describe, expect, test } from "vitest";
import { readSource } from "../content/source-scan";
import { type CssRule, cssRules, declared, layersOf } from "./css-rules";

const source = readSource("src/site/ui/ButtonLink.module.css");
const rules = cssRules(source);

const hoverMedia = "(hover: hover)";

/** Not for an unavailable button: a selector that leaves both kinds out. */
function leavesOutUnavailable(selector: string): boolean {
  return /:not\(:disabled, \[aria-disabled="true"\]\)/.test(selector);
}

function rest(look: string) {
  return declared(rules, (selector, media) => {
    return selector === `.${look}` && media === undefined;
  });
}

function hover(look: string) {
  return declared(rules, (selector, media) => {
    return selector.startsWith(`.${look}:hover`) && media === hoverMedia;
  });
}

function pressed(look: string) {
  return declared(rules, (selector, media) => {
    return selector.startsWith(`.${look}:active`) && media === undefined;
  });
}

function selectorsWith(part: string): { selector: string; rule: CssRule }[] {
  return rules.flatMap((rule) =>
    rule.selectors
      .filter((selector) => selector.includes(part))
      .map((selector) => ({ selector, rule })),
  );
}

describe("three strengths", () => {
  test("primary is an ink fill with on-accent words, lighter under the pointer, darker pressed", () => {
    expect(rest("primary").get("background-color")).toBe("var(--color-accent)");
    expect(rest("primary").get("color")).toBe("var(--color-on-accent)");
    expect(hover("primary").get("background-color")).toBe(
      "var(--color-accent-hi)",
    );
    expect(pressed("primary").get("background-color")).toBe(
      "var(--color-accent-lo)",
    );
  });

  test("secondary is an edge with ink words and no fill: the wash under the pointer, the strong wash pressed", () => {
    expect(rest("button").get("color")).toBe("var(--color-ink)");
    expect(rest("button").get("background-color")).toBe("transparent");
    expect(rest("outline").get("border-color")).toBe("var(--color-edge)");
    expect(hover("outline").get("background-color")).toBe("var(--color-wash)");
    expect(pressed("outline").get("background-color")).toBe(
      "var(--color-wash-strong)",
    );
  });

  test("quiet is a wash with ink words and no edge: the strong wash under the pointer", () => {
    expect(rest("button").get("border")).toBe("1px solid transparent");
    expect(rest("quiet").get("background-color")).toBe("var(--color-wash)");
    expect(rest("quiet").has("border-color")).toBe(false);
    expect(hover("quiet").get("background-color")).toBe(
      "var(--color-wash-strong)",
    );
  });
});

describe("states", () => {
  test("hover is for a pointer only, a change of fill within 140ms, and the inset ring is gone", () => {
    const hovers = selectorsWith(":hover");
    expect(hovers.length).toBeGreaterThan(0);
    for (const { selector, rule } of hovers) {
      expect(rule.media, selector).toBe(hoverMedia);
      expect(leavesOutUnavailable(selector), selector).toBe(true);
    }
    expect(rest("button").get("transition")).toContain(
      "background-color var(--t-fast)",
    );
    expect(rules.filter((rule) => rule.declarations.has("box-shadow"))).toEqual(
      [],
    );
  });

  test("pressing moves a button 1px down", () => {
    expect(pressed("button").get("translate")).toBe("0 1px");
    for (const { selector } of selectorsWith(":active")) {
      expect(leavesOutUnavailable(selector), selector).toBe(true);
    }
  });

  test("an unavailable button stays in the tab order: a line edge, edge-coloured words, no fill, the default cursor", () => {
    const unavailable = declared(
      rules,
      (selector, media) =>
        selector === '.button[aria-disabled="true"]' && media === undefined,
    );
    expect(Object.fromEntries(unavailable)).toEqual({
      "border-color": "var(--color-line)",
      "background-color": "transparent",
      color: "var(--color-edge)",
      cursor: "default",
    });
  });

  test("a busy button shows the thinking mark before its words: three bars, 4px tall and 1px apart, 16, 12 and 8px wide from the bottom up, in quiet ink", () => {
    const mark = rest("mark");
    expect(mark.get("flex-direction")).toBe("column-reverse");
    expect(mark.get("gap")).toBe("1px");
    const bar = declared(rules, (selector, media) => {
      return selector === ".mark > span" && media === undefined;
    });
    expect(bar.get("block-size")).toBe("4px");
    expect(bar.get("background-color")).toBe("var(--color-ink-quiet)");
    expect(bar.get("animation")).toMatch(/^1\.6s /);
    const widths = [1, 2, 3].map((n) =>
      declared(rules, (selector) => {
        return selector === `.mark > span:nth-child(${n})`;
      }).get("inline-size"),
    );
    expect(widths).toEqual(["16px", "12px", "8px"]);
  });

  test("with reduced motion the mark's bars stand still", () => {
    expect(
      declared(rules, (selector, media) => {
        return (
          selector === ".mark > span" &&
          media === "(prefers-reduced-motion: reduce)"
        );
      }).get("animation"),
    ).toBe("none");
  });

  test("the focus ring is the one every part shares", () => {
    expect(rules.filter((rule) => rule.declarations.has("outline"))).toEqual(
      [],
    );
  });
});

describe("sizes, type and shape", () => {
  test("regular is 44px tall with 1.5rem sides", () => {
    expect(rest("regular").get("min-block-size")).toBe("var(--target)");
    expect(rest("regular").get("padding-inline")).toBe("var(--s5)");
  });

  test("words too long for a narrow page wrap and the button grows; a compact one keeps one line", () => {
    expect(rest("button").has("white-space")).toBe(false);
    expect(rest("button").get("text-align")).toBe("center");
    expect(rest("compact").get("white-space")).toBe("nowrap");
  });

  test("compact is 36px to see and 44px to press", () => {
    expect(rest("compact").get("block-size")).toBe("2.25rem");
    expect(
      declared(rules, (selector) => selector === ".compact::after").get(
        "inset",
      ),
    ).toBe("-0.25rem 0");
  });

  test("the words are Inter at the ui size and the strong weight, in a radius of 8", () => {
    const button = rest("button");
    expect(button.get("font-size")).toBe("var(--text-ui)");
    expect(button.get("font-weight")).toBe("var(--font-weight-strong)");
    expect(button.get("border-radius")).toBe("var(--radius-2)");
  });
});

test("the look sits in Tailwind's components layer, under the utilities, so the classes a call site passes still place or adjust a button", () => {
  // Tailwind's order first, then every rule in one components block: a page
  // that loads this file before the globals still places the layer rightly.
  expect(layersOf(source)).toEqual([
    "properties, theme, base, components, utilities",
    "components",
  ]);
  expect(readSource("node_modules/tailwindcss/index.css")).toMatch(
    /^@layer theme, base, components, utilities;$/m,
  );
});
