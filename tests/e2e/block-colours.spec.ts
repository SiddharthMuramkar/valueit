import { expect, type Page } from "@playwright/test";
import { test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

async function readPixels(page: Page, points: { x: number; y: number }[]) {
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(
    async ({ png, points }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.drawImage(image, 0, 0);
      return points.map(({ x, y }) =>
        Array.from(ctx.getImageData(x, y, 1, 1).data).slice(0, 3),
      );
    },
    { png, points },
  );
}

test("the five block fills stay distinguishable under both red-green simulations", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1470, height: 840 });
  await page.goto("/accounting-101/1");
  await page.getByRole("button", { name: "Go on" }).click();
  const blocks = page.getByRole("article").getByRole("listitem");
  await expect(
    page.getByRole("group", { name: "Owns", exact: true }),
  ).toContainText("11,000");
  await expect(blocks).toHaveCount(5);
  const points = await blocks.locator("[data-bar]").evaluateAll((items) =>
    items.map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        x: Math.floor(rect.left + 3),
        y: Math.floor(rect.top + rect.height / 2),
      };
    }),
  );
  const cdp = await page.context().newCDPSession(page);
  for (const type of ["deuteranopia", "protanopia"] as const) {
    await cdp.send("Emulation.setEmulatedVisionDeficiency", { type });
    const fills = await readPixels(page, points);
    for (const [i, a] of fills.entries()) {
      for (const b of fills.slice(i + 1)) {
        // A regression guard on the simulated 8-bit screenshot, in addition to the written labels.
        expect(
          Math.hypot(...a.map((c, n) => c - b[n])),
          `${type}: ${a} and ${b}`,
        ).toBeGreaterThan(55);
      }
    }
  }
});
