// One part draws every small label (docs/design-spec.md §6.6): a solid tag
// for something true now, a dashed one for something not real yet.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { home } from "@/site/content/home";
import { shared } from "@/site/content/shared";
import { RecordingLabel } from "@/site/lesson/parts/RecordingLabel";
import { SampleLabel } from "@/site/sections/home/SampleLabel";
import { CrossIcon } from "@/site/ui/icons";
import { recordingNoteId, sampleNoteId, Tag } from "@/site/ui/Tag";
import { readSource } from "../content/source-scan";
import { cssRules, declared } from "./css-rules";

/** The part's own classes, by name: "dashed" for _dashed_x1y2. */
function looksOf(html: string): string[] {
  return (/class="([^"]*)"/.exec(html)?.[1] ?? "")
    .split(" ")
    .map((name) => /^_([a-z]+)_/.exec(name)?.[1])
    .filter((name) => name !== undefined)
    .sort();
}

describe("a tag", () => {
  test("is solid, for something true now", () => {
    expect(looksOf(renderToStaticMarkup(<Tag>Built for you</Tag>))).toEqual([
      "solid",
      "tag",
    ]);
  });

  test("is dashed for something not real yet", () => {
    expect(looksOf(renderToStaticMarkup(<Tag dashed>Sample</Tag>))).toEqual([
      "dashed",
      "tag",
    ]);
  });

  test("carries its icon before its words", () => {
    expect(
      renderToStaticMarkup(
        <Tag dashed icon={<CrossIcon />}>
          Not this one
        </Tag>,
      ),
    ).toMatch(
      /^<span [^>]*><svg [^>]*aria-hidden="true".*<\/svg>Not this one<\/span>$/,
    );
  });
});

describe("the tag's look", () => {
  const rules = cssRules(readSource("src/site/ui/Tag.module.css"));
  const of = (look: string) =>
    Object.fromEntries(declared(rules, (selector) => selector === `.${look}`));

  test("micro words at the ui weight, 24px tall, radius 8, 8px at the sides", () => {
    expect(of("tag")).toMatchObject({
      "font-size": "var(--text-micro)",
      "font-weight": "var(--font-weight-ui)",
      "block-size": "1.5rem",
      "border-radius": "var(--radius-2)",
      "padding-inline": "0.5rem",
    });
  });

  test("solid is the strong wash with ink words", () => {
    expect(of("solid")).toEqual({
      "background-color": "var(--color-wash-strong)",
      color: "var(--color-ink)",
    });
  });

  test("dashed is a 1px dashed edge, no fill, quiet words", () => {
    expect(of("tag").border).toBe("1px solid transparent");
    expect(of("dashed")).toEqual({
      "border-style": "dashed",
      "border-color": "var(--color-edge)",
      color: "var(--color-ink-quiet)",
    });
  });
});

/** The tag in a label's markup: its looks, its words, and whether a screen reader skips it. */
function tagOf(html: string) {
  const tag =
    /<span class="([^"]*_tag_[^"]*)"( aria-hidden="true")?>([^<]*)<\/span>/.exec(
      html,
    );
  if (!tag) return undefined;
  return {
    looks: looksOf(`class="${tag[1]}"`),
    words: tag[3],
    hidden: tag[2] !== undefined,
  };
}

/** The full sentence a label prints beside its tag, and the id it carries, if any. */
function noteOf(html: string) {
  const note =
    /<span (?:id="([^"]*)" )?class="[^"]*_note_[^"]*">([^<]*)<\/span>/.exec(
      html,
    );
  return note
    ? { id: note[1], words: note[2].replaceAll("&#x27;", "'") }
    : undefined;
}

describe("the sample and recording labels", () => {
  test("each kind's full sentence has one constant id", () => {
    expect(sampleNoteId).toBe("sample-note");
    expect(recordingNoteId).toBe("recording-note");
  });

  test("the first label draws its first word as a dashed tag, with its kind's full sentence beside it under the kind's id", () => {
    const html = renderToStaticMarkup(
      <SampleLabel text={shared.sampleLabel} first />,
    );

    expect(tagOf(html)).toEqual({
      looks: ["dashed", "tag"],
      words: "Sample",
      hidden: true,
    });
    expect(noteOf(html)).toEqual({
      id: sampleNoteId,
      words: shared.sampleLabel,
    });
  });

  test("the first label prints its kind's full sentence, even where the page gives it the short line", () => {
    const html = renderToStaticMarkup(
      <SampleLabel text={home.recordingShort} first />,
    );

    expect(tagOf(html)).toEqual({
      looks: ["dashed", "tag"],
      words: "Recording",
      hidden: true,
    });
    expect(noteOf(html)).toEqual({
      id: recordingNoteId,
      words: shared.recordingLabel,
    });
  });

  test("a later label shows the tag alone, for the page to point its container at the sentence", () => {
    const html = renderToStaticMarkup(
      <SampleLabel text={home.recordingShort} />,
    );

    expect(tagOf(html)).toEqual({
      looks: ["dashed", "tag"],
      words: "Recording",
      hidden: false,
    });
    expect(noteOf(html)).toBeUndefined();
    expect(html).not.toContain("id=");
  });

  test("a page can hold the sentence back from a label it gives the full words", () => {
    const html = renderToStaticMarkup(
      <SampleLabel text={shared.sampleLabel} first={false} />,
    );

    expect(tagOf(html)?.words).toBe("Sample");
    expect(noteOf(html)).toBeUndefined();
  });

  test("left unsaid, full words print as they are under no id, so a page not yet wired never prints one id twice", () => {
    for (const [html, words] of [
      [
        renderToStaticMarkup(<SampleLabel text={shared.sampleLabel} />),
        shared.sampleLabel,
      ],
      [renderToStaticMarkup(<RecordingLabel />), shared.recordingLabel],
    ]) {
      expect(tagOf(html)?.hidden).toBe(true);
      expect(noteOf(html)).toEqual({ id: undefined, words });
      expect(html).not.toContain("id=");
    }
  });

  test("the recording's sentence takes the recording's id, whichever label prints it", () => {
    expect(
      noteOf(
        renderToStaticMarkup(
          <SampleLabel text={shared.recordingLabel} wide first />,
        ),
      ),
    ).toEqual({ id: recordingNoteId, words: shared.recordingLabel });
    expect(noteOf(renderToStaticMarkup(<RecordingLabel first />))).toEqual({
      id: recordingNoteId,
      words: shared.recordingLabel,
    });
  });

  test("a recording label shows the tag alone for a shorter line, or when it is not the first", () => {
    for (const html of [
      renderToStaticMarkup(<RecordingLabel text={home.recordingShort} />),
      renderToStaticMarkup(<RecordingLabel first={false} />),
    ]) {
      expect(tagOf(html)?.words).toBe("Recording");
      expect(noteOf(html)).toBeUndefined();
    }
  });

  test("the dashed square and the dot are gone: a label is drawn by the tag's stylesheet alone, its tag and its sentence", () => {
    const fileOf = (name: string) => name.split("_").at(-1);
    const tagFile = fileOf(
      (/class="([^" ]*)/.exec(renderToStaticMarkup(<Tag>x</Tag>)) ?? [])[1] ??
        "",
    );
    for (const html of [
      renderToStaticMarkup(<SampleLabel text={shared.sampleLabel} />),
      renderToStaticMarkup(<RecordingLabel />),
    ]) {
      const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) =>
        m[1].split(" "),
      );
      expect(classes.map(fileOf), html).toEqual(classes.map(() => tagFile));
      expect(html.match(/<(?:span|p)[ >]/g), html).toHaveLength(3);
    }
  });
});
