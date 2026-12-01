import { expect, type Locator, type Page, test } from "@playwright/test";
import { home } from "../../../src/site/content/home";
import { shared } from "../../../src/site/content/shared";
import { accessButton } from "../../../src/site/content/status";
import { lessonWords } from "../../../src/site/lesson/parts/words";
import { settle } from "./visit";

// Home's sections after the hero as a visitor's browser draws them (docs/
// design-spec.md §9.1, with §6.1, §6.2 and §6.8): the claims as rows that lead
// to their answers, the teacher frame, the wrong pick, the wait and the way
// in. What they render is in tests/unit/site/home-sections.test.tsx.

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

/** A type step's size at this width, as the browser works it out. */
function sizeOf(page: Page, name: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.fontSize = `var(${name})`;
    document.body.append(probe);
    const size = getComputedStyle(probe).fontSize;
    probe.remove();
    return size;
  }, name);
}

/** The region of the page under the heading named `name`. */
function region(page: Page, name: string): Locator {
  return page.getByRole("region", { name });
}

/** A secondary button as §6.1 draws it: a 1px edge, ink words, no fill. */
async function expectSecondary(page: Page, button: Locator) {
  await expect(button).toHaveCSS("border-top-width", "1px");
  await expect(button).toHaveCSS(
    "border-top-color",
    await token(page, "--color-edge"),
  );
  await expect(button).toHaveCSS("color", await token(page, "--color-ink"));
  await expect(button).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
}

const laptop = { width: 1180, height: 820 };
const phone = { width: 390, height: 844 };

test.describe("What a recorded Class cannot do", () => {
  test.use({ viewport: laptop });

  test("every claim is in ink, in the serif at the statement size", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const claims = region(page, home.problem.h2);
    const ink = await token(page, "--color-ink");
    const statement = await sizeOf(page, "--text-statement");

    for (const sentence of home.problem.sentences) {
      const claim = claims.getByText(sentence, { exact: true });
      await expect(claim).toHaveCSS("color", ink);
      await expect(claim).toHaveCSS("font-size", statement);
      await expect(claim).toHaveCSS("font-family", /^"?Source Serif 4/);
    }
  });

  test("a claim that leads on is one link, the whole row: the wash under the pointer and the ring round it on focus", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const row = region(page, home.problem.h2).getByRole("link", {
      name: `${home.problem.sentences[1]} ${home.problem.xrefs[0]}`,
    });

    await row.hover();
    await expect(row).toHaveCSS(
      "background-color",
      await token(page, "--color-wash"),
    );

    await row.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(row).toBeFocused();
    await expect(row).toHaveCSS("outline-style", "solid");
    await expect(row).toHaveCSS("outline-width", "2px");
    await expect(row).toHaveCSS("outline-offset", "2px");
  });

  test("pressing a claim scrolls to the section that answers it and flashes its heading", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const claims = region(page, home.problem.h2);
    const answers = [
      { claim: 1, heading: home.wrong.h2, level: 2 },
      { claim: 2, heading: home.teacher.h2, level: 2 },
      { claim: 3, heading: home.hero.headline, level: 1 },
    ];

    for (const { claim, heading, level } of answers) {
      await claims
        .getByRole("link", {
          name: `${home.problem.sentences[claim]} ${home.problem.xrefs[claim - 1]}`,
        })
        .click();
      const landed = page.getByRole("heading", { level, name: heading });
      await expect(landed).toBeInViewport();
      await expect(landed).toHaveCSS("animation-name", "target-flash");
    }
  });

  test("the first claim's link leaves the site, with the independence note small under it", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const claims = region(page, home.problem.h2);
    const out = claims.getByRole("link", { name: home.problem.classLink });

    await expect(out).toHaveAttribute("href", home.problem.classHref);
    await expect(
      claims.getByText(home.problem.independenceNote, { exact: true }),
    ).toHaveCSS("font-size", "12.5px");
  });
});

for (const viewport of [laptop, phone]) {
  test(`at ${viewport.width} wide, the full Sample and Recording sentences each show once`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await settle(page);

    for (const sentence of [shared.sampleLabel, shared.recordingLabel]) {
      const printed = page.getByText(sentence, { exact: true });
      await expect(printed).toHaveCount(1);
      await printed.scrollIntoViewIfNeeded();
      await expect(printed).toBeVisible();
    }
  });
}

test.describe("Chatbot and Widget, one teacher", () => {
  test.use({ viewport: laptop });

  test("its strip carries the recording's tag and full sentence, and the Widget's Sample tag", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const teacher = region(page, home.teacher.h2);

    await expect(
      teacher.getByText(shared.recordingLabel, { exact: true }),
    ).toBeVisible();
    await expect(teacher.getByText("Recording", { exact: true })).toBeVisible();
    await expect(teacher.getByText("Sample", { exact: true })).toBeVisible();
  });

  test("on a phone, the frame shows the Widget first, under its strip, and the Chatbot's words under the Widget", async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await page.goto("/");
    await settle(page);
    const teacher = region(page, home.teacher.h2);
    const top = async (part: Locator) => (await part.boundingBox())?.y ?? 0;

    const strip = await top(
      teacher.getByText(shared.recordingLabel, { exact: true }),
    );
    const widget = await top(teacher.getByRole("figure"));
    const words = await top(
      teacher.getByText(home.teacher.recorded.opening, { exact: false }),
    );
    expect(strip).toBeLessThan(widget);
    expect(widget).toBeLessThan(words);
  });

  test("“Play the Chatbot's move” is a secondary button, and becomes “Set it back”", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const teacher = region(page, home.teacher.h2);
    const play = teacher.getByRole("button", { name: home.teacher.button });

    await expectSecondary(page, play);
    await play.click();
    // At rest again, with the pointer gone from it.
    await page.mouse.move(0, 0);
    await expectSecondary(
      page,
      teacher.getByRole("button", { name: home.teacher.buttonBack }),
    );
  });
});

test.describe("A wrong pick is a step", () => {
  test.use({ viewport: laptop });

  test("its text stays in view beside the stage while the stage scrolls on", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const wrong = region(page, home.wrong.h2);
    const heading = wrong.getByRole("heading", {
      level: 2,
      name: home.wrong.h2,
    });
    const stage = wrong.locator("[data-stage]");

    // The stage's top goes 300px up under the header; the text stays.
    await stage.evaluate((element) =>
      window.scrollTo(
        0,
        element.getBoundingClientRect().top + window.scrollY + 300,
      ),
    );
    const header = await page.getByRole("banner").boundingBox();
    await expect(heading).toBeInViewport();
    expect((await heading.boundingBox())?.y).toBeGreaterThanOrEqual(
      (header?.y ?? 0) + (header?.height ?? 0),
    );
  });

  test("the paragraph's “Not this one” is a dashed tag with its cross, in Inter", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const tag = region(page, home.wrong.h2)
      .getByRole("paragraph")
      .getByText(home.wrong.para2.chip, { exact: true });

    await expect(tag).toHaveCSS("border-top-style", "dashed");
    await expect(tag).toHaveCSS("font-family", /^"?Inter Variable/);
    await expect(tag.locator("svg")).toHaveCount(1);
  });
});

test.describe("Replies are slow", () => {
  test.use({ viewport: laptop });

  test("“Show the wait” is a secondary button: the row under the Widget counts, Pause holds the time, Stop says how long it was", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const wait = region(page, home.wait.h2);
    const show = wait.getByRole("button", { name: home.wait.show });
    const timer = wait.getByRole("timer");

    await expectSecondary(page, show);
    await expect(timer).toHaveText("0:00");
    await show.click();
    await expect(timer).toHaveText("0:01", { timeout: 3_000 });

    await wait.getByRole("button", { name: lessonWords.pause }).click();
    const held = (await timer.textContent()) ?? "";
    await page.waitForTimeout(1_500);
    await expect(timer).toHaveText(held);

    await wait.getByRole("button", { name: lessonWords.play }).click();
    await wait.getByRole("button", { name: home.wait.stop }).click();
    await expect(
      wait.getByText(
        new RegExp(
          `^${home.wait.after.replace("{seconds}", "\\d+").replaceAll(".", "\\.")}$`,
        ),
      ),
    ).toBeVisible();
    await expect(
      wait.getByRole("button", { name: lessonWords.pause }),
    ).toBeHidden();
  });
});

test.describe("How to get in", () => {
  test.use({ viewport: laptop });

  test("“Ask for access” is the primary button, with the laptop note small beside it", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const access = region(page, home.access.h2);
    const ask = access.getByRole("link", { name: accessButton.label });

    await expect(ask).toHaveCSS(
      "background-color",
      await token(page, "--color-accent"),
    );
    await expect(ask).toHaveCSS(
      "color",
      await token(page, "--color-on-accent"),
    );
    await expect(
      access.getByText(shared.needsLaptop, { exact: true }),
    ).toHaveCSS("font-size", "12.5px");
  });
});
