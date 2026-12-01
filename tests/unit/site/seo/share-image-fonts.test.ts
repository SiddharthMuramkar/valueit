// Guard: the share image reads its fonts only while it is drawn, each by a
// path written out whole, and the build packs every one of them.
//
// Every page imports src/app/opengraph-image.tsx for its alt text and size,
// so whatever that file does at the top runs inside every page's server
// function. A font read there took /sign-in down in production, where the
// file was not packed beside the page (docs/design-spec.md §11.1). Tests that
// run here cannot see a missing file, since node_modules is on disk, so this
// reads the source and the build's settings instead.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseSync } from "vite";
import { expect, test } from "vitest";
import nextConfig from "../../../../next.config";

const repo = join(import.meta.dirname, "../../../..");
const file = "src/app/opengraph-image.tsx";
const source = readFileSync(join(repo, file), "utf8");

type Node = { type: string; start: number; end: number };
type Call = Node & { callee: Node; arguments: Node[] };

const functions = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
]);

/** Every node of the file, each with whether a function holds it. */
function* nodes(
  value: unknown,
  inFunction = false,
): Generator<{ node: Node; inFunction: boolean }> {
  if (Array.isArray(value)) {
    for (const item of value) yield* nodes(item, inFunction);
    return;
  }
  if (value === null || typeof value !== "object") return;
  const node = value as Node;
  const inside = inFunction || functions.has(node.type);
  if (typeof node.type === "string") yield { node, inFunction };
  for (const child of Object.values(node)) yield* nodes(child, inside);
}

function parsed(): Node {
  const result = parseSync(file, source);
  expect(result.errors, `${file} parses`).toEqual([]);
  return result.program as unknown as Node;
}

function lineOf(node: Node): string {
  const line = source.slice(0, node.start).split("\n").length;
  const text = source.slice(node.start, node.end).replace(/\s+/g, " ");
  return `line ${line}: ${text.length > 90 ? `${text.slice(0, 90)}…` : text}`;
}

function isNamed(node: Node, name: string): boolean {
  return (
    node.type === "Identifier" &&
    (node as Node & { name: string }).name === name
  );
}

/** The text of a string written whole, or undefined for anything built. */
function stringOf(node: Node | undefined): string | undefined {
  if (node?.type !== "Literal") return undefined;
  const { value } = node as Node & { value: unknown };
  return typeof value === "string" ? value : undefined;
}

/**
 * The path a read names, if it is written whole: either a string, or
 * join(process.cwd(), "<string>"), which the build can follow to its file.
 */
function pathRead(call: Call): string | undefined {
  const [first] = call.arguments;
  const whole = stringOf(first);
  if (whole !== undefined) return whole;
  if (first?.type !== "CallExpression") return undefined;
  const join = first as Call;
  const [base, path] = join.arguments;
  const cwd = base as Call | undefined;
  const callsCwd =
    cwd?.type === "CallExpression" &&
    cwd.callee.type === "MemberExpression" &&
    isNamed((cwd.callee as Node & { object: Node }).object, "process") &&
    isNamed((cwd.callee as Node & { property: Node }).property, "cwd");
  return isNamed(join.callee, "join") && join.arguments.length === 2 && callsCwd
    ? stringOf(path)
    : undefined;
}

/** What the file reads, each read with the path it names. */
function reads(): { call: Call; path: string | undefined }[] {
  return [...nodes(parsed())]
    .map(({ node }) => node)
    .filter(
      (node): node is Call =>
        node.type === "CallExpression" &&
        ["readFile", "readFileSync"].some((name) =>
          isNamed((node as Call).callee, name),
        ),
    )
    .map((call) => ({ call, path: pathRead(call) }));
}

/** The files the build packs beside the share image's route, as written. */
function packed(): string[] {
  const includes = nextConfig.outputFileTracingIncludes ?? {};
  return (includes["/opengraph-image"] ?? []).map((path) =>
    path.replace(/^\.\//, ""),
  );
}

test("the share image's file runs nothing when a page imports it: no read, no await, no call", () => {
  const atTheTop = [...nodes(parsed())]
    .filter(
      ({ node, inFunction }) =>
        !inFunction &&
        [
          "AwaitExpression",
          "CallExpression",
          "NewExpression",
          "TaggedTemplateExpression",
          "ImportExpression",
        ].includes(node.type),
    )
    .map(({ node }) => lineOf(node));

  expect(
    atTheTop,
    `${file} runs this as a page imports it. Every page imports the file for its alt text and size, so move it into the function that draws the image`,
  ).toEqual([]);
});

test("the share image reads each font by a path written out whole", () => {
  const found = reads();

  expect(found.length).toBeGreaterThan(0);
  for (const { call, path } of found) {
    expect(
      path,
      `${lineOf(call)}: write the path out whole, join(process.cwd(), "node_modules/…"), so the build can follow it to its file`,
    ).toBeDefined();
  }
});

/** The paths the file reads that are written out whole. */
function pathsRead(): string[] {
  return reads().flatMap(({ path }) => (path === undefined ? [] : [path]));
}

test("every font the share image reads is on disk, in a format its renderer takes", () => {
  for (const path of pathsRead()) {
    expect(path).toMatch(/\.(?:woff|ttf|otf)$/);
    expect(existsSync(join(repo, path)), `${path} exists`).toBe(true);
  }
});

test("the build packs exactly the fonts the share image reads beside its route", () => {
  const read = pathsRead();

  expect(read.length).toBeGreaterThan(0);
  expect(
    [...packed()].sort(),
    `outputFileTracingIncludes["/opengraph-image"] in next.config.ts lists every font ${file} reads, and nothing else`,
  ).toEqual([...read].sort());
});
