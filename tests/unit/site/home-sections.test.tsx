// Home's sections after the hero, as the server renders them (docs/design-
// spec.md §9.1): the claims as rows that lead to their answers, the teacher
// frame, the wrong pick, the wait and the way in. Words come from the page's
// content module; what a browser draws is in tests/e2e/site/home-sections.spec.ts.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import Home from "@/app/(site)/page";
import { chrome } from "@/site/content/chrome";
import { home } from "@/site/content/home";
import { shared } from "@/site/content/shared";
import { accessButton } from "@/site/content/status";
import { recordingNoteId, sampleNoteId } from "@/site/ui/Tag";

const html = renderToStaticMarkup(<Home />);

/** One section of Home's markup, by its id. Sections do not nest. */
function sectionOf(id: string): string {
  const found = new RegExp(
    `<section id="${id}"[^>]*>([\\s\\S]*?)</section>`,
  ).exec(html);
  if (!found) throw new Error(`Home has no section #${id}`);
  return found[1];
}

/** What a reader sees of some markup: its words, entities decoded. */
function textOf(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Elements HTML never closes. */
const voidElements = new Set(["br", "hr", "img", "input", "meta", "link"]);

/** The opening tags of every element still open at this point of the markup. */
function openAt(at: number): string[] {
  const open: string[] = [];
  for (const tag of html.slice(0, at).matchAll(/<(\/?)([a-z0-9]+)\b[^>]*>/g)) {
    if (tag[1]) open.pop();
    else if (!voidElements.has(tag[2]) && !tag[0].endsWith("/>")) {
      open.push(tag[0]);
    }
  }
  return open;
}

/** The words of the span that carries this id. */
function spanText(id: string): string | undefined {
  const span = new RegExp(`<span id="${id}"[^>]*>([^<]*)</span>`).exec(html);
  return span ? textOf(span[1]) : undefined;
}

/** The ids a section's own aria-describedby names. */
function describedBy(id: string): string[] {
  const opening = new RegExp(`<section id="${id}"[^>]*>`).exec(html)?.[0];
  return opening?.match(/aria-describedby="([^"]+)"/)?.[1].split(" ") ?? [];
}

/** The words of every small tag on the page, in order. */
const tags = [
  ...html.matchAll(/<span class="[^"]*_tag_[^"]*"[^>]*>([^<]*)<\/span>/g),
].map((tag) => tag[1]);

/** The heading a jump to this id lands on: one with the id, or its section's h2. */
function headingAt(id: string): string | undefined {
  const heading = new RegExp(
    `<h([1-4])[^>]* id="${id}"[^>]*>([\\s\\S]*?)</h\\1>`,
  ).exec(html);
  if (heading) return textOf(heading[2]);
  const h2 = /<h2\b[^>]*>([\s\S]*?)<\/h2>/.exec(sectionOf(id));
  return h2 ? textOf(h2[1]) : undefined;
}

describe("What a recorded Class cannot do", () => {
  const rows = [
    ...sectionOf("problem").matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g),
  ].map((row) => row[1].trim());
  const p = home.problem;

  test("is four ruled rows, each a claim and then its answer, in the owner's order", () => {
    expect(rows.map(textOf)).toEqual([
      `${p.sentences[0]} ${p.classLink} ${chrome.outsideLink} ${p.independenceNote}`,
      `${p.sentences[1]} ${p.xrefs[0]}`,
      `${p.sentences[2]} ${p.xrefs[1]}`,
      `${p.sentences[3]} ${p.xrefs[2]}`,
    ]);
  });

  test("rows two to four are each one link, the whole row, landing on the heading of the section that answers it", () => {
    const targets = rows
      .slice(1)
      .map(
        (row) => /^<a [^>]*href="#([^"]+)"[^>]*>[\s\S]*<\/a>$/.exec(row)?.[1],
      );

    expect(targets.map((id) => id && headingAt(id))).toEqual([
      home.wrong.h2,
      home.teacher.h2,
      home.hero.headline,
    ]);
  });

  test("the first row is not a link itself: its link leaves the site, with the independence note under it", () => {
    const [first] = rows;
    const out = /<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(first);

    expect(first).not.toMatch(/^<a /);
    expect(out?.[1]).toBe(p.classHref);
    expect(textOf(out?.[2] ?? "")).toBe(`${p.classLink} ${chrome.outsideLink}`);
    expect(first.indexOf(p.independenceNote)).toBeGreaterThan(
      first.indexOf(out?.[0] ?? p.classLink),
    );
  });
});

describe("the Sample and Recording sentences", () => {
  const notes = [
    { id: sampleNoteId, sentence: shared.sampleLabel },
    { id: recordingNoteId, sentence: shared.recordingLabel },
  ];

  test("every sample and every recording on Home carries its tag: four Sample, three Recording", () => {
    expect(tags.filter((tag) => tag === "Sample")).toHaveLength(4);
    expect(tags.filter((tag) => tag === "Recording")).toHaveLength(3);
  });

  test("each full sentence prints once on Home, at the first tag of its kind, under its constant id", () => {
    for (const { id, sentence } of notes) {
      expect(html.split(` id="${id}"`)).toHaveLength(2);
      expect(spanText(id)).toBe(sentence);
      expect(html.split(sentence)).toHaveLength(2);
    }
  });

  test("the printed sentences are not hidden from a screen reader", () => {
    for (const { id } of notes) {
      const at = html.indexOf(` id="${id}"`);
      const opening = html.slice(
        html.lastIndexOf("<", at),
        html.indexOf(">", at) + 1,
      );

      expect(at, id).toBeGreaterThan(-1);
      expect([...openAt(at), opening].join(" ")).not.toMatch(
        /aria-hidden="true"|\shidden[\s>=]/,
      );
    }
  });

  test("the teacher's strip prints the Recording sentence beside its tag, and shows the Sample tag alone", () => {
    const teacher = sectionOf("one-teacher");
    const strip = teacher.slice(0, teacher.indexOf("data-stage"));

    expect(spanText(recordingNoteId)).toBe(shared.recordingLabel);
    expect(strip).toContain(` id="${recordingNoteId}"`);
    expect(strip).toMatch(/_tag_[^"]*">Sample<\/span>/);
  });

  test("a section whose tags stand alone points at the sentences printed before it", () => {
    const later = [
      { id: "one-teacher", points: [sampleNoteId] },
      { id: "wrong-pick", points: [recordingNoteId, sampleNoteId] },
      { id: "the-wait", points: [recordingNoteId, sampleNoteId] },
    ];

    for (const { id, points } of later) {
      expect(describedBy(id), id).toEqual(points);
      for (const note of points) {
        expect(html.indexOf(` id="${note}"`), `${id} → ${note}`).toBeLessThan(
          html.indexOf(`<section id="${id}"`),
        );
      }
    }
  });

  test("every aria-describedby on Home names something on the page", () => {
    const named = [...html.matchAll(/aria-describedby="([^"]+)"/g)].flatMap(
      (ref) => ref[1].split(" "),
    );

    expect(named).toEqual(
      expect.arrayContaining([sampleNoteId, recordingNoteId]),
    );
    for (const id of named) expect(html, id).toContain(` id="${id}"`);
  });
});

describe("A wrong pick is a step", () => {
  const wrong = sectionOf("wrong-pick");

  test("the paragraph draws its inline “Not this one” as a dashed tag with its cross", () => {
    const tag = new RegExp(
      `<span class="([^"]*_tag_[^"]*)"><svg [^>]*aria-hidden="true"[^>]*>[\\s\\S]*?</svg>${home.wrong.para2.chip}</span>`,
    ).exec(wrong);

    expect(tag?.[1]).toMatch(/_dashed_/);
    // Inline, the tag runs on into the sentence's comma.
    expect(wrong.replace(/<[^>]+>/g, "")).toContain(
      `${home.wrong.para2.before} ${home.wrong.para2.chip}${home.wrong.para2.after}`,
    );
  });

  test("the stage holds the payment-order Widget, held for the question, and then the Test intuition", () => {
    const widget = wrong.search(
      /<figure [^>]*data-widget="sale-split"[^>]*data-build="plan"/,
    );
    const question = wrong.indexOf("<fieldset");

    expect(widget).toBeGreaterThan(-1);
    expect(question).toBeGreaterThan(widget);
    expect(textOf(wrong.slice(question))).toContain(home.wrong.question);
  });
});

describe("Replies are slow", () => {
  const wait = sectionOf("the-wait");

  test("shows the three timings as ruled rows", () => {
    const rows = /<dl aria-labelledby="wait-title"[^>]*>([\s\S]*?)<\/dl>/.exec(
      wait,
    )?.[1];
    const pairs = [
      ...(rows ?? "").matchAll(
        /<dt[^>]*>([\s\S]*?)<\/dt><dd[^>]*>([\s\S]*?)<\/dd>/g,
      ),
    ].map((pair) => ({ label: textOf(pair[1]), time: textOf(pair[2]) }));

    expect(pairs).toEqual(home.wait.rows);
  });

  test("the thinking row sits under the Widget: the time at 0:00, the mark, the words", () => {
    const widget = wait.search(/<figure [^>]*data-widget="balance-sheet"/);
    const time = wait.search(/role="timer"[^>]*>0:00</);
    const mark = wait.indexOf(`role="img" aria-label="${home.wait.markName}"`);
    const words = wait.indexOf(home.wait.waitingLine);

    expect(widget).toBeGreaterThan(-1);
    expect(time).toBeGreaterThan(widget);
    expect(mark).toBeGreaterThan(time);
    expect(words).toBeGreaterThan(mark);
  });
});

describe("How to get in", () => {
  const access = sectionOf("access");

  test("the three steps on the split line, then the way to ask, then the laptop note beside it", () => {
    const steps =
      /<ol aria-labelledby="access-title"[^>]*>([\s\S]*?)<\/ol>/.exec(access);
    const ask = access.indexOf(`href="${accessButton.href}"`);

    expect(steps?.[1].match(/<li\b/g)).toHaveLength(3);
    expect(ask).toBeGreaterThan(access.indexOf(steps?.[0] ?? "<ol"));
    expect(access.indexOf(shared.needsLaptop)).toBeGreaterThan(ask);
  });
});

describe("every jump on Home", () => {
  test("lands on something on the page", () => {
    const targets = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);

    expect(targets.length).toBeGreaterThan(0);
    for (const id of targets) expect(html).toContain(` id="${id}"`);
  });
});
