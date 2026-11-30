// Ledger's blocks (§7.2): a flat face with a hairline edge. No block has a
// top or a side, no name on a face is cut short with an ellipsis, and every
// block that can be dragged shows its grip.

import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { registry } from "@/site/kit/registry";
import { type Values, type WidgetId, widgetIds } from "@/site/kit/types";
import { Widget } from "@/site/kit/Widget";

const repoRoot = join(import.meta.dirname, "../../../..");

/** Every source file of the Widget kit, from the repo root. */
function kitFiles(folder = join(repoRoot, "src/site/kit")): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return kitFiles(path);
    return /\.(?:tsx?|css)$/.test(entry.name) ? [relative(repoRoot, path)] : [];
  });
}

const read = (file: string) => readFileSync(join(repoRoot, file), "utf8");

describe("the kit's source", () => {
  test("is found", () => {
    expect(kitFiles()).toContain("src/site/kit/kinds/stacks/Stacks.module.css");
  });

  test("draws no top or side face: no depth, rise, -top, -side or skew", () => {
    const extrusion =
      /--depth\b|--rise\b|--(?:color-[a-z]+|c)-(?:top|side)\b|\bskew[XY]?\(/;
    expect(kitFiles().filter((file) => extrusion.test(read(file)))).toEqual([]);
  });

  test("cuts no name short with an ellipsis: a name that does not fit is not drawn", () => {
    const cut = /text-overflow:\s*ellipsis|line-clamp/;
    expect(
      kitFiles().filter(
        (file) =>
          file.startsWith("src/site/kit/kinds/") && cut.test(read(file)),
      ),
    ).toEqual([]);
  });
});

/** Each element marked draggable, with what it holds up to the next part. */
function draggables(markup: string): { tag: string; inside: string }[] {
  return [...markup.matchAll(/<[a-z]+\b[^>]*\bdata-grip=""[^>]*>/g)].map(
    (match) => {
      const from = (match.index ?? 0) + match[0].length;
      const next = markup.indexOf("data-spring=", from);
      return {
        tag: match[0],
        inside: markup.slice(from, next < 0 ? undefined : next),
      };
    },
  );
}

/** Settings that put a grip on blocks the starting values leave still. */
const alsoAt: Partial<Record<WidgetId, readonly Values[]>> = {
  "sale-split": [{ price: 3_000 }, { price: 20_000 }],
  "cost-or-estimate": [{ recorded: 1 }, { recorded: 1, estimate: 1_000 }],
  "balance-sheet": [{ lost: 5_000, own: 4_000 }],
  "cash-bridge": [{ sales: 20_000 }],
};

describe("every block that can be dragged", () => {
  const rendered = widgetIds.flatMap((id) =>
    [{}, ...(alsoAt[id] ?? [])].map((start) => ({
      id,
      kind: registry[id].kind,
      markup: renderToStaticMarkup(<Widget id={id} start={start} />),
    })),
  );

  test("shows its grip", () => {
    const missing = rendered.flatMap(({ id, markup }) =>
      draggables(markup)
        .filter(({ inside }) => !/class="[^"]*grip/.test(inside))
        .map(({ tag }) => `${id}: ${tag}`),
    );
    expect(missing).toEqual([]);
  });

  test("keeps its grip as a hole: a loss can still be dragged back up", () => {
    const markup = renderToStaticMarkup(
      <Widget id="cash-bridge" start={{ sales: 20_000 }} />,
    );
    const loss =
      markup.match(
        /<div[^>]*data-spring="operations\.net-income"[^>]*>/,
      )?.[0] ?? "";
    expect(loss).toContain('data-hole="true"');
    expect(loss).toContain('data-grip=""');
  });

  test("is found in every kind a control moves by its blocks", () => {
    const kinds = new Set(
      rendered
        .filter(({ markup }) => draggables(markup).length > 0)
        .map(({ kind }) => kind),
    );
    expect([...kinds].sort()).toEqual([
      "bridge",
      "split",
      "stacks",
      "step-down",
      "switch",
    ]);
  });
});
