import { route } from "@/site/content/routes";
import { pageMetadata } from "@/site/seo/metadata";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";

export const metadata = pageMetadata("access");

export default function AccessPage() {
  const { title, description } = route("access");
  return (
    <Section space="tight">
      <Heading level={1} size="headline">
        {title}
      </Heading>
      <Prose size="lead" quiet className="mt-6">
        <p>{description}</p>
      </Prose>
    </Section>
  );
}
