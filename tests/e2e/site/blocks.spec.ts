import { expect, type Page, test } from "@playwright/test";
import { home } from "../../../src/site/content/home";
import { sampleLesson } from "../../../src/site/content/sample-lesson";
import { words } from "../../../src/site/kit/words";
import { scrollThrough, settle } from "./visit";

// Ledger's blocks (§7.2) as a browser draws them: a flat face with a 1px
// edge inside a seam of the stage, rounded at a stack's free end, no top
// and no side; every name drawn whole or not at all; depth only in the hand.

const pages = ["/widgets", "/", "/course", "/sample-lesson"] as const;

const widths = [
  { name: "1180 wide", width: 1180, height: 820 },
  { name: "390 wide", width: 390, height: 844 },
];

const schemes = ["light", "dark"] as const;

/**
 * Every Widget built and still: scrolled through, its arrival finished. Only
 * the Widgets' own animations count: the header's hairline follows the
 * scroll, so it never finishes.
 */
async function arrive(page: Page, path: string) {
  await page.goto(path);
  await settle(page);
  await scrollThrough(page);
  await page.waitForFunction(() =>
    [...document.querySelectorAll("figure[data-widget]")].every((figure) =>
      figure
        .getAnimations({ subtree: true })
        .every((each) => each.playState !== "running"),
    ),
  );
}

/**
 * Checks every solid block of every Widget on the page and returns what is
 * wrong, one line each. A solid block has a size and a series; holes,
 * slots, plans and blocks at zero are drawn their own ways.
 */
function blockProblems(): string[] {
  const problems: string[] = [];
  const skip = /^(?:head:|equals|end:|slot:|hole:|tick:|drop:)/;
  const probe = (inside: Element, colour: string) => {
    const span = document.createElement("span");
    span.style.color = colour;
    inside.append(span);
    const found = getComputedStyle(span).color;
    span.remove();
    return found;
  };
  const px = (value: string) => Number.parseFloat(value) || 0;

  for (const figure of document.querySelectorAll<HTMLElement>(
    "figure[data-widget]",
  )) {
    const id = figure.dataset.widget ?? "";
    const onPage = id === "course-scale" || id === "lesson-minutes";
    const ground = probe(
      figure,
      onPage ? "var(--color-canvas)" : "var(--color-raised)",
    );
    const solid: { block: HTMLElement; face: HTMLElement }[] = [];

    for (const block of figure.querySelectorAll<HTMLElement>("[data-spring]")) {
      const key = block.dataset.spring ?? "";
      if (!key || skip.test(key)) continue;
      if (block.closest("[data-hole], [data-empty], [data-loss], [data-plan]"))
        continue;
      const series =
        block.closest<HTMLElement>("[data-series]")?.dataset.series;
      if (!series) continue;
      const face =
        block.dataset.series && block.firstElementChild instanceof HTMLElement
          ? block.firstElementChild
          : block;
      const look = getComputedStyle(face);
      // Slabs draw their own faces; a face with no fill is not a solid one.
      if (look.backgroundColor === "rgba(0, 0, 0, 0)") continue;
      if (face.getBoundingClientRect().width === 0) continue;
      solid.push({ block, face });
      const where = `${id} ${key}`;

      const edge = probe(figure, `var(--color-${series}-edge)`);
      if (!look.boxShadow.startsWith(`${edge} 0px 0px 0px 1px inset`)) {
        problems.push(`${where}: edge is "${look.boxShadow}", not ${edge}`);
      }

      const widths = [
        look.borderTopWidth,
        look.borderRightWidth,
        look.borderBottomWidth,
        look.borderLeftWidth,
      ].map(px);
      const [top, right, bottom, left] = widths;
      const standing = top === 1 && bottom === 1 && left === 0 && right === 0;
      const lying = left === 1 && right === 1 && top === 0 && bottom === 0;
      if (!standing && !lying) {
        problems.push(`${where}: seams are ${widths.join(" ")}`);
      } else {
        const seam = standing ? look.borderTopColor : look.borderLeftColor;
        if (seam !== ground) {
          problems.push(`${where}: seam is ${seam}, not the stage's ${ground}`);
        }
      }

      for (const pseudo of ["::before", "::after"]) {
        const transform = getComputedStyle(block, pseudo).transform;
        const matrix = transform.match(/^matrix\(([^)]+)\)$/)?.[1];
        const [, b, c] = (matrix ?? "1, 0, 0, 1").split(",").map(Number);
        if (b !== 0 || c !== 0) {
          problems.push(`${where}: ${pseudo} is skewed, a top or side face`);
        }
      }
    }

    // The free end of each stack is rounded; nothing else on it is.
    const wells = new Map<
      Element,
      { block: HTMLElement; face: HTMLElement }[]
    >();
    for (const each of solid) {
      const well = each.block.parentElement;
      if (!well) continue;
      wells.set(well, [...(wells.get(well) ?? []), each]);
    }
    for (const [well, blocks] of wells) {
      const standing =
        getComputedStyle(blocks[0].face).borderTopWidth === "1px";
      const reach = (element: Element) => {
        const box = element.getBoundingClientRect();
        return standing ? -box.top : box.right;
      };
      const back = (element: Element) => {
        const box = element.getBoundingClientRect();
        return standing ? box.bottom : -box.left;
      };
      const growsBack = (element: Element) =>
        !standing && !!element.closest('[data-role="cost"], [data-fall]');
      const far = blocks.reduce((best, each) =>
        (growsBack(each.block) ? back(each.block) : reach(each.block)) >
        (growsBack(best.block) ? back(best.block) : reach(best.block))
          ? each
          : best,
      );
      const passed = [...well.children].some(
        (piece) =>
          piece !== far.block &&
          piece.matches("[data-hole], [data-spring^='hole:']") &&
          reach(piece) > reach(far.block) + 0.5,
      );
      for (const { block, face } of blocks) {
        const look = getComputedStyle(face);
        const corners = [
          look.borderTopLeftRadius,
          look.borderTopRightRadius,
          look.borderBottomRightRadius,
          look.borderBottomLeftRadius,
        ].map(px);
        const where = `${id} ${block.dataset.spring}`;
        const expected =
          block === far.block && !passed
            ? standing
              ? [6, 6, 0, 0]
              : growsBack(block)
                ? [6, 0, 0, 6]
                : [0, 6, 6, 0]
            : [0, 0, 0, 0];
        if (corners.join() !== expected.join()) {
          problems.push(
            `${where}: corners ${corners.join(" ")}, not ${expected.join(" ")}`,
          );
        }
      }
    }

    // Every word on a face is drawn whole, or not at all, at full strength.
    for (const { face } of solid) {
      const box = face.getBoundingClientRect();
      const walker = document.createTreeWalker(face, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent?.trim();
        const parent = node.parentElement;
        if (!text || !parent || parent.checkVisibility() === false) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const drawn = range.getBoundingClientRect();
        if (drawn.width === 0) continue;
        const inside =
          drawn.left >= box.left - 0.5 &&
          drawn.right <= box.right + 0.5 &&
          drawn.top >= box.top - 0.5 &&
          drawn.bottom <= box.bottom + 0.5;
        const outside =
          drawn.right <= box.left ||
          drawn.left >= box.right ||
          drawn.bottom <= box.top ||
          drawn.top >= box.bottom;
        if (!inside && !outside) {
          problems.push(`${id}: "${text}" is cut by its face`);
        }
        if (!inside) continue;
        for (
          let at: Element | null = parent;
          at && at !== face.parentElement;
          at = at.parentElement
        ) {
          if (getComputedStyle(at).opacity !== "1") {
            problems.push(`${id}: "${text}" is drawn below full strength`);
            break;
          }
        }
      }
    }
  }
  return problems;
}

for (const path of pages) {
  test.describe(path, () => {
    for (const colorScheme of schemes) {
      test.describe(`in ${colorScheme === "light" ? "Paper" : "Slate"}`, () => {
        test.use({ colorScheme });

        for (const { name, width, height } of widths) {
          test(`every block is flat, edged, seamed and named whole at ${name}`, async ({
            page,
          }) => {
            await page.setViewportSize({ width, height });
            await arrive(page, path);
            expect(await page.evaluate(blockProblems)).toEqual([]);
          });
        }
      });
    }
  });
}

test.describe("a block in the hand", () => {
  test.use({ viewport: { width: 1180, height: 820 } });

  test("hover lengthens the grip and lightens the face; held, it lifts 2px with the lift shadow", async ({
    page,
  }) => {
    await arrive(page, "/widgets");
    const block = page
      .locator('figure[data-widget="balance-sheet"]')
      .first()
      .locator("[data-grip]")
      .first();
    await block.scrollIntoViewIfNeeded();
    const look = () =>
      block.evaluate((element) => {
        const grip = element.querySelector(":scope > span");
        const face = element.firstElementChild;
        return {
          pill: grip ? getComputedStyle(grip, "::before").width : "",
          face: face ? getComputedStyle(face).backgroundColor : "",
        };
      });
    const rest = await look();
    expect(rest.pill).toBe("28px");

    await block.hover();
    await expect.poll(async () => (await look()).pill).toBe("36px");
    expect((await look()).face).not.toBe(rest.face);
    await expect(block).toHaveCSS("translate", "none");

    await page.mouse.down();
    await expect(block).toHaveAttribute("data-held", "true");
    await expect(block).toHaveCSS("translate", "0px -2px");
    await expect(block).not.toHaveCSS("box-shadow", "none");
    await page.mouse.up();
    await expect(block).not.toHaveAttribute("data-held", "true");
  });

  test("a pressed coloured word rings its block in ink; the others fall back", async ({
    page,
  }) => {
    await arrive(page, "/");
    const teacher = page.getByRole("region", { name: home.teacher.h2 });
    await teacher
      .getByRole("button", { name: home.teacher.recorded.maya, exact: true })
      .click();
    const split = teacher.locator('figure[data-widget="sale-split"]');
    const lit = split.locator('[data-spring="maya.equity"]');
    await expect(lit).toHaveAttribute("data-lit", "true");
    const ring = await lit.evaluate((element) => {
      const face = element.firstElementChild as Element;
      const ink = document.createElement("span");
      ink.style.color = "var(--color-ink)";
      element.append(ink);
      const colour = getComputedStyle(ink).color;
      ink.remove();
      return { shadow: getComputedStyle(face).boxShadow, colour };
    });
    expect(ring.shadow).toContain(`${ring.colour} 0px 0px 0px 3px inset`);

    // The others fall back: the face fades from its series colour into the
    // stage, and its name turns to ink so it still reads.
    const other = await split
      .locator('[data-spring="bank.owes"]')
      .evaluate((element) => {
        const face = element.firstElementChild as Element;
        const probe = (colour: string) => {
          const span = document.createElement("span");
          span.style.color = colour;
          element.append(span);
          const found = getComputedStyle(span).color;
          span.remove();
          return found;
        };
        return {
          fill: getComputedStyle(face).backgroundColor,
          words: getComputedStyle(face).color,
          series: probe("var(--color-owes)"),
          ink: probe("var(--color-ink)"),
        };
      });
    expect(other.fill).not.toBe(other.series);
    expect(other.words).toBe(other.ink);
  });
});

test.describe("a Widget held for a question", () => {
  test.use({ viewport: { width: 1180, height: 820 } });

  test("shows its names and known totals, withholds only the shares, and prints what a screen reader hears", async ({
    page,
  }) => {
    await arrive(page, "/");
    const held = page
      .getByRole("region", { name: home.wrong.h2 })
      .locator('figure[data-widget="sale-split"]');
    const w = words["sale-split"];
    for (const shown of [
      w.paidIn,
      "11,000",
      w.soldFor,
      "8,000",
      w.bankPutIn,
      w.mayaPutIn,
      `${w.bank} ?`,
      `${w.maya} ?`,
    ]) {
      await expect(held.getByText(shown, { exact: true })).toBeVisible();
    }
    const told = held.getByText(/Shares hidden until you pick\.$/);
    await expect(told).toBeVisible();
    await expect(told).toHaveCSS("font-size", "12.5px");
    for (const slot of await held
      .locator("[data-spring^='slot:'][data-withheld]")
      .all()) {
      await expect(slot).toHaveCSS(
        "background-image",
        /repeating-linear-gradient/,
      );
    }
    await expect(
      held.locator("[data-spring^='slot:'][data-withheld]"),
    ).toHaveCount(2);
  });

  test("in the sample Lesson it keeps its control in view", async ({
    page,
  }) => {
    await arrive(page, "/sample-lesson");
    await page
      .getByRole("list", { name: sampleLesson.controls.name })
      .getByRole("button", { name: "5", exact: true })
      .click();
    const held = page.locator('figure[data-widget="sale-split"]');
    await expect(held).toHaveAttribute("data-build", "plan");
    const price = held.getByRole("slider", {
      name: words["sale-split"].controls.price.label,
    });
    await expect(price).toBeVisible();
    await expect(held.locator("[data-control]").first()).toHaveCSS(
      "opacity",
      "1",
    );
  });
});

test.describe("the Course pictures", () => {
  for (const id of ["course-scale", "lesson-minutes"]) {
    test(`${id} counts on clear stage, with no box behind the counts`, async ({
      page,
    }) => {
      await arrive(page, "/course");
      const covers = await page
        .locator(`figure[data-widget="${id}"] [data-spring^="head:"] > *`)
        .evaluateAll((heads) =>
          heads.map((each) => getComputedStyle(each).backgroundColor),
        );
      expect(covers.length).toBeGreaterThan(0);
      expect(covers.filter((each) => each !== "rgba(0, 0, 0, 0)")).toEqual([]);
    });
  }
});
