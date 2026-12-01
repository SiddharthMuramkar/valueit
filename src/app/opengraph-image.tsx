import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { shareImage } from "@/site/content/share";
import { shared } from "@/site/content/shared";
import { Mark } from "@/site/seo/og/mark";
import { SharePicture } from "@/site/seo/og/SharePicture";
import { palette } from "@/site/seo/palette";

export const alt = shareImage.alt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The share image is drawn on Slate. */
const slate = palette.dark;

/**
 * The share image, on Slate: the mark and the wordmark above the tagline,
 * and day one in blocks. The renderer takes static font files only, so each
 * text is set in the static weight nearest its weight on the site: the
 * tagline in the serif at 600 (headings are 560), the wordmark at 700 (680),
 * totals and block names at 600 (640), stack names at 500 (520).
 */
export default async function OpengraphImage() {
  // The fonts come from the installed packages, never fetched. They are read
  // here, as the image is drawn, and never at the top of this file: every
  // page imports it for its alt text and size, and a page's server function
  // does not carry these files. Each path is written out whole so the build
  // can follow it, and next.config.ts packs them beside this route as well.
  const [interMedium, interSemibold, interBold, serifSemibold] =
    await Promise.all([
      readFile(
        join(
          process.cwd(),
          "node_modules/@fontsource/inter/files/inter-latin-500-normal.woff",
        ),
      ),
      readFile(
        join(
          process.cwd(),
          "node_modules/@fontsource/inter/files/inter-latin-600-normal.woff",
        ),
      ),
      readFile(
        join(
          process.cwd(),
          "node_modules/@fontsource/inter/files/inter-latin-700-normal.woff",
        ),
      ),
      readFile(
        join(
          process.cwd(),
          "node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff",
        ),
      ),
    ]);
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        padding: "72px 80px 72px 80px",
        justifyContent: "space-between",
        alignItems: "flex-end",
        backgroundColor: slate.canvas,
        fontFamily: "Inter",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          justifyContent: "space-between",
          maxWidth: 500,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 44,
            fontWeight: 700,
            color: slate.ink,
            letterSpacing: -0.9,
          }}
        >
          <div style={{ display: "flex", marginRight: 24 }}>
            <Mark size={48} />
          </div>
          {shared.product}
        </div>
        <div
          style={{
            fontFamily: "Source Serif 4",
            fontSize: 64,
            lineHeight: 1.05,
            fontWeight: 600,
            color: slate.ink,
            letterSpacing: -1.5,
          }}
        >
          {shared.tagline}
        </div>
      </div>
      <SharePicture height={340} />
    </div>,
    {
      ...size,
      fonts: [
        { name: "Inter", data: interMedium, weight: 500, style: "normal" },
        { name: "Inter", data: interSemibold, weight: 600, style: "normal" },
        { name: "Inter", data: interBold, weight: 700, style: "normal" },
        {
          name: "Source Serif 4",
          data: serifSemibold,
          weight: 600,
          style: "normal",
        },
      ],
    },
  );
}
