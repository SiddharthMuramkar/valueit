import { expect, type Page, test } from "@playwright/test";
import { chrome } from "../../../src/site/content/chrome";
import { palette } from "../../../src/site/seo/palette";
import { settle, watch } from "./visit";

// The visitor's choice of theme. The header's button flips it, the footer's
// and the menu's group of three set it or hand it back to the device, and a
// kept choice is on the page from its first paint, with or without the
// page's scripts. With no choice the page follows the device
// (colour-scheme.spec.ts).

const key = "valueit-theme";

/** A palette hex as the browser reports a computed colour. */
function computed(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) =>
    Number.parseInt(hex.slice(at, at + 2), 16),
  );
  return `rgb(${r}, ${g}, ${b})`;
}

const canvas = (page: Page) => page.locator("html");

const themeColor = (page: Page, scheme: "light" | "dark") =>
  page.locator(
    `meta[name="theme-color"][media="(prefers-color-scheme: ${scheme})"]`,
  );

function kept(page: Page): Promise<string | null> {
  return page.evaluate((name) => localStorage.getItem(name), key);
}

/** Keeps a value as the switch would, then reloads, as a visitor returns. */
async function keep(page: Page, value: string) {
  await page.evaluate(
    ([name, choice]) => localStorage.setItem(name, choice),
    [key, value],
  );
  await page.reload();
}

type FirstFrame = { theme: string | null; canvas: string };

/**
 * From now on, records what each page holds when the browser is about to
 * draw it for the first time: the theme named on <html> and its canvas.
 */
async function recordFirstFrame(page: Page) {
  await page.addInitScript(() => {
    const seen = new Promise((resolve) => {
      requestAnimationFrame(() =>
        resolve({
          theme: document.documentElement.dataset.theme ?? null,
          canvas: getComputedStyle(document.documentElement).backgroundColor,
        }),
      );
    });
    Object.defineProperty(window, "firstFrame", { value: seen });
  });
}

function firstFrame(page: Page): Promise<FirstFrame> {
  return page.evaluate(
    () => (window as unknown as { firstFrame: Promise<FirstFrame> }).firstFrame,
  );
}

for (const device of ["light", "dark"] as const) {
  for (const theme of ["light", "dark"] as const) {
    test(`a kept ${theme} theme shows on a ${device} device from the first paint, and the browser's frame takes it`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: device });
      await recordFirstFrame(page);
      await page.goto("/");
      await keep(page, theme);

      expect(await firstFrame(page)).toEqual({
        theme,
        canvas: computed(palette[theme].canvas),
      });
      await expect(canvas(page)).toHaveCSS(
        "background-color",
        computed(palette[theme].canvas),
      );
      for (const scheme of ["light", "dark"] as const) {
        await expect(themeColor(page, scheme)).toHaveAttribute(
          "content",
          palette[theme].canvas,
        );
      }
    });
  }
}

test("a kept value that is not a theme is ignored: the device decides", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await recordFirstFrame(page);
  await page.goto("/");
  await keep(page, "sepia");

  expect(await firstFrame(page)).toEqual({
    theme: null,
    canvas: computed(palette.dark.canvas),
  });
  await expect(
    page
      .getByRole("contentinfo")
      .getByRole("radio", { name: chrome.theme.device }),
  ).toBeChecked();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.light.canvas),
  );
});

test("with the page's scripts blocked, a kept theme still shows from the first paint", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.evaluate((name) => localStorage.setItem(name, "dark"), key);

  // Only scripts: the stylesheets come from the same folder.
  const blocked: string[] = [];
  await page.route("**/*", (route) => {
    if (route.request().resourceType() !== "script") return route.continue();
    blocked.push(route.request().url());
    return route.abort();
  });
  await recordFirstFrame(page);
  await page.reload();

  expect(blocked.length).toBeGreaterThan(0);
  expect(await firstFrame(page)).toEqual({
    theme: "dark",
    canvas: computed(palette.dark.canvas),
  });

  // The footer's group fills the kept choice too, with no script to tell it:
  // the server's HTML suits every visitor.
  const choice = (name: string) =>
    page.getByRole("contentinfo").locator(`label[data-choice="${name}"]`);
  await expect(choice("dark")).toHaveCSS(
    "background-color",
    computed(palette.dark.ink),
  );
  for (const name of ["light", "device"]) {
    await expect(choice(name), name).toHaveCSS(
      "background-color",
      "rgba(0, 0, 0, 0)",
    );
  }
});

test("the script that names the theme is in <head>, before <body>, and runs as the page is read", async ({
  request,
}) => {
  const html = await (await request.get("/")).text();
  const head = html.slice(html.indexOf("<head>"), html.indexOf("</head>"));

  // No src, async, defer or type: an ordinary script, run where it stands.
  const script = /<script>[^<]*"valueit-theme"[^<]*<\/script>/.exec(head);
  expect(script?.[0]).toContain("document.documentElement.dataset.theme");
  expect(html.indexOf(script?.[0] ?? "")).toBeLessThan(html.indexOf("<body"));
});

test("a kept theme gives no error when the page wakes, and the groups then show it", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.evaluate((name) => localStorage.setItem(name, "dark"), key);
  const trouble = watch(page);
  await page.reload();
  await settle(page);

  await expect(
    page
      .getByRole("contentinfo")
      .getByRole("radio", { name: chrome.theme.dark }),
  ).toBeChecked();
  expect(trouble.consoleErrors, "console errors").toEqual([]);
});

test("the header's button offers the other theme, changes to it, and the choice holds through a reload", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await recordFirstFrame(page);
  await page.goto("/");
  await settle(page);
  const banner = page.getByRole("banner");

  await banner.getByRole("button", { name: chrome.theme.toDark }).click();
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.dark.canvas),
  );
  await expect(
    banner.getByRole("button", { name: chrome.theme.toLight }),
  ).toBeVisible();
  await expect(
    banner.getByRole("button", { name: chrome.theme.toDark }),
  ).toHaveCount(0);
  expect(await kept(page)).toBe("dark");

  await page.reload();
  expect(await firstFrame(page)).toEqual({
    theme: "dark",
    canvas: computed(palette.dark.canvas),
  });

  await banner.getByRole("button", { name: chrome.theme.toLight }).click();
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.light.canvas),
  );
  expect(await kept(page)).toBe("light");
});

test("on a dark device the header's button offers the light theme", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await settle(page);
  const banner = page.getByRole("banner");

  await banner.getByRole("button", { name: chrome.theme.toLight }).click();
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.light.canvas),
  );
  expect(await kept(page)).toBe("light");
});

test("the footer's Match the device forgets the choice, and the page follows the device again", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await keep(page, "light");
  const footer = page.getByRole("contentinfo");
  await expect(
    footer.getByRole("radio", { name: chrome.theme.light }),
  ).toBeChecked();

  await footer.getByRole("radio", { name: chrome.theme.device }).check();

  expect(await kept(page)).toBeNull();
  await expect(canvas(page)).not.toHaveAttribute("data-theme");
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.dark.canvas),
  );
  for (const scheme of ["light", "dark"] as const) {
    await expect(themeColor(page, scheme)).toHaveAttribute(
      "content",
      palette[scheme].canvas,
    );
  }
  await page.emulateMedia({ colorScheme: "light" });
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.light.canvas),
  );
});

test("the chosen theme and the browser's frame stay as the visitor moves from page to page", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await settle(page);
  const banner = page.getByRole("banner");
  await banner.getByRole("button", { name: chrome.theme.toDark }).click();

  for (const [name, path] of [
    ["Widgets", "/widgets"],
    ["About", "/about"],
  ]) {
    await banner.getByRole("link", { name }).click();
    await expect(page).toHaveURL(path);
    await expect(canvas(page)).toHaveAttribute("data-theme", "dark");
    for (const scheme of ["light", "dark"] as const) {
      await expect(themeColor(page, scheme), path).toHaveAttribute(
        "content",
        palette.dark.canvas,
      );
    }
  }
});

test("the footer's Dark keeps the choice and both groups show it", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await settle(page);

  await page
    .getByRole("contentinfo")
    .getByRole("radio", { name: chrome.theme.dark })
    .check();

  expect(await kept(page)).toBe("dark");
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.dark.canvas),
  );
  await expect(
    page
      .locator("#site-menu")
      .getByRole("radio", { name: chrome.theme.dark, includeHidden: true }),
  ).toBeChecked();
});

test("on a phone the menu is a sheet of 48px rows, then Sign in and the theme group, which changes the page behind it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await settle(page);
  const menu = page.getByRole("button", { name: chrome.menuButton });
  const sheet = page.locator("#site-menu");

  await menu.click();
  await expect(sheet.getByRole("link", { name: "Sign in" })).toBeVisible();
  for (const name of ["A Lesson", "Widgets", "Sign in"]) {
    const row = await sheet.getByRole("link", { name }).boundingBox();
    expect(row?.height, name).toBeCloseTo(48, 1);
  }
  await expect(sheet).toHaveCSS(
    "background-color",
    computed(palette.light.raised),
  );

  await sheet.getByRole("radio", { name: chrome.theme.dark }).check();
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.dark.canvas),
  );
  await expect(sheet).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(menu).toBeFocused();
});

test("the header is 64px tall on a laptop and 56px on a phone, its hairline showing once the page scrolls", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  for (const [width, height] of [
    [1180, 64],
    [390, 56],
  ]) {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/");
    const banner = page.getByRole("banner");
    expect((await banner.boundingBox())?.height, `${width} wide`).toBe(height);

    await expect(banner).toHaveCSS("border-bottom-color", "rgba(0, 0, 0, 0)");
    await page.evaluate(() => window.scrollTo(0, 200));
    await expect(banner).toHaveCSS(
      "border-bottom-color",
      computed(palette.light.line),
    );
  }
});

test("the theme button is 36px to see and 44px to press", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const button = page
    .getByRole("banner")
    .getByRole("button", { name: chrome.theme.toDark });
  const box = await button.boundingBox();
  if (!box) throw new Error("The theme button is not drawn");
  expect([box.width, box.height]).toEqual([36, 36]);

  // A press 3px outside each edge still lands on it.
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const reached = await page.evaluate(
    (points) =>
      points.map(
        ([x, y]) =>
          document.elementFromPoint(x, y)?.closest("button")?.textContent ?? "",
      ),
    [
      [box.x - 3, middle.y],
      [box.x + box.width + 3, middle.y],
      [middle.x, box.y - 3],
      [middle.x, box.y + box.height + 3],
    ],
  );
  for (const name of reached) {
    expect(name).toContain(chrome.theme.toDark);
  }
});

/**
 * Starts recording, frame by frame, every view-transition animation the
 * page runs in the next 1.5 seconds, by part and duration in milliseconds.
 */
function recordFades(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((done) => {
        const seen = new Set<string>();
        const start = performance.now();
        const look = () => {
          for (const animation of document.getAnimations()) {
            const effect = animation.effect as KeyframeEffect | null;
            const part = effect?.pseudoElement ?? "";
            if (part.startsWith("::view-transition")) {
              seen.add(`${part} ${effect?.getComputedTiming().duration}`);
            }
          }
          if (performance.now() - start < 1500) requestAnimationFrame(look);
          else done([...seen].sort());
        };
        requestAnimationFrame(look);
      }),
  );
}

test("a change of theme fades the old page into the new in 180ms", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await settle(page);

  const fades = recordFades(page);
  await page
    .getByRole("banner")
    .getByRole("button", { name: chrome.theme.toDark })
    .click();
  const seen = await fades;

  expect(seen).toContain("::view-transition-old(root) 180");
  expect(seen).toContain("::view-transition-new(root) 180");
  expect(seen.filter((fade) => !fade.endsWith(" 180"))).toEqual([]);
  await expect(canvas(page)).not.toHaveAttribute("data-theme-switching");
});

test("a pressed choice is checked at once, however long the fade takes to change the page", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await settle(page);
  // Each fade changes the page two seconds late, as on a slow device.
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = ((update?: () => void) =>
      start(
        () =>
          new Promise<void>((done) => {
            setTimeout(() => {
              update?.();
              done();
            }, 2000);
          }),
      )) as typeof document.startViewTransition;
  });
  const footer = page.getByRole("contentinfo");

  // check() fails unless the radio is checked as soon as it is pressed.
  await footer.getByRole("radio", { name: chrome.theme.dark }).check();
  await expect(canvas(page)).toHaveCSS(
    "background-color",
    computed(palette.dark.canvas),
  );
  await expect(
    footer.getByRole("radio", { name: chrome.theme.dark }),
  ).toBeChecked();
  expect(await kept(page)).toBe("dark");
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("a change of theme happens at once, with no fade", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await settle(page);

    const fades = recordFades(page);
    await page
      .getByRole("banner")
      .getByRole("button", { name: chrome.theme.toDark })
      .click();

    expect(await fades).toEqual([]);
    await expect(canvas(page)).toHaveCSS(
      "background-color",
      computed(palette.dark.canvas),
    );
  });
});
