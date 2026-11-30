// How far apart two blocks that can touch look, worked out again from the
// tokens in src/styles/royal.css: Appendix B of docs/design-spec.md. The
// separation is the distance between the two faces in OKLab, times 100, once
// as they are and once each under simulated protanopia and deuteranopia
// (Machado, Oliveira and Fernandes, 2009, at full severity, applied in linear
// sRGB). The floor as they are is 15; the target under simulation is 8.

import { describe, expect, test } from "vitest";
import { type Tone, tones } from "@/widgets/building-blocks";
import {
  colourTokens,
  declarations,
  hexOf,
  linear,
  onePlace,
  rgbOf,
  royalCss,
  type Theme,
  themes,
} from "./colour-tokens";

const tokens = colourTokens(royalCss);

type Vector = readonly [number, number, number];
type Matrix = readonly [Vector, Vector, Vector];

/** Machado, Oliveira and Fernandes (2009), severity 1.0, for linear sRGB. */
const protanopia: Matrix = [
  [0.152286, 1.052583, -0.204868],
  [0.114503, 0.786281, 0.099216],
  [-0.003882, -0.048116, 1.051998],
];
const deuteranopia: Matrix = [
  [0.367322, 0.860646, -0.227968],
  [0.280085, 0.672501, 0.047413],
  [-0.01182, 0.04294, 0.968881],
];

function times(matrix: Matrix, [x, y, z]: Vector): Vector {
  return matrix.map(([a, b, c]) => a * x + b * y + c * z) as unknown as Vector;
}

/** Linear sRGB to OKLab (Björn Ottosson, 2020). */
function oklab(rgb: Vector): Vector {
  const [l, m, s] = times(
    [
      [0.4122214708, 0.5363325363, 0.0514459929],
      [0.2119034982, 0.6806995451, 0.1073969566],
      [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    rgb,
  ).map(Math.cbrt) as unknown as Vector;
  return times(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    [l, m, s],
  );
}

function linearOf(face: string, theme: Theme): Vector {
  return rgbOf(hexOf(tokens, face, theme)).map(linear) as unknown as Vector;
}

function separation(a: Vector, b: Vector): number {
  const [p, q] = [oklab(a), oklab(b)];
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** As they are, and the worse of the two simulations. */
function apart(a: string, b: string, theme: Theme) {
  const [x, y] = [linearOf(a, theme), linearOf(b, theme)];
  return {
    normal: separation(x, y),
    simulated: Math.min(
      ...[protanopia, deuteranopia].map((vision) =>
        separation(times(vision, x), times(vision, y)),
      ),
    ),
  };
}

/** Every two blocks that touch, or sit in neighbouring rows, in a sample Widget. */
const pairs: [string, string, Record<Theme, [number, number]>][] = [
  ["cash", "cart", { light: [19.3, 16.9], dark: [17.6, 14.8] }],
  ["cart", "machine", { light: [19.6, 10.5], dark: [20.7, 12.2] }],
  ["cash", "grinder", { light: [21.5, 14.5], dark: [20.9, 13.3] }],
  ["grinder", "cart", { light: [15.1, 13.1], dark: [16.9, 15.2] }],
  ["equity", "owes", { light: [27.5, 22.9], dark: [27.3, 24.4] }],
  ["sales", "costs", { light: [18.4, 18.4], dark: [16.3, 16.3] }],
  ["costs", "profit", { light: [46.0, 44.1], dark: [38.2, 35.7] }],
  ["profit", "sales", { light: [31.5, 29.8], dark: [27.2, 25.2] }],
  ["costs", "grinder", { light: [17.6, 17.0], dark: [20.2, 19.4] }],
  ["grinder", "owes", { light: [21.6, 19.5], dark: [20.6, 20.2] }],
  ["machine", "owes", { light: [15.4, 15.4], dark: [15.5, 15.0] }],
  ["profit", "equity", { light: [34.0, 34.3], dark: [22.7, 23.2] }],
  ["profit", "cash", { light: [31.3, 30.5], dark: [23.6, 22.7] }],
  ["cash", "equity", { light: [20.0, 19.1], dark: [20.1, 18.7] }],
];

describe.each(themes)("in the %s theme", (theme) => {
  test.each(pairs)("%s beside %s", (a, b, figures) => {
    const { normal, simulated } = apart(a, b, theme);
    expect([onePlace(normal), onePlace(simulated)]).toEqual(figures[theme]);
    expect(normal).toBeGreaterThanOrEqual(15);
    expect(simulated).toBeGreaterThanOrEqual(8);
  });
});

// The live Lesson's Building blocks name an amount's colour by a tone
// (src/widgets/building-blocks.ts), and royal.css draws each tone as one
// series. Its Chatbot can put any two tones side by side, so every two tones
// are held to the same floor and target.

const declared = new Map(
  declarations(royalCss).map(({ name, value }) => [name, value]),
);

/** The series a tone is drawn as, read from its face. */
function seriesOf(tone: Tone): string {
  const face = /^var\(--color-([a-z]+)\)$/.exec(
    declared.get(`--tone-${tone}`) ?? "",
  );
  if (!face) throw new Error(`--tone-${tone} names no series' face`);
  return face[1];
}

test.each(tones)(
  "the %s tone is drawn as one series: its face, its edge, the words on it and its tint",
  (tone) => {
    const series = seriesOf(tone);
    for (const part of ["", "-edge", "-text"]) {
      expect(tokens.has(`${series}${part}`), `--color-${series}${part}`).toBe(
        true,
      );
    }
    expect({
      edge: declared.get(`--tone-${tone}-edge`),
      ink: declared.get(`--tone-${tone}-ink`),
      words: declared.get(`--tone-${tone}-words`),
    }).toEqual({
      edge: `var(--color-${series}-edge)`,
      // White on every face but profit's, which is too light for it.
      ink:
        series === "profit" ? "var(--color-on-profit)" : "var(--color-on-data)",
      words: `var(--color-${series}-text)`,
    });
  },
);

test("no two tones are drawn as one series", () => {
  expect(new Set(tones.map(seriesOf)).size).toBe(tones.length);
});

const tonePairs = tones.flatMap((a, at) =>
  tones.slice(at + 1).map((b) => [a, b] as const),
);

describe.each(themes)("the live Lesson's tones, in the %s theme", (theme) => {
  test.each(tonePairs)("%s beside %s", (a, b) => {
    const { normal, simulated } = apart(seriesOf(a), seriesOf(b), theme);
    expect(normal).toBeGreaterThanOrEqual(15);
    expect(simulated).toBeGreaterThanOrEqual(8);
  });
});
