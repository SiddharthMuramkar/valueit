// /privacy says only what is decided: every row answers all four columns,
// and what is not decided says so in the same words.

import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { privacy } from "@/site/content/privacy";
import {
  isUndecided,
  PrivacyLedger,
} from "@/site/sections/privacy/PrivacyLedger";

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

test("an undecided sentence is set apart from a settled one in its cell", () => {
  const html = renderToStaticMarkup(<PrivacyLedger rows={privacy.rows} />);
  const inked = html.match(/class="_undecided_[^"]*"/g) ?? [];
  const expected = privacy.rows.flatMap((row) =>
    [row.who, row.where, row.long].flatMap((cell) =>
      cell.split(/(?<=\.)\s+/).filter(isUndecided),
    ),
  );
  // Each undecided sentence shows twice: in the table and in the phone list.
  expect(inked).toHaveLength(expected.length * 2);
});

test("the ledger is a table, and a list of small lists for a phone", () => {
  const html = renderToStaticMarkup(<PrivacyLedger rows={privacy.rows} />);
  expect(html.match(/<tr>/g)).toHaveLength(privacy.rows.length + 1);
  expect(html.match(/<th scope="col"/g)).toHaveLength(4);
  expect(html.match(/<dl/g)).toHaveLength(privacy.rows.length);
  expect(html.match(/<dt/g)).toHaveLength(privacy.rows.length * 4);
});
