// The checks that read the Lesson Plans together, run over every Plan in the
// repo as part of `pnpm check:plans`. Each failure says which file and line,
// and what to change. The Plan check itself, one Plan at a time, is
// lesson-plans.test.ts beside this.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { topics } from "@/course/course";
import { sha256 } from "@/course-material/passage";
import {
  headerTableProblems,
  madeUpPassageProblems,
  minutesProblems,
  type Problem,
  planFileProblems,
  plansFolder,
  quotationProblems,
  readCoursePlans,
  runningExampleProblems,
  taughtLaterProblems,
  termsTaughtTwiceProblems,
  testIntuitionProblems,
  writeProblems,
} from "@/lesson-plans/plans-together";

// Every file, so one that is not a Plan, such as notes.txt or 02-x.MD, fails
// rather than going unread by the Plan check and unseen here.
const files = readdirSync(plansFolder, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) =>
    path
      .relative(plansFolder, path.join(entry.parentPath, entry.name))
      .split(path.sep)
      .join("/"),
  )
  .sort();
const markdownFiles = files.filter((file) => file.endsWith(".md"));

const plans = readCoursePlans(
  markdownFiles.map((file) => ({
    path: file,
    markdown: readFileSync(path.join(plansFolder, file), "utf8"),
  })),
  topics,
);

const readText = (file: string) => ({
  path: file,
  text: readFileSync(file, "utf8"),
});

const materialFolder = "tests/fixtures/course-material";
const madeUpMaterial = readdirSync(materialFolder)
  .filter((file) => file.endsWith(".json"))
  .sort()
  .map((file) => readText(`${materialFolder}/${file}`));

const madeUpSource = "tests/fixtures/lesson-material.txt";

function expectNone(problems: Problem[], what: string) {
  if (problems.length) {
    throw new Error(`${what}:\n${writeProblems(problems)}`);
  }
}

describe("the Lesson Plans, read together", () => {
  test("there are Plans in Topics' folders to read", () => {
    expect(plans.length).toBeGreaterThan(0);
  });

  test("every file under docs/lesson-plans/ is a Plan, one for each Lesson", () => {
    expectNone(
      planFileProblems(files, topics),
      "Not every file there is a Plan for its own Lesson",
    );
  });

  test("every header table places its Lesson and counts what its Plan has", () => {
    expectNone(
      headerTableProblems(plans),
      "Some header tables disagree with their Plans",
    );
  });

  test("every idea gives its minutes, and each Lesson's add up to about 25", () => {
    expectNone(minutesProblems(plans), "Some ideas' minutes are wrong");
  });

  test("each Plan has two or three Test intuitions, and no letter is the right answer too often", () => {
    expectNone(
      testIntuitionProblems(plans),
      "Some Test intuitions' right answers make a pattern",
    );
  });

  test("no term is taught as new in two Plans", () => {
    expectNone(
      termsTaughtTwiceProblems(plans),
      "Some terms are taught as new twice",
    );
  });

  test('every "taught later" term points to a later Lesson that teaches it', () => {
    expectNone(
      taughtLaterProblems(plans, topics),
      "Some terms point to the wrong Lessons",
    );
  });

  test("the running example's amounts are the same in every Plan", () => {
    expectNone(
      runningExampleProblems(
        plans,
        readText("docs/running-examples/mayas-coffee-cart.json"),
      ),
      "Some Plans disagree with the running example's sheet",
    );
  });

  test("the made-up passages are made up, and list the Lessons whose Plans name them", () => {
    expectNone(
      madeUpPassageProblems(
        plans,
        madeUpMaterial,
        { path: madeUpSource, digest: sha256(readFileSync(madeUpSource)) },
        topics,
      ),
      "Some made-up passages are wrong",
    );
  });

  test("no Plan quotes more than eight of Damodaran's words at once", () => {
    expectNone(
      quotationProblems(plans),
      "Some Plans quote too much of Damodaran",
    );
  });
});
