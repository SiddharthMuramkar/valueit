import type { Metadata } from "next";
import { BlockGallery } from "./gallery";

export const metadata: Metadata = {
  title: "Building blocks",
  robots: { index: false, follow: false },
};

/**
 * Each Building block in a folder of its own, drawn from its sample, so a
 * browser test can try one without a Lesson or a database. Only the stand-in
 * build draws them, from `gallery.standin.tsx`; any other build has no such
 * page.
 */
export default function BlocksPage() {
  return <BlockGallery />;
}
