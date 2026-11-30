import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { scrollThrough, settle, sitePaths } from "./visit";

// Every public page against WCAG 2.2 A and AA, at a laptop's width and a
// phone's, on a light device (Paper) and a dark one (Slate), and again with
// the system's forced colours; then with reduced motion, nothing may still be
// moving once the page has loaded.

const wcag22 = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

/** Axe's findings, one line each, so a failure names the rule and the place. */
async function violations(page: Page, disable: string[] = []) {
  const results = await new AxeBuilder({ page })
    .withTags(wcag22)
    .disableRules(disable)
    .analyze();
  return results.violations.flatMap((violation) =>
    violation.nodes.map(
      (node) => `${violation.id}: ${node.target.join(" ")} (${violation.help})`,
    ),
  );
}

const widths = [
  { name: "1180 wide", width: 1180, height: 820 },
  { name: "390 wide", width: 390, height: 844 },
];

const schemes = [
  { name: "on a light device", colorScheme: "light" },
  { name: "on a dark device", colorScheme: "dark" },
] as const;

for (const path of sitePaths) {
  test.describe(path, () => {
    for (const { name: device, colorScheme } of schemes) {
      test.describe(device, () => {
        test.use({ colorScheme });

        for (const { name, width, height } of widths) {
          test(`passes axe at ${name}`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await page.goto(path);
            await settle(page);
            expect(await violations(page)).toEqual([]);
          });
        }
      });
    }

    test.describe("with forced colours", () => {
      test.use({ forcedColors: "active" });

      for (const { name, width, height } of widths) {
        test(`passes axe at ${name}`, async ({ page }) => {
          await page.setViewportSize({ width, height });
          await page.goto(path);
          await settle(page);
          // The system picks every colour, so the page's own contrast is moot.
          expect(await violations(page, ["color-contrast"])).toEqual([]);
        });
      }
    });

    test.describe("with reduced motion", () => {
      test.use({ reducedMotion: "reduce" });

      test("nothing is still moving after load", async ({ page }) => {
        await page.goto(path);
        await settle(page);
        // Things that start when they scroll into view must also arrive finished.
        await scrollThrough(page);
        await settle(page);

        const moving = await page.evaluate(() =>
          document
            .getAnimations()
            .filter((animation) => {
              if (animation.playState === "finished") return false;
              if (animation.playState === "idle") return false;
              if (animation.timeline === document.timeline) return true;
              // Tied to scroll, not to time: it is mid-way only when its
              // progress at the current scroll lies strictly between the ends.
              const progress = animation.effect?.getComputedTiming().progress;
              return progress != null && progress > 0 && progress < 1;
            })
            .map((animation) => {
              const target =
                animation.effect instanceof KeyframeEffect
                  ? animation.effect.target
                  : null;
              const where = target
                ? `${target.tagName.toLowerCase()}.${target.getAttribute("class")}`
                : "document";
              const name =
                animation instanceof CSSAnimation
                  ? animation.animationName
                  : animation instanceof CSSTransition
                    ? animation.transitionProperty
                    : animation.id || "script";
              return `${name} on ${where}`;
            }),
        );
        expect(moving).toEqual([]);
      });
    });
  });
}
