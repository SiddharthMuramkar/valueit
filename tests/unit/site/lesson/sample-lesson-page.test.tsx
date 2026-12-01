// The sample Lesson page as the server sends it (docs/design-spec.md §6.6,
// §8.9, §9.2): the recording's tag and its full sentence once, every
// reference to that sentence resolving, and the part on screen named once.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import SampleLessonPage from "@/app/(site)/sample-lesson/page";
import { sampleLesson } from "@/site/content/sample-lesson";
import { shared } from "@/site/content/shared";
import { recordingNoteId } from "@/site/ui/Tag";

const html = renderToStaticMarkup(<SampleLessonPage />);

/** The markup as words, with entities read back. */
function textOf(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replace(/\s+/g, " ");
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

describe("the recording's label", () => {
  test("its full sentence prints once, under the recording's id, where a screen reader reads it", () => {
    expect(count(textOf(html), shared.recordingLabel)).toBe(1);
    expect(count(html, `id="${recordingNoteId}"`)).toBe(1);
    const note = new RegExp(
      `<([a-z]+)[^>]*id="${recordingNoteId}"[^>]*>([^<]*)<`,
    ).exec(html);
    expect(note?.[2].replaceAll("&#x27;", "'")).toBe(shared.recordingLabel);
    expect(note?.[0]).not.toContain("aria-hidden");
  });

  test("its tag shows once", () => {
    const tags = html.match(/<span class="[^"]*_tag_[^"]*"[^>]*>[^<]*</g);
    expect(tags?.filter((tag) => tag.endsWith(">Recording<"))).toHaveLength(1);
  });

  test("every reference on the page points at something on the page", () => {
    const ids = new Set(
      [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]),
    );
    const references = [
      ...html.matchAll(/aria-(?:describedby|labelledby|controls)="([^"]+)"/g),
    ].flatMap((match) => match[1].split(" "));
    expect(references).toContain(recordingNoteId);
    for (const id of references) expect(ids).toContain(id);
  });
});

describe("the parts", () => {
  test("the strip holds eight numbered steps, the first current", () => {
    const steps = new RegExp(
      `<ol[^>]*aria-label="${sampleLesson.controls.name}"[^>]*>(.*?)</ol>`,
    ).exec(html)?.[1];
    expect(steps).toBeDefined();
    const buttons = [...(steps ?? "").matchAll(/<button[^>]*>(\d)<\/button>/g)];
    expect(buttons.map((button) => button[1])).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
    ]);
    expect(buttons[0][0]).toContain('aria-current="step"');
    expect(
      buttons.slice(1).some((button) => button[0].includes("aria-current")),
    ).toBe(false);
  });

  test("no tab row for the parts, and only the part on screen is named, with its sentence once", () => {
    // The one tab row is the Widget tabs'.
    expect(count(html, 'role="tablist"')).toBe(1);
    const [first, ...others] = sampleLesson.parts;
    expect(count(textOf(html), first.caption)).toBe(1);
    expect(html).toMatch(new RegExp(`<h2[^>]*>${first.name}</h2>`));
    for (const other of others) {
      expect(textOf(html)).not.toContain(other.caption);
      expect(textOf(html)).not.toContain(other.name);
    }
  });
});
