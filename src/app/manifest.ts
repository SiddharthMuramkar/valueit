import type { MetadataRoute } from "next";
import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { palette } from "@/site/seo/palette";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: shared.product,
    short_name: shared.product,
    description: route("home").description,
    lang: "en-GB",
    start_url: "/",
    display: "browser",
    // A manifest holds one colour of each, so it takes Slate's canvas.
    background_color: palette.dark.canvas,
    theme_color: palette.dark.canvas,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
