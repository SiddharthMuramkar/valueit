import { expect, type Locator, type Page, test } from "@playwright/test";
import { sampleLesson } from "../../../src/site/content/sample-lesson";
import { words } from "../../../src/site/kit/words";
import { settle, sitePaths } from "./visit";

// Calm motion (docs/design-spec.md §4.5, §7.11) as a browser plays it. A
// Widget built in front of the visitor arrives once, when first seen: its
// blocks floor first, one stagger apart, each falling 8px into place as it
// fades in; once the last has landed, the totals, the "=", the Ledger and the
// controls follow in one fade. Nothing overshoots. With reduced motion
// everything is there at once.

/** One animation of a Widget's arrival, as the browser runs it. */
type Movement = {
  part: "block" | "total" | "equals" | "ledger" | "controls" | "other";
  /** The first keyframe: where the part starts from. */
  from: { opacity?: string; translate?: string; scale?: string };
  duration: number;
  delay: number;
  easing: string;
  /** For a block: its stack, and its lower edge, to tell floor from top. */
  stack: number;
  bottom: number;
};

/** What the page saw of each Widget, by its id. */
type Seen = Record<string, { phases: string[]; arrivals: Movement[][] }>;

/**
 * Watches every Widget on the page from now on. Each time one is seen in a
 * new phase of being built ("plan", "landing", "done") the phase is noted,
 * and when it starts landing, every animation of its parts is read at once.
 */
async function watchWidgets(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: Seen = {};
    (window as unknown as { seen: Seen }).seen = seen;
    const partOf = (target: Element): Movement["part"] => {
      const spring = target
        .closest("[data-spring]")
        ?.getAttribute("data-spring");
      if (spring?.startsWith("head:")) return "total";
      if (spring?.startsWith("equals")) return "equals";
      if (spring) return "block";
      if (target.querySelector("[data-control]")) return "controls";
      if (
        target.matches("[data-ledger-row]") ||
        target.parentElement?.querySelector("[data-ledger-row]")
      )
        return "ledger";
      return "other";
    };
    const read = (figure: HTMLElement): Movement[] => {
      const stacks: Element[] = [];
      return figure.getAnimations({ subtree: true }).flatMap((animation) => {
        const effect = animation.effect;
        if (!(animation instanceof CSSAnimation)) return [];
        if (!(effect instanceof KeyframeEffect) || !effect.target) return [];
        const target = effect.target;
        const [first] = effect.getKeyframes();
        const timing = effect.getComputedTiming();
        const well = target.parentElement;
        if (well && !stacks.includes(well)) stacks.push(well);
        return [
          {
            part: partOf(target),
            from: {
              opacity: first?.opacity as string | undefined,
              translate: first?.translate as string | undefined,
              scale: first?.scale as string | undefined,
            },
            duration: Number(timing.duration),
            delay: timing.delay ?? 0,
            easing: String(first?.easing),
            stack: well ? stacks.indexOf(well) : -1,
            bottom: target.getBoundingClientRect().bottom,
          },
        ];
      });
    };
    const look = () => {
      for (const figure of document.querySelectorAll<HTMLElement>(
        "figure[data-widget]",
      )) {
        const id = figure.dataset.widget ?? "";
        const phase = figure.dataset.build ?? "";
        seen[id] ??= { phases: [], arrivals: [] };
        const { phases, arrivals } = seen[id];
        if (phases.at(-1) === phase) continue;
        phases.push(phase);
        if (phase === "landing") arrivals.push(read(figure));
      }
    };
    new MutationObserver(look).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-build"],
    });
    look();
  });
}

/** What the page has seen of the Widget `id` so far. */
async function seenOf(page: Page, id: string) {
  return page.evaluate(
    (key) =>
      (window as unknown as { seen: Seen }).seen[key] ?? {
        phases: [],
        arrivals: [],
      },
    id,
  );
}

/** The curve every arrival runs on, royal.css's --ease-out, as the browser writes it. */
async function easeOut(page: Page): Promise<string> {
  return page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.transitionTimingFunction = "var(--ease-out)";
    document.body.append(probe);
    const curve = getComputedStyle(probe).transitionTimingFunction;
    probe.remove();
    return curve;
  });
}

/**
 * Part 4 of the sample Lesson, where the Chatbot builds the cart's balance
 * sheet in a new tab, watched from before it is built, and looked at.
 */
async function buildTheSheet(page: Page): Promise<Locator> {
  await page.goto("/sample-lesson");
  await settle(page);
  await watchWidgets(page);
  const next = page.getByRole("button", {
    name: sampleLesson.controls.next,
    exact: true,
  });
  for (let part = 1; part < 4; part += 1) await next.click();
  const sheet = page.getByRole("figure", {
    name: words["balance-sheet"].title,
  });
  await sheet.scrollIntoViewIfNeeded();
  await expect(sheet).toBeVisible();
  return sheet;
}

test.describe("a Widget built in front of the Student", () => {
  test("arrives when first seen: its blocks floor first, one stagger apart, each 8px from above as it fades in", async ({
    page,
  }) => {
    const sheet = await buildTheSheet(page);
    await expect(sheet).toHaveAttribute("data-build", "done");
    const { arrivals } = await seenOf(page, "balance-sheet");
    expect(arrivals).toHaveLength(1);
    const blocks = arrivals[0].filter((each) => each.part === "block");
    expect(blocks.length).toBeGreaterThanOrEqual(4);

    const curve = await easeOut(page);
    for (const block of blocks) {
      expect(block.from).toEqual({
        opacity: "0",
        translate: "0px -8px",
        scale: undefined,
      });
      expect(block.duration).toBe(220);
      expect(block.easing).toBe(curve);
    }
    // In each stack, from the floor up (standing, the lowest block first),
    // one stagger of 55 ms apart.
    for (const stack of new Set(blocks.map((block) => block.stack))) {
      const fromFloor = blocks
        .filter((block) => block.stack === stack)
        .sort((a, b) => b.bottom - a.bottom);
      expect(fromFloor.map((block) => block.delay)).toEqual(
        fromFloor.map((_, i) => i * 55),
      );
    }
  });

  test('then the totals, the "=", the Ledger and the controls follow in one fade, once the last block has landed', async ({
    page,
  }) => {
    const sheet = await buildTheSheet(page);
    await expect(sheet).toHaveAttribute("data-build", "done");
    const [arrival] = (await seenOf(page, "balance-sheet")).arrivals;
    const lastBlock = Math.max(
      ...arrival
        .filter((each) => each.part === "block")
        .map((each) => each.delay),
    );
    const following = arrival.filter((each) =>
      ["total", "equals", "ledger", "controls"].includes(each.part),
    );
    expect(new Set(following.map((each) => each.part))).toEqual(
      new Set(["total", "equals", "ledger", "controls"]),
    );

    const curve = await easeOut(page);
    for (const each of following) {
      expect(each.delay).toBe(lastBlock + 220);
      expect(each.duration).toBe(220);
      expect(each.easing).toBe(curve);
      expect(each.from.opacity).toBe("0");
      expect(each.from.translate).toBeUndefined();
      // The "=" settles from 96% as it fades; nothing else changes size.
      expect(each.from.scale).toBe(each.part === "equals" ? "0.96" : undefined);
    }
  });

  test("arrives once: shown again, it does not land again", async ({
    page,
  }) => {
    const sheet = await buildTheSheet(page);
    await expect(sheet).toHaveAttribute("data-build", "done");
    await page.getByRole("tab", { name: sampleLesson.tabs.lesson }).click();
    await expect(sheet).toBeHidden();
    await page.getByRole("tab", { name: sampleLesson.tabs.built }).click();
    await expect(sheet).toBeVisible();

    const moving = await sheet.evaluate((figure) =>
      figure
        .getAnimations({ subtree: true })
        .filter((animation) => animation instanceof CSSAnimation)
        .map((animation) => (animation as CSSAnimation).animationName),
    );
    expect(moving).toEqual([]);
    expect((await seenOf(page, "balance-sheet")).arrivals).toHaveLength(1);
  });
});

test.describe("a Widget out of sight when the page wakes", () => {
  test("holds its plan until first seen, lands then, and never again", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    await watchWidgets(page);
    const scale = page.getByRole("figure", {
      name: words["course-scale"].title,
    });
    await expect(scale).toHaveAttribute("data-build", "plan");
    await scale.scrollIntoViewIfNeeded();
    await expect(scale).toHaveAttribute("data-build", "done");

    await page.evaluate(() => window.scrollTo(0, 0));
    await scale.scrollIntoViewIfNeeded();
    // Longer than the plan's beat before a landing: nothing starts again.
    await page.waitForTimeout(500);
    expect((await seenOf(page, "course-scale")).phases).toEqual([
      "plan",
      "landing",
      "done",
    ]);
  });
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("a Widget built in front of the Student is there at once", async ({
    page,
  }) => {
    const sheet = await buildTheSheet(page);
    await expect(sheet).toHaveAttribute("data-build", "done");
    const faint = await sheet.evaluate((figure) =>
      [
        ...figure.querySelectorAll(
          "[data-spring], [data-ledger-row], [data-control]",
        ),
      ]
        .filter((part) => Number(getComputedStyle(part).opacity) < 1)
        .map((part) => part.outerHTML.slice(0, 80)),
    );
    expect(faint).toEqual([]);
    expect((await seenOf(page, "balance-sheet")).phases).toEqual(["done"]);
  });

  test("a Widget out of sight never shows its plan", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    await watchWidgets(page);
    const scale = page.getByRole("figure", {
      name: words["course-scale"].title,
    });
    await scale.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    expect((await seenOf(page, "course-scale")).phases).toEqual(["done"]);
  });
});

const widths = [
  { name: "1180 wide", width: 1180, height: 820 },
  { name: "390 wide", width: 390, height: 844 },
];

test.describe("no section fades or slides in on scroll", () => {
  for (const path of sitePaths) {
    for (const { name, width, height } of widths) {
      test(`${path} at ${name}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto(path);
        await settle(page);
        // Text outside the Widgets that is not drawn whole where it stands:
        // hidden, under an opacity below 1, or moved by a transform, itself or
        // anything around it in <main>. Read as the page opens, then again
        // after scrolling to its foot half a screen at a time. Text that
        // waits for a press (the Chatbot's move) is still waiting; text that
        // scrolling alone brought in faded or slid in on scroll.
        const revealed = await page.evaluate(async () => {
          const main = document.querySelector("main");
          if (!main) return ["no <main>"];
          // Moved: any transform but none, a zero translation or rotation,
          // a scale of 1 or the identity matrix.
          const moved = (style: CSSStyleDeclaration) =>
            !/^(?:none|(?:0(?:px|deg)? ?)+)$/.test(style.translate) ||
            !/^(?:none|(?:0(?:px|deg)? ?)+)$/.test(style.rotate) ||
            !/^(?:none|(?:1 ?)+)$/.test(style.scale) ||
            !/^(?:none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(style.transform);
          const unfinished = () => {
            const found = new Set<Element>();
            for (const text of main.querySelectorAll(
              "h1, h2, h3, h4, p, li, section, blockquote, table",
            )) {
              if (text.closest("figure[data-widget]")) continue;
              const box = text.getBoundingClientRect();
              if (box.width === 0 || box.height === 0) continue;
              if (getComputedStyle(text).visibility !== "visible") {
                found.add(text);
                continue;
              }
              for (
                let around: Element | null = text;
                around && around !== main.parentElement;
                around = around.parentElement
              ) {
                const style = getComputedStyle(around);
                if (Number(style.opacity) < 1 || moved(style)) {
                  found.add(text);
                  break;
                }
              }
            }
            return found;
          };
          const frame = () =>
            new Promise<void>((done) =>
              requestAnimationFrame(() => requestAnimationFrame(() => done())),
            );
          const atOpening = unfinished();
          for (
            let y = 0;
            y < document.documentElement.scrollHeight;
            y += window.innerHeight / 2
          ) {
            window.scrollTo(0, y);
            await frame();
          }
          // Long enough for any fade that scrolling started to end.
          await new Promise((done) => setTimeout(done, 1000));
          const afterScrolling = unfinished();
          return [...atOpening]
            .filter((text) => !afterScrolling.has(text))
            .map((text) => `"${text.textContent?.trim().slice(0, 40)}"`);
        });
        expect(revealed).toEqual([]);
      });
    }
  }
});
