import { Access } from "@/site/sections/home/Access";
import { CourseScale } from "@/site/sections/home/CourseScale";
import { Hero } from "@/site/sections/home/Hero";
import { Problem } from "@/site/sections/home/Problem";
import { Teacher } from "@/site/sections/home/Teacher";
import { Wait } from "@/site/sections/home/Wait";
import { WrongPick } from "@/site/sections/home/WrongPick";
import { pageMetadata } from "@/site/seo/metadata";

export const metadata = pageMetadata("home");

/**
 * Home: a short argument in seven sections, each claim proved beside it by
 * a Widget that starts on the split line.
 */
export default function Home() {
  return (
    <>
      <Hero />
      <Problem />
      <Teacher />
      <WrongPick />
      <Wait />
      <CourseScale />
      <Access />
    </>
  );
}
