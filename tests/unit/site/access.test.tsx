import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import AccessPage from "@/app/(site)/access/page";
import { access, accessSteps } from "@/site/content/access";
import { shared } from "@/site/content/shared";
import { accessButton } from "@/site/content/status";

const html = renderToStaticMarkup(<AccessPage />);
const text = html
  .replace(/<[^>]+>/g, "|")
  .replace(/\|+/g, "|")
  .replaceAll("&#x27;", "'");

/** A tag's own classes, by name: "primary" for _primary_x1y2. */
function looksOf(tag: string): string[] {
  return (/class="([^"]*)"/.exec(tag)?.[1] ?? "")
    .split(" ")
    .map((name) => /^_([a-zA-Z]+)_/.exec(name)?.[1])
    .filter((name) => name !== undefined)
    .sort();
}

test("the three steps come before the button, the primary one, which asks for access", () => {
  const steps = accessSteps.map((step) => text.indexOf(step.text));
  const button = new RegExp(`<a [^>]*href="${accessButton.href}"[^>]*>`).exec(
    html,
  );
  expect(steps.every((at) => at > 0)).toBe(true);
  expect(button?.index).toBeGreaterThan(html.indexOf(accessSteps[2].text));
  expect(looksOf(button?.[0] ?? "")).toContain("primary");
  expect(accessButton.label).toBe("Ask for access");
});

test("all six answers are open in one list, with no control to show them", () => {
  expect(html.match(/<dt /g)).toHaveLength(6);
  expect(html.match(/<dd /g)).toHaveLength(6);
  expect(html).not.toMatch(/<details|<button|aria-expanded/);
  for (const item of access.questions) {
    expect(text).toContain(`|${item.question}|${item.answer}|`);
  }
});

test("each question has an id of its own, so it can be linked to", () => {
  const questions = [
    ...html.matchAll(/<dt [^>]*id="([^"]+)"[^>]*>([^<]*)</g),
  ].map(([, id, words]) => ({ id, words: words.replaceAll("&#x27;", "'") }));
  expect(questions.map((question) => question.id)).toEqual([
    "ask",
    "google",
    "approves",
    "sees",
    "how-long",
    "nothing",
  ]);
  expect(questions.map((question) => question.words)).toEqual(
    access.questions.map((item) => item.question),
  );
  for (const { id } of questions) {
    expect(html.match(new RegExp(`id="${id}"`, "g"))).toHaveLength(1);
  }
});

test("it says what a Lesson needs and never that sign-in is closed", () => {
  expect(text).toContain(shared.needsLaptop);
  expect(text).not.toMatch(/not open yet|does not exist/i);
  expect(text).not.toMatch(/@|mailto/);
});
