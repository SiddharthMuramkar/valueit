import { Intro } from "@/site/sections/widgets/Intro";
import { LinkedSample } from "@/site/sections/widgets/LinkedSample";
import { Sample } from "@/site/sections/widgets/Sample";
import { Samples } from "@/site/sections/widgets/Samples";
import { pageMetadata } from "@/site/seo/metadata";
import { Section } from "@/site/ui/Section";

export const metadata = pageMetadata("widgets");

/**
 * One playable, labelled sample for each Building block, fewest moving parts
 * first, under an index that keeps the visitor's place. Interest and the two
 * ways of paying stay off this page.
 */
export default function WidgetsPage() {
  return (
    <>
      <Section space="tight">
        <Intro />
      </Section>
      <Samples>
        <Sample which="costOrEstimate" />
        <Sample which="balanceSheet" />
        <Sample which="saleSplit" />
        <Sample which="twoMachines" />
        <Sample which="yearStepDown" />
        <Sample which="cashBridge" />
        <LinkedSample />
      </Samples>
    </>
  );
}
