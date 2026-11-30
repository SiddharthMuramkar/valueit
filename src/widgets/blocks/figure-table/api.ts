// FigureTable: a small table of figures, as the server and the model know it.
// Up to three columns, each with its heading and written its own way, and up
// to eight rows, each a name and one amount for each column.

import { z } from "zod";
import { amount, type BlockApi, shownAs, tone } from "../shared-schema";

const schema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1)
      .describe(
        "What the figures show, as a short heading the table is known by: Each year's payment, today.",
      ),
    columns: z
      .array(
        z
          .object({
            heading: z
              .string()
              .trim()
              .min(1)
              .describe(
                "The column's heading, as the Widget brief has it: Present value. No two columns share one.",
              ),
            shownAs: shownAs.describe(
              "How the column's figures are written, as the Lesson Plan writes them.",
            ),
          })
          .strict(),
      )
      .min(1)
      .max(3)
      .describe("The columns of figures, left to right."),
    rows: z
      .array(
        z
          .object({
            label: z
              .string()
              .trim()
              .min(1)
              .describe(
                "The row's name, as the Widget brief has it: Year 2. No two rows share one.",
              ),
            amounts: z
              .array(amount)
              .min(1)
              .max(3)
              .describe(
                "One amount for each column, in the columns' order. Below zero, it is written with its minus.",
              ),
            tone: tone.optional(),
          })
          .strict(),
      )
      .min(1)
      .max(8)
      .describe("The rows, top to bottom."),
  })
  .strict();

type FigureTable = z.infer<typeof schema>;

/**
 * The title and the headings take about one row of the Widget pane, and each
 * two rows of figures about one more.
 */
const rows = ({ rows }: FigureTable) => 1 + Math.ceil(rows.length / 2);

const plural = (count: number, one: string) =>
  `${count} ${one}${count === 1 ? "" : "s"}`;

/** Each name given more than once, once. */
const repeated = (names: string[]) => [
  ...new Set(names.filter((name, at) => names.indexOf(name) !== at)),
];

/**
 * What the schema cannot say: no two columns share a heading and no two rows
 * a name, so words point at one row or one figure, and a row has one amount
 * for each column.
 */
function check(id: string, { columns, rows }: FigureTable) {
  return [
    ...repeated(columns.map(({ heading }) => heading)).map(
      (heading) =>
        `The FigureTable "${id}" has more than one column headed "${heading}": give each column a heading of its own.`,
    ),
    ...repeated(rows.map(({ label }) => label)).map(
      (label) =>
        `The FigureTable "${id}" has more than one row named "${label}": give each row a name of its own.`,
    ),
    ...rows.flatMap(({ label, amounts }) =>
      amounts.length === columns.length
        ? []
        : [
            `The FigureTable "${id}" has ${plural(columns.length, "column")}, but its row "${label}" has ${plural(amounts.length, "amount")}: give each row one amount for each column.`,
          ],
    ),
  ];
}

export const FigureTableApi = {
  name: "FigureTable",
  allowedParents: ["Widget"],
  schema,
  usage:
    "A small table of figures: up to three columns, each with its heading, and up to eight rows, each a name and one figure for each column. Use it where a Widget brief lays figures out as a table. Words point at a row by its name, and at one figure by its row's name, a comma and its column's heading: [the second year, today](amount:Year 2, Present value). When an amount moves, the figures that change are marked.",
  rows,
  rowsNote:
    "A FigureTable takes one row, and one more for every two of its rows.",
  check,
} satisfies BlockApi<typeof schema>;
