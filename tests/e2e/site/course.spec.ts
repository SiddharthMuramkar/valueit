import { expect, test } from "@playwright/test";
import { topics } from "../../../src/course/course";
import { coursePage } from "../../../src/site/content/course-page";
import { settle } from "./visit";

// The Course page as a visitor sees it: every Topic with its Lesson titles
// set, each in a list of its own in the Course's order, and the provisional
// Topics as counts. Axe and the sideways check for every page are in
// a11y.spec.ts and pages.spec.ts; this adds the longest title at a phone's
// width.

const withTitles = topics.filter((topic) => topic.lessons.length > 0);
const provisional = topics.filter((topic) => topic.provisional);

test("each Topic with titles lists all of them, in order, under its own name", async ({
  page,
}) => {
  await page.goto("/course");
  await settle(page);

  const names = page.getByRole("heading", { level: 2 });
  await expect(names).toContainText(topics.map((topic) => topic.name));
  for (const topic of withTitles) {
    const lessons = page
      .getByRole("list", { name: topic.name, exact: true })
      .getByRole("listitem");
    await expect(lessons, topic.name).toHaveCount(topic.lessonCount);
    await expect(lessons, topic.name).toContainText([...topic.lessons]);
  }
});

test("the provisional Topics still show their count and no titles", async ({
  page,
}) => {
  await page.goto("/course");
  await settle(page);

  for (const topic of provisional) {
    const region = page.getByRole("region", { name: topic.name, exact: true });
    await expect(region).toContainText(coursePage.provisional.note);
    await expect(region).toContainText(
      coursePage.provisional.count.replace("{n}", String(topic.lessonCount)),
    );
    await expect(region.getByRole("list")).toHaveCount(0);
  }
});

test("does not scroll sideways at 390 by 844 with the longest Lesson title", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/course");
  await settle(page);

  const longest = withTitles
    .flatMap((topic) => topic.lessons)
    .reduce((most, title) => (title.length > most.length ? title : most));
  const title = page.getByText(longest, { exact: true });
  await title.scrollIntoViewIfNeeded();
  await expect(title).toBeVisible();

  const { scrollWidth, clientWidth, rows } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    rows: [...document.querySelectorAll("main ol > li")].map((row) => {
      const box = row.getBoundingClientRect();
      return { left: box.left, right: box.right };
    }),
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  const box = await title.boundingBox();
  expect(box).not.toBeNull();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(clientWidth);
  expect(rows.length).toBeGreaterThanOrEqual(
    withTitles.reduce((sum, topic) => sum + topic.lessonCount, 0),
  );
  for (const row of rows) {
    expect(row.left).toBeGreaterThanOrEqual(0);
    expect(row.right).toBeLessThanOrEqual(clientWidth);
  }
});
