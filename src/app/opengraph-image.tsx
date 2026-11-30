import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { shareImage } from "@/site/content/share";
import { shared } from "@/site/content/shared";
import { SharePicture } from "@/site/seo/og/SharePicture";
import { palette } from "@/site/seo/palette";

export const alt = shareImage.alt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Read once at build: Inter from the installed package, never fetched.
const fontFile = (weight: number) =>
  readFile(
    join(
      process.cwd(),
      `node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff`,
    ),
  );
const [medium, bold] = await Promise.all([fontFile(500), fontFile(700)]);

/** The share image: the wordmark, the tagline and day one in blocks. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        padding: "72px 80px 72px 80px",
        justifyContent: "space-between",
        alignItems: "flex-end",
        backgroundColor: palette.dark.canvas,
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
            fontSize: 44,
            fontWeight: 700,
            color: palette.dark.ink,
            letterSpacing: -1.2,
          }}
        >
          {shared.product}
        </div>
        <div
          style={{
            fontSize: 64,
            lineHeight: 1.05,
            fontWeight: 700,
            color: palette.dark.ink,
            letterSpacing: -2.3,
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
        { name: "Inter", data: medium, weight: 500, style: "normal" },
        { name: "Inter", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
