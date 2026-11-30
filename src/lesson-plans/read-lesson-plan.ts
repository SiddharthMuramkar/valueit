// Reads a Lesson Plan and checks it. A Plan that cannot be read comes back as
// problems, each saying what is wrong and where, never as a half-read Plan.

import { referencePattern } from "../course-material/passage";
import {
  type FinanceRuleName,
  financeRuleNames,
  isFinanceRuleName,
} from "../widgets/finance-rules";
import {
  agreesAtDecimalsWritten,
  figurePattern as figure,
  readFigure,
  writeFigure,
} from "./figures";
import {
  type Block,
  itemAsMarkdown,
  type ListItem,
  readSections,
  type Section,
} from "./markdown";
import {
  evaluate,
  figureOf,
  fitsRange,
  nameKey,
  rangeOf,
  WorkingError,
} from "./work-out-figures";

const amountControl = new RegExp(
  String.raw`(${figure}) to (${figure}) in steps of (${figure})(?: \(starts at (${figure})\))?`,
  "g",
);
const switchControl = /"([^"]+)" or "([^"]+)" \(starts at "([^"]+)"\)/g;

export type PlanProblem = { line: number; where: string; problem: string };

export type Idea = {
  number: number;
  title: string;
  mustLand: string[];
  widgetBrief: string;
  testIntuition?: number;
};

export type Control =
  | {
      kind: "amount";
      name: string;
      from: number;
      to: number;
      step: number;
      startsAt?: number;
      percent: boolean;
    }
  | {
      kind: "switch";
      name: string;
      options: [string, string];
      startsAt: string;
    };

export type WorkedAmount =
  | { kind: "fixed"; name: string; value: number }
  | {
      kind: "rule";
      name: string;
      rule: FinanceRuleName;
      from: (string | number)[];
    };

export type Setting = {
  name: string;
  sets: { amount: string; value: number }[];
  gives: { amount: string; value: number; written: string }[];
};

export type WidgetBrief = {
  id: string;
  title: string;
  forWrongAnswerTo?: number;
  mustSee: string;
  fixedFigures: string;
  maths?: string;
  controls: Control[];
  amounts: WorkedAmount[];
  settings: Setting[];
};

export type Answer = {
  letter: string;
  text: string;
  right: boolean;
  mistake?: string;
  showsWhy: { text: string; widgetBriefs: string[] };
};

export type TestIntuition = {
  number: number;
  afterIdea: number;
  widgetBrief: string;
  before?: string;
  question: string;
  answers: Answer[];
};

export type Terms = {
  explained: string[];
  onlyIfAsked: { term: string; taughtIn: string }[];
};

export type MaterialReference = {
  idea: number;
  source: string;
  holds: string;
  /** The passages the row names, by reference, in the Plan's order. */
  passages: string[];
};

export type Material = {
  references: MaterialReference[];
  links: { label: string; url: string }[];
};

export type LessonPlan = {
  correction?: string;
  topic: string;
  lesson: number;
  title: string;
  ideas: Idea[];
  widgetBriefs: WidgetBrief[];
  testIntuitions: TestIntuition[];
  whatToKeep: string[];
  terms: Terms;
  material: Material;
};

export type PlanReading =
  | { ok: true; plan: LessonPlan }
  | { ok: false; problems: PlanProblem[] };

class Problems {
  readonly found: PlanProblem[] = [];

  private readonly onceRead: ((plan: LessonPlan) => void)[] = [];
  private partMissing = false;

  add(line: number, where: string, problem: string) {
    this.found.push({ line, where, problem });
  }

  missingPart() {
    this.partMissing = true;
  }

  // A check that needs the whole Plan, such as whether a named Widget brief
  // exists. Skipped when a part is missing, which is already reported.
  checkOnceRead(check: (plan: LessonPlan) => void) {
    this.onceRead.push(check);
  }

  checkRead(plan: LessonPlan) {
    if (this.partMissing) return;
    for (const check of this.onceRead) check(plan);
  }

  widgetBriefMustExist(id: string, line: number, where: string) {
    this.checkOnceRead((plan) => {
      if (!plan.widgetBriefs.some((brief) => brief.id === id)) {
        this.add(
          line,
          where,
          `It names ${id}, but the Plan has no Widget brief ${id}.`,
        );
      }
    });
  }
}

/**
 * Reads a Plan and checks it. Given the references the course material holds,
 * it also checks that every passage the Plan names is one of them.
 */
export function readLessonPlan(
  markdown: string,
  heldPassages?: ReadonlySet<string>,
): PlanReading {
  const problems = new Problems();
  const document = readSections(markdown);
  const [lesson] = document.sections;
  if (lesson?.level !== 1) {
    problems.add(
      1,
      "The Plan",
      "It must start with a # heading naming the Lesson.",
    );
    return { ok: false, problems: problems.found };
  }
  const named = /^(.+), Lesson (\d+): (.+)$/.exec(lesson.title);
  if (!named) {
    problems.add(
      lesson.line,
      "The Plan",
      'Its heading must read "# <Topic>, Lesson <number>: <title>".',
    );
  }

  const ideas = readIdeas(part(lesson, "Ideas, in order", problems), problems);
  const widgetBriefs = readWidgetBriefs(
    part(lesson, "Widget briefs", problems),
    problems,
  );

  const testIntuitions = readTestIntuitions(
    part(lesson, "Test intuitions", problems),
    problems,
  );

  const whatToKeep = readWhatToKeep(
    part(lesson, "What to keep", problems),
    problems,
  );
  const terms = readTerms(
    part(
      lesson,
      "Terms the Chatbot explains the first time they appear",
      problems,
    ),
    problems,
  );
  const material = readMaterial(
    part(lesson, "Damodaran's material behind this Lesson", problems),
    problems,
    heldPassages,
  );

  const plan = {
    correction: readCorrection(lesson, problems),
    topic: named?.[1] ?? "",
    lesson: Number(named?.[2]),
    title: named?.[3] ?? "",
    ideas,
    widgetBriefs,
    testIntuitions,
    whatToKeep,
    terms,
    material,
  };
  problems.checkRead(plan);
  if (problems.found.length > 0) {
    return { ok: false, problems: problems.found };
  }
  return { ok: true, plan };
}

function readCorrection(lesson: Section, problems: Problems) {
  const sections = lesson.sections.filter(
    ({ title }) => title === "Correction",
  );
  const [section] = sections;
  if (!section) return;
  const [paragraph] = section.blocks;
  if (
    sections.length === 1 &&
    section.level === 2 &&
    !section.sections.length &&
    section.blocks.length === 1 &&
    paragraph.kind === "paragraph" &&
    /[.!?][”’"']?$/.test(paragraph.text) &&
    /\p{L}/u.test(paragraph.text) &&
    Array.from(
      new Intl.Segmenter("en", { granularity: "sentence" }).segment(
        paragraph.text,
      ),
    ).length === 1
  )
    return paragraph.text;
  problems.add(
    section.line,
    "Correction",
    "Write one plain sentence saying what was wrong.",
  );
}

function part(lesson: Section, title: string, problems: Problems) {
  const section = lesson.sections.find((each) => each.title === title);
  if (!section) {
    problems.add(lesson.line, "The Plan", `It has no "## ${title}" part.`);
    problems.missingPart();
  }
  return section;
}

function readIdeas(section: Section | undefined, problems: Problems): Idea[] {
  if (!section) return [];
  if (section.sections.length === 0) {
    problems.add(
      section.line,
      section.title,
      'It has no ideas, each a "### 1. Title" heading.',
    );
  }
  return section.sections.flatMap((heading, index) => {
    const match = /^(\d+)\.\s+(.+?)(?:\s+\(([^()]+)\))?$/.exec(heading.title);
    const where = `Idea "${heading.title}"`;
    if (!match) {
      problems.add(
        heading.line,
        where,
        'Its heading must read "### <number>. <title>".',
      );
      return [];
    }
    const number = Number(match[1]);
    if (number !== index + 1) {
      problems.add(
        heading.line,
        where,
        `It is idea ${index + 1} in order, but is numbered ${number}.`,
      );
    }
    const ideaWhere = `Idea ${number}`;
    const mustLand = labelledList(
      heading,
      "What the Student must understand.",
      ideaWhere,
      problems,
    );
    const widget = labelledText(heading, "Widget:", ideaWhere, problems);
    const widgetId = widget && /\bW\d+\b/.exec(widget.text)?.[0];
    if (widget && !widgetId) {
      problems.add(
        widget.line,
        ideaWhere,
        'Its "**Widget:**" line names no Widget brief, such as W1.',
      );
    }
    if (widget && widgetId)
      problems.widgetBriefMustExist(widgetId, widget.line, ideaWhere);
    const testIntuition = optionalLabelledText(heading, "Test intuition:");
    const testIntuitionNumber =
      testIntuition && /Test intuition (\d+)/.exec(testIntuition.text)?.[1];
    if (testIntuition && !testIntuitionNumber) {
      problems.add(
        testIntuition.line,
        ideaWhere,
        'Its "**Test intuition:**" line names no Test intuition by number.',
      );
    }
    problems.checkOnceRead((plan) => {
      const leadsTo = testIntuition && Number(testIntuitionNumber);
      if (
        leadsTo &&
        !plan.testIntuitions.some((each) => each.number === leadsTo)
      ) {
        problems.add(
          testIntuition.line,
          ideaWhere,
          `It leads to Test intuition ${leadsTo}, but the Plan has none.`,
        );
      }
      if (
        !plan.material.references.some((reference) => reference.idea === number)
      ) {
        problems.add(
          heading.line,
          ideaWhere,
          `It rests on none of Damodaran's material: no row of that table names idea ${number}.`,
        );
      }
    });
    return [
      {
        number,
        title: match[2],
        mustLand: (mustLand ?? []).map((item) => itemAsMarkdown(item)),
        widgetBrief: widgetId ?? "",
        ...(testIntuitionNumber
          ? { testIntuition: Number(testIntuitionNumber) }
          : {}),
      },
    ];
  });
}

function findLabel(section: Section, label: string) {
  const index = section.blocks.findIndex(
    (block) =>
      block.kind === "paragraph" && block.text.startsWith(`**${label}**`),
  );
  return { index, block: section.blocks[index] as Block | undefined };
}

function labelledList(
  section: Section,
  label: string,
  where: string,
  problems: Problems,
): ListItem[] | undefined {
  const { index, block } = findLabel(section, label);
  if (!block) {
    problems.add(section.line, where, `It has no "**${label}**" paragraph.`);
    return undefined;
  }
  const list = section.blocks[index + 1];
  if (list?.kind !== "list" || list.items.length === 0) {
    problems.add(
      block.line,
      where,
      `"**${label}**" must be followed by a list.`,
    );
    return undefined;
  }
  return list.items;
}

function optionalLabelledText(section: Section, label: string) {
  const { block } = findLabel(section, label);
  if (block?.kind !== "paragraph") return undefined;
  return { text: block.text.slice(label.length + 4).trim(), line: block.line };
}

function labelledText(
  section: Section,
  label: string,
  where: string,
  problems: Problems,
) {
  const found = optionalLabelledText(section, label);
  if (!found) {
    problems.add(section.line, where, `It has no "**${label}**" paragraph.`);
  }
  return found;
}

function readWidgetBriefs(
  section: Section | undefined,
  problems: Problems,
): WidgetBrief[] {
  if (!section) return [];
  if (section.sections.length === 0) {
    problems.add(
      section.line,
      section.title,
      'It has no Widget briefs, each a "### W1 · Title" heading.',
    );
  }
  return section.sections.flatMap((heading, index) => {
    const match = /^(W(\d+)) · (.+)$/.exec(heading.title);
    if (!match) {
      problems.add(
        heading.line,
        `Widget brief "${heading.title}"`,
        'Its heading must read "### W<number> · <title>".',
      );
      return [];
    }
    const [, id, number, title] = match;
    const where = `${id} · ${title}`;
    if (Number(number) !== index + 1) {
      problems.add(
        heading.line,
        where,
        `It is Widget brief ${index + 1} in order, but is numbered ${id}.`,
      );
    }
    const forWrongAnswer = heading.blocks
      .filter((block) => block.kind === "paragraph")
      .map(
        (block) =>
          /^For a wrong answer to Test intuition (\d+)\.?$/.exec(
            block.text,
          )?.[1],
      )
      .find(Boolean);
    if (forWrongAnswer) {
      problems.checkOnceRead((plan) => {
        if (
          !plan.testIntuitions.some(
            (each) => each.number === Number(forWrongAnswer),
          )
        ) {
          problems.add(
            heading.line,
            where,
            `It is for a wrong answer to Test intuition ${forWrongAnswer}, but the Plan has none.`,
          );
        }
      });
    }
    const list = heading.blocks.find((block) => block.kind === "list");
    const item = (label: string) => {
      const found = list?.items.find((each) =>
        each.text.startsWith(`**${label}**`),
      );
      return (
        found && { ...found, text: found.text.slice(label.length + 4).trim() }
      );
    };
    const required = (label: string) => {
      const found = item(label);
      if (!found) {
        problems.add(
          heading.line,
          where,
          `Its list has no "**${label}**" item.`,
        );
      }
      return found;
    };
    const mustSee = required("The Student must see");
    const fixedFigures = required("Fixed figures.");
    const canChange = required("The Student can change");
    const maths = item("The maths.");
    const controls = canChange ? readControls(canChange, where, problems) : [];
    const before = problems.found.length;
    const amounts = readAmounts(heading, where, controls, problems);
    const settings = readSettings(heading, where, controls, amounts, problems);
    const brief: WidgetBrief = {
      id,
      title,
      ...(forWrongAnswer ? { forWrongAnswerTo: Number(forWrongAnswer) } : {}),
      mustSee: mustSee ? itemAsMarkdown(mustSee) : "",
      fixedFigures: fixedFigures ? itemAsMarkdown(fixedFigures) : "",
      ...(maths ? { maths: itemAsMarkdown(maths) } : {}),
      controls,
      amounts: amounts.map(({ line: _, ...amount }) => amount),
      settings: settings.map(({ line: _, ...setting }) => setting),
    };
    if (problems.found.length === before) {
      checkSettings(brief, where, amounts, settings, problems);
    }
    return [brief];
  });
}

function headedBy(table: { header: string[] }, header: string[]) {
  return table.header.join("|") === header.join("|");
}

function tableAfter(
  section: Section,
  label: string,
  header: string[],
  where: string,
  problems: Problems,
) {
  const { index, block } = findLabel(section, label);
  if (!block) {
    problems.add(
      section.line,
      where,
      `It has no "**${label}**" table, headed "| ${header.join(" | ")} |".`,
    );
    return undefined;
  }
  const table = section.blocks[index + 1];
  if (table?.kind !== "table" || !headedBy(table, header)) {
    problems.add(
      block.line,
      where,
      `"**${label}**" must be followed by a table headed "| ${header.join(" | ")} |".`,
    );
    return undefined;
  }
  if (table.rows.length === 0) {
    problems.add(table.line, where, `The "${label}" table has no rows.`);
  }
  return table;
}

const amountsHeader = ["Amount", "Finance rule", "From"];

function readAmounts(
  section: Section,
  where: string,
  controls: Control[],
  problems: Problems,
): (WorkedAmount & { line: number })[] {
  const label = "Worked out by the finance rules.";
  const table = tableAfter(section, label, amountsHeader, where, problems);
  if (!table) return [];
  const tableWhere = `${where}, ${label.slice(0, -1)}`;
  const known = new Map<string, Control | { kind: "worked"; name: string }>(
    controls.map((control) => [nameKey(control.name), control]),
  );
  const amounts: (WorkedAmount & { line: number })[] = [];
  for (const row of table.rows) {
    const [name = "", ruleCell = "", from = ""] = row.cells;
    const rowWhere = `${tableWhere}, "${name}"`;
    if (!name) {
      problems.add(row.line, tableWhere, "A row has no amount named.");
      continue;
    }
    if (known.has(nameKey(name))) {
      problems.add(row.line, rowWhere, `${name} is named twice in ${where}.`);
      continue;
    }
    known.set(nameKey(name), { kind: "worked", name });
    if (ruleCell === "fixed") {
      const fixed = readFigure(from);
      if (!fixed) {
        problems.add(
          row.line,
          rowWhere,
          `A fixed amount must be one figure, such as 1,000 or 25%, not "${from}".`,
        );
        continue;
      }
      amounts.push({ kind: "fixed", name, value: fixed.value, line: row.line });
      continue;
    }
    const rule = ruleCell.replaceAll("`", "");
    if (!isFinanceRuleName(rule)) {
      problems.add(
        row.line,
        rowWhere,
        `"${ruleCell}" is neither "fixed" nor a finance rule. The rules are: ${financeRuleNames.join(", ")}.`,
      );
      continue;
    }
    const inputs = from.split(/,\s+/).flatMap((input): (string | number)[] => {
      const literal = readFigure(input);
      if (literal) return [literal.value];
      const source = known.get(nameKey(input));
      if (!source || nameKey(input) === nameKey(name)) {
        problems.add(
          row.line,
          rowWhere,
          `"${input}" is not something the Student can change in ${where}, or an amount in a row above.`,
        );
        return [];
      }
      if (source.kind === "switch") {
        problems.add(
          row.line,
          rowWhere,
          `${source.name} is a switch, which no finance rule can work from.`,
        );
        return [];
      }
      return [input];
    });
    amounts.push({ kind: "rule", name, rule, from: inputs, line: row.line });
  }
  return amounts;
}

const settingsHeader = ["Setting", "Amounts set", "Figures it gives"];

function readSettings(
  section: Section,
  where: string,
  controls: Control[],
  amounts: WorkedAmount[],
  problems: Problems,
): (Setting & { line: number })[] {
  const label = "Settings the Plan uses.";
  const table = tableAfter(section, label, settingsHeader, where, problems);
  if (!table) return [];
  const changeable = new Set(
    controls
      .filter((control) => control.kind === "amount")
      .map(({ name }) => nameKey(name)),
  );
  const shown = new Set([
    ...changeable,
    ...amounts.map(({ name }) => nameKey(name)),
  ]);
  return table.rows.flatMap((row) => {
    const [name = "", setCell = "", givesCell = ""] = row.cells;
    const rowWhere = `${where}, ${label.slice(0, -1)}, "${name}"`;
    const read = (cell: string, allowed: Set<string>, what: string) =>
      cell
        .replace(/\.$/, "")
        .split(/;\s*/)
        .flatMap((written) => {
          const match = new RegExp(`^(.+?)\\s+(${figure})$`).exec(
            written.trim(),
          );
          const value = match && readFigure(match[2]);
          if (!match || !value) {
            problems.add(
              row.line,
              rowWhere,
              `"${written.trim()}" must be a name and a figure, such as "Bank loan 5,000".`,
            );
            return [];
          }
          if (!allowed.has(nameKey(match[1]))) {
            problems.add(
              row.line,
              rowWhere,
              `"${match[1]}" is not ${what} in ${where}.`,
            );
            return [];
          }
          return [{ amount: match[1], value: value.value, written: match[2] }];
        });
    const sets = /^as they start$/i.test(setCell)
      ? []
      : read(setCell, changeable, "something the Student can change");
    const gives = givesCell ? read(givesCell, shown, "an amount") : [];
    if (gives.length === 0) {
      problems.add(row.line, rowWhere, "It gives no figures to check.");
    }
    return [
      {
        name,
        sets: sets.map(({ amount, value }) => ({ amount, value })),
        gives,
        line: row.line,
      },
    ];
  });
}

function checkSettings(
  brief: WidgetBrief,
  where: string,
  amounts: (WorkedAmount & { line: number })[],
  settings: (Setting & { line: number })[],
  problems: Problems,
) {
  for (const setting of settings) {
    const settingWhere = `${where}, Settings the Plan uses, "${setting.name}"`;
    let values: Map<string, number>;
    try {
      values = evaluate(
        brief,
        Object.fromEntries(
          setting.sets.map(({ amount, value }) => [amount, value]),
        ),
      );
    } catch (error) {
      if (!(error instanceof WorkingError)) throw error;
      const row = amounts.find(({ name }) => name === error.amount);
      problems.add(
        setting.line,
        settingWhere,
        row
          ? `${error.message} (working out "${row.name}", line ${row.line})`
          : error.message,
      );
      continue;
    }
    for (const stated of setting.gives) {
      const worked = values.get(nameKey(stated.amount));
      const decimals = readFigure(stated.written)?.decimals ?? 0;
      if (worked === undefined) {
        problems.add(
          setting.line,
          settingWhere,
          `${stated.amount} cannot be worked out.`,
        );
      } else if (
        !agreesAtDecimalsWritten(worked, { value: stated.value, decimals })
      ) {
        problems.add(
          setting.line,
          settingWhere,
          `The Plan says ${stated.amount} is ${stated.written}, but the finance rules give ${writeFigure(worked, { decimals })}.`,
        );
      }
    }
  }
}

function readControls(
  canChange: ListItem,
  where: string,
  problems: Problems,
): Control[] {
  const controls = [canChange, ...canChange.items].flatMap((item) => {
    const found = [
      ...item.text.matchAll(amountControl),
      ...item.text.matchAll(switchControl),
    ].sort((first, second) => first.index - second.index);
    let end = 0;
    return found.flatMap((match): Control[] => {
      const name = controlName(item.text.slice(end, match.index));
      end = match.index + match[0].length;
      if (match[0].startsWith('"')) {
        return [
          {
            kind: "switch",
            name,
            options: [match[1], match[2]],
            startsAt: match[3],
          },
        ];
      }
      const [from, to, step, startsAt] = [
        match[1],
        match[2],
        match[3],
        match[4],
      ].map((written) =>
        written === undefined ? undefined : readFigure(written),
      );
      if (!from || !to || !step) return [];
      const control: Control = {
        kind: "amount",
        name,
        from: from.value,
        to: to.value,
        step: step.value,
        ...(startsAt ? { startsAt: startsAt.value } : {}),
        percent: from.percent,
      };
      if (
        control.from >= control.to ||
        control.step <= 0 ||
        !fitsRange(control, control.to)
      ) {
        problems.add(
          item.line,
          where,
          `${name} must run from a lower figure to a higher one in whole steps, not ${rangeOf(control)}.`,
        );
      } else if (startsAt && !fitsRange(control, startsAt.value)) {
        problems.add(
          item.line,
          where,
          `${name} starts at ${figureOf(control, startsAt.value)}, but runs ${rangeOf(control)}.`,
        );
      }
      return [control];
    });
  });
  if (controls.length === 0) {
    problems.add(
      canChange.line,
      where,
      'Nothing the Student can change was found. Write each as "the bank loan, 0 to 8,000 in steps of 1,000 (starts at 5,000)".',
    );
  }
  return controls;
}

function controlName(before: string) {
  const cut = Math.max(before.lastIndexOf(";"), before.lastIndexOf(". "));
  const name = before
    .slice(cut + 1)
    .replace(/^[\s,;.]+/, "")
    .replace(/^and\s+/i, "")
    .replace(/[\s,]+$/, "")
    .replace(/^(the|a|an)\s+/i, "");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

const answersHeader = ["", "Answer", "The mistake", "What shows why"];

function readTestIntuitions(
  section: Section | undefined,
  problems: Problems,
): TestIntuition[] {
  if (!section) return [];
  return section.sections.flatMap((heading, index) => {
    const match = /^Test intuition (\d+), after idea (\d+), in (W\d+)$/.exec(
      heading.title,
    );
    if (!match) {
      problems.add(
        heading.line,
        `Test intuition "${heading.title}"`,
        'Its heading must read "### Test intuition <number>, after idea <number>, in W<number>".',
      );
      return [];
    }
    const number = Number(match[1]);
    const afterIdea = Number(match[2]);
    const where = `Test intuition ${number}`;
    problems.widgetBriefMustExist(match[3], heading.line, where);
    problems.checkOnceRead((plan) => {
      const idea = plan.ideas.find((each) => each.number === afterIdea);
      if (!idea) {
        problems.add(
          heading.line,
          where,
          `It comes after idea ${afterIdea}, but the Plan has no idea ${afterIdea}.`,
        );
      } else if (idea.testIntuition !== number) {
        problems.add(
          heading.line,
          where,
          `It comes after idea ${afterIdea}, but idea ${afterIdea} does not lead to Test intuition ${number}.`,
        );
      }
    });
    if (number !== index + 1) {
      problems.add(
        heading.line,
        where,
        `It is Test intuition ${index + 1} in order, but is numbered ${number}.`,
      );
    }
    const paragraphs = heading.blocks.filter(
      (block) => block.kind === "paragraph",
    );
    const question = paragraphs.find((block) =>
      /^\*\*[^*]+\*\*$/.test(block.text),
    );
    if (!question) {
      problems.add(
        heading.line,
        where,
        "It has no question, written as one bold paragraph.",
      );
    }
    const before = paragraphs
      .filter(
        (block) => block !== question && block.line < (question?.line ?? 0),
      )
      .map((block) => block.text)
      .join(" ");
    const table = heading.blocks.find((block) => block.kind === "table");
    const answers = table ? readAnswers(table, where, problems) : [];
    if (!table) {
      problems.add(
        heading.line,
        where,
        `It has no table of answers headed "| ${answersHeader.join(" | ")} |".`,
      );
    }
    return [
      {
        number,
        afterIdea,
        widgetBrief: match[3],
        ...(before ? { before } : {}),
        question: question ? question.text.slice(2, -2) : "",
        answers,
      },
    ];
  });
}

function readAnswers(
  table: Extract<Block, { kind: "table" }>,
  where: string,
  problems: Problems,
): Answer[] {
  if (!headedBy(table, answersHeader)) {
    problems.add(
      table.line,
      where,
      `Its answers table must be headed "| ${answersHeader.join(" | ")} |".`,
    );
    return [];
  }
  if (table.rows.length !== 4) {
    problems.add(
      table.line,
      where,
      `It must have four answers, not ${table.rows.length}.`,
    );
  }
  const answers = table.rows.flatMap((row, index): Answer[] => {
    const [first, text, mistake, showsWhy] = row.cells;
    const letter = /^([a-z])\s*(✓)?$/.exec(first ?? "");
    const expected = "abcd"[index];
    if (!letter || letter[1] !== expected) {
      problems.add(
        row.line,
        where,
        `Answer ${index + 1} must be lettered "${expected}", with ✓ after the right one.`,
      );
      return [];
    }
    const answerWhere = `${where}, answer ${expected}`;
    const right = letter[2] === "✓";
    if (!text) problems.add(row.line, answerWhere, "It has no answer.");
    if (!right && !mistake) {
      problems.add(
        row.line,
        answerWhere,
        "A wrong answer must say the mistake it comes from.",
      );
    }
    const widgets = [...new Set(showsWhy?.match(/\bW\d+\b/g) ?? [])];
    for (const widget of widgets)
      problems.widgetBriefMustExist(widget, row.line, answerWhere);
    if (widgets.length === 0) {
      problems.add(
        row.line,
        answerWhere,
        '"What shows why" must name the Widget brief that shows it, such as W2.',
      );
    }
    return [
      {
        letter: expected,
        text: text ?? "",
        right,
        ...(right ? {} : { mistake }),
        showsWhy: { text: showsWhy ?? "", widgetBriefs: widgets },
      },
    ];
  });
  const rightOnes = answers.filter((answer) => answer.right).length;
  if (rightOnes !== 1) {
    problems.add(
      table.line,
      where,
      `It must have exactly one right answer, marked ✓, not ${rightOnes}.`,
    );
  }
  return answers;
}

function readWhatToKeep(section: Section | undefined, problems: Problems) {
  if (!section) return [];
  const list = section.blocks.find((block) => block.kind === "list");
  if (!list) {
    problems.add(
      section.line,
      section.title,
      "It has no list of what the Student keeps.",
    );
    return [];
  }
  return list.items.map((item) => itemAsMarkdown(item));
}

function readTerms(section: Section | undefined, problems: Problems): Terms {
  const terms: Terms = { explained: [], onlyIfAsked: [] };
  if (!section) return terms;
  const [explained, onlyIfAsked] = section.blocks.filter(
    (block) => block.kind === "paragraph",
  );
  if (!explained) {
    problems.add(
      section.line,
      "Terms",
      'It has no terms, written as one paragraph split by " · ".',
    );
    return terms;
  }
  const split = (text: string) =>
    text
      .replace(/\.$/, "")
      .split(" · ")
      .map((term) => term.trim());
  terms.explained = split(explained.text);
  if (onlyIfAsked) {
    const list = onlyIfAsked.text.slice(onlyIfAsked.text.indexOf(":") + 1);
    terms.onlyIfAsked = split(list).flatMap((written) => {
      const match = /^(.+?)\s+\((.+)\)$/.exec(written);
      if (!match) {
        problems.add(
          onlyIfAsked.line,
          "Terms",
          `"${written}" must say in brackets which Lesson teaches it.`,
        );
        return [];
      }
      return [{ term: match[1], taughtIn: match[2] }];
    });
  }
  return terms;
}

const materialHeader = ["Idea", "Source", "What it holds", "Passages"];
const inMaterial = "Damodaran's material";

function readMaterial(
  section: Section | undefined,
  problems: Problems,
  heldPassages: ReadonlySet<string> | undefined,
): Material {
  const material: Material = { references: [], links: [] };
  if (!section) return material;
  const where = inMaterial;
  const table = section.blocks.find((block) => block.kind === "table");
  if (table?.kind !== "table" || !headedBy(table, materialHeader)) {
    problems.add(
      section.line,
      where,
      `It has no table headed "| ${materialHeader.join(" | ")} |".`,
    );
  } else {
    material.references = table.rows.flatMap((row) => {
      const [idea, source, holds, named = ""] = row.cells;
      if (!/^\d+$/.test(idea ?? "") || !source || !holds) {
        problems.add(
          row.line,
          where,
          "Each row must give an idea's number, a source and what it holds.",
        );
        return [];
      }
      const passages = readPassageNames(
        named,
        row.line,
        problems,
        heldPassages,
      );
      problems.checkOnceRead((plan) => {
        if (!plan.ideas.some((each) => each.number === Number(idea))) {
          problems.add(
            row.line,
            where,
            `It names idea ${idea}, which the Plan does not have.`,
          );
        }
      });
      return [{ idea: Number(idea), source, holds, passages }];
    });
  }
  const links = section.blocks.find(
    (block) => block.kind === "paragraph" && block.text.startsWith("Links:"),
  );
  if (links?.kind === "paragraph") {
    material.links = [...links.text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map(
      ([, label, url]) => ({ label, url }),
    );
  }
  return material;
}

/** The passages a row of the material table names, each in backticks. */
function readPassageNames(
  cell: string,
  line: number,
  problems: Problems,
  heldPassages: ReadonlySet<string> | undefined,
) {
  const where = inMaterial;
  const named = [...cell.matchAll(/`([^`]*)`/g)].map(([, reference]) =>
    reference.trim(),
  );
  if (named.length === 0) {
    problems.add(
      line,
      where,
      "Each row must name its passages, each in backticks, such as `accounting/s1/slide-2`.",
    );
  }
  for (const reference of named) {
    if (!referencePattern.test(reference)) {
      problems.add(
        line,
        where,
        `"${reference}" is not a passage's reference, which is lowercase words joined by "-" and "/".`,
      );
    } else if (heldPassages && !heldPassages.has(reference)) {
      problems.add(
        line,
        where,
        `It names the passage ${reference}, which the course material does not hold.`,
      );
    }
  }
  return named;
}
