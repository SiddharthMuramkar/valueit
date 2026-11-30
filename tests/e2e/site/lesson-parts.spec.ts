import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { home } from "../../../src/site/content/home";
import { sampleLesson } from "../../../src/site/content/sample-lesson";
import { fill } from "../../../src/site/lesson/fill";
import { lessonWords } from "../../../src/site/lesson/parts/words";
import { settle } from "./visit";

// How the Lesson parts behave where a visitor meets them: the recorded sample
// Lesson and Home. Words come from the content modules.

/** Opens the sample Lesson at a part, by pressing Next. */
async function samplePart(page: Page, part: number): Promise<void> {
  await page.goto("/sample-lesson");
  await settle(page);
  const next = page.getByRole("button", {
    name: sampleLesson.controls.next,
    exact: true,
  });
  for (let at = 1; at < part; at += 1) await next.click();
}

/**
 * The names of the keyframe animations running on an element and inside it.
 * Transitions, such as a colour easing as a tab is left, are not counted.
 */
function animationsOf(element: Locator): Promise<string[]> {
  return element.evaluate((node) =>
    node
      .getAnimations({ subtree: true })
      .filter(
        (animation): animation is CSSAnimation =>
          animation instanceof CSSAnimation &&
          animation.playState === "running",
      )
      .map((animation) => animation.animationName),
  );
}

test.describe("the thinking row", () => {
  test("counts the time since it began, with its mark moving, and Pause holds both", async ({
    page,
  }) => {
    await samplePart(page, 3);
    const timer = page.getByRole("timer");
    await expect(timer).toHaveText("0:02", { timeout: 6_000 });
    expect(
      (await animationsOf(page.locator("[data-thinking]"))).length,
    ).toBeGreaterThan(0);

    await page.getByRole("button", { name: lessonWords.pause }).click();
    const held = await timer.textContent();
    await page.waitForTimeout(1_500);
    await expect(timer).toHaveText(held ?? "");
    expect(await animationsOf(page.locator("[data-thinking]"))).toEqual([]);
    await expect(
      page.getByRole("button", { name: lessonWords.play }),
    ).toBeVisible();
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("the bars stand still and the time still counts", async ({ page }) => {
      await samplePart(page, 3);
      await expect(page.getByRole("timer")).toHaveText("0:02", {
        timeout: 6_000,
      });
      expect(await animationsOf(page.locator("[data-thinking]"))).toEqual([]);
    });
  });
});

test.describe("the message box in a recording", () => {
  test("is closed and says why, and Send stays in the tab order", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await samplePart(page, 1);
    const field = page.getByRole("textbox", {
      name: sampleLesson.messageBox.placeholder,
    });
    await expect(field).toBeDisabled();
    await expect(field).toHaveAccessibleDescription(
      sampleLesson.messageBox.closed,
    );

    const send = page.getByRole("button", { name: lessonWords.send });
    await expect(send).toHaveAttribute("aria-disabled", "true");
    await expect(send).toHaveAccessibleDescription(
      sampleLesson.messageBox.closed,
    );
    await send.focus();
    await expect(send).toBeFocused();
  });
});

test.describe("the Widget tabs", () => {
  test("a Widget built for the Student arrives as a tab whose name flashes once; the first tab does not", async ({
    page,
  }) => {
    await samplePart(page, 3);
    await page
      .getByRole("button", { name: sampleLesson.controls.next, exact: true })
      .click();
    const built = page.getByRole("tab", { name: sampleLesson.tabs.built });
    await expect(built).toHaveAttribute("aria-selected", "true");
    await expect
      .poll(async () => (await animationsOf(built)).join(" "))
      .toContain("arrived");
    expect(
      await animationsOf(
        page.getByRole("tab", { name: sampleLesson.tabs.lesson }),
      ),
    ).toEqual([]);
  });

  test("on a phone, the tab the Lesson brings forward shows whole in its row", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await samplePart(page, 4);
    const built = page.getByRole("tab", { name: sampleLesson.tabs.built });
    await expect(built).toHaveAttribute("aria-selected", "true");
    const row = await page
      .getByRole("tablist", { name: lessonWords.widgets })
      .boundingBox();
    const tab = await built.boundingBox();
    expect(tab?.x ?? 0).toBeGreaterThanOrEqual(row?.x ?? 0);
    expect((tab?.x ?? 0) + (tab?.width ?? 0)).toBeLessThanOrEqual(
      (row?.x ?? 0) + (row?.width ?? 0),
    );
  });

  test("a line in the conversation that names a Widget brings its tab forward", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await samplePart(page, 5);
    const lesson = page.getByRole("tab", { name: sampleLesson.tabs.lesson });
    const built = page.getByRole("tab", { name: sampleLesson.tabs.built });
    await expect(lesson).toHaveAttribute("aria-selected", "true");

    await page
      .getByRole("button", { name: sampleLesson.script.four.marker })
      .click();
    await expect(built).toHaveAttribute("aria-selected", "true");

    await page
      .getByRole("button", { name: sampleLesson.script.one.marker })
      .click();
    await expect(lesson).toHaveAttribute("aria-selected", "true");
  });
});

test.describe("the Test intuition", () => {
  test("with room for two columns, a picked answer spans both and its verdict fades in over 140ms", async ({
    page,
  }) => {
    // Wide enough that Home's question has more than 34rem of room.
    await page.setViewportSize({ width: 1920, height: 1000 });
    await page.goto("/");
    await settle(page);
    const question = page
      .getByRole("region", { name: home.wrong.h2 })
      .getByRole("group", { name: /Test intuition/ });
    const answer = (figure: string) =>
      question
        .getByRole("button", {
          name: new RegExp(`^(?:[a-d] )?${figure}(?![\\d,])`, "i"),
        })
        .locator("xpath=..");

    const before = await answer(home.wrong.answers.b).boundingBox();
    const beside = await answer(home.wrong.answers.a).boundingBox();
    expect(before?.y).toBe(beside?.y);

    await answer(home.wrong.answers.b).getByRole("button").click();
    const verdict = answer(home.wrong.answers.b).getByText(
      lessonWords.notThisOne,
    );
    const fade = await verdict.evaluate((node) =>
      node.getAnimations().map((each) => each.effect?.getTiming().duration),
    );
    expect(fade).toEqual([140]);

    const picked = await answer(home.wrong.answers.b).boundingBox();
    const open = await answer(home.wrong.answers.c).boundingBox();
    expect(picked?.width ?? 0).toBeGreaterThan((open?.width ?? 0) * 1.8);
  });
});

// Axe at every state of the Lesson parts the sample Lesson reaches: each
// part, the hint, and a press of "Save as Note". Only the parts are checked:
// the conversation with its message box, the Widget tabs and the Test
// intuition. The Widgets inside the pane have tests of their own.

const wcag22 = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

const partsAreas = [
  `section[aria-label="${sampleLesson.a11y.chatPane}"]`,
  `[role="tablist"][aria-label="${lessonWords.widgets}"]`,
  `section[aria-label="${sampleLesson.a11y.widgetPane}"] fieldset`,
];

/** Axe's findings on the parts showing now, one line each. */
async function partsViolations(
  page: Page,
  disable: string[],
): Promise<string[]> {
  const axe = new AxeBuilder({ page }).withTags(wcag22).disableRules(disable);
  for (const area of partsAreas) {
    // Axe refuses an area that is not on the page, such as the Test
    // intuition before part 5.
    if ((await page.locator(area).count()) > 0) axe.include(area);
  }
  const results = await axe.analyze();
  return results.violations.flatMap((violation) =>
    violation.nodes.map(
      (node) => `${violation.id}: ${node.target.join(" ")} (${violation.help})`,
    ),
  );
}

/** Steps through the whole recording, gathering axe's findings at each state. */
async function walkTheRecording(
  page: Page,
  disable: string[] = [],
): Promise<string[]> {
  const found: string[] = [];
  async function check(where: string) {
    for (const line of await partsViolations(page, disable)) {
      found.push(`${where}: ${line}`);
    }
  }
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();

  await page.goto("/sample-lesson");
  await settle(page);
  for (let part = 1; part <= 8; part += 1) {
    if (part > 1) await press(sampleLesson.controls.next);
    await expect(
      page.getByText(fill(sampleLesson.strip.counter, { n: part }), {
        exact: true,
      }),
    ).toBeVisible();
    await check(`part ${part}`);
    if (part === 4 || part === 8) {
      await press(lessonWords.saveNote);
      await expect(page.getByText(sampleLesson.savedHere)).toBeVisible();
      await check(`part ${part}, after Save as Note`);
    }
    if (part === 5) {
      await press(lessonWords.stuck);
      await expect(page.getByText(sampleLesson.test.hint)).toBeVisible();
      await check("part 5, with the hint");
    }
  }
  return found;
}

test.describe("axe, at every state of the Lesson parts in the recording", () => {
  // Every state is checked once it has arrived: with motion, a verdict's
  // fade or the move between parts could be measured half drawn.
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
          expect(await walkTheRecording(page)).toEqual([]);
        });
      }
    });
  }

  test.describe("with forced colours", () => {
    test.use({ forcedColors: "active" });

    test("passes at 1180 wide", async ({ page }) => {
      await page.setViewportSize({ width: 1180, height: 820 });
      // The system picks every colour, so the page's own contrast is moot.
      expect(await walkTheRecording(page, ["color-contrast"])).toEqual([]);
    });
  });
});
