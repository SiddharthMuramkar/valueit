import { AboutBody } from "@/site/sections/about/AboutBody";
import { AboutOpening } from "@/site/sections/about/AboutOpening";
import { pageMetadata } from "@/site/seo/metadata";

export const metadata = pageMetadata("about");

/** The colophon counts files in docs/ once, at build, from the repo. */
export const dynamic = "force-static";

export default function AboutPage() {
  return (
    <>
      <AboutOpening />
      <AboutBody />
    </>
  );
}
