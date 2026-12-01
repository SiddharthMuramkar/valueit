import { expect, type Page } from "@playwright/test";
import {
  colourTokens,
  hexOf,
  royalCss,
  type Theme,
  themes,
} from "../unit/site/colour-tokens";
import { test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

// The live Lesson draws in the device's theme, Paper or Slate, in Ledger's
// colours and type (docs/design-spec.md §4.1, §4.2, §8.3 and §8.5), as every
// other page does. So does a Note's replayed Widget.

const lessonOne = "/accounting-101/1";
const tokens = colourTokens(royalCss);

/** A colour token of src/styles/royal.css in one theme, as the browser reports it. */
function colourOf(token: string, theme: Theme): string {
  const hex = hexOf(tokens, token, theme);
  const [r, g, b] = [1, 3, 5].map((at) =>
    Number.parseInt(hex.slice(at, at + 2), 16),
  );
  return `rgb(${r}, ${g}, ${b})`;
}

/** A computed font-family whose first choice is the serif, or Inter. */
const serif = /^"?Source Serif 4 Variable"?,/;
const inter = /^"?Inter Variable"?,/;

const widgetPaneOn = (page: Page) =>
  page.getByRole("region", { name: "Widget", exact: true });

const chatbotPaneOn = (page: Page) =>
  page.getByRole("region", { name: "Chatbot", exact: true });

/** One block of one stack of the Widget on screen: its line in the stack's list. */
const blockOf = (page: Page, stack: string, block: string) =>
  widgetPaneOn(page)
    .getByRole("group", { name: stack, exact: true })
    .getByRole("listitem")
    .filter({ hasText: block });

/** The bar of one block, in one stack of the Widget on screen. */
const barOf = (page: Page, stack: string, block: string) =>
  blockOf(page, stack, block).locator("[data-bar]");

/** Opens Lesson 1 and goes on to its balance sheet, with its Test intuition. */
async function reachTheBalanceSheet(page: Page) {
  await page.goto(lessonOne);
  await page.getByRole("button", { name: "Go on" }).click();
  await expect(
    widgetPaneOn(page).getByRole("group", { name: "Owns", exact: true }),
  ).toContainText("11,000");
}

/** Holds the Lesson's next turn until the returned function is called. */
async function holdTheNextTurn(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    `**${lessonOne}/turn`,
    async (route) => {
      await held;
      await route.continue();
    },
    { times: 1 },
  );
  return release;
}

/**
 * Every element on the page, or its ::before or ::after, drawn heavier than
 * 680. Text no one sees is left out: what is not rendered, and what is clipped
 * to a pixel for screen readers only.
 */
function heavyText(page: Page): Promise<string[]> {
  return page.evaluate((heaviest) => {
    const unseen = (element: Element) => {
      if (!element.checkVisibility({ visibilityProperty: true })) return true;
      for (let at: Element | null = element; at; at = at.parentElement) {
        const box = at.getBoundingClientRect();
        const style = getComputedStyle(at);
        const clips = style.overflow !== "visible" || style.clipPath !== "none";
        if (clips && (box.width <= 1 || box.height <= 1)) return true;
      }
      return false;
    };
    const found: string[] = [];
    for (const element of document.body.querySelectorAll("*")) {
      for (const pseudo of [null, "::before", "::after"]) {
        const style = getComputedStyle(element, pseudo);
        if (pseudo && /^(?:none|normal)$/.test(style.content)) continue;
        if (Number(style.fontWeight) <= heaviest || unseen(element)) continue;
        const text = (element.textContent ?? "").replace(/\s+/g, " ").trim();
        found.push(
          `<${element.localName}>${pseudo ?? ""} at ${style.fontWeight}: "${text.slice(0, 48)}"`,
        );
      }
    }
    return found;
  }, 680);
}

for (const theme of themes) {
  test.describe(`on a ${theme} device`, () => {
    test.use({ colorScheme: theme });

    test("the Lesson page takes the device's theme, and each tone of its blocks is a Ledger series", async ({
      newStudent,
    }) => {
      const { page } = newStudent;
      await page.goto(lessonOne);
      await expect(page.locator("html")).toHaveCSS(
        "background-color",
        colourOf("canvas", theme),
      );
      const send = page.getByRole("button", { name: "Send" });
      await expect(send).toHaveCSS(
        "background-color",
        colourOf("accent", theme),
      );
      await expect(send).toHaveCSS("color", colourOf("on-accent", theme));

      await page.getByRole("button", { name: "Go on" }).click();
      // Royal is equity, plum the machine, rust what is owed, grey the cart,
      // and green takes profit's light face.
      const faces = [
        ["Owns", "Cart", "cart"],
        ["Owns", "Coffee machine", "machine"],
        ["Owns", "Cash", "profit"],
        ["Owes + what's left", "Owes the bank", "owes"],
        ["Owes + what's left", "Left for Maya", "equity"],
      ];
      for (const [stack, block, series] of faces) {
        await expect(barOf(page, stack, block)).toHaveCSS(
          "background-color",
          colourOf(series, theme),
        );
        // Flat, with its series' 1px edge inside the face.
        await expect(barOf(page, stack, block)).toHaveCSS(
          "box-shadow",
          `${colourOf(`${series}-edge`, theme)} 0px 0px 0px 1px inset`,
        );
        // Its line in the list beside the stack is keyed in that edge, the
        // part of a series that stands at least 3:1 off the stage.
        await expect(blockOf(page, stack, block)).toHaveCSS(
          "border-left-color",
          colourOf(`${series}-edge`, theme),
        );
      }

      // A slider that moves one block takes that block's colour; one that
      // moves no single block stays ink.
      const pane = widgetPaneOn(page);
      await expect(pane.getByRole("slider", { name: "Bank loan" })).toHaveCSS(
        "accent-color",
        colourOf("owes", theme),
      );
      await expect(
        pane.getByRole("slider", { name: "Maya's own money" }),
      ).toHaveCSS("accent-color", colourOf("accent", theme));
    });

    test("a Note's replayed Widget takes the device's theme", async ({
      newStudent,
    }) => {
      const { page } = newStudent;
      await reachTheBalanceSheet(page);
      await page.getByRole("button", { name: "Save Widget" }).click();
      await expect(
        page.getByText("Widget saved", { exact: true }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Notes", exact: true }).click();
      await page
        .getByRole("main")
        .getByRole("link", { name: /Widget/ })
        .click();

      await expect(
        widgetPaneOn(page).getByRole("group", { name: "Owns", exact: true }),
      ).toContainText("11,000");
      await expect(page.locator("html")).toHaveCSS(
        "background-color",
        colourOf("canvas", theme),
      );
      await expect(
        barOf(page, "Owes + what's left", "Left for Maya"),
      ).toHaveCSS("background-color", colourOf("equity", theme));
    });

    test("the Chatbot's words about an amount are written and underlined in the tint of its block's series", async ({
      newStudent,
    }) => {
      const { page } = newStudent;
      await reachTheBalanceSheet(page);
      // Its right answer, then on to the income statement, which the Chatbot
      // opens with words about two of its amounts.
      await widgetPaneOn(page)
        .getByRole("region", { name: "Test intuition" })
        .getByRole("list")
        .getByRole("button")
        .nth(2)
        .click();
      await page.getByRole("button", { name: "Go on" }).click();
      const conversation = page.getByRole("log", { name: "Conversation" });
      // Gross profit's block is royal, drawn as equity; sales' is green,
      // drawn as profit.
      for (const [name, series] of [
        ["Gross profit", "equity"],
        ["sales", "profit"],
      ]) {
        const words = conversation.getByRole("button", { name, exact: true });
        await expect(words).toHaveCSS(
          "color",
          colourOf(`${series}-text`, theme),
        );
        await expect(words).toHaveCSS(
          "text-decoration-color",
          colourOf(`${series}-text`, theme),
        );
      }
    });

    test("a wrong pick is never red: a broken edge, a cross and its word; a right pick has a green edge, a tick and its word", async ({
      newStudent,
    }) => {
      const { page } = newStudent;
      await reachTheBalanceSheet(page);
      const question = widgetPaneOn(page).getByRole("region", {
        name: "Test intuition",
      });
      const answers = question.getByRole("list").getByRole("button");

      const wrong = answers.nth(3);
      await wrong.click();
      await expect(page.getByRole("log")).toContainText("which is wrong");
      // The picture that shows why arrives side by side, which folds the
      // answers away at this height.
      await expect(
        widgetPaneOn(page).getByRole("heading", {
          name: "Two carts, two machines",
        }),
      ).toBeVisible();
      await question
        .getByRole("button", { name: "Test intuition", exact: true })
        .click();
      await expect(wrong).toHaveCSS("border-top-style", "dashed");
      await expect(wrong).toHaveCSS(
        "border-top-color",
        colourOf("edge", theme),
      );
      await expect(wrong.locator("svg")).toBeVisible();
      await expect(wrong.getByText("Wrong", { exact: true })).toHaveCSS(
        "color",
        colourOf("ink", theme),
      );

      const right = answers.nth(2);
      await right.click();
      await expect(right.getByText("Right", { exact: true })).toHaveCSS(
        "color",
        colourOf("correct", theme),
      );
      await expect(right).toHaveCSS(
        "border-top-color",
        colourOf("correct-edge", theme),
      );
      await expect(right.locator("svg")).toBeVisible();
      // A verdict, its mark and its word, arrives in a 140ms fade. It does
      // not pop.
      for (const verdict of [
        right.locator("svg"),
        right.getByText("Right", { exact: true }),
      ]) {
        await expect(verdict).toHaveCSS("animation-name", "verdict-arrives");
        await expect(verdict).toHaveCSS("animation-duration", "0.14s");
      }

      // The rest, once it is over: a hairline and quiet ink.
      for (const rest of [answers.nth(0), answers.nth(1)]) {
        await expect(rest).toBeDisabled();
        await expect(rest).toHaveCSS(
          "border-top-color",
          colourOf("line", theme),
        );
        await expect(rest).toHaveCSS("color", colourOf("ink-quiet", theme));
      }
    });

    test("while the Chatbot thinks, its mark is a small stack being built, in quiet ink", async ({
      newStudent,
    }) => {
      const { page } = newStudent;
      const release = await holdTheNextTurn(page);
      await page.goto(lessonOne);
      try {
        const thinking = chatbotPaneOn(page).getByText(
          "The Chatbot is thinking",
        );
        await expect(thinking).toBeVisible();
        // One row: the time in ink, the mark, and the sentence in quiet ink.
        await expect(thinking).toHaveCSS("color", colourOf("ink-quiet", theme));
        await expect(chatbotPaneOn(page).locator("time")).toHaveCSS(
          "color",
          colourOf("ink", theme),
        );
        const bars = chatbotPaneOn(page).locator(".thinking-mark > span");
        await expect(bars).toHaveCount(3);

        // Three flat bars, 4px tall and 1px apart, 16, 12 and 8px wide from
        // the bottom up.
        const fromTheBottom = (
          await bars.evaluateAll((spans) =>
            spans.map((span) => span.getBoundingClientRect().toJSON()),
          )
        ).reverse();
        expect(fromTheBottom.map(({ width }) => width)).toEqual([16, 12, 8]);
        expect(fromTheBottom.map(({ height }) => height)).toEqual([4, 4, 4]);
        expect(
          fromTheBottom
            .slice(1)
            .map((bar, below) => fromTheBottom[below].top - bar.bottom),
        ).toEqual([1, 1]);
        for (const bar of await bars.all()) {
          await expect(bar).toHaveCSS(
            "border-top-color",
            colourOf("ink-quiet", theme),
          );
        }

        // They appear one every 400ms from the bottom, then clear together.
        const timings = await bars.evaluateAll((spans) =>
          spans.reverse().map((span) => {
            const [effect] = span
              .getAnimations()
              .map((animation) => animation.effect as KeyframeEffect);
            const shown = effect
              ?.getKeyframes()
              .find((frame) => Number(frame.opacity) === 1);
            return {
              cycle: effect?.getTiming().duration,
              appears: shown?.computedOffset,
            };
          }),
        );
        expect(timings).toEqual([
          { cycle: 1600, appears: 0.25 },
          { cycle: 1600, appears: 0.5 },
          { cycle: 1600, appears: 0.75 },
        ]);
      } finally {
        release();
      }
    });
  });
}

test("with reduced motion the thinking mark's bars stand still, all three shown, while the time counts", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await page.emulateMedia({ reducedMotion: "reduce" });
  const release = await holdTheNextTurn(page);
  await page.goto(lessonOne);
  try {
    // The time first, then the mark, then the sentence.
    const thinking = chatbotPaneOn(page)
      .locator("p")
      .filter({ hasText: "The Chatbot is thinking" });
    await expect(thinking).toHaveText("0:01 The Chatbot is thinking…");
    const bars = chatbotPaneOn(page).locator(".thinking-mark > span");
    await expect(bars).toHaveCount(3);
    for (const bar of await bars.all()) {
      await expect(bar).toHaveCSS("animation-name", "none");
      await expect(bar).toHaveCSS("opacity", "1");
      await expect(bar).toBeVisible();
    }
  } finally {
    release();
  }
});

test("the Chatbot's words are set in the serif, the rest of the Lesson screen stays in Inter, and nothing is heavier than 680", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheBalanceSheet(page);

  const said = page
    .getByRole("log", { name: "Conversation" })
    .getByRole("listitem");
  await expect(said.last()).toHaveCSS("font-family", serif);
  // The idea's heading, the Widget's title, the Plan's question and the
  // Student's words keep the face they had.
  await expect(
    chatbotPaneOn(page).getByRole("heading", { level: 2 }),
  ).toHaveCSS("font-family", inter);
  const pane = widgetPaneOn(page);
  await expect(pane.getByRole("heading", { level: 2 })).toHaveCSS(
    "font-family",
    inter,
  );
  await expect(
    pane
      .getByRole("region", { name: "Test intuition" })
      .getByText("What happens to what's left for Maya?"),
  ).toHaveCSS("font-family", inter);

  await page.getByLabel("Ask the Chatbot").fill("What is equity?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(said.last()).toContainText("you said “What is equity?”");
  await expect(said.filter({ hasText: "What is equity?" }).first()).toHaveCSS(
    "font-family",
    inter,
  );

  expect(await heavyText(page)).toEqual([]);
});
