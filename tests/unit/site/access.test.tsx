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

test("the three steps come before the button, which asks for access", () => {
  const steps = accessSteps.map((step) => text.indexOf(step.text));
  const button = html.indexOf(`href="${accessButton.href}"`);
  expect(steps.every((at) => at > 0)).toBe(true);
  expect(button).toBeGreaterThan(html.indexOf(accessSteps[2].text));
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

test("it says what a Lesson needs and never that sign-in is closed", () => {
  expect(text).toContain(shared.needsLaptop);
  expect(text).not.toMatch(/not open yet|does not exist/i);
  expect(text).not.toMatch(/@|mailto/);
});
