// The contrast figures of docs/design-spec.md (§4.1 and Appendix B), worked
// out again from the tokens in src/styles/royal.css, in Paper and in Slate.
// Contrast is the WCAG 2 ratio of relative luminances, rounded to one place
// as the spec prints it; a wash is laid over its surface first. A token that
// drifts from the spec's figures fails here, and so does any colour that
// falls under the floor for what it is used for.

import { describe, expect, test } from "vitest";
import {
  colourTokens,
  hexOf,
  linear,
  onePlace,
  type Rgb,
  rgbOf,
  royalCss,
  type Theme,
  themes,
  washOver,
} from "./colour-tokens";

const tokens = colourTokens(royalCss);

/** A token in one theme, or a wash laid over a surface. */
type Paint = string | { wash: string; over: string };

function rgb(paint: Paint, theme: Theme): Rgb {
  return typeof paint === "string"
    ? rgbOf(hexOf(tokens, paint, theme))
    : washOver(tokens, paint.wash, paint.over, theme);
}

function luminance([r, g, b]: Rgb): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** The exact WCAG 2 contrast ratio of two paints. */
function contrast(a: Paint, b: Paint, theme: Theme): number {
  const [lighter, darker] = [
    luminance(rgb(a, theme)),
    luminance(rgb(b, theme)),
  ].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

const surfaces = ["canvas", "raised", "sunken"];

/** Every data series: a face with a 1px edge and a tint for words. */
const series = [...tokens.keys()].filter(
  (name) => tokens.has(`${name}-edge`) && tokens.has(`${name}-text`),
);

/** The label on a face: white, except on the one face too light for it. */
const labelOn = (face: string) => (face === "profit" ? "on-profit" : "on-data");

test("royal.css has the nine series the spec measured", () => {
  expect(series).toEqual([
    "equity",
    "cash",
    "machine",
    "owes",
    "cart",
    "grinder",
    "sales",
    "costs",
    "profit",
  ]);
});

describe("Appendix B: text on surfaces", () => {
  const rows: [string, Paint, Paint, { light: number; dark: number }][] = [
    ["ink on canvas", "ink", "canvas", { light: 15.3, dark: 16.8 }],
    ["ink on raised", "ink", "raised", { light: 16.5, dark: 15.4 }],
    ["ink on sunken", "ink", "sunken", { light: 14.2, dark: 17.3 }],
    ["quiet ink on canvas", "ink-quiet", "canvas", { light: 6.4, dark: 7.9 }],
    ["quiet ink on raised", "ink-quiet", "raised", { light: 6.8, dark: 7.3 }],
    ["quiet ink on sunken", "ink-quiet", "sunken", { light: 5.9, dark: 8.2 }],
    [
      "quiet ink on a strong wash over raised",
      "ink-quiet",
      { wash: "wash-strong", over: "raised" },
      { light: 5.6, dark: 5.6 },
    ],
    ["edge on canvas", "edge", "canvas", { light: 3.7, dark: 3.5 }],
    ["edge on raised", "edge", "raised", { light: 3.9, dark: 3.2 }],
    ["edge on sunken", "edge", "sunken", { light: 3.4, dark: 3.6 }],
    [
      "words on a primary button at rest",
      "on-accent",
      "accent",
      { light: 16.5, dark: 16.8 },
    ],
    [
      "words on a primary button under the pointer",
      "on-accent",
      "accent-hi",
      { light: 12.8, dark: 19.1 },
    ],
    [
      "words on a primary button pressed",
      "on-accent",
      "accent-lo",
      { light: 18.6, dark: 13.0 },
    ],
    ['"Right" on raised', "correct", "raised", { light: 7.4, dark: 10.4 }],
    [
      '"Right" on its own wash',
      "correct",
      { wash: "correct-wash", over: "raised" },
      { light: 6.5, dark: 9.2 },
    ],
  ];

  describe.each(themes)("in the %s theme", (theme) => {
    test.each(rows)("%s", (_, text, surface, expected) => {
      expect(onePlace(contrast(text, surface, theme))).toBe(expected[theme]);
    });
  });

  test("the lowest label on a face, edge on the stage and word tint on a surface", () => {
    const lowest = (list: [string, number][]) => {
      const [where, ratio] = list.reduce((low, next) =>
        next[1] < low[1] ? next : low,
      );
      return { where, ratio: onePlace(ratio) };
    };
    const found = Object.fromEntries(
      themes.map((theme) => [
        theme,
        {
          label: lowest(
            series.map((face) => [face, contrast(labelOn(face), face, theme)]),
          ),
          edge: lowest(
            series.map((face) => [
              face,
              contrast(`${face}-edge`, "raised", theme),
            ]),
          ),
          tint: lowest(
            series.flatMap((face) =>
              surfaces.map((surface): [string, number] => [
                `${face} on ${surface}`,
                contrast(`${face}-text`, surface, theme),
              ]),
            ),
          ),
        },
      ]),
    );
    expect(found).toEqual({
      light: {
        label: { where: "sales", ratio: 4.9 },
        edge: { where: "profit", ratio: 4.7 },
        tint: { where: "cash on sunken", ratio: 6.3 },
      },
      dark: {
        label: { where: "cash", ratio: 4.7 },
        edge: { where: "costs", ratio: 3.1 },
        tint: { where: "machine on raised", ratio: 9.6 },
      },
    });
  });
});

describe("§4.1: each block's label on its face, and its edge on the stage", () => {
  const figures: Record<Theme, Record<string, [number, number]>> = {
    light: {
      equity: [6.2, 9.1],
      cash: [5.2, 7.7],
      machine: [6.5, 9.6],
      owes: [5.4, 7.9],
      cart: [10.8, 15.0],
      grinder: [7.2, 10.5],
      sales: [4.9, 7.2],
      costs: [10.3, 14.4],
      profit: [11.2, 4.7],
    },
    dark: {
      equity: [4.8, 5.8],
      cash: [4.7, 5.8],
      machine: [4.9, 5.6],
      owes: [5.0, 5.5],
      cart: [8.8, 3.2],
      grinder: [5.2, 5.3],
      sales: [4.7, 5.8],
      costs: [9.0, 3.1],
      profit: [9.2, 12.2],
    },
  };

  describe.each(themes)("in the %s theme", (theme) => {
    test.each(Object.entries(figures[theme]))("%s", (face, [label, edge]) => {
      expect([
        onePlace(contrast(labelOn(face), face, theme)),
        onePlace(contrast(`${face}-edge`, "raised", theme)),
      ]).toEqual([label, edge]);
    });
  });

  test("only profit on Paper, and cart and costs on Slate, sit under 3:1 on the stage, by design", () => {
    const faint = (theme: Theme) =>
      series
        .map((face) => [face, onePlace(contrast(face, "raised", theme))])
        .filter(([, ratio]) => (ratio as number) < 3);
    expect(faint("light")).toEqual([["profit", 1.7]]);
    expect(faint("dark")).toEqual([
      ["cart", 2.0],
      ["costs", 1.9],
    ]);
  });
});

describe.each(themes)("the floors, in the %s theme", (theme) => {
  // §12 of the spec: what each kind of colour must reach, whatever its figure.
  test("ink and quiet ink reach 4.5:1 on every surface", () => {
    for (const text of ["ink", "ink-quiet"]) {
      for (const surface of surfaces) {
        expect(
          contrast(text, surface, theme),
          `${text} on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test("the edge of a control reaches 3:1 on every surface", () => {
    for (const surface of surfaces) {
      expect(
        contrast("edge", surface, theme),
        `edge on ${surface}`,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  test("words on a primary button reach 4.5:1 at rest, under the pointer and pressed", () => {
    for (const step of ["accent", "accent-hi", "accent-lo"]) {
      expect(contrast("on-accent", step, theme), step).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  test.each(series)(
    "%s: its label reaches 4.5:1, its edge 3:1 on the stage, its tint 4.5:1 on every surface",
    (face) => {
      expect(contrast(labelOn(face), face, theme)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(`${face}-edge`, "raised", theme)).toBeGreaterThanOrEqual(
        3,
      );
      for (const surface of surfaces) {
        expect(
          contrast(`${face}-text`, surface, theme),
          `${face}-text on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
