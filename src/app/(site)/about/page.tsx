import { AboutBody } from "@/site/sections/about/AboutBody";
import { AboutOpening } from "@/site/sections/about/AboutOpening";
import { pageMetadata } from "@/site/seo/metadata";

export const metadata = pageMetadata("about");

export default function AboutPage() {
  return (
    <>
      <AboutOpening />
      <AboutBody />
    </>
  );
}
