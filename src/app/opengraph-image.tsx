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

// Inter lives in the repo so Vercel ships it with every page that carries the
// share image, such as /sign-in. Plain paths let the build see both files.
const [medium, bold] = await Promise.all([
  readFile(
    join(process.cwd(), "src/site/seo/og/fonts/inter-latin-500-normal.woff"),
  ),
  readFile(
    join(process.cwd(), "src/site/seo/og/fonts/inter-latin-700-normal.woff"),
  ),
]);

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
        backgroundColor: palette.canvas,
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
            color: palette.ink,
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
            color: palette.ink,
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
