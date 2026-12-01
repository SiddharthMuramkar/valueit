import { ImageResponse } from "next/og";
import { Mark } from "@/site/seo/og/mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The mark for a phone's home screen, on Slate and square: the phone rounds it. */
export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%" }}>
      <Mark size={180} square />
    </div>,
    size,
  );
}
