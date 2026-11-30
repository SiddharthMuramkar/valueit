// /privacy says only what is decided: every row answers all four columns,
// and what is not decided says so in the same words.

import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { privacy } from "@/site/content/privacy";
import {
  isUndecided,
  PrivacyLedger,
} from "@/site/sections/privacy/PrivacyLedger";

const html = renderToStaticMarkup(<PrivacyLedger rows={privacy.rows} />);

/** A tag's own classes, by name: "dashed" for _dashed_x1y2. */
function looksOf(tag: string): string[] {
  return (/class="([^"]*)"/.exec(tag)?.[1] ?? "")
    .split(" ")
    .map((name) => /^_([a-zA-Z]+)_/.exec(name)?.[1])
    .filter((name) => name !== undefined)
    .sort();
}

/** The cells, of who, where and how long, that say only "Not decided yet." */
const notDecidedCells = privacy.rows.flatMap((row) =>
  [row.who, row.where, row.long].filter((cell) => cell === privacy.notDecided),
);

test("every row answers what, who, where and how long", () => {
  for (const row of privacy.rows) {
    for (const cell of [row.what, row.who, row.where, row.long]) {
      expect(cell.trim().length).toBeGreaterThan(0);
    }
  }
});

test("only OpenAI's logs have a settled length; the rest say they are not", () => {
  const settled = privacy.rows.filter((row) => !isUndecided(row.long));
  expect(settled.map((row) => row.key)).toEqual(["openai"]);
  expect(settled[0].long).toContain("30 days");
});

test("each cell that is not decided yet is a dashed tag, in the table and in the phone list", () => {
  expect(privacy.notDecided).toBe("Not decided yet.");
  expect(notDecidedCells).toHaveLength(7);
  const tags = [...html.matchAll(/<span class="[^"]*_tag_[^"]*">([^<]*)</g)];
  // Each row shows twice: in the table and in the phone list.
  expect(tags).toHaveLength(notDecidedCells.length * 2);
  for (const [tag, words] of tags) {
    expect(looksOf(tag)).toEqual(["dashed", "tag"]);
    expect(words).toBe("Not decided yet");
  }
});

test("an undecided sentence in a longer cell is set apart from a settled one", () => {
  const set = html.match(/class="_undecided_[^"]*"/g) ?? [];
  const expected = privacy.rows.flatMap((row) =>
    [row.who, row.where, row.long]
      .filter((cell) => cell !== privacy.notDecided)
      .flatMap((cell) => cell.split(/(?<=\.)\s+/).filter(isUndecided)),
  );
  expect(expected).toHaveLength(6);
  expect(set).toHaveLength(expected.length * 2);
});

test("the ledger is a table, and a list of small lists for a phone", () => {
  expect(html.match(/<tr>/g)).toHaveLength(privacy.rows.length + 1);
  expect(html.match(/<th scope="col"/g)).toHaveLength(4);
  expect(html.match(/<dl/g)).toHaveLength(privacy.rows.length);
  expect(html.match(/<dt/g)).toHaveLength(privacy.rows.length * 4);
});
