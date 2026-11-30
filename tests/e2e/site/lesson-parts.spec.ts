import { expect, type Locator, type Page, test } from "@playwright/test";
import { home } from "../../../src/site/content/home";
import { sampleLesson } from "../../../src/site/content/sample-lesson";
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
