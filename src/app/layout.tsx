import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { route, siteUrl } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { palette } from "@/site/seo/palette";
import { ThemeSync } from "@/site/ui/ThemeSwitch";
import { firstPaintScript } from "@/site/ui/theme-choice";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: shared.product, template: `%s · ${shared.product}` },
  description: route("home").description,
  applicationName: shared.product,
};

// Both themes are on offer: the page follows the device's scheme (see
// src/styles/theme.css), and the browser's frame takes that theme's canvas.
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: palette.light.canvas },
    { media: "(prefers-color-scheme: dark)", color: palette.dark.canvas },
  ],
};

// A visitor's chosen theme is named on <html> by the script first in <head>,
// before anything is drawn; the server's HTML never names one, so <html>
// differs from it once the script has run.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: the theme has to be named before the first paint, and the script is a constant with no words and no colour
          dangerouslySetInnerHTML={{ __html: firstPaintScript }}
        />
      </head>
      <body className="bg-background font-sans text-foreground">
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
