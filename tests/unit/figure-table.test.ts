import { describe, expect, test } from "vitest";
import { FigureTableApi } from "@/widgets/blocks/figure-table/api";
import { figureTableSample } from "@/widgets/blocks/figure-table/sample";
import { sampleWidget } from "@/widgets/building-blocks";
import { checkReply } from "@/widgets/widget-reply";

/** The sample's table, as its properties: what the schema reads. */
function sampleTable() {
  const piece = figureTableSample.components.find(
    ({ component }) => component === "FigureTable",
  );
  const {
    id: _id,
    component: _component,
    ...table
  } = structuredClone(piece ?? {});
  return table as Record<string, unknown> & {
    columns: Record<string, unknown>[];
    rows: Record<string, unknown>[];
  };
}

const reads = (table: unknown) => FigureTableApi.schema.safeParse(table);

const column = (heading: string) => ({
  heading,
  shownAs: { decimals: 0, percent: false },
});

const row = (label: string, ...amounts: unknown[]) => ({ label, amounts });

/** A reply carrying a Widget, after some words. */
const replyBuilding = (widget: unknown[]) =>
  `Here it is.\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

/** The sample Widget with its table changed. */
function sampleWith(change: (table: ReturnType<typeof sampleTable>) => void) {
  const components = structuredClone(figureTableSample.components);
  const table = components.find(({ id }) => id === "payments");
  if (table) change(table as ReturnType<typeof sampleTable>);
  return sampleWidget({ ...figureTableSample, components });
}

describe("the schema", () => {
  test("takes the sample's table: a figure below zero, a long name, a row without a tone and a refused rule", () => {
    expect(reads(sampleTable()).success).toBe(true);
  });

  /** The sample's table with its first column changed. */
  const firstColumn = (change: Record<string, unknown>) => {
    const table = sampleTable();
    const [first, ...others] = table.columns;
    return { ...table, columns: [{ ...first, ...change }, ...others] };
  };

  /** The sample's table with its first row changed. */
  const firstRow = (change: Record<string, unknown>) => {
    const table = sampleTable();
    const [first, ...others] = table.rows;
    return { ...table, rows: [{ ...first, ...change }, ...others] };
  };

  const { title: _title, ...untitled } = sampleTable();

  test.each<[string, unknown]>([
    ["no columns", { ...sampleTable(), columns: [] }],
    [
      "a fourth column",
      {
        ...sampleTable(),
        columns: [...sampleTable().columns, column("Paid back")],
      },
    ],
    ["no rows", { ...sampleTable(), rows: [] }],
    [
      "a ninth row",
      {
        ...sampleTable(),
        rows: Array.from({ length: 9 }, (_, at) =>
          row(`Year ${at + 1}`, 1, 2, 3),
        ),
      },
    ],
    ["a row with no amounts", firstRow({ amounts: [] })],
    ["a row with four amounts", firstRow({ amounts: [1, 2, 3, 4] })],
    ["a row in a tone not of the five", firstRow({ tone: "teal" })],
    [
      "a column written with five places",
      firstColumn({ shownAs: { decimals: 5, percent: false } }),
    ],
    [
      "a column written with half a place",
      firstColumn({ shownAs: { decimals: 1.5, percent: false } }),
    ],
    [
      "a column that does not say how its figures are written",
      firstColumn({ shownAs: undefined }),
    ],
    [
      "a column that does not say whether it is a percent",
      firstColumn({ shownAs: { decimals: 0 } }),
    ],
    ["a table with no title", untitled],
    ["an empty title", { ...sampleTable(), title: "" }],
    ["a title of spaces alone", { ...sampleTable(), title: "   " }],
    ["a column with an empty heading", firstColumn({ heading: "" })],
    ["a row with an empty name", firstRow({ label: " " })],
    ["a property tables do not have", { ...sampleTable(), note: "Hi" }],
  ])("refuses %s", (_, table) => {
    expect(reads(table).success).toBe(false);
  });
});

test.each([
  [1, 2],
  [2, 2],
  [3, 3],
  [5, 4],
  [8, 5],
])(
  "a FigureTable of %i rows takes %i rows of the Widget pane",
  (count, taken) => {
    const table = FigureTableApi.schema.parse({
      ...sampleTable(),
      rows: Array.from({ length: count }, (_, at) =>
        row(`Year ${at + 1}`, 1, 2, 3),
      ),
    });
    expect(FigureTableApi.rows(table)).toBe(taken);
  },
);

describe("the check", () => {
  const checked = (columns: string[], ...rows: ReturnType<typeof row>[]) =>
    FigureTableApi.check(
      "payments",
      FigureTableApi.schema.parse({
        title: "Payments",
        columns: columns.map(column),
        rows,
      }),
    );

  test("passes a row with one amount for each column", () => {
    expect(checked(["Payment", "Rate"], row("Year 1", 1000, 8))).toEqual([]);
  });

  test("refuses a row with too few amounts or too many, naming the table, the row and both counts", () => {
    expect(
      checked(
        ["Payment", "Rate", "Present value"],
        row("Year 1", 1000, 8, 925.93),
        row("Year 2", 1000, 8.5),
        row("Year 3", 1500),
      ),
    ).toEqual([
      'The FigureTable "payments" has 3 columns, but its row "Year 2" has 2 amounts: give each row one amount for each column.',
      'The FigureTable "payments" has 3 columns, but its row "Year 3" has 1 amount: give each row one amount for each column.',
    ]);
    expect(checked(["Payment"], row("Year 1", 1000, 8))).toEqual([
      'The FigureTable "payments" has 1 column, but its row "Year 1" has 2 amounts: give each row one amount for each column.',
    ]);
  });

  test("refuses two columns with one heading and two rows with one name, once each, since words could not point at one of them", () => {
    expect(
      checked(
        ["Payment", "Rate", "Payment"],
        row("Year 1", 1000, 8, 1000),
        row("Year 2", 1000, 8, 1000),
        row("Year 1", 1500, 9, 1500),
        row(" Year 1 ", 1500, 9, 1500),
      ),
    ).toEqual([
      'The FigureTable "payments" has more than one column headed "Payment": give each column a heading of its own.',
      'The FigureTable "payments" has more than one row named "Year 1": give each row a name of its own.',
    ]);
  });
});

test("a table with two rows of one name fails the Widget check, and the reason names it", () => {
  const twice = sampleWith((table) => {
    table.rows[1].label = "Year 1";
  });

  expect(checkReply(replyBuilding(twice)).failed).toBe(
    'The FigureTable "payments" has more than one row named "Year 1": give each row a name of its own.',
  );
});

test("the sample passes the Widget check, refused rule and all: refusing is the browser's to show", () => {
  const widget = sampleWidget(figureTableSample);
  const { failed, built } = checkReply(replyBuilding(widget));

  expect(failed).toBeUndefined();
  expect(built).toEqual([
    { surfaceId: "W1", messages: widget, amounts: { rate: 8 } },
  ]);
});

test("a table whose row has fewer amounts than columns fails the Widget check, and the reason names the row", () => {
  const short = sampleWith((table) => {
    table.rows[1].amounts = [1000, 8.5];
  });

  expect(checkReply(replyBuilding(short)).failed).toBe(
    'The FigureTable "payments" has 3 columns, but its row "Year 2" has 2 amounts: give each row one amount for each column.',
  );
});

/** Sliders for so many amounts the Student can change. */
const sliders = (count: number) =>
  Array.from({ length: count }, (_, at) => ({
    id: `amount${at}`,
    component: "AmountSlider",
    label: `Amount ${at}`,
    value: { "@path": `/amount${at}` },
    min: 0,
    max: 10,
    step: 1,
  }));

/** A Widget with a table of eight rows of figures, and so many sliders. */
const eightYearsWith = (count: number, extra: Record<string, unknown> = {}) =>
  sampleWidget({
    ...figureTableSample,
    components: [
      {
        id: "root",
        component: "Widget",
        title: "Eight years",
        children: ["years", ...sliders(count).map(({ id }) => id)],
      },
      {
        id: "years",
        component: "FigureTable",
        title: "Eight years of payments",
        columns: [column("Payment")],
        rows: Array.from({ length: 8 }, (_, at) => row(`Year ${at + 1}`, 1000)),
        ...extra,
      },
      ...sliders(count),
    ],
    startsAt: Object.fromEntries(sliders(count).map(({ id }) => [id, 5])),
  });

const tooBig =
  "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.";

test("a FigureTable's rows count towards the Widget pane: eight rows of figures and six sliders are too many", () => {
  expect(checkReply(replyBuilding(eightYearsWith(5))).failed).toBeUndefined();
  expect(checkReply(replyBuilding(eightYearsWith(6))).failed).toBe(tooBig);
});

// A2UI allows an accessibility label on every piece, in v1.0's spelling and
// the older bare one, and the model is told so. It keeps the label among the
// piece's properties, where FigureTable's own schema has no place for it.
describe.each([
  ["@accessibility", { "@accessibility": { label: "Payments, today" } }],
  ["accessibility", { accessibility: { label: "Payments, today" } }],
])("a FigureTable with the %s A2UI allows on every piece", (_, labelled) => {
  test("passes the Widget check", () => {
    const widget = sampleWith((table) => Object.assign(table, labelled));
    const { failed, built } = checkReply(replyBuilding(widget));

    expect(failed).toBeUndefined();
    expect(built?.[0]?.messages).toEqual(widget);
  });

  test("still fails where a row has fewer amounts than columns", () => {
    const short = sampleWith((table) => {
      Object.assign(table, labelled);
      table.rows[1].amounts = [1000, 8.5];
    });

    expect(checkReply(replyBuilding(short)).failed).toBe(
      'The FigureTable "payments" has 3 columns, but its row "Year 2" has 2 amounts: give each row one amount for each column.',
    );
  });

  test("still counts its rows: eight rows of figures and six sliders are too many", () => {
    const widget = (count: number) => eightYearsWith(count, labelled);

    expect(checkReply(replyBuilding(widget(5))).failed).toBeUndefined();
    expect(checkReply(replyBuilding(widget(6))).failed).toBe(tooBig);
  });
});
