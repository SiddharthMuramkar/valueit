import { Widget } from "@/site/kit/Widget";
import { Section } from "@/site/ui/Section";

/**
 * The Course to scale, as on Home: a band of its own under the opening, so it
 * stands a section's space clear of the words, and runs gutter to gutter.
 */
export function CourseToScale() {
  return (
    <Section>
      <Widget
        id="course-scale"
        headingLevel={2}
        showTitle={false}
        arrival="in-view"
      />
    </Section>
  );
}
