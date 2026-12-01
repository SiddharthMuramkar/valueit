// The mark is one drawing (docs/design-spec.md §10): two bars of one height
// with an equals sign between them, cash on the left and equity on the
// right, flat. The header draws it, and so do the phone icon, the share
// image and the tab icon.
//
// The renderer behind next/og is stood in for, so the test reads the
// drawings the icons hand it.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import AppleIcon, { size as appleIconSize } from "@/app/apple-icon";
import OpengraphImage from "@/app/opengraph-image";
import { shared } from "@/site/content/shared";
import { palette } from "@/site/seo/palette";
import { Mark as HeaderMark } from "@/site/ui/Mark";

const handed = vi.hoisted(() => ({ drawing: null as unknown }));

vi.mock("next/og", () => ({
  ImageResponse: class {
    constructor(drawing: unknown) {
      handed.drawing = drawing;
    }
  },
}));

const repo = join(import.meta.dirname, "../../../..");

/** One shape of a drawing, by what it is painted as. */
type Shape = {
  tag: string;
  paint: string | undefined;
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
};

/** Every shape an SVG draws, each with its attributes. */
function shapesIn(svg: string): { tag: string; is: Record<string, string> }[] {
  return [
    ...svg.matchAll(
      /<(rect|polygon|polyline|path|circle|ellipse|line)\b([^>]*?)\/?>/g,
    ),
  ].map(([, tag, attributes]) => ({
    tag,
    is: Object.fromEntries(
      [...attributes.matchAll(/([a-z-]+)="([^"]*)"/g)].map(
        ([, name, value]) => [name, value],
      ),
    ),
  }));
}

/** The shapes, each painted as the paint `paintOf` reads from it. */
function drawing(
  svg: string,
  paintOf: (is: Record<string, string>) => string | undefined,
): Shape[] {
  return shapesIn(svg)
    .map(({ tag, is }) => ({
      tag,
      paint: paintOf(is),
      x: Number(is.x ?? 0),
      y: Number(is.y ?? 0),
      width: Number(is.width),
      height: Number(is.height),
      rx: Number(is.rx ?? 0),
    }))
    .sort((a, b) => a.x - b.x || a.y - b.y);
}

/** What a Slate colour paints: the palette key it is. */
function slatePaint(is: Record<string, string>): string | undefined {
  const keys = ["canvas", "cash", "equity", "ink"] as const;
  return keys.find((key) => palette.dark[key] === is.fill);
}

/** The header's mark, painted by its classes: cash, equity and ink. */
function headerMark(): Shape[] {
  return drawing(
    renderToStaticMarkup(<HeaderMark />),
    (is) => /(?:^|\s)_?(cash|equity|ink)(?:_|\s|$)/.exec(is.class ?? "")?.[1],
  );
}

function withoutCanvas(shapes: Shape[]): Shape[] {
  return shapes.filter((shape) => shape.paint !== "canvas");
}

/** The first SVG in some markup. */
function firstSvg(html: string): string {
  const svg = /<svg\b[\s\S]*?<\/svg>/.exec(html)?.[0];
  expect(svg, "an SVG").toBeDefined();
  return svg ?? "";
}

async function phoneIcon(): Promise<string> {
  await AppleIcon();
  return renderToStaticMarkup(handed.drawing as ReactElement);
}

async function shareImage(): Promise<string> {
  await OpengraphImage();
  return renderToStaticMarkup(handed.drawing as ReactElement);
}

test("the header's mark is two bars with rounded corners and an equals sign, flat", () => {
  expect(headerMark()).toEqual([
    { tag: "rect", paint: "cash", x: 4, y: 8, width: 6, height: 18, rx: 1 },
    { tag: "rect", paint: "ink", x: 14, y: 14, width: 4, height: 2, rx: 0 },
    { tag: "rect", paint: "ink", x: 14, y: 18, width: 4, height: 2, rx: 0 },
    { tag: "rect", paint: "equity", x: 20, y: 8, width: 6, height: 18, rx: 1 },
  ]);
});

test("the phone icon draws the header's mark, in Slate's colours", async () => {
  const shapes = drawing(firstSvg(await phoneIcon()), slatePaint);

  expect(withoutCanvas(shapes)).toEqual(headerMark());
});

test("the phone icon is the mark on a square of Slate's canvas, left square for the phone to round", async () => {
  const svg = firstSvg(await phoneIcon());
  const canvas = drawing(svg, slatePaint).filter(
    (shape) => shape.paint === "canvas",
  );

  expect(appleIconSize).toEqual({ width: 180, height: 180 });
  expect(svg).toMatch(/^<svg[^>]* width="180" height="180"/);
  expect(canvas).toEqual([
    { tag: "rect", paint: "canvas", x: 0, y: 0, width: 32, height: 32, rx: 0 },
  ]);
});

test("the share image draws the header's mark before the wordmark, in Slate's colours, with nothing behind it", async () => {
  const html = await shareImage();
  const svg = firstSvg(html);
  const after = html.slice(html.indexOf(svg) + svg.length);

  expect(drawing(svg, slatePaint)).toEqual(headerMark());
  expect(after.replace(/<[^>]+>/g, "").startsWith(shared.product)).toBe(true);
});

test("the tab icon draws the header's mark on a rounded square of the canvas", () => {
  const svg = readFileSync(join(repo, "src/app/icon.svg"), "utf8");
  const shapes = drawing(svg, (is) => is.class);

  expect(withoutCanvas(shapes)).toEqual(headerMark());
  const canvas = shapes.filter((shape) => shape.paint === "canvas");
  expect(canvas).toHaveLength(1);
  expect(canvas[0]).toMatchObject({ x: 0, y: 0, width: 32, height: 32 });
  expect(canvas[0].rx).toBeGreaterThan(0);
});
