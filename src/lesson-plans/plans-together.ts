// Checks that read the Lesson Plans together: each Plan against the others,
// against the Course list and the files beside it, and the parts of a Plan
// the reader skips, such as its header table and its ideas' minutes. With
// many Plans written at once, their consistency is held here, not by reading.
//
// They stay out of the reader on purpose. Stored Plan versions are read again
// with the current reader (published-plans.ts), so a stricter reader could
// make a Lesson a Student is on unreadable. These run only in
// `pnpm check:plans`, over the Plans in the repository.
//
// Every function here is pure: the caller reads the files and passes their
// text in. Each problem names its file, the line where there is one, and what
// to change.

import { readPassageList } from "@/course-material/passage-list";
import { readFigure, writeFigure } from "./figures";
import { type Block, readSections, type Section } from "./markdown";
import { nameKey } from "./work-out-figures";

export const plansFolder = "docs/lesson-plans";

/** A Topic as the Course list gives it: enough to place a Lesson in the Course. */
export type CourseTopic = { key: string; name: string; lessonCount: number };

/** A Markdown file under docs/lesson-plans/, by its path inside that folder. */
export type PlanFile = { path: string; markdown: string };

/** Any other file a check reads, by its path from the repository's root. */
export type TextFile = { path: string; text: string };

/** What is wrong, in which file and on which line where there is one, and what to change. */
export type Problem = { file: string; line?: number; problem: string };

/** A Plan placed in the Course: its Topic, its Lesson, and its Markdown. */
export type CoursePlan = {
  /** Its path from the repository's root, as problems name it. */
  file: string;
  topic: CourseTopic;
  /** Its Topic's place in the Course's fixed order. */
  topicIndex: number;
  lesson: number;
  /** Everything under its # heading, with the line each part starts on. */
  lessonSection: Section;
};

type Table = Extract<Block, { kind: "table" }>;
type Paragraph = Extract<Block, { kind: "paragraph" }>;

/** One problem per line, as "file:line  problem", for a failing test. */
export function writeProblems(problems: readonly Problem[]) {
  return problems
    .map(
      ({ file, line, problem }) =>
        `  ${file}${line ? `:${line}` : ""}  ${problem}`,
    )
    .join("\n");
}

/**
 * The Plans in a Topic's folder, in Course order. A file outside a Topic's
 * folder is left to `planFileProblems`, and one with no Lesson number to the
 * Plan check.
 */
export function readCoursePlans(
  files: readonly PlanFile[],
  topics: readonly CourseTopic[],
): CoursePlan[] {
  const plans = files.flatMap(({ path, markdown }): CoursePlan[] => {
    const [folder, name, ...deeper] = path.split("/");
    const topicIndex = topics.findIndex(({ key }) => key === folder);
    if (topicIndex < 0 || !name || deeper.length) return [];
    const [lessonSection] = readSections(markdown).sections;
    if (lessonSection?.level !== 1) return [];
    const lesson = Number(
      /^.+, Lesson (\d+): .+$/.exec(lessonSection.title)?.[1] ??
        /^(\d+)-/.exec(name)?.[1],
    );
    if (!lesson) return [];
    return [
      {
        file: `${plansFolder}/${path}`,
        topic: topics[topicIndex],
        topicIndex,
        lesson,
        lessonSection,
      },
    ];
  });
  return plans.sort(
    (first, second) =>
      first.topicIndex - second.topicIndex ||
      first.lesson - second.lesson ||
      first.file.localeCompare(second.file),
  );
}

function placeOf({ topic, lesson }: Pick<CoursePlan, "topic" | "lesson">) {
  return `${topic.name}, Lesson ${lesson}`;
}

function part(plan: CoursePlan, title: string) {
  return plan.lessonSection.sections.find((section) => section.title === title);
}

function paragraphsOf(section: Section) {
  return section.blocks.filter(
    (block): block is Paragraph => block.kind === "paragraph",
  );
}

function headedBy(table: Table, header: readonly string[]) {
  return table.header.join("|") === header.join("|");
}

/** The table straight after a "**label**" paragraph, as the reader finds it. */
function tableAfter(section: Section, label: string, header: string[]) {
  const index = section.blocks.findIndex(
    (block) =>
      block.kind === "paragraph" && block.text.startsWith(`**${label}**`),
  );
  const table = index < 0 ? undefined : section.blocks[index + 1];
  return table?.kind === "table" && headedBy(table, header) ? table : undefined;
}

function lineIn(text: string, has: (line: string) => boolean) {
  const index = text.split(/\r?\n/).findIndex(has);
  return index < 0 ? undefined : index + 1;
}

function sameNumbers(first: readonly number[], second: readonly number[]) {
  return first.join() === second.join();
}

function listed(items: readonly string[]) {
  return items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

// The Plan's own parts, read with their lines.

function testIntuitionsOf(plan: CoursePlan) {
  const section = part(plan, "Test intuitions");
  return (section?.sections ?? []).flatMap((heading) => {
    const number = /^Test intuition (\d+)\b/.exec(heading.title)?.[1];
    if (!number) return [];
    const table = heading.blocks.find((block) => block.kind === "table");
    const rights = (table?.kind === "table" ? table.rows : []).flatMap(
      (row) => {
        const letter = /^([a-z])\s*✓$/.exec(row.cells[0] ?? "")?.[1];
        return letter ? [{ letter, line: row.line }] : [];
      },
    );
    return [
      {
        number: Number(number),
        line: heading.line,
        // Only a question with exactly one right answer has one to count.
        right: rights.length === 1 ? rights[0] : undefined,
      },
    ];
  });
}

const forWrongAnswer = /^For a wrong answer to Test intuition (\d+)\.?$/;

function widgetBriefsOf(plan: CoursePlan) {
  const section = part(plan, "Widget briefs");
  return (section?.sections ?? []).flatMap((heading) => {
    const id = /^(W\d+) · /.exec(heading.title)?.[1];
    if (!id) return [];
    const forWrong = paragraphsOf(heading).some((block) =>
      forWrongAnswer.test(block.text),
    );
    const table = tableAfter(heading, "Worked out by the finance rules.", [
      "Amount",
      "Finance rule",
      "From",
    ]);
    const fixed = (table?.rows ?? []).flatMap((row) => {
      const [name = "", rule = "", written = ""] = row.cells;
      const figure = rule === "fixed" ? readFigure(written) : undefined;
      return figure ? [{ name, written, ...figure, line: row.line }] : [];
    });
    return [{ id, forWrong, fixed }];
  });
}

/** A term's names, each compared without case or a leading "a", "an" or "the". */
type TermNames = {
  /** Its own name: "depreciation" in "depreciation (wear)". */
  name: string;
  /** The name in brackets after it, if any: "wear" in "depreciation (wear)". */
  bracketed?: string;
};

function termNames(written: string): TermNames {
  const key = (name: string) => nameKey(name.replace(/\s+/g, " "));
  const alias = /^(.+?)\s*\(([^()]+)\)$/.exec(written);
  return alias
    ? { name: key(alias[1]), bracketed: key(alias[2]) }
    : { name: key(written) };
}

/**
 * Whether two terms are one term: one's own name is either of the other's
 * names. Two names in brackets are never compared, since different terms may
 * share a symbol or a description there: "correlation coefficient (r)" and
 * "discount rate (r)", or "dividend (a payment to owners)" and "buyback (a
 * payment to owners)".
 */
function sameTerm(first: TermNames, second: TermNames) {
  return (
    first.name === second.name ||
    first.name === second.bracketed ||
    first.bracketed === second.name
  );
}

type TaughtTerm = TermNames & {
  plan: CoursePlan;
  written: string;
  line: number;
};

const termsPart = "Terms the Chatbot explains the first time they appear";

function splitTerms(text: string) {
  return text
    .replace(/\.$/, "")
    .split(" · ")
    .map((term) => term.trim())
    .filter(Boolean);
}

/** The terms the first paragraph of the Terms part teaches as new. */
function taughtTerms(plan: CoursePlan): TaughtTerm[] {
  const section = part(plan, termsPart);
  const [taught] = section ? paragraphsOf(section) : [];
  if (!taught) return [];
  return splitTerms(taught.text).map((written) => ({
    ...termNames(written),
    plan,
    written,
    line: taught.line,
  }));
}

/** The second paragraph's terms, each pointing to where it is taught. */
function laterTerms(plan: CoursePlan) {
  const section = part(plan, termsPart);
  const [, later] = section ? paragraphsOf(section) : [];
  if (!later) return [];
  // As the reader does: the terms follow the paragraph's first colon.
  const list = later.text.slice(later.text.indexOf(":") + 1);
  return splitTerms(list).map((written) => ({ written, line: later.line }));
}

const materialHeader = ["Idea", "Source", "What it holds", "Passages"];

function materialRowsOf(plan: CoursePlan) {
  const section = part(plan, "Damodaran's material behind this Lesson");
  const table = section?.blocks.find(
    (block): block is Table =>
      block.kind === "table" && headedBy(block, materialHeader),
  );
  return (table?.rows ?? []).map((row) => {
    const [, source = "", holds = "", named = ""] = row.cells;
    const passages = [...named.matchAll(/`([^`]*)`/g)].map(([, reference]) =>
      reference.trim(),
    );
    return { source, holds, passages, line: row.line };
  });
}

// 1. The header table.

/**
 * Its "Topic" row places the Lesson as its heading and the Course list do,
 * its "Test intuitions" and "Widget briefs" rows count what the Plan has, and
 * its "Length" row says about 25 minutes.
 */
export function headerTableProblems(plans: readonly CoursePlan[]): Problem[] {
  return plans.flatMap((plan) => {
    const problems: Problem[] = [];
    const add = (line: number, problem: string) =>
      problems.push({ file: plan.file, line, problem });
    const { topic, lesson } = plan;

    // The Topic row below is built from the folder, so the heading must agree
    // with it. course.test.ts checks this only for Topics with Lesson titles.
    // A heading of another shape is the Plan check's to report.
    const heading = /^(.+), Lesson \d+: (.+)$/.exec(plan.lessonSection.title);
    if (heading && heading[1] !== topic.name) {
      add(
        plan.lessonSection.line,
        `Its heading names the Topic "${heading[1]}", but the Plan is in ${topic.key}/, the folder of ${topic.name}. Make the heading read "# ${topic.name}, Lesson ${lesson}: ${heading[2]}", or move the Plan to its Topic's folder.`,
      );
    }

    const table = plan.lessonSection.blocks.find(
      (block): block is Table => block.kind === "table",
    );
    if (!table) {
      add(
        plan.lessonSection.line,
        'It has no header table under its heading. Copy Lesson 1\'s, with its "Topic", "Length", "Test intuitions" and "Widget briefs" rows.',
      );
      return problems;
    }
    const row = (label: string, example: string) => {
      const found = table.rows.find(({ cells }) => cells[0] === label);
      if (!found) {
        add(
          table.line,
          `Its header table has no "${label}" row. Add "| ${label} | ${example} |".`,
        );
      }
      return found && { value: found.cells[1] ?? "", line: found.line };
    };

    const placed = `${topic.name}, Lesson ${lesson} of ${topic.lessonCount}`;
    const topicRow = row("Topic", placed);
    if (topicRow && topicRow.value !== placed) {
      add(
        topicRow.line,
        `Its header table's "Topic" row reads "${topicRow.value}". Make it "${placed}": its heading makes it Lesson ${lesson}, and src/course/course.ts gives ${topic.name} ${topic.lessonCount} Lessons.`,
      );
    }

    const length = row("Length", "about 25 minutes, in one sitting");
    if (length && !/^about 25 minutes\b/.test(length.value)) {
      add(
        length.line,
        `Its header table's "Length" row reads "${length.value}". Every Lesson is about 25 minutes: start the row "about 25 minutes".`,
      );
    }

    const questions = testIntuitionsOf(plan).length;
    const questionsRow = row("Test intuitions", String(questions));
    if (questionsRow && questionsRow.value !== String(questions)) {
      add(
        questionsRow.line,
        `Its header table says "${questionsRow.value}" Test intuitions, but the Plan has ${questions}. Make the row "${questions}".`,
      );
    }

    const briefs = widgetBriefsOf(plan);
    const wrong = briefs.filter((brief) => brief.forWrong).length;
    const forLesson = briefs.length - wrong;
    const counted = wrong
      ? `${forLesson} for the Lesson, ${wrong} more for wrong answers`
      : String(briefs.length);
    // One Widget brief for a wrong answer reads better in the singular.
    const alsoRight =
      wrong === 1
        ? `${forLesson} for the Lesson, 1 more for a wrong answer`
        : "";
    const briefsRow = row("Widget briefs", counted);
    if (
      briefsRow &&
      briefsRow.value !== counted &&
      briefsRow.value !== alsoRight
    ) {
      add(
        briefsRow.line,
        `Its header table's "Widget briefs" row reads "${briefsRow.value}", but the Plan has ${briefs.length} Widget briefs, ${wrong} of them "For a wrong answer to Test intuition N.". Make it "${counted}".`,
      );
    }
    return problems;
  });
}

// 2. Minutes.

const minutesPattern =
  /\s\(about (\d+) minutes?(?:, with Test intuition (\d+))?\)$/;

/**
 * Every idea's heading ends with its minutes, and the Test intuition after it
 * where there is one, and the ideas take 23 to 27 minutes in all.
 */
export function minutesProblems(plans: readonly CoursePlan[]): Problem[] {
  return plans.flatMap((plan) => {
    const section = part(plan, "Ideas, in order");
    if (!section) return [];
    const problems: Problem[] = [];
    const add = (line: number, problem: string) =>
      problems.push({ file: plan.file, line, problem });
    let total = 0;
    let allTimed = true;
    section.sections.forEach((heading, index) => {
      const number = /^(\d+)\./.exec(heading.title)?.[1] ?? String(index + 1);
      const timed = minutesPattern.exec(heading.title);
      const label = "**Test intuition:**";
      const leadsTo = /Test intuition (\d+)/.exec(
        paragraphsOf(heading)
          .find((block) => block.text.startsWith(label))
          ?.text.slice(label.length) ?? "",
      )?.[1];
      if (!timed) {
        allTimed = false;
        const example = leadsTo
          ? `(about 6 minutes, with Test intuition ${leadsTo})`
          : "(about 6 minutes)";
        add(
          heading.line,
          `Idea ${number}'s heading must end with its minutes in brackets, as "${example}".`,
        );
        return;
      }
      total += Number(timed[1]);
      const named = timed[2];
      if (named && named !== leadsTo) {
        add(
          heading.line,
          `Idea ${number}'s heading says "with Test intuition ${named}", but its "**Test intuition:**" line ${leadsTo ? `leads to Test intuition ${leadsTo}` : "is missing"}. Make them agree.`,
        );
      } else if (!named && leadsTo) {
        add(
          heading.line,
          `Idea ${number} leads to Test intuition ${leadsTo}: end its heading "(about ${timed[1]} minutes, with Test intuition ${leadsTo})".`,
        );
      }
    });
    if (allTimed && section.sections.length && (total < 23 || total > 27)) {
      add(
        section.line,
        `Its ideas take ${total} minutes in all. Make their minutes add up to between 23 and 27, for a Lesson of about 25 minutes.`,
      );
    }
    return problems;
  });
}

// 3. Test intuitions.

/**
 * A Plan has two or three Test intuitions, not all three right on one letter;
 * and once a Topic has nine written, no letter is right in more than 40%.
 */
export function testIntuitionProblems(plans: readonly CoursePlan[]): Problem[] {
  const problems: Problem[] = [];
  const byTopic = new Map<
    string,
    {
      topic: CourseTopic;
      rights: { letter: string; where: string; number: number }[];
    }
  >();
  for (const plan of plans) {
    const questions = testIntuitionsOf(plan);
    const line = part(plan, "Test intuitions")?.line ?? plan.lessonSection.line;
    if (questions.length < 2 || questions.length > 3) {
      problems.push({
        file: plan.file,
        line,
        problem: `It has ${questions.length} Test intuitions. A Lesson has two or three: ${questions.length > 3 ? "drop" : "add"} one.`,
      });
    }
    const letters = questions.flatMap(({ right }) =>
      right ? [right.letter] : [],
    );
    if (letters.length >= 3 && new Set(letters).size === 1) {
      problems.push({
        file: plan.file,
        line,
        problem: `All ${letters.length} of its Test intuitions have "${letters[0]}" as the right answer. Move one right answer to another letter, so the answers show no pattern.`,
      });
    }
    const topic = byTopic.get(plan.topic.key) ?? {
      topic: plan.topic,
      rights: [],
    };
    for (const { number, right } of questions) {
      if (right) {
        topic.rights.push({
          letter: right.letter,
          where: `${plan.file}:${right.line}`,
          number,
        });
      }
    }
    byTopic.set(plan.topic.key, topic);
  }
  for (const { topic, rights } of byTopic.values()) {
    if (rights.length < 9) continue;
    const letters = [...new Set(rights.map(({ letter }) => letter))].sort();
    for (const letter of letters) {
      const onLetter = rights.filter((right) => right.letter === letter);
      if (onLetter.length * 5 <= rights.length * 2) continue;
      const share = Math.round((100 * onLetter.length) / rights.length);
      problems.push({
        file: `${plansFolder}/${topic.key}/`,
        problem: `"${letter}" is the right answer in ${onLetter.length} of the ${rights.length} Test intuitions written for ${topic.name} (${share}%), more than 40%. Move the right answer to another letter in some of: ${onLetter
          .map(({ where, number }) => `${where} (Test intuition ${number})`)
          .join(", ")}.`,
      });
    }
  }
  return problems;
}

// 4. A term taught twice.

/** No term, by any of its names, is taught as new in two Plans of the Course. */
export function termsTaughtTwiceProblems(
  plans: readonly CoursePlan[],
): Problem[] {
  const problems: Problem[] = [];
  // The terms taught so far, by their own names and by their names in
  // brackets, so each is found the ways `sameTerm` allows and no other.
  const byName = new Map<string, TaughtTerm[]>();
  const byBracketed = new Map<string, TaughtTerm[]>();
  const add = (
    names: Map<string, TaughtTerm[]>,
    name: string,
    term: TaughtTerm,
  ) => names.set(name, [...(names.get(name) ?? []), term]);
  for (const plan of plans) {
    const terms = taughtTerms(plan);
    for (const term of terms) {
      const earlier = new Set([
        ...(byName.get(term.name) ?? []),
        ...(byBracketed.get(term.name) ?? []),
        ...((term.bracketed && byName.get(term.bracketed)) || []),
      ]);
      for (const first of earlier) {
        const as =
          first.written === term.written ? "" : `, as "${first.written}"`;
        // Matched through a name in brackets, they may be two terms after all.
        const rename =
          first.name === term.name
            ? ""
            : ", or, if they are different terms, change the name in brackets";
        problems.push({
          file: plan.file,
          line: term.line,
          problem: `"${term.written}" is taught as new here and in ${placeOf(first.plan)} (${first.plan.file}:${first.line}${as}). A term is taught as new in one Plan only: drop it from this paragraph, or from that one${rename}.`,
        });
      }
    }
    for (const term of terms) {
      add(byName, term.name, term);
      if (term.bracketed) add(byBracketed, term.bracketed, term);
    }
  }
  return problems;
}

// 5. "Taught later" pointers.

const pointer = /^(.+?)\s+\(([^()]+)\)$/;
const lessonsNamed = /^(?:(.+?), )?Lessons? (\d+(?:(?:, | and )\d+)*)$/;
const pointerExamples =
  '"(Lesson 7)", "(Lessons 5 and 7)" or "(Fundamentals of Finance, Lesson 7)"';

/**
 * Each term the Terms part's second paragraph names points to Lessons that
 * exist and come later in the Course; once any of them is written, one of
 * them teaches the term as new.
 */
export function taughtLaterProblems(
  plans: readonly CoursePlan[],
  topics: readonly CourseTopic[],
): Problem[] {
  return plans.flatMap((plan) =>
    laterTerms(plan).flatMap(({ written, line }): Problem[] => {
      const problems: Problem[] = [];
      const add = (problem: string) =>
        problems.push({ file: plan.file, line, problem });
      const pointed = pointer.exec(written);
      const place = pointed && lessonsNamed.exec(pointed[2]);
      if (!pointed || !place) {
        add(
          `"${written}" must end by naming in brackets where it is taught, as ${pointerExamples}.`,
        );
        return problems;
      }
      const [, term, where] = pointed;
      const topicIndex = place[1]
        ? topics.findIndex(({ name }) => name === place[1])
        : plan.topicIndex;
      const topic = topics[topicIndex];
      if (!topic) {
        add(
          `"${written}" names the Topic "${place[1]}", which src/course/course.ts does not have. The Topics are ${listed(topics.map(({ name }) => name))}.`,
        );
        return problems;
      }
      const lessons = place[2].split(/, | and /).map(Number);
      const later = lessons.filter((lesson) => {
        if (lesson < 1 || lesson > topic.lessonCount) {
          add(
            `"${written}" names ${topic.name}, Lesson ${lesson}, but src/course/course.ts gives ${topic.name} ${topic.lessonCount} Lessons.`,
          );
          return false;
        }
        if (
          topicIndex < plan.topicIndex ||
          (topicIndex === plan.topicIndex && lesson <= plan.lesson)
        ) {
          add(
            `"${written}" points to ${topic.name}, Lesson ${lesson}, which does not come after this Lesson in the Course. Point it to the later Lesson that teaches it; a term an earlier Lesson taught needs no pointer.`,
          );
          return false;
        }
        return true;
      });
      // Only a Lesson already written can be read. While none of those named
      // is, the pointer may still come true, as eleven of Accounting 101's
      // Plans are not written yet.
      const writtenPlans = plans.filter(
        (other) =>
          other.topic.key === topic.key && later.includes(other.lesson),
      );
      const names = termNames(term);
      const teaching = writtenPlans.some((other) =>
        taughtTerms(other).some((taught) => sameTerm(names, taught)),
      );
      if (writtenPlans.length && !teaching) {
        const files = writtenPlans.map(({ file }) => file);
        // The whole entry is one term, as the brief has it, so "mean and
        // variance (Lesson 4)" fails against a Lesson teaching "mean · variance".
        const split = / and /.test(term)
          ? ' If it names more than one term, give each its own entry, as "mean (Lesson 4) · variance (Lesson 4)".'
          : "";
        add(
          `"${written}" says it is taught in ${where}, but ${listed(files)} ${files.length > 1 ? "do" : "does"} not teach "${term}" as new. Add it to the first Terms paragraph of the Plan that teaches it, or point to the Lesson that does.${split}`,
        );
      }
      return problems;
    }),
  );
}

// 6. The running example.

/**
 * A fixed amount named on the running example's sheet carries the sheet's
 * value in every Plan, and every amount on the sheet is used by some Plan.
 * The sheet writes an amount in dollars as a number, 6000, and a percent as a
 * string, "10%", so a percent never passes for dollars or the other way.
 */
export function runningExampleProblems(
  plans: readonly CoursePlan[],
  sheet: TextFile,
): Problem[] {
  const problems: Problem[] = [];
  const onSheet = (problem: string, line?: number) =>
    problems.push({ file: sheet.path, ...(line ? { line } : {}), problem });
  let amounts: unknown;
  try {
    amounts = (JSON.parse(sheet.text) as { amounts?: unknown }).amounts;
  } catch (error) {
    onSheet(`It is not JSON: ${(error as Error).message}`);
    return problems;
  }
  if (
    typeof amounts !== "object" ||
    amounts === null ||
    Array.isArray(amounts)
  ) {
    onSheet(
      'It must hold "amounts", each amount\'s name and its value, as { "amounts": { "Maya\'s money": 6000 } }.',
    );
    return problems;
  }
  const sheetAmounts = new Map<
    string,
    {
      name: string;
      value: number;
      percent: boolean;
      line?: number;
      used: boolean;
    }
  >();
  for (const [name, written] of Object.entries(amounts)) {
    const line = lineIn(sheet.text, (text) =>
      text.includes(`${JSON.stringify(name)}:`),
    );
    const figure =
      typeof written === "number" && Number.isFinite(written)
        ? { value: written, percent: false }
        : typeof written === "string"
          ? readFigure(written)
          : undefined;
    if (!figure || (typeof written === "string" && !figure.percent)) {
      onSheet(
        `"${name}" must have a number as its value, as 6000 for 6,000 dollars, or a percent in quotation marks, as "10%".`,
        line,
      );
      continue;
    }
    const { value, percent } = figure;
    const key = nameKey(name);
    const twin = sheetAmounts.get(key);
    if (twin) {
      onSheet(
        `"${name}" is the same name as "${twin.name}". Keep one of them.`,
        line,
      );
      continue;
    }
    sheetAmounts.set(key, { name, value, percent, line, used: false });
  }
  for (const plan of plans) {
    for (const brief of widgetBriefsOf(plan)) {
      for (const fixed of brief.fixed) {
        const amount = sheetAmounts.get(nameKey(fixed.name));
        if (!amount) continue;
        amount.used = true;
        if (fixed.value !== amount.value || fixed.percent !== amount.percent) {
          const value = writeFigure(amount.value, { percent: amount.percent });
          problems.push({
            file: plan.file,
            line: fixed.line,
            problem: `${brief.id}'s "${fixed.name}" is fixed at ${fixed.written}, but the running example's sheet, ${sheet.path}, has ${value}. Make it ${value}, or give a different figure a different name.`,
          });
        }
      }
    }
  }
  for (const amount of sheetAmounts.values()) {
    if (!amount.used) {
      onSheet(
        `"${amount.name}" is on the running example's sheet, but no Plan fixes an amount of that name in a "Worked out by the finance rules" table. Use it under that name, or take it off the sheet.`,
        amount.line,
      );
    }
  }
  return problems;
}

// 7. Made-up passages.

type MadeUpPassage = {
  reference?: unknown;
  text?: unknown;
  source?: unknown;
  lessons?: unknown;
};

/**
 * Each made-up passage list belongs to the Topic it is named for; every
 * passage in it is plainly made up, comes from the one made-up source, and is
 * named by the Plans its "lessons" list, and no others.
 */
export function madeUpPassageProblems(
  plans: readonly CoursePlan[],
  lists: readonly TextFile[],
  source: { path: string; digest: string },
  topics: readonly CourseTopic[],
): Problem[] {
  return lists.flatMap((list): Problem[] => {
    const problems: Problem[] = [];
    const add = (problem: string, line?: number) =>
      problems.push({ file: list.path, ...(line ? { line } : {}), problem });
    const named = /([^/]+)\.json$/.exec(list.path)?.[1] ?? list.path;
    let read: { topic?: unknown; passages?: unknown };
    try {
      read = JSON.parse(list.text);
    } catch (error) {
      add(`It is not JSON: ${(error as Error).message}`);
      return problems;
    }
    const topicLine = lineIn(list.text, (text) => text.includes('"topic"'));
    const topic = topics.find(({ key }) => key === read.topic);
    if (!topic) {
      add(
        `Its "topic" is ${JSON.stringify(read.topic)}, which is not a Topic's key. The keys, in src/course/course.ts, are ${listed(topics.map(({ key }) => key))}.`,
        topicLine,
      );
    } else if (topic.key !== named) {
      add(
        `Its "topic" is "${topic.key}", but the file is named ${named}.json. Name it ${topic.key}.json, after its Topic.`,
        topicLine,
      );
    }
    // The import reads these lists too, and refuses what the checks below
    // would let through: a reference listed twice, as many writers adding to
    // one list may merge, "lessons" written as strings, or a misspelt key.
    const reading = readPassageList(new TextEncoder().encode(list.text));
    if (!reading.ok) {
      const referenceLines = list.text
        .split(/\r?\n/)
        .flatMap((text, index) =>
          text.includes('"reference"') ? [index + 1] : [],
        );
      for (const problem of reading.problems) {
        const passage = Number(/^Passage (\d+)\b/.exec(problem)?.[1]);
        add(
          `The import cannot read it: ${problem.replace(/(?<![.?!])$/, ".")} Write it as src/course-material/passage-list.ts reads a passage list.`,
          passage ? referenceLines[passage - 1] : undefined,
        );
      }
    }
    const passages: MadeUpPassage[] = Array.isArray(read.passages)
      ? read.passages
      : [];
    const topicPlans = plans.filter((plan) => plan.topic.key === read.topic);
    for (const passage of passages) {
      const reference = String(passage.reference);
      const line = lineIn(
        list.text,
        (text) =>
          text.includes('"reference"') &&
          text.includes(JSON.stringify(reference)),
      );
      const it = `The passage ${reference}`;
      if (
        typeof passage.text !== "string" ||
        !passage.text.startsWith("Made up for tests:")
      ) {
        add(
          `${it}'s text must start "Made up for tests:", so no one takes it for Damodaran's words.`,
          line,
        );
      }
      if (passage.source !== source.digest) {
        add(
          `${it}'s source must be ${source.digest}, the digest of ${source.path}, which every made-up passage comes from.`,
          line,
        );
      }
      if (!topic) continue;
      const lessons = [
        ...new Set(
          topicPlans
            .filter((plan) =>
              materialRowsOf(plan).some((row) =>
                row.passages.includes(reference),
              ),
            )
            .map((plan) => plan.lesson),
        ),
      ].sort((first, second) => first - second);
      const listedLessons = Array.isArray(passage.lessons)
        ? passage.lessons.map(Number).sort((first, second) => first - second)
        : [];
      if (!lessons.length) {
        add(
          `${it} is named by no Plan of ${topic.name}. Take it off the list, or name it in the Passages column of the Plan that uses it.`,
          line,
        );
      } else if (!sameNumbers(lessons, listedLessons)) {
        add(
          `${it} lists Lessons ${JSON.stringify(passage.lessons)}, but the Plans that name it are ${topic.name}'s Lessons ${JSON.stringify(lessons)}. Make its "lessons" ${JSON.stringify(lessons)}.`,
          line,
        );
      }
    }
    return problems;
  });
}

// 8. His words.

/**
 * The marks that close a quotation each mark opens: "…", “…”, „…“ or „…”, and
 * ”…” as some languages write it.
 */
const closingMarks: Record<string, string> = {
  '"': '"',
  "“": "”",
  "„": "“”",
  "”": "”",
};

/**
 * Each quotation in a cell, from its opening mark to the mark that closes it,
 * so a quotation inside another stays inside it rather than splitting it. The
 * mark that opened the quotation it is in, standing after a space and before
 * a word, opens one inside it rather than closing it, as the second " in "he
 * said "two words" and left". A quotation never closed runs to the end of the
 * cell.
 */
function quotationsIn(cell: string) {
  const quotations: string[] = [];
  const open: { mark: string; at: number }[] = [];
  for (let at = 0; at < cell.length; at++) {
    const mark = cell[at];
    if (!(mark in closingMarks)) continue;
    const inner = open.at(-1);
    const opensWord =
      /[\s([]/.test(cell[at - 1] ?? " ") && /\S/.test(cell[at + 1] ?? " ");
    if (
      !inner ||
      !closingMarks[inner.mark].includes(mark) ||
      (mark === inner.mark && opensWord)
    ) {
      open.push({ mark, at });
      continue;
    }
    open.pop();
    if (!open.length) quotations.push(cell.slice(inner.at, at + 1));
  }
  if (open.length) quotations.push(cell.slice(open[0].at));
  return quotations;
}

/** Its words, split at spaces and at dashes, as "four—five" is two. */
function wordsIn(quoted: string) {
  return quoted.split(/[\s—–]+/).filter((word) => /[\p{L}\p{N}]/u.test(word))
    .length;
}

/**
 * No quotation in the "Source" or "What it holds" of Damodaran's material runs
 * longer than eight words: the repository is public, and a Plan may quote
 * only a few of his words.
 */
export function quotationProblems(plans: readonly CoursePlan[]): Problem[] {
  return plans.flatMap((plan) =>
    materialRowsOf(plan).flatMap((row) =>
      (
        [
          ["Source", row.source],
          ["What it holds", row.holds],
        ] as const
      ).flatMap(([column, cell]) =>
        quotationsIn(cell).flatMap((quoted) => {
          const count = wordsIn(quoted);
          if (count <= 8) return [];
          return [
            {
              file: plan.file,
              line: row.line,
              problem: `A quotation in "${column}" runs to ${count} words: ${quoted}. The repository is public: quote eight of Damodaran's words or fewer, and say the rest in your own.`,
            },
          ];
        }),
      ),
    ),
  );
}

// 9. Nothing but Plans.

const planPath = /^([^/]+)\/(\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;

/**
 * Every file under docs/lesson-plans/ is a Plan at <topic>/<NN>-<slug>.md, in
 * a Topic's folder, and no two give one Topic the same Lesson. Given each
 * file's path inside that folder: every file, not only those ending ".md", so
 * notes.txt or 02-x.MD fails here rather than going unread by the Plan check.
 */
export function planFileProblems(
  paths: readonly string[],
  topics: readonly CourseTopic[],
): Problem[] {
  const problems: Problem[] = [];
  const lessons = new Map<string, string>();
  for (const path of [...paths].sort()) {
    const file = `${plansFolder}/${path}`;
    const add = (problem: string) => problems.push({ file, problem });
    const match = planPath.exec(path);
    if (!match) {
      add(
        `Only Lesson Plans belong under ${plansFolder}/, each at <topic>/<NN>-<slug>.md, as accounting-101/01-what-a-company-owns-owes-and-earns.md. Rename or move this file.`,
      );
      continue;
    }
    const [, folder, number] = match;
    const topic = topics.find(({ key }) => key === folder);
    if (!topic) {
      add(
        `Its folder, ${folder}, is not a Topic's key. The keys, in src/course/course.ts, are ${listed(topics.map(({ key }) => key))}.`,
      );
      continue;
    }
    const lesson = Number(number);
    if (lesson < 1 || lesson > topic.lessonCount) {
      add(
        `It is numbered ${number}, but ${topic.name}'s Lessons run from 01 to ${String(topic.lessonCount).padStart(2, "0")}.`,
      );
      continue;
    }
    const key = `${topic.key}/${lesson}`;
    const first = lessons.get(key);
    if (first) {
      add(
        `It gives ${topic.name} a second Lesson ${lesson}, after ${first}. Keep one Plan for each Lesson.`,
      );
      continue;
    }
    lessons.set(key, file);
  }
  return problems;
}
