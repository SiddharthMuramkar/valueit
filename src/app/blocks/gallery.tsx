import { notFound } from "next/navigation";

// The gallery of Building blocks is for the browser tests: only the stand-in
// build has it, in `gallery.standin.tsx`. In any other build there is no such
// page.

export function BlockGallery(): never {
  notFound();
}
