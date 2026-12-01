import { expect, type Locator, type Page, test } from "@playwright/test";
import { settle } from "./visit";

// The scale a Student reads amounts off (§7.3), as a browser lays it out: no
// dots anywhere; standing, one floor and rules at round amounts across both
// stacks and the gap between them, each amount printed in the gutter level
// with its line, the totals over the top of the scale on clear stage, and
// the Ledger and the controls starting on the stacks' left edge; lying down,
// the first, middle and last amounts under the bars.

const laptop = { width: 1180, height: 820 };
const phone = { width: 390, height: 844 };

// Everything there at once, so nothing is measured mid-flight.
test.use({ reducedMotion: "reduce" });

/** The first Widget of a kind on /widgets, scrolled into view. */
async function sample(page: Page, id: string): Promise<Locator> {
  await page.goto("/widgets");
  await settle(page);
  const figure = page.locator(`figure[data-widget="${id}"]`).first();
  await figure.scrollIntoViewIfNeeded();
  await expect(figure).toHaveAttribute("data-build", "done");
  return figure;
}

type Box = { left: number; right: number; top: number; bottom: number };

/** Where every part of a standing scale is drawn, and what it lines up with. */
function standingScale(root: Element) {
  const box = (element: Element): Box => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return { left, right, top, bottom };
  };
  const colour = (value: string) => {
    const probe = document.createElement("span");
    probe.style.color = value;
    root.append(probe);
    const found = getComputedStyle(probe).color;
    probe.remove();
    return found;
  };
  const scale = root.querySelector('[data-scale="standing"]');
  if (!scale) throw new Error("no standing scale");
  const parts = [...scale.children];
  const lines = parts
    .filter((part) => !part.textContent)
    .map((part) => {
      const look = getComputedStyle(part);
      return {
        ...box(part),
        width: look.borderTopWidth,
        colour: look.borderTopColor,
      };
    });
  const blocks = [
    ...root.querySelectorAll<HTMLElement>("[data-spring][data-series]"),
  ]
    .filter((block) => !block.dataset.spring?.startsWith("end:"))
    .map(box);
  const ledger = [...root.children].find((child) =>
    child.querySelector("[data-ledger-row]"),
  );
  const control = root.querySelector("[data-control]");
  return {
    scale: box(scale),
    rules: lines.filter((line) => line.colour === colour("var(--color-line)")),
    floors: lines.filter((line) => line.colour === colour("var(--color-edge)")),
    figures: parts
      .filter((part) => part.textContent)
      .map((part) => ({ text: part.textContent ?? "", ...box(part) })),
    stacks: {
      left: Math.min(...blocks.map((each) => each.left)),
      right: Math.max(...blocks.map((each) => each.right)),
    },
    // The top of each stack, a stack being the blocks that share a left edge.
    tops: [
      ...blocks
        .reduce(
          (stacks, each) =>
            stacks.set(
              Math.round(each.left),
              Math.min(stacks.get(Math.round(each.left)) ?? each.top, each.top),
            ),
          new Map<number, number>(),
        )
        .values(),
    ],
    heads: [...root.querySelectorAll('[data-spring^="head:"]')].map(box),
    ends: [...root.querySelectorAll('[data-spring^="end:"]')].map(box),
    widget: box(root),
    padding: Number.parseFloat(getComputedStyle(root).paddingLeft),
    ledger: ledger ? box(ledger) : null,
    gutter: ledger
      ? getComputedStyle(ledger).getPropertyValue("--scale-gutter").trim()
      : "",
    control: control ? box(control) : null,
  };
}

const middle = (each: Box) => (each.top + each.bottom) / 2;

test.describe("no dots", () => {
  for (const viewport of [laptop, phone]) {
    test.describe(`${viewport.width} wide`, () => {
      test.use({ viewport });

      for (const path of ["/widgets", "/course"]) {
        test(`no Widget on ${path} draws a dot grid or a dotted line`, async ({
          page,
        }) => {
          await page.goto(path);
          await settle(page);
          const dotted = await page.evaluate(() => {
            const found: string[] = [];
            for (const figure of document.querySelectorAll(
              "figure[data-widget]",
            )) {
              for (const element of figure.querySelectorAll("*")) {
                for (const pseudo of [null, "::before", "::after"]) {
                  const look = getComputedStyle(element, pseudo);
                  const styles = [
                    look.borderTopStyle,
                    look.borderRightStyle,
                    look.borderBottomStyle,
                    look.borderLeftStyle,
                    look.outlineStyle,
                  ];
                  if (
                    look.backgroundImage.includes("radial-gradient") ||
                    styles.includes("dotted")
                  ) {
                    found.push(
                      `${(figure as HTMLElement).dataset.widget} ${element.tagName}${pseudo ?? ""}`,
                    );
                  }
                }
              }
            }
            return found;
          });
          expect(dotted).toEqual([]);
        });
      }
    });
  }
});

test.describe("standing", () => {
  test.use({ viewport: laptop });

  test("the balance sheet: one floor, round rules across both stacks, each amount printed level with its line, the totals over the top", async ({
    page,
  }) => {
    const figure = await sample(page, "balance-sheet");
    const drawn = await figure.evaluate(standingScale);

    // One floor in the edge colour, under both stacks. It is 1.5px, which a
    // screen of one device pixel a CSS pixel draws as one whole pixel.
    expect(drawn.floors).toHaveLength(1);
    const [floor] = drawn.floors;
    expect(floor.width).toMatch(/^1(\.5)?px$/);
    expect(floor.left).toBeLessThanOrEqual(drawn.stacks.left + 0.5);
    expect(floor.right).toBeGreaterThanOrEqual(drawn.stacks.right - 0.5);

    // Three to five 1px rules, each running under both stacks and through
    // the gap between them, none above the top of the scale. The two totals
    // are equal, so the two stacks end on one line.
    expect(drawn.tops).toHaveLength(2);
    expect(Math.abs(drawn.tops[0] - drawn.tops[1])).toBeLessThan(0.5);
    expect(drawn.rules.length).toBeGreaterThanOrEqual(3);
    expect(drawn.rules.length).toBeLessThanOrEqual(5);
    for (const rule of drawn.rules) {
      expect(rule.width).toBe("1px");
      expect(rule.left).toBeLessThanOrEqual(drawn.stacks.left + 0.5);
      expect(rule.right).toBeGreaterThanOrEqual(drawn.stacks.right - 0.5);
      expect(rule.top).toBeGreaterThanOrEqual(drawn.scale.top - 0.5);
    }

    // The 0 and each rule's amount, from the floor up, each level with its
    // line, in the gutter before the first stack and inside the Widget.
    const lines = [floor, ...drawn.rules].sort((a, b) => b.top - a.top);
    const printed = [...drawn.figures].sort((a, b) => b.top - a.top);
    expect(printed.map((each) => each.text)[0]).toBe("0");
    expect(printed).toHaveLength(lines.length);
    for (const [index, each] of printed.entries()) {
      expect(Math.abs(middle(each) - middle(lines[index]))).toBeLessThan(1);
      expect(each.right).toBeLessThanOrEqual(drawn.stacks.left + 0.5);
      expect(each.left).toBeGreaterThanOrEqual(
        drawn.widget.left + drawn.padding - 0.5,
      );
    }
    const amounts = printed.map((each) =>
      Number(each.text.replaceAll(",", "")),
    );
    expect(amounts).toEqual([...amounts].sort((a, b) => a - b));

    // Both totals over the top of the scale, clear of every rule.
    expect(drawn.heads).toHaveLength(2);
    for (const head of drawn.heads) {
      expect(head.bottom).toBeLessThanOrEqual(drawn.scale.top);
    }
  });

  test("the Ledger and the controls start on the stacks' left edge, past the gutter", async ({
    page,
  }) => {
    const figure = await sample(page, "balance-sheet");
    const drawn = await figure.evaluate(standingScale);
    expect(drawn.gutter).not.toBe("");
    expect(drawn.ledger).not.toBeNull();
    expect(drawn.control).not.toBeNull();
    expect(drawn.ledger?.left).toBeCloseTo(drawn.stacks.left, 0);
    expect(drawn.control?.left).toBeCloseTo(drawn.stacks.left, 0);
  });

  test("the payment-order split: the rules run under both columns and the gap, not under the list", async ({
    page,
  }) => {
    const figure = await sample(page, "sale-split");
    const drawn = await figure.evaluate(standingScale);
    expect(drawn.rules.length).toBeGreaterThanOrEqual(3);
    const list = Math.min(...drawn.ends.map((each) => each.left));
    for (const rule of drawn.rules) {
      expect(rule.left).toBeLessThanOrEqual(drawn.stacks.left + 0.5);
      expect(rule.right).toBeGreaterThanOrEqual(drawn.stacks.right - 0.5);
      expect(rule.right).toBeLessThan(list);
    }
    for (const head of drawn.heads) {
      expect(head.bottom).toBeLessThanOrEqual(drawn.scale.top);
    }
  });

  for (const id of [
    "cost-or-estimate",
    "balance-sheet",
    "sale-split",
    "two-machines",
  ]) {
    test(`${id} prints every amount whole in its gutter, inside the Widget`, async ({
      page,
    }) => {
      const figure = await sample(page, id);
      const drawn = await figure.evaluate(standingScale);
      expect(drawn.figures.length).toBeGreaterThanOrEqual(4);
      for (const each of drawn.figures) {
        expect(each.right, each.text).toBeLessThanOrEqual(
          drawn.stacks.left + 0.5,
        );
        expect(each.left, each.text).toBeGreaterThanOrEqual(
          drawn.widget.left + drawn.padding - 0.5,
        );
      }
    });
  }
});

test.describe("lying down", () => {
  test.use({ viewport: phone });

  test("the balance sheet prints the first, middle and last amounts under its bars", async ({
    page,
  }) => {
    const figure = await sample(page, "balance-sheet");
    await expect(figure.locator('[data-scale="standing"]')).toBeHidden();
    const lying = figure.locator('[data-scale="lying"]');
    await expect(lying).toBeVisible();
    const drawn = await figure.evaluate((root) => {
      const box = (element: Element): Box => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return { left, right, top, bottom };
      };
      const blocks = [
        ...root.querySelectorAll("[data-spring][data-series]"),
      ].map(box);
      const scale = root.querySelector('[data-scale="lying"]');
      return {
        bars: {
          left: Math.min(...blocks.map((each) => each.left)),
          bottom: Math.max(...blocks.map((each) => each.bottom)),
        },
        row: scale ? box(scale) : null,
        figures: [...(scale?.children ?? [])].map((each) => ({
          text: each.textContent ?? "",
          ...box(each),
        })),
      };
    });
    expect(drawn.figures).toHaveLength(3);
    const [first, , last] = [...drawn.figures].sort((a, b) => a.left - b.left);
    expect(first.text).toBe("0");
    expect(first.left).toBeCloseTo(drawn.bars.left, 0);
    for (const each of drawn.figures) {
      expect(each.top).toBeGreaterThanOrEqual(drawn.bars.bottom);
      expect(each.right).toBeLessThanOrEqual((drawn.row?.right ?? 0) + 0.5);
    }
    expect(Number(last.text.replaceAll(",", ""))).toBeGreaterThan(0);
  });
});
