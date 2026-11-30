import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { route, siteUrl } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { palette } from "@/site/seo/palette";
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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}
