// Guard: the space and layout the Ledger spec gives (docs/design-spec.md
// §4.3, §6.8): how far apart sections stand at each window width; how a
// column stays in view beside its stage (asked for, from a 64rem page, at the
// start of its row, at one offset under the header, and only once it fits);
// and the table look, whose header row can stay in view.
//
// No page asks for a column that stays in view or draws the table look yet
// (each page's own ticket does), so their rules are read from their
// stylesheets here. What pages already draw is measured in the browser, in
// tests/e2e/site/layout.spec.ts.

import postcss, { type AtRule, type Rule as CssRule, type Node } from "postcss";
import { describe, expect, test } from "vitest";
import { readSource } from "./content/source-scan";

const royal = postcss.parse(readSource("src/styles/royal.css"));

/**
 * What a custom property of :root comes to in a window this many rem wide:
 * the plain :root block, then each `@media (width >= …rem)` step the window
 * reaches, in order, with every var() followed to its value.
 */
function atWidth(name: string, windowRem: number): string {
  const values = new Map<string, string>();
  royal.walkRules(":root", (rule) => {
    if (rule.parent?.type === "atrule") {
      const media = rule.parent as AtRule;
      const least = media.params.match(/^\(width >= ([\d.]+)rem\)$/);
      if (media.name !== "media" || !least) return;
      if (windowRem < Number(least[1])) return;
    }
    rule.walkDecls((declaration) => {
      values.set(declaration.prop, declaration.value);
    });
  });
  const follow = (value: string): string =>
    value.replace(/var\((--[\w-]+)\)/g, (_, inner: string) =>
      follow(values.get(inner) ?? `(no ${inner})`),
    );
  return follow(values.get(name) ?? `(no ${name})`);
}

/** A length in rem, or a calc() that adds lengths in rem, as a number of rem. */
function rem(length: string): number {
  const terms = length.replace(/^calc\((.*)\)$/, "$1").split("+");
  return terms.reduce((total, term) => {
    const match = term.trim().match(/^([\d.]+)rem$/);
    if (!match)
      throw new Error(`Not a length in rem: "${term}" in "${length}"`);
    return total + Number(match[1]);
  }, 0);
}

type Rule = {
  /** The at-rules it sits in, outermost first: "@container page (width >= 64rem)". */
  context: string;
  /** Its selector, with any nesting written out: ".table thead th". */
  selector: string;
  declarations: Record<string, string>;
};

/** A nested rule's selector written out in full, `&` standing for its parent's. */
function fullSelector(rule: CssRule): string {
  if (rule.parent?.type !== "rule") return rule.selector;
  const outer = fullSelector(rule.parent as CssRule);
  return rule.selector.includes("&")
    ? rule.selector.replaceAll("&", outer)
    : `${outer} ${rule.selector}`;
}

/** Every rule of a stylesheet, with the at-rules around it and its own declarations. */
function rulesOf(file: string): Rule[] {
  const rules: Rule[] = [];
  postcss.parse(readSource(file)).walkRules((rule) => {
    const context: string[] = [];
    for (let at: Node | undefined = rule.parent; at; at = at.parent) {
      if (at.type === "atrule") {
        const atRule = at as AtRule;
        context.unshift(`@${atRule.name} ${atRule.params}`);
      }
    }
    const declarations: Record<string, string> = {};
    rule.each((node) => {
      if (node.type === "decl") declarations[node.prop] = node.value;
    });
    rules.push({
      context: context.join(" "),
      selector: fullSelector(rule),
      declarations,
    });
  });
  return rules;
}

const phone = 390 / 16;
const tablet = 820 / 16;
const laptop = 1180 / 16;

const twoColumns = "@container page (width >= 64rem)";

describe("sections stand closer", () => {
  test("3rem apart on a phone, 4rem from a 40rem window, 6rem from 64rem", () => {
    expect(atWidth("--section-space", phone)).toBe("3rem");
    expect(atWidth("--section-space", tablet)).toBe("4rem");
    expect(atWidth("--section-space", laptop)).toBe("6rem");
  });
});

describe("a column that stays in view", () => {
  const column = rulesOf("src/site/ui/StickyColumn.module.css");

  test("stops at one offset for every page: --s5 under the 64px header", () => {
    expect(rem(atWidth("--sticky-top", laptop))).toBe(5.5);
  });

  test("sits at the start of its row and stops at that offset, from a 64rem page", () => {
    expect(
      column.filter(
        (rule) =>
          rule.context === twoColumns &&
          rule.declarations["align-self"] === "start" &&
          rule.declarations["inset-block-start"] === "var(--sticky-top)",
      ),
    ).toHaveLength(1);
  });

  test("sticks only in two columns, and only once the browser has found that it fits", () => {
    const sticking = column.filter(
      (rule) => rule.declarations.position === "sticky",
    );
    expect(sticking.length).toBeGreaterThan(0);
    for (const rule of sticking) {
      expect(rule.context).toBe(twoColumns);
      expect(rule.selector).toContain("[data-fits]");
    }
  });
});

describe("the table look", () => {
  const table = rulesOf("src/site/ui/Table.module.css");
  const declared = (selector: string) =>
    table.find((rule) => rule.selector === selector && rule.context === "")
      ?.declarations;

  test("sets its cells at the body size, in ink", () => {
    expect(declared(".table")).toMatchObject({
      "font-size": "var(--text-body)",
      color: "var(--color-ink)",
    });
  });

  test("draws its header row small and quiet, over a 1px edge rule", () => {
    expect(declared(".table thead th")).toMatchObject({
      "font-size": "var(--text-micro)",
      "font-weight": "var(--font-weight-ui)",
      color: "var(--color-ink-quiet)",
      "border-block-end": "1px solid var(--color-edge)",
    });
  });

  test("rules its body rows apart in line", () => {
    expect(
      table.some(
        (rule) =>
          rule.selector.startsWith(".table tbody") &&
          rule.declarations["border-block-start"] ===
            "1px solid var(--color-line)",
      ),
    ).toBe(true);
  });

  test("can keep its header row in view under the site's header, from a 64rem page", () => {
    const sticking = table.filter(
      (rule) => rule.declarations.position === "sticky",
    );
    expect(sticking).toHaveLength(1);
    expect(sticking[0]).toMatchObject({
      context: twoColumns,
      selector: ".stickyHead thead th",
      declarations: {
        "inset-block-start": "var(--header-height)",
        "background-color": "var(--color-canvas)",
      },
    });
  });

  test("then stops what is scrolled to in its rows below that header row, not under it", () => {
    const margin = table.find(
      (rule) =>
        rule.context === twoColumns &&
        rule.selector.startsWith(".stickyHead tbody"),
    )?.declarations["scroll-margin-block-start"];
    expect(rem(margin ?? "")).toBeGreaterThanOrEqual(2.25);
  });
});
