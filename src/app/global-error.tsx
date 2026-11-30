"use client";

import { errorPage } from "@/site/content/error-page";
import ErrorPage from "./error";
import "./globals.css";

type Props = {
  error: unknown;
  retry: () => void;
};

/** Where the theme switch keeps the visitor's choice. */
const themeKey = "valueit-theme";

/**
 * The theme the visitor chose, or none, and then the device's scheme
 * decides. Next draws this screen only in the browser: when the root layout
 * fails on the server, the server sends an empty error document and the
 * browser draws into it without hydrating. So the choice can be read while
 * drawing, and the new <html> carries it from its first paint.
 */
function chosenTheme(): "light" | "dark" | undefined {
  try {
    const choice = localStorage.getItem(themeKey);
    return choice === "light" || choice === "dark" ? choice : undefined;
  } catch {
    // No storage where this runs, or the browser blocks it.
    return undefined;
  }
}

/**
 * The root layout itself failed. This replaces it, document and all, so it
 * brings its own <html>, the site's styles and the visitor's theme, around
 * the same screen a failed page shows.
 */
export default function GlobalError({ error, retry }: Props) {
  return (
    <html lang="en" data-theme={chosenTheme()}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{errorPage.h1}</title>
      </head>
      <body className="bg-background font-sans text-foreground">
        <ErrorPage error={error} retry={retry} />
      </body>
    </html>
  );
}
