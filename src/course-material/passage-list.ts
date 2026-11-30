// A passage list: what an import reads. The coding agent selects the passages
// a Topic's Lesson Plans use from Damodaran's files, and writes them down as
// JSON, each naming the file it was taken from by its digest:
//
//   {
//     "topic": "accounting-101",
//     "passages": [
//       {
//         "reference": "accounting/s1/slide-3",
//         "kind": "slide",
//         "class": "Accounting Class (2020)",
//         "session": "Session 1",
//         "source": "<SHA-256 of the slides' file>",
//         "place": { "page": 3 },
//         "text": "The teaching point, as kept.",
//         "lessons": [1]
//       }
//     ]
//   }
//
// A video passage's place is { "from": "1:00", "to": "1:45" }; a chart's or
// table's is a page, and it adds "figures": [{ "label", "value", "unit" }];
// a workbook's is { "sheet": "..." }, and each figure adds its "cell".

import { z } from "zod";
import { type Figure, type Passage, referencePattern } from "./passage";

/** A passage as a list gives it: the file it comes from, and the Lessons using it. */
export type ListedPassage = Passage & { source: string; lessons: number[] };

export type PassageList = { topic: string; passages: ListedPassage[] };

/** A passage list as written, where only a chart, table or workbook has figures. */
export type WrittenPassageList = {
  topic: string;
  passages: (Omit<ListedPassage, "figures"> & { figures?: Figure[] })[];
};

/** Text kept exactly as written, so long as it says something. */
const someText = z
  .string()
  .refine((text) => text.trim() !== "", "It must not be empty.");
const timestamp = z
  .string()
  .regex(/^(?:\d+:)?[0-5]?\d:[0-5]\d$/, 'It must be a time, such as "1:05".');
const page = z.number().int().positive();
const figure = z
  .object({ label: someText, value: z.number().finite(), unit: z.string() })
  .strict();

const listed = {
  reference: z
    .string()
    .regex(
      referencePattern,
      'It must be lowercase words joined by "-" and "/", such as "accounting/s1/slide-2".',
    ),
  class: someText,
  session: someText,
  source: z
    .string()
    .regex(/^[0-9a-f]{64}$/, "It must be the SHA-256 of a file on the list."),
  text: someText,
  lessons: z.array(z.number().int().positive()).nonempty(),
};

const listedPassage = z.discriminatedUnion("kind", [
  z
    .object({
      ...listed,
      kind: z.literal("video"),
      place: z.object({ from: timestamp, to: timestamp }).strict(),
    })
    .strict(),
  z
    .object({
      ...listed,
      kind: z.literal("slide"),
      place: z.object({ page }).strict(),
    })
    .strict(),
  z
    .object({
      ...listed,
      kind: z.literal("chart"),
      place: z.object({ page }).strict(),
      figures: z.array(figure).nonempty(),
    })
    .strict(),
  z
    .object({
      ...listed,
      kind: z.literal("workbook"),
      place: z.object({ sheet: someText }).strict(),
      figures: z
        .array(
          figure.extend({
            cell: z
              .string()
              .regex(
                /^[A-Z]{1,3}[1-9]\d*$/,
                'It must be a cell, such as "B4".',
              ),
          }),
        )
        .nonempty(),
    })
    .strict(),
]);

const passageList = z
  .object({
    topic: z
      .string()
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'It must be a Topic\'s name in its address, such as "accounting-101".',
      ),
    passages: z.array(listedPassage).nonempty(),
  })
  .strict();

export type ListReading =
  | { ok: true; list: PassageList }
  | { ok: false; problems: string[] };

/** Reads a passage list, or says everything that is wrong with it. */
export function readPassageList(bytes: Uint8Array): ListReading {
  let written: unknown;
  try {
    written = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
  } catch {
    return {
      ok: false,
      problems: ["It is not a passage list: it is not JSON."],
    };
  }
  const reading = passageList.safeParse(written);
  if (!reading.success) {
    return {
      ok: false,
      problems: reading.error.issues.map(
        (issue) => where(issue.path, written) + issue.message,
      ),
    };
  }
  const list: PassageList = {
    topic: reading.data.topic,
    passages: reading.data.passages.map((passage) => ({
      figures: null,
      ...passage,
    })),
  };
  const problems = [...twiceNamed(list), ...backwardsInTime(list)];
  return problems.length > 0 ? { ok: false, problems } : { ok: true, list };
}

function twiceNamed({ passages }: PassageList) {
  return passages.flatMap(({ reference }, index) => {
    const first = passages.findIndex((each) => each.reference === reference);
    return first < index
      ? [
          `Passage ${index + 1} (${reference}): passage ${first + 1} has the same reference.`,
        ]
      : [];
  });
}

function backwardsInTime({ passages }: PassageList) {
  return passages.flatMap(({ reference, place }, index) =>
    "from" in place && seconds(place.to) <= seconds(place.from)
      ? [`Passage ${index + 1} (${reference}): it must end after it starts.`]
      : [],
  );
}

function seconds(time: string) {
  return time.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

/** "Passage 3 (accounting/s1/slide-3), figures 1, unit: " for a problem's place. */
function where(path: (string | number)[], written: unknown) {
  if (path.length === 0) return "";
  const [part, index, ...rest] = path;
  if (part !== "passages" || typeof index !== "number")
    return `${path.join(", ")}: `;
  const reference = (written as { passages: { reference?: unknown }[] })
    .passages[index]?.reference;
  const named = typeof reference === "string" ? ` (${reference})` : "";
  const within = rest.map((each) =>
    typeof each === "number" ? each + 1 : each,
  );
  return `Passage ${index + 1}${named}${within.length > 0 ? `, ${within.join(" ")}` : ""}: `;
}
