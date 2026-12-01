import { CourseFollows } from "@/site/sections/course/CourseFollows";
import { CourseOpening } from "@/site/sections/course/CourseOpening";
import { ProvisionalTopics } from "@/site/sections/course/ProvisionalTopics";
import { TopicsWithLessons } from "@/site/sections/course/TopicLessons";
import { pageMetadata } from "@/site/seo/metadata";

export const metadata = pageMetadata("course");

export default function CoursePage() {
  return (
    <>
      <CourseOpening />
      <TopicsWithLessons />
      <ProvisionalTopics />
      <CourseFollows />
    </>
  );
}
