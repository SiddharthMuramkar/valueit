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

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: palette.canvas,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}
