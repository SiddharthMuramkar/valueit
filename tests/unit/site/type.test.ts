// Guard: the type in src/styles/royal.css and src/styles/fonts.css is the one
// the Ledger spec gives (docs/design-spec.md §4.2): the two families and their
// files, the scale from a 390px window to a 1440px one, and the weights.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";

const repoRoot = join(import.meta.dirname, "../../..");
const royal = readFileSync(join(repoRoot, "src/styles/royal.css"), "utf8");

/** The tokens of royal.css's @theme block, by name. */
function themeTokens(css: string): Map<string, string> {
  const block = css.match(/@theme static \{([\s\S]*?)\n\}/)?.[1] ?? "";
  const tokens = new Map<string, string>();
  for (const match of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    tokens.set(match[1], match[2].replace(/\s+/g, " ").trim());
  }
  return tokens;
}

const tokens = themeTokens(royal);

/** Every stylesheet and script under a folder of the repo, from the repo root. */
function sourceFiles(folder: string): string[] {
  return readdirSync(join(repoRoot, folder), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile() && /\.(?:css|tsx?)$/.test(entry.name))
    .map((entry) => relative(repoRoot, join(entry.parentPath, entry.name)))
    .sort();
}

/** A size such as `1.0625rem` or `clamp(1rem, 0.9768rem + 0.0952vw, 1.0625rem)`, in px at a window width. */
function px(size: string, windowWidth: number): number {
  const length = (term: string) => {
    const match = term.trim().match(/^(-?[\d.]+)(rem|vw)$/);
    if (!match) throw new Error(`Not a length this test reads: "${term}"`);
    const value = Number(match[1]);
    return match[2] === "rem" ? value * 16 : (value * windowWidth) / 100;
  };
  const sum = (expression: string) =>
    expression.split("+").reduce((total, term) => total + length(term), 0);
  const clamp = size.match(/^clamp\(([^,]+),([^,]+),([^,]+)\)$/);
  if (!clamp) return sum(size);
  const [least, preferred, most] = clamp.slice(1).map(sum);
  return Math.min(Math.max(preferred, least), most);
}

/** The §4.2 table: px at a 390px and a 1440px window, line height, tracking in em. */
const scale = {
  hero: [36, 58, 1.03, -0.024],
  headline: [30, 44, 1.06, -0.022],
  title: [24, 32, 1.12, -0.018],
  statement: [22, 28, 1.25, -0.012],
  lead: [19, 22, 1.42, -0.006],
  prose: [17, 19, 1.6, 0],
  question: [19, 21, 1.3, -0.008],
  total: [28, 36, 1.05, -0.02],
  body: [16, 17, 1.55, -0.004],
  figure: [17, 17, 1.3, -0.01],
  ui: [14, 14, 1.35, -0.003],
  micro: [12.5, 12.5, 1.3, 0.004],
} as const;

describe("the type scale", () => {
  test.each(Object.entries(scale))(
    "--text-%s runs as §4.2 gives it",
    (step, [narrow, wide, lineHeight, tracking]) => {
      const size = tokens.get(`--text-${step}`);
      expect(size, `--text-${step} in src/styles/royal.css`).toBeDefined();
      expect(px(size ?? "", 390)).toBeCloseTo(narrow, 1);
      expect(px(size ?? "", 1440)).toBeCloseTo(wide, 1);
      expect(Number(tokens.get(`--text-${step}--line-height`))).toBe(
        lineHeight,
      );
      expect(
        Number.parseFloat(tokens.get(`--text-${step}--letter-spacing`) ?? ""),
      ).toBe(tracking);
    },
  );

  test("--text-display is retired", () => {
    expect(
      [...tokens.keys()].filter((name) => name.startsWith("--text-display")),
    ).toEqual([]);
  });
});

describe("the weights", () => {
  test("are the ones §4.2 gives: the hero weight is retired and focus is 680", () => {
    const weights = Object.fromEntries(
      [...tokens]
        .filter(([name]) => name.startsWith("--font-weight-"))
        .map(([name, value]) => [
          name.slice("--font-weight-".length),
          Number(value),
        ]),
    );
    expect(weights).toEqual({
      text: 430,
      ui: 520,
      strong: 640,
      focus: 680,
      prose: 400,
      "prose-strong": 650,
      statement: 430,
      display: 560,
      heading: 580,
      question: 600,
    });
  });
});

test("nothing in src still uses --text-display or --font-weight-hero", () => {
  const files = sourceFiles("src");
  expect(files).toContain("src/site/ui/Heading.module.css");
  expect(
    files.filter((file) =>
      /--text-display|--font-weight-hero/.test(
        readFileSync(join(repoRoot, file), "utf8"),
      ),
    ),
  ).toEqual([]);
});

const fonts = readFileSync(join(repoRoot, "src/styles/fonts.css"), "utf8");

/** Each @font-face rule of a stylesheet, as its descriptors. */
function faces(css: string): Map<string, string>[] {
  const rules = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .matchAll(/@font-face\s*\{([^}]*)\}/g);
  return [...rules].map((rule) => {
    const face = new Map<string, string>();
    for (const match of rule[1].matchAll(/([a-z-]+)\s*:\s*([^;]+);/g)) {
      face.set(match[1], match[2].replace(/\s+/g, " ").trim());
    }
    return face;
  });
}

/** The parts of a unicode-range, such as "U+0000-00FF", upper case. */
function ranges(unicodeRange = ""): string[] {
  return unicodeRange.split(",").map((part) => part.trim().toUpperCase());
}

function covers(unicodeRange: string | undefined, codePoint: number): boolean {
  return ranges(unicodeRange).some((part) => {
    const [from, to = from] = part.replace("U+", "").split("-");
    return (
      Number.parseInt(from, 16) <= codePoint &&
      codePoint <= Number.parseInt(to, 16)
    );
  });
}

const rupee = 0x20b9;
const serifFiles =
  "../../node_modules/@fontsource-variable/source-serif-4/files";

describe("the faces", () => {
  const all = faces(fonts);
  const serif = all.filter(
    (face) => face.get("font-family") === '"Source Serif 4 Variable"',
  );

  test("Source Serif 4 is variable, with optical sizes, in a Latin and an extended Latin file", () => {
    expect(serif.map((face) => face.get("src"))).toEqual([
      `url("${serifFiles}/source-serif-4-latin-opsz-normal.woff2") format("woff2")`,
      `url("${serifFiles}/source-serif-4-latin-ext-opsz-normal.woff2") format("woff2")`,
    ]);
    for (const face of serif) {
      expect(face.get("font-style")).toBe("normal");
      expect(face.get("font-weight")).toBe("200 900");
      expect(face.get("font-display")).toBe("swap");
    }
    expect(ranges(serif[0]?.get("unicode-range"))).toEqual(
      ranges(
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
      ),
    );
    expect(ranges(serif[1]?.get("unicode-range"))).toEqual(
      ranges(
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
      ),
    );
  });

  test("its fallback is Times New Roman or a metric twin, matched to its width and line box", () => {
    const fallback = all.find(
      (face) => face.get("font-family") === '"Source Serif 4 Fallback"',
    );
    expect(fallback?.get("src")).toBe(
      'local("Times New Roman"), local("TimesNewRomanPSMT"), local("Tinos"), local("Liberation Serif")',
    );
    expect(
      [
        "size-adjust",
        "ascent-override",
        "descent-override",
        "line-gap-override",
      ].map((name) => fallback?.get(name)),
    ).toEqual(["114.03%", "90.85%", "29.38%", "0%"]);
  });

  test("--font-serif names the serif, then its fallback", () => {
    expect(tokens.get("--font-serif")).toBe(
      '"Source Serif 4 Variable", "Source Serif 4 Fallback", Georgia, serif',
    );
  });

  test("the rupee sign is in a file of each family: Inter's full file and the serif's extended Latin", () => {
    const interFull = all.find((face) =>
      face.get("src")?.includes("/inter-ui/variable/InterVariable.woff2"),
    );
    expect(covers(interFull?.get("unicode-range"), rupee)).toBe(true);
    expect(covers(serif[1]?.get("unicode-range"), rupee)).toBe(true);
  });

  test("every file the faces name is installed", () => {
    const files = [...fonts.matchAll(/url\("([^"]+)"\)/g)].map(
      (match) => match[1],
    );
    expect(files.length).toBeGreaterThanOrEqual(4);
    expect(
      files.filter((file) => !existsSync(join(repoRoot, "src/styles", file))),
    ).toEqual([]);
  });
});
