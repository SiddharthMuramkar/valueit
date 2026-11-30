import { describe, expect, test } from "vitest";
import {
  firstPaintScript,
  otherTheme,
  showChoice,
  shownChoice,
  storeChoice,
  storedChoice,
} from "@/site/ui/theme-choice";

/** A stand-in for localStorage, holding what was kept. */
function storage(kept: Record<string, string> = {}) {
  return {
    kept,
    getItem: (key: string) => kept[key] ?? null,
    setItem: (key: string, value: string) => {
      kept[key] = value;
    },
    removeItem: (key: string) => {
      delete kept[key];
    },
  };
}

/** Storage the browser blocks: every use throws. */
const blocked = {
  getItem: (): string | null => {
    throw new DOMException("Storage is blocked", "SecurityError");
  },
  setItem: () => {
    throw new DOMException("Storage is blocked", "SecurityError");
  },
  removeItem: () => {
    throw new DOMException("Storage is blocked", "SecurityError");
  },
};

describe("the stored choice", () => {
  test.each([
    ["light", "light"],
    ["dark", "dark"],
  ] as const)("a kept %s is the visitor's choice", (kept, choice) => {
    expect(storedChoice(storage({ "valueit-theme": kept }))).toBe(choice);
  });

  test.each([
    ["nothing kept", {}],
    ["a value that is not a theme", { "valueit-theme": "sepia" }],
    ["Match the device written out", { "valueit-theme": "device" }],
  ])("with %s, the device decides", (_, kept) => {
    expect(storedChoice(storage(kept))).toBe("device");
  });

  test("with storage blocked, the device decides", () => {
    expect(storedChoice(blocked)).toBe("device");
  });

  test("choosing a theme keeps it, and Match the device forgets it", () => {
    const kept = storage();

    storeChoice("dark", kept);
    expect(kept.kept).toEqual({ "valueit-theme": "dark" });
    storeChoice("light", kept);
    expect(kept.kept).toEqual({ "valueit-theme": "light" });
    storeChoice("device", kept);
    expect(kept.kept).toEqual({});
  });

  test("with storage blocked, a choice still goes through", () => {
    expect(() => storeChoice("dark", blocked)).not.toThrow();
    expect(() => storeChoice("device", blocked)).not.toThrow();
  });
});

describe("the script that runs before the first paint", () => {
  /** Runs the script as the browser would, against this storage. */
  function firstPaint(kept: Pick<Storage, "getItem">) {
    const root = { dataset: {} as DOMStringMap };
    new Function("localStorage", "document", firstPaintScript)(kept, {
      documentElement: root,
    });
    return root.dataset;
  }

  test.each(["light", "dark"])("names a kept %s on <html>", (theme) => {
    expect(firstPaint(storage({ "valueit-theme": theme }))).toEqual({
      theme,
    });
  });

  test.each([
    ["nothing kept", {}],
    ["a value that is not a theme", { "valueit-theme": "sepia" }],
  ])("with %s, names nothing, so the device decides", (_, kept) => {
    expect(firstPaint(storage(kept))).toEqual({});
  });

  test("with storage blocked, names nothing and throws nothing", () => {
    expect(firstPaint(blocked)).toEqual({});
  });

  test("is under 200 bytes", () => {
    expect(new TextEncoder().encode(firstPaintScript).length).toBeLessThan(200);
  });
});

describe("showing a choice on the page", () => {
  /** <html> and the two theme-color tags, as the root layout writes them. */
  function page(theme?: string) {
    return {
      root: { dataset: (theme ? { theme } : {}) as DOMStringMap },
      themeColors: [
        { media: "(prefers-color-scheme: light)", content: "#f5f7f9" },
        { media: "(prefers-color-scheme: dark)", content: "#0a0f1c" },
      ],
    };
  }

  test.each([
    ["light", "#f5f7f9"],
    ["dark", "#0a0f1c"],
  ] as const)(
    "a chosen %s is named on <html>, and the browser's frame takes its canvas",
    (theme, canvas) => {
      const shown = page();

      showChoice(theme, shown);

      expect(shown.root.dataset).toEqual({ theme });
      expect(shown.themeColors.map((tag) => tag.content)).toEqual([
        canvas,
        canvas,
      ]);
    },
  );

  test("Match the device names no theme, and each theme-color tag takes its own scheme's canvas again", () => {
    const shown = page("dark");
    showChoice("dark", shown);

    showChoice("device", shown);

    expect(shown.root.dataset).toEqual({});
    expect(shown.themeColors.map((tag) => tag.content)).toEqual([
      "#f5f7f9",
      "#0a0f1c",
    ]);
  });

  test("a tag that already holds the right canvas is left untouched, so a page that watches its tags hears nothing", () => {
    const writes: string[] = [];
    const tag = (media: string, content: string) => ({
      media,
      get content() {
        return content;
      },
      set content(value: string) {
        writes.push(`${media} ${value}`);
        content = value;
      },
    });
    const shown = {
      root: { dataset: { theme: "dark" } as DOMStringMap },
      themeColors: [
        tag("(prefers-color-scheme: light)", "#0a0f1c"),
        tag("(prefers-color-scheme: dark)", "#0a0f1c"),
      ],
    };

    showChoice("dark", shown);

    expect(writes).toEqual([]);
  });
});

describe("what the page shows", () => {
  const root = (theme?: string) => ({
    dataset: (theme ? { theme } : {}) as DOMStringMap,
  });

  test.each([
    ["light", "light"],
    ["dark", "dark"],
    [undefined, "device"],
    ["sepia", "device"],
  ] as const)("with data-theme %s the choice shown is %s", (theme, choice) => {
    expect(shownChoice(root(theme))).toBe(choice);
  });

  test.each([
    [undefined, "a light device", false, "dark"],
    [undefined, "a dark device", true, "light"],
    ["dark", "a light device", false, "light"],
    ["light", "a dark device", true, "dark"],
  ] as const)(
    "with data-theme %s on %s, the button offers %s",
    (theme, _, prefersDark, offered) => {
      expect(otherTheme(root(theme), prefersDark)).toBe(offered);
    },
  );
});
