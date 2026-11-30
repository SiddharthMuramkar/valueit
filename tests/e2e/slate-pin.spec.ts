import { expect } from "@playwright/test";
import { palette } from "../../src/site/seo/palette";
import { test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

// The live Lesson stays on Slate, with the royal-blue accent it had before
// Ledger, until its own ticket gives it Ledger's colours. On a light device
// the Lesson page and a Note's page keep that look, while the Topic page
// follows the device like every other page.

/** The live Lesson's colours before Ledger: its canvas, its accent and the words on it. */
const before = {
  canvas: "rgb(10, 15, 28)",
  accent: "rgb(61, 99, 219)",
  onAccent: "rgb(246, 248, 253)",
};

const paperCanvas = (() => {
  const hex = palette.light.canvas;
  const [r, g, b] = [1, 3, 5].map((at) =>
    Number.parseInt(hex.slice(at, at + 2), 16),
  );
  return `rgb(${r}, ${g}, ${b})`;
})();

test("on a light device the live Lesson and a Note keep their Slate look, and the Topic page does not", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveCSS("background-color", paperCanvas);

  await page.goto("/accounting-101/1");
  await expect(page.locator("html")).toHaveCSS(
    "background-color",
    before.canvas,
  );
  const send = page.getByRole("button", { name: "Send" });
  await expect(send).toHaveCSS("background-color", before.accent);
  await expect(send).toHaveCSS("color", before.onAccent);

  const saved = page.waitForResponse(
    (reply) =>
      reply.url().endsWith("/api/notes") && reply.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Save answer" }).click();
  const { id } = await (await saved).json();
  await page.goto(`/notes/${id}`);
  await expect(
    page.getByRole("region", { name: "Chatbot answer" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveCSS(
    "background-color",
    before.canvas,
  );
});
