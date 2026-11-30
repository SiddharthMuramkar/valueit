import { palette } from "@/site/seo/palette";

/**
 * The visitor's choice of theme: Paper ("light"), Slate ("dark"), or Match
 * the device ("device"), which is no choice at all. The page follows the
 * device's scheme with CSS alone (src/styles/theme.css); a chosen theme is
 * kept in localStorage and named on <html> as data-theme.
 */

/** Where the choice is kept. */
export const themeKey = "valueit-theme";

export type Theme = "light" | "dark";
export type ThemeChoice = Theme | "device";

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/** The browser's storage, or none where reaching it throws. */
function browserStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * The kept choice. Anything kept that is not a theme counts as no choice, and
 * so does storage that cannot be read: the device decides.
 */
export function storedChoice(
  storage: Pick<Storage, "getItem"> | undefined = browserStorage(),
): ThemeChoice {
  try {
    const kept = storage?.getItem(themeKey);
    return isTheme(kept) ? kept : "device";
  } catch {
    return "device";
  }
}

/**
 * The root layout runs this first in <head>, as the page is read: a kept
 * theme is named on <html> before anything is drawn, so a reload never shows
 * the other theme first. The public pages are built once, so no server can
 * read the choice. It holds no words and no colour.
 */
export const firstPaintScript = `try{var t=localStorage.getItem(${JSON.stringify(themeKey)});if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

/**
 * Keeps a chosen theme, or forgets the choice for Match the device. Where
 * storage is blocked the choice holds for this page only.
 */
export function storeChoice(
  choice: ThemeChoice,
  storage: Storage | undefined = browserStorage(),
): void {
  try {
    if (choice === "device") {
      storage?.removeItem(themeKey);
    } else {
      storage?.setItem(themeKey, choice);
    }
  } catch {
    // Blocked: nothing is kept, and the page still changes.
  }
}

/** <html>, and the theme-color tags the root layout's viewport writes. */
export type ThemedPage = {
  root: { dataset: DOMStringMap };
  themeColors: Iterable<{ media: string; content: string }>;
};

/**
 * Shows a choice: names the theme on <html>, or names none for Match the
 * device, and gives the browser's frame the same canvas. Each theme-color tag
 * holds one scheme's canvas for its media query; a chosen theme gives both
 * tags its own, and Match the device gives each its own scheme's again. A
 * tag that already holds the right canvas is not written, so a page that
 * watches its tags (ThemeSync) is not woken by its own change.
 */
export function showChoice(choice: ThemeChoice, page: ThemedPage): void {
  if (choice === "device") {
    delete page.root.dataset.theme;
  } else if (page.root.dataset.theme !== choice) {
    page.root.dataset.theme = choice;
  }
  for (const tag of page.themeColors) {
    const theme =
      choice === "device"
        ? tag.media.includes("dark")
          ? "dark"
          : "light"
        : choice;
    const canvas = palette[theme].canvas;
    if (tag.content !== canvas) tag.content = canvas;
  }
}

/** The choice the page shows now: the theme named on <html>, or the device. */
export function shownChoice(root: { dataset: DOMStringMap }): ThemeChoice {
  const named = root.dataset.theme;
  return isTheme(named) ? named : "device";
}

/**
 * The theme the header's button switches to: the one the page is not
 * showing. With no theme named, the page shows the device's scheme.
 */
export function otherTheme(
  root: { dataset: DOMStringMap },
  prefersDark: boolean,
): Theme {
  const choice = shownChoice(root);
  const shown = choice === "device" ? (prefersDark ? "dark" : "light") : choice;
  return shown === "dark" ? "light" : "dark";
}
