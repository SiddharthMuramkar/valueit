// Guard: every string exported from src/site/content/** (and
// src/site/kit/words.ts when it exists) passes the word rules in
// word-rules.ts. A failure reads:
//   <file> › <export path>: "<found>" breaks "<rule>" (<why>) in: <sentence>

import { describe, expect, test } from "vitest";
import { contentFiles, visitorStrings } from "./visitor-text";
import { wordProblems } from "./word-rules";

const files = contentFiles();

test("the guard finds the content modules", () => {
  expect(files).toContain("src/site/content/shared.ts");
  expect(files).toContain("src/site/content/routes.ts");
});

test("the guard reads exported strings and skips addresses and keys", async () => {
  const shared = await visitorStrings("src/site/content/shared.ts");
  expect(shared.strings).toContainEqual({
    file: "src/site/content/shared.ts",
    where: "shared.tagline",
    text: "A guided Course in finance.",
  });
  const routes = await visitorStrings("src/site/content/routes.ts");
  const texts = routes.strings.map((found) => found.text);
  expect(texts).toContain("How access works");
  expect(texts).not.toContain("sampleLesson");
  expect(texts).not.toContain("/sample-lesson");
  expect(texts).not.toContain("https://value-it.xyz");
  const status = await visitorStrings("src/site/content/status.ts");
  expect(status.strings.map((found) => found.where)).toContain(
    "accessButtonFor(null).label",
  );
});

describe.each(files)("%s", (file) => {
  test("every exported sentence keeps the site's word rules", async () => {
    const { strings } = await visitorStrings(file);
    const failures = strings.flatMap(({ where, text }) =>
      wordProblems(text).map(
        (problem) =>
          `${file} › ${where}: "${problem.found}" breaks "${problem.rule}" (${problem.why}) in: ${problem.sentence}`,
      ),
    );
    expect(failures, "Rewrite the sentence; see word-rules.ts").toEqual([]);
  });

  test("every exported function can be read with sample arguments", async () => {
    const { missingSamples, failedCalls } = await visitorStrings(file);
    expect(
      missingSamples.map(
        (where) =>
          `${where} takes arguments: add sample arguments for it to sampleCalls in tests/unit/site/words/visitor-text.ts, so the guard can read what it returns`,
      ),
    ).toEqual([]);
    expect(
      failedCalls.map(
        (call) =>
          `${call} threw when the guard called it with sample arguments`,
      ),
    ).toEqual([]);
  });
});
