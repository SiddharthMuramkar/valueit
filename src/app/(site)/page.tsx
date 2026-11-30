import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { pageMetadata } from "@/site/seo/metadata";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";

export const metadata = pageMetadata("home");

export default function Home() {
  return (
    <Section space="tight">
      <Heading level={1} size="hero">
        {shared.tagline}
      </Heading>
      <Prose size="lead" quiet className="mt-6">
        <p>{route("home").description}</p>
      </Prose>
    </Section>
  );
}
