import { Accounting101 } from "@/site/sections/course/Accounting101";
import { CourseFollows } from "@/site/sections/course/CourseFollows";
import { CourseOpening } from "@/site/sections/course/CourseOpening";
import { CourseToScale } from "@/site/sections/course/CourseToScale";
import { ProvisionalTopics } from "@/site/sections/course/ProvisionalTopics";
import { pageMetadata } from "@/site/seo/metadata";

export const metadata = pageMetadata("course");

export default function CoursePage() {
  return (
    <>
      <CourseOpening />
      <CourseToScale />
      <Accounting101 />
      <ProvisionalTopics />
      <CourseFollows />
    </>
  );
}
