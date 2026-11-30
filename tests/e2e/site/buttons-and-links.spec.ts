import { expect, type Page, test } from "@playwright/test";
import { privacy } from "../../../src/site/content/privacy";
import { accessButton } from "../../../src/site/content/status";
import { widgetsPage } from "../../../src/site/content/widgets";
import { sampleOrder } from "../../../src/site/sections/widgets/samples";
import { settle } from "./visit";

// Every action's look, links in running text, focus, selection and an
// in-page jump, as a visitor's browser draws them in both themes (docs/
// design-spec.md §6.1, §6.2, §4.7 and §4.5). The stylesheets' own guards are
// tests/unit/site/ui/button-look.test.ts and links-and-focus.test.ts.

/** A colour token as the browser works it out on this page, in this theme. */
function token(page: Page, name: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, name);
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`on a ${colorScheme} device`, () => {
    test.use({ colorScheme, viewport: { width: 1180, height: 820 } });

    test("the main button is an ink fill with on-accent words: lighter under the pointer, darker and 1px down pressed, with no ring", async ({
      page,
    }) => {
      await page.goto("/");
      await settle(page);
      const button = page
        .getByRole("banner")
        .getByRole("link", { name: accessButton.label });

      await expect(button).toHaveCSS(
        "background-color",
        await token(page, "--color-accent"),
      );
      await expect(button).toHaveCSS(
        "color",
        await token(page, "--color-on-accent"),
      );
      await expect(button).toHaveCSS("cursor", "pointer");

      await button.hover();
      await expect(button).toHaveCSS(
        "background-color",
        await token(page, "--color-accent-hi"),
      );
      await expect(button).toHaveCSS("box-shadow", "none");

      await page.mouse.down();
      await expect(button).toHaveCSS(
        "background-color",
        await token(page, "--color-accent-lo"),
      );
      await expect(button).toHaveCSS("translate", "0px 1px");
      await page.mouse.up();
    });

    test("one focus ring everywhere: 2px of ink, standing 2px off", async ({
      page,
    }) => {
      await page.goto("/");
      await settle(page);
      const button = page
        .getByRole("banner")
        .getByRole("link", { name: accessButton.label });
      await button.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");

      await expect(button).toBeFocused();
      await expect(button).toHaveCSS("outline-style", "solid");
      await expect(button).toHaveCSS("outline-width", "2px");
      await expect(button).toHaveCSS(
        "outline-color",
        await token(page, "--color-ink"),
      );
      await expect(button).toHaveCSS("outline-offset", "2px");
    });

    test("selected words keep their colour on the strong wash", async ({
      page,
    }) => {
      await page.goto("/");
      await settle(page);
      const selected = await page
        .getByRole("heading", { level: 1 })
        .evaluate((heading) => {
          getSelection()?.selectAllChildren(heading);
          const selection = getComputedStyle(heading, "::selection");
          return {
            background: selection.backgroundColor,
            words: selection.color === getComputedStyle(heading).color,
          };
        });

      expect(selected).toEqual({
        background: await token(page, "--color-wash-strong"),
        words: true,
      });
    });

    test("a link in running text is ink, underlined 1px in the edge colour; under the pointer the underline turns ink and 2px", async ({
      page,
    }) => {
      await page.goto("/privacy");
      await settle(page);
      const link = page.getByRole("link", { name: privacy.openaiLink.label });
      const ink = await token(page, "--color-ink");

      await expect(link).toHaveCSS("color", ink);
      await expect(link).toHaveCSS(
        "text-decoration-color",
        await token(page, "--color-edge"),
      );
      await expect(link).toHaveCSS("text-decoration-thickness", "1px");

      await link.hover();
      await expect(link).toHaveCSS("text-decoration-color", ink);
      await expect(link).toHaveCSS("text-decoration-thickness", "2px");
    });
  });
}

test("an in-page jump flashes the heading it lands on, from the strong wash to clear over 1.2s", async ({
  page,
}) => {
  const [first] = sampleOrder;
  await page.goto("/widgets");
  await settle(page);
  await page
    .getByRole("navigation", { name: widgetsPage.anchorsName })
    .getByRole("link", { name: widgetsPage[first.key].name })
    .click();
  const heading = page.getByRole("heading", {
    level: 2,
    name: widgetsPage[first.key].name,
  });

  await expect(heading).toHaveCSS("animation-name", "target-flash");
  await expect(heading).toHaveCSS("animation-duration", "1.2s");
});

test("the skip link's jump to the page does not flash the whole of it", async ({
  page,
}) => {
  await page.goto("/#main");
  await settle(page);

  await expect(page.locator("main")).toHaveCSS("animation-name", "none");
});
