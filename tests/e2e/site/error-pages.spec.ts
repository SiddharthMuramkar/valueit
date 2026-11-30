import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { notFound } from "../../../src/site/content/not-found";
import { settle } from "./visit";

// Not found, at an address with nothing on it: against WCAG 2.2 A and AA in
// both colour schemes, at a laptop's width and a phone's; and its picture,
// drawn flat. A signed-out visitor reaches it below a public page.

const nowhere = "/about/no-such-page";

const wcag22 = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

/** Axe's findings, one line each, so a failure names the rule and the place. */
async function violations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(wcag22).analyze();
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

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`Not found in the ${colorScheme} scheme`, () => {
    test.use({ colorScheme });

    for (const { name, width, height } of widths) {
      test(`passes axe at ${name}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        const response = await page.goto(nowhere);
        expect(response?.status()).toBe(404);
        await expect(
          page.getByRole("heading", { level: 1, name: notFound.h1 }),
        ).toBeVisible();
        await settle(page);
        expect(await violations(page)).toEqual([]);
      });
    }
  });
}

test("Not found draws two dashed plans of one height, 0 = 0, with no depth", async ({
  page,
}) => {
  await page.goto(nowhere);
  const picture = page.getByRole("img", { name: notFound.pictureName });
  await expect(picture).toBeVisible();

  const drawn = await picture.evaluate((figure) => {
    const plans = [...figure.querySelectorAll("[data-plan]")];
    const skewed = [...figure.querySelectorAll("*")].filter(
      (part) => getComputedStyle(part).transform !== "none",
    );
    return {
      text: figure.textContent,
      floor: getComputedStyle(figure).borderBottomStyle,
      skewed: skewed.length,
      plans: plans.map((plan) => {
        const look = getComputedStyle(plan);
        return {
          edge: [
            look.borderTopStyle,
            look.borderLeftStyle,
            look.borderRightStyle,
          ],
          fill: look.backgroundColor,
          top: getComputedStyle(plan, "::before").content,
          side: getComputedStyle(plan, "::after").content,
          height: Math.round(plan.getBoundingClientRect().height),
        };
      }),
    };
  });

  expect(drawn.text).toBe("Owns0=Owes + what's left0");
  expect(drawn.floor).toBe("solid");
  expect(drawn.skewed).toBe(0);
  expect(drawn.plans).toHaveLength(2);
  for (const plan of drawn.plans) {
    expect(plan).toMatchObject({
      edge: ["dashed", "dashed", "dashed"],
      fill: "rgba(0, 0, 0, 0)",
      top: "none",
      side: "none",
    });
    expect(plan.height).toBeGreaterThan(48);
  }
  expect(drawn.plans[0].height).toBe(drawn.plans[1].height);
});
