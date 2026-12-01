// What the share image draws (docs/design-spec.md §10): on Slate, the mark
// and the wordmark above the tagline in the serif, and day one in flat
// blocks with their totals, true to the picture's alt text.
//
// The renderer behind next/og is stood in for, so the test reads what the
// image hands it: the drawing, and the fonts with their files.

import { inflateSync } from "node:zlib";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import OpengraphImage, { alt } from "@/app/opengraph-image";
import { shared } from "@/site/content/shared";
import { formatAmount } from "@/site/kit/sums/format";
import { dayOne } from "@/site/seo/og/SharePicture";
import { palette } from "@/site/seo/palette";

type Font = { name: string; data: Buffer; weight: number; style: string };

/** One element of the drawing, with its style and all the text inside it. */
type Drawn = {
  tag: string;
  style: Record<string, unknown>;
  text: string;
  children: Drawn[];
};

const handed = vi.hoisted(() => ({
  drawing: null as unknown,
  options: null as unknown,
}));

vi.mock("next/og", () => ({
  ImageResponse: class {
    constructor(drawing: unknown, options: unknown) {
      handed.drawing = drawing;
      handed.options = options;
    }
  },
}));

/** The image as its renderer receives it: the drawing as HTML, and the fonts. */
async function draw(): Promise<{ html: string; fonts: Font[] }> {
  await OpengraphImage();
  return {
    html: renderToStaticMarkup(handed.drawing as ReactElement),
    fonts: (handed.options as { fonts: Font[] }).fonts,
  };
}

/** The drawing as a tree of its elements, its own parts drawn out. */
function tree(node: unknown): Drawn[] {
  if (node === null || node === undefined || typeof node === "boolean") {
    return [];
  }
  if (typeof node === "string" || typeof node === "number") {
    return [{ tag: "#text", style: {}, text: String(node), children: [] }];
  }
  if (Array.isArray(node)) return node.flatMap(tree);
  const { type, props } = node as {
    type: unknown;
    props: { style?: Record<string, unknown>; children?: unknown };
  };
  if (typeof type === "function") return tree(type(props));
  const children = tree(props.children);
  if (typeof type !== "string") return children;
  return [
    {
      tag: type,
      style: props.style ?? {},
      text: children.map((child) => child.text).join(""),
      children,
    },
  ];
}

/** Every element of a tree, each before the elements inside it. */
function* everyElement(nodes: Drawn[]): Generator<Drawn> {
  for (const node of nodes) {
    yield node;
    yield* everyElement(node.children);
  }
}

async function drawnTree(): Promise<Drawn[]> {
  await OpengraphImage();
  return tree(handed.drawing);
}

/** The blocks of day one, each with its stack. */
const blocks = dayOne.stacks.flatMap((stack) =>
  stack.amounts.map((amount) => ({ stack: stack.key, ...amount })),
);

/** A block's face: the painted element that holds its name and amount. */
function faceOf(drawing: Drawn[], name: string, value: number): Drawn {
  const face = [...everyElement(drawing)].find(
    (element) =>
      element.text === `${name}${formatAmount(value)}` &&
      element.style.backgroundColor !== undefined,
  );
  expect(face, `a face for ${name}`).toBeDefined();
  return face as Drawn;
}

/** A block's whole box, seams included: the outermost element holding its words. */
function boxOf(drawing: Drawn[], name: string, value: number): Drawn {
  const box = [...everyElement(drawing)].find(
    (element) => element.text === `${name}${formatAmount(value)}`,
  );
  expect(box, `a block for ${name}`).toBeDefined();
  return box as Drawn;
}

function isBlue(hex: string): boolean {
  const [red, green, blue] = [1, 3, 5].map((at) =>
    Number.parseInt(hex.slice(at, at + 2), 16),
  );
  return blue > red && blue > green;
}

/** The style of the element whose whole text is `text`. */
function styleAround(html: string, text: string): string {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const found = new RegExp(`<div style="([^"]*)">${escaped}</div>`).exec(html);
  expect(found, `an element holding "${text}"`).not.toBeNull();
  return found?.[1] ?? "";
}

/**
 * The family and weight a WOFF file declares about itself: its name table's
 * family and its OS/2 weight class.
 */
function fontFacts(data: Buffer): { family: string; weight: number } {
  expect(data.subarray(0, 4).toString("latin1")).toBe("wOFF");
  const tables = new Map<string, Buffer>();
  for (let at = 0; at < data.readUInt16BE(12); at++) {
    const entry = 44 + at * 20;
    const offset = data.readUInt32BE(entry + 4);
    const stored = data.readUInt32BE(entry + 8);
    const whole = data.readUInt32BE(entry + 12);
    const table = data.subarray(offset, offset + stored);
    tables.set(
      data.subarray(entry, entry + 4).toString("latin1"),
      stored < whole ? inflateSync(table) : table,
    );
  }
  const os2 = tables.get("OS/2");
  const names = tables.get("name");
  if (!os2 || !names) throw new Error("a font with OS/2 and name tables");
  const strings = names.readUInt16BE(4);
  let family = "";
  for (let at = 0; at < names.readUInt16BE(2); at++) {
    const record = 6 + at * 12;
    const platform = names.readUInt16BE(record);
    const nameId = names.readUInt16BE(record + 6);
    if (platform !== 3 || nameId !== 1) continue;
    const start = strings + names.readUInt16BE(record + 10);
    const utf16be = Buffer.from(
      names.subarray(start, start + names.readUInt16BE(record + 8)),
    );
    family = utf16be.swap16().toString("utf16le");
  }
  return { family, weight: os2.readUInt16BE(4) };
}

test("the tagline is set in Source Serif 4 at 600, 64px, in Slate's ink", async () => {
  const { html } = await draw();
  const style = styleAround(html, shared.tagline);

  expect(style).toContain("font-family:Source Serif 4");
  expect(style).toContain("font-weight:600");
  expect(style).toContain("font-size:64px");
  expect(style).toContain(`color:${palette.dark.ink}`);
});

test("the serif the tagline names is given to the renderer from Source Serif 4's own file at 600", async () => {
  const { fonts } = await draw();
  const serif = fonts.filter((font) => font.name === "Source Serif 4");

  expect(serif.map(({ weight, style }) => ({ weight, style }))).toEqual([
    { weight: 600, style: "normal" },
  ]);
  const facts = fontFacts(Buffer.from(serif[0].data));
  expect(facts.weight).toBe(600);
  expect(facts.family).toMatch(/^Source Serif 4\b/);
});

test("the share image is drawn on Slate's canvas", async () => {
  const [root] = await drawnTree();

  expect(root.style.backgroundColor).toBe(palette.dark.canvas);
});

test("day one is drawn in flat blocks: each face in its Slate colour, inside a 1px edge of its own, with no top or side", async () => {
  const drawing = await drawnTree();
  const { html } = await draw();

  for (const { name, value, series } of blocks) {
    const key = series as "equity" | "cash" | "machine" | "owes" | "cart";
    const face = faceOf(drawing, name, value);
    expect(face.style.backgroundColor, name).toBe(palette.dark[key]);
    expect(Object.values(face.style), name).toContain(
      `1px solid ${palette.dark[`${key}Edge`]}`,
    );
  }
  expect(html, "a top or a side drawn as a polygon").not.toMatch(/<polygon/);
});

test("the picture stays true to its alt text: two stacks on one scale, both 11,000, the blue block Left for Maya at 6,000", async () => {
  const drawing = await drawnTree();
  const { html } = await draw();

  expect(alt).toContain("both 11,000");
  expect(html.match(/>11,000</g) ?? []).toHaveLength(2);

  expect(alt).toContain("the blue block, Left for Maya, at 6,000");
  const maya = faceOf(drawing, "Left for Maya", 6_000);
  expect(isBlue(String(maya.style.backgroundColor))).toBe(true);

  // On one scale, two equal totals stand exactly as tall, seams and all.
  const heights = dayOne.stacks.map((stack) =>
    stack.amounts
      .map((amount) => boxOf(drawing, amount.name, amount.value).style)
      .reduce(
        (sum, style) =>
          sum + Number(style.height) + Number(style.marginTop ?? 0),
        0,
      ),
  );
  expect(heights[0]).toBeGreaterThan(0);
  expect(heights[1]).toBe(heights[0]);
});
