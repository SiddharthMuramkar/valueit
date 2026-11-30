// The card the signed-in pages share is drawn as a stage (docs/design-spec.md
// §6.7 and §9.9): raised, with a 1px line edge, radius 16 and 1.5rem of
// room, radius 12 and 1rem under 40rem, and the stage's shadow (on Paper).

import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Card } from "@/components/ui/card";

function classesOf(html: string): string[] {
  return (/class="([^"]*)"/.exec(html)?.[1] ?? "").split(" ");
}

test("the shared card is a stage: raised, a line edge, the stage's radius, room and shadow", () => {
  const classes = classesOf(renderToStaticMarkup(<Card>Words</Card>));

  expect(classes).toEqual(
    expect.arrayContaining([
      "bg-card",
      "border",
      "border-border",
      "rounded-3",
      "sm:rounded-4",
      "p-(--s4)",
      "sm:p-(--s5)",
      "shadow-(--shadow-stage)",
    ]),
  );
  expect(
    classes.filter((name) => /^(?:sm:)?(?:p|rounded)-/.test(name)).sort(),
  ).toEqual(["p-(--s4)", "rounded-3", "sm:p-(--s5)", "sm:rounded-4"]);
});

test("the page can still size and place the card", () => {
  const html = renderToStaticMarkup(
    <Card className="w-full max-w-xl">Words</Card>,
  );

  expect(html).toMatch(/^<div data-slot="card" class="[^"]*">Words<\/div>$/);
  expect(classesOf(html)).toEqual(
    expect.arrayContaining(["w-full", "max-w-xl"]),
  );
});
