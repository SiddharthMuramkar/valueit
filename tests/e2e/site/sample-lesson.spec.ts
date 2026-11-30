import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { sampleLesson } from "../../../src/site/content/sample-lesson";
import { fill } from "../../../src/site/lesson/fill";
import { lessonWords } from "../../../src/site/lesson/parts/words";
import { settle } from "./visit";

// What the recorded sample Lesson must do for a visitor: its controls sit in
// the frame's strip, always on screen, and each part is named once. Words come
// from the page's content modules.

const { controls } = sampleLesson;

/** The window the design audit measured the site in. */
const audit = { width: 1342, height: 897 };

/** The strip's own parts: the eight steps, Previous, Next and Start again. */
function strip(page: Page) {
  const steps = page.getByRole("list", { name: controls.name });
  return {
    steps,
    step: (n: number) =>
      steps.getByRole("button", { name: String(n), exact: true }),
    previous: page.getByRole("button", { name: controls.previous }),
    next: page.getByRole("button", { name: controls.next, exact: true }),
    restart: page.getByRole("button", { name: controls.restart }),
    counter: (n: number) =>
      page.getByText(fill(sampleLesson.strip.counter, { n }), { exact: true }),
  };
}

/** Waits until part `n` is the one shown: its step is current and the strip says so. */
async function expectPart(page: Page, n: number): Promise<void> {
  const { step, counter } = strip(page);
  await expect(step(n)).toHaveAttribute("aria-current", "step");
  await expect(counter(n)).toBeVisible();
}

/** The conversation's pane. */
function chatOf(page: Page): Locator {
  return page.getByRole("region", { name: sampleLesson.a11y.chatPane });
}

/** The Lesson screen: the box that holds the strip, the bar and both panes. */
function frameOf(page: Page): Locator {
  return chatOf(page).locator("..");
}

/** The frame's strip, its first row. */
function stripOf(page: Page): Locator {
  return frameOf(page).locator(":scope > div").first();
}

/** A colour token as the page works it out, in the form computed styles use. */
function colourOf(page: Page, token: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, token);
}

/** Presses Tab (or Shift+Tab) until `target` has focus. */
async function tabTo(page: Page, target: Locator, most: number, key = "Tab") {
  for (let pressed = 0; pressed < most; pressed += 1) {
    if (await target.evaluate((node) => node === document.activeElement))
      return;
    await page.keyboard.press(key);
  }
  throw new Error("Tab never reached it");
}

test.describe("the sample Lesson's strip", () => {
  test("holds the recording's tag, the part with its name, eight numbered steps, Previous and Next", async ({
    page,
  }) => {
    await page.setViewportSize(audit);
    await page.goto("/sample-lesson");
    await settle(page);
    const { steps, step, previous, next, restart, counter } = strip(page);

    await expect(steps.getByRole("button")).toHaveCount(8);
    for (let n = 1; n <= 8; n += 1) await expect(step(n)).toBeVisible();
    await expect(step(1)).toHaveAttribute("aria-current", "step");
    await expect(step(2)).not.toHaveAttribute("aria-current");
    await expect(counter(1)).toBeVisible();
    await expect(previous).toBeVisible();
    await expect(next).toBeVisible();
    await expect(restart).toHaveCount(0);

    // At either end Previous or Next is unavailable, and the strip says why.
    await expect(previous).toHaveAttribute("aria-disabled", "true");
    await expect(previous).toHaveAccessibleDescription(
      fill(sampleLesson.strip.counter, { n: 1 }),
    );
    await expect(next).not.toHaveAttribute("aria-disabled");

    // All of it sits in one strip, above the conversation.
    const chatTop = (await chatOf(page).boundingBox())?.y ?? 0;
    for (const part of [
      page.getByText(sampleLesson.strip.recording, { exact: true }),
      counter(1),
      page.getByText(sampleLesson.parts[0].name, { exact: true }).first(),
      step(1),
      step(8),
      previous,
      next,
    ]) {
      expect((await part.boundingBox())?.y ?? Infinity).toBeLessThan(chatTop);
    }

    // The current step is filled ink, an earlier one the strong wash, a
    // later one only outlined.
    await step(3).click();
    await expectPart(page, 3);
    await expect(step(3)).toHaveCSS(
      "background-color",
      await colourOf(page, "--color-accent"),
    );
    await expect(step(2)).toHaveCSS(
      "background-color",
      await colourOf(page, "--color-wash-strong"),
    );
    await expect(step(4)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });

  test(`can be stepped to its end by keyboard alone, with "${lessonWords.goOn}", and started again from the strip`, async ({
    page,
  }) => {
    await page.goto("/sample-lesson");
    await settle(page);
    const { step, next, restart } = strip(page);

    // Reach the steps from the top of the page with Tab alone.
    await tabTo(page, step(1), 60);

    // Parts 2 to 7 by arrow key; focus stays where it was.
    for (let part = 2; part <= 7; part += 1) {
      await page.keyboard.press("ArrowRight");
      await expectPart(page, part);
      await expect(step(1)).toBeFocused();
    }

    // Part 7 ends on "Go on", in the conversation after the strip: reach it
    // by Tab and press it with Enter.
    const goOn = page.getByRole("button", {
      name: new RegExp(`^${lessonWords.goOn}`),
    });
    await expect(goOn).toBeVisible();
    await tabTo(page, goOn, 80);
    await page.keyboard.press("Enter");

    await expectPart(page, 8);
    await expect(
      page.getByRole("heading", { name: lessonWords.whatToKeep }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: lessonWords.saveNote }),
    ).toBeVisible();
    await expect(next).toHaveAttribute("aria-disabled", "true");
    await expect(next).toHaveAccessibleDescription(
      fill(sampleLesson.strip.counter, { n: 8 }),
    );

    // "Start again" is in the strip at part 8; Shift+Tab reaches it.
    await expect(restart).toBeVisible();
    await tabTo(page, restart, 40, "Shift+Tab");
    await page.keyboard.press("Enter");
    await expectPart(page, 1);
    await expect(restart).toHaveCount(0);
  });
});

/** Where an element sits in the window, top and bottom. */
async function placeOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error("not drawn");
  return { top: box.y, bottom: box.y + box.height, height: box.height };
}

test.describe("the sample Lesson's page", () => {
  test("at 1342 × 897 the whole frame fits under the header, and Previous and Next stay on screen", async ({
    page,
  }) => {
    await page.setViewportSize(audit);
    await page.goto("/sample-lesson");
    await settle(page);
    const { previous, next } = strip(page);
    const frame = frameOf(page);
    const header = await placeOf(page.getByRole("banner"));

    // 897 less the 64px header, less 4.5rem.
    expect(Math.round((await placeOf(frame)).height)).toBe(761);

    const onScreen = async () => {
      for (const button of [previous, next]) {
        const at = await placeOf(button);
        expect(at.top).toBeGreaterThanOrEqual(header.bottom);
        expect(at.bottom).toBeLessThanOrEqual(audit.height);
      }
    };
    await onScreen();

    // Brought up to the header, all of the frame is in the window.
    const { top } = await placeOf(frame);
    await page.evaluate((by) => window.scrollBy(0, by), top - header.bottom);
    const scrolled = await placeOf(frame);
    expect(Math.round(scrolled.top)).toBe(Math.round(header.bottom));
    expect(scrolled.bottom).toBeLessThanOrEqual(audit.height);
    await onScreen();

    // At the foot of the page the strip has stayed under the header.
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    await onScreen();
  });

  test("scrolls a control that takes focus under the stuck strip clear of it, however tall the strip", async ({
    page,
  }) => {
    // At a 64rem page the strip's words wrap, and at part 8, with "Start
    // again" in it, the strip is at its tallest.
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/sample-lesson");
    await settle(page);
    const { next, restart } = strip(page);
    await next.focus();
    await page.keyboard.press("8");
    await expect(restart).toBeVisible();

    // Scroll until Notes, in the bar under the strip, sits in the window but
    // mostly under the stuck strip: the browser would leave it there unless
    // the page counts the strip as covered.
    const header = await placeOf(page.getByRole("banner"));
    const stuckBottom = header.bottom + (await placeOf(stripOf(page))).height;
    const notes = page.getByRole("button", {
      name: new RegExp(`^${lessonWords.notes}`),
    });
    const { top, height } = await placeOf(notes);
    await page.evaluate(
      (by) => window.scrollBy(0, by),
      top - (stuckBottom - height + 8),
    );
    expect((await placeOf(notes)).top).toBeLessThan(stuckBottom);

    await notes.focus();
    expect((await placeOf(notes)).top).toBeGreaterThanOrEqual(
      Math.floor((await placeOf(stripOf(page))).bottom),
    );
  });

  test("names each part once, under the frame, with its sentence; the tab row and the list are gone", async ({
    page,
  }) => {
    await page.goto("/sample-lesson");
    await settle(page);
    await expect(page.getByRole("tablist")).toHaveCount(1);
    await expect(
      page.getByRole("tablist", { name: lessonWords.widgets }),
    ).toHaveCount(1);

    const named = async (n: number) => {
      const part = sampleLesson.parts[n - 1];
      const title = page.getByRole("heading", { name: part.name, level: 2 });
      await expect(title).toBeVisible();
      expect((await placeOf(title)).top).toBeGreaterThanOrEqual(
        (await placeOf(frameOf(page))).bottom,
      );
      // Said again when it changes.
      await expect(
        page.locator('[aria-live="polite"]').filter({ has: title }),
      ).toHaveCount(1);
      const caption = page.getByText(part.caption);
      await expect(caption).toHaveCount(1);
      expect((await placeOf(caption)).top).toBeGreaterThan(
        (await placeOf(title)).top,
      );
      for (const [at, other] of sampleLesson.parts.entries()) {
        if (at === n - 1) continue;
        await expect(page.getByText(other.caption)).toHaveCount(0);
      }
    };

    await named(1);
    for (const other of sampleLesson.parts.slice(1)) {
      await expect(page.getByText(other.name, { exact: true })).toHaveCount(0);
    }
    await strip(page).step(3).click();
    await expectPart(page, 3);
    await named(3);
  });

  test("opens with one short band, and below 64rem says it needs a laptop above the frame", async ({
    page,
  }) => {
    await page.setViewportSize(audit);
    await page.goto("/sample-lesson");
    await settle(page);
    const heading = page.getByRole("heading", { level: 1 });
    // One copy of the note shows at a time: on the split line here, after
    // the Lesson on a phone.
    const webNote = page
      .getByText(sampleLesson.webNote)
      .filter({ visible: true });
    const lead = page.getByText(sampleLesson.lead);
    const band = {
      top: (await placeOf(heading)).top,
      bottom: Math.max(
        (await placeOf(lead)).bottom,
        (await placeOf(webNote)).bottom,
      ),
    };
    expect(band.bottom - band.top).toBeLessThanOrEqual(140);
    expect((await placeOf(frameOf(page))).top).toBeGreaterThan(band.bottom);
    await expect(page.getByText(sampleLesson.device)).toBeHidden();

    await page.setViewportSize({ width: 390, height: 844 });
    const device = page.getByText(sampleLesson.device);
    await expect(device).toBeVisible();
    expect((await placeOf(device)).bottom).toBeLessThanOrEqual(
      (await placeOf(frameOf(page))).top,
    );

    // On a phone the note follows the Lesson, set as a note: 16px at least.
    const note = await placeOf(webNote);
    expect(note.top).toBeGreaterThan((await placeOf(frameOf(page))).bottom);
    const size = await webNote.evaluate((node) =>
      Number.parseFloat(getComputedStyle(node).fontSize),
    );
    expect(size).toBeGreaterThanOrEqual(16);
  });
});

test.describe("the sample Lesson's keys", () => {
  test("Left and Right step and 1 to 8 jump while focus is in the player; Tab still moves on", async ({
    page,
  }) => {
    await page.goto("/sample-lesson");
    await settle(page);
    const { step, previous, next, restart } = strip(page);

    // Before anything inside the player has focus, the keys do nothing.
    await page.keyboard.press("5");
    await expectPart(page, 1);

    await next.focus();
    await page.keyboard.press("5");
    await expectPart(page, 5);
    await page.keyboard.press("ArrowLeft");
    await expectPart(page, 4);
    await page.keyboard.press("ArrowRight");
    await expectPart(page, 5);
    await expect(next).toBeFocused();

    // At the ends, Left and Right stay put.
    await page.keyboard.press("1");
    await expectPart(page, 1);
    await page.keyboard.press("ArrowLeft");
    await expectPart(page, 1);
    await expect(previous).toHaveAttribute("aria-disabled", "true");

    // Held with Ctrl, Alt or Meta, a key is the browser's.
    await page.keyboard.press("Control+3");
    await page.keyboard.press("Alt+ArrowRight");
    await expectPart(page, 1);

    // Tab and Shift+Tab still move along the steps.
    await step(3).focus();
    await page.keyboard.press("Tab");
    await expect(step(4)).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(step(3)).toBeFocused();

    // A key that takes away what had focus leaves focus in the player, so
    // the next key still works: "Start again" goes with part 8.
    await page.keyboard.press("8");
    await expectPart(page, 8);
    await restart.focus();
    await page.keyboard.press("ArrowLeft");
    await expectPart(page, 7);
    await page.keyboard.press("ArrowLeft");
    await expectPart(page, 6);
  });

  test("leave a field, a coloured word and a Widget their own keys", async ({
    page,
  }) => {
    await page.setViewportSize(audit);
    await page.goto("/sample-lesson");
    await settle(page);
    const { counter } = strip(page);

    // A coloured word moves along to the next with the arrow keys.
    const words = chatOf(page).locator("[data-term]");
    await words.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(words.nth(1)).toBeFocused();
    await page.keyboard.press("2");
    await expect(counter(1)).toBeVisible();

    // A Widget's slider takes Left; its typed amount takes digits.
    const pane = page.getByRole("region", {
      name: sampleLesson.a11y.widgetPane,
    });
    const slider = pane.getByRole("slider");
    const before = Number(await slider.inputValue());
    await slider.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(slider).not.toHaveValue(String(before));
    await page.keyboard.press("3");
    await expect(counter(1)).toBeVisible();
    const typed = pane.getByRole("textbox").first();
    await typed.focus();
    await page.keyboard.press("4");
    await page.keyboard.press("ArrowLeft");
    await expect(counter(1)).toBeVisible();

    // A field takes what is typed: the line of one's own at part 8.
    await strip(page).step(8).click();
    await expectPart(page, 8);
    const own = page.getByRole("textbox", {
      name: sampleLesson.script.eight.ownLine,
    });
    await own.focus();
    await page.keyboard.type("1 2");
    await page.keyboard.press("ArrowLeft");
    await expect(own).toHaveValue("1 2");
    await expectPart(page, 8);
  });
});

// Axe on the whole page, controls and all, at the first part, a middle one
// and the last (where "Start again" comes in and Next is unavailable).

const wcag22 = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

/** Axe's findings at parts 1, 4 and 8, one line each. */
async function violationsAcrossParts(
  page: Page,
  disable: string[] = [],
): Promise<string[]> {
  await page.goto("/sample-lesson");
  await settle(page);
  const found: string[] = [];
  for (const part of [1, 4, 8]) {
    if (part > 1) {
      await strip(page).next.focus();
      await page.keyboard.press(String(part));
    }
    await expect(strip(page).counter(part)).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(wcag22)
      .disableRules(disable)
      .analyze();
    for (const violation of results.violations) {
      for (const node of violation.nodes) {
        found.push(
          `part ${part}: ${violation.id}: ${node.target.join(" ")} (${violation.help})`,
        );
      }
    }
  }
  return found;
}

test.describe("axe, with the strip's controls", () => {
  test.use({ reducedMotion: "reduce" });

  const widths = [
    { name: "1180 wide", width: 1180, height: 820 },
    { name: "390 wide", width: 390, height: 844 },
  ];

  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`on a ${colorScheme} device`, () => {
      test.use({ colorScheme });

      for (const { name, width, height } of widths) {
        test(`passes at ${name}`, async ({ page }) => {
          await page.setViewportSize({ width, height });
          expect(await violationsAcrossParts(page)).toEqual([]);
        });
      }
    });
  }

  test.describe("with forced colours", () => {
    test.use({ forcedColors: "active" });

    test("passes at 1180 wide", async ({ page }) => {
      await page.setViewportSize({ width: 1180, height: 820 });
      // The system picks every colour, so the page's own contrast is moot.
      expect(await violationsAcrossParts(page, ["color-contrast"])).toEqual([]);
    });
  });
});
