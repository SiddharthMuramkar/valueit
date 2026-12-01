import { redirect } from "next/navigation";
import { whoIsThis } from "@/access/access";
import { firstPage } from "@/access/sign-in-contract";
import { SignOut } from "@/components/sign-out";
import { accessSteps } from "@/site/content/access";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { SiteFrame } from "@/site/ui/SiteFrame";
import { Split } from "@/site/ui/Split";
import { Steps } from "@/site/ui/Steps";
import styles from "./page.module.css";

const wording = {
  awaiting: {
    heading: "The owner has not let you in yet",
    detail:
      "There is nothing more for you to do. ValueIt opens for you once the owner approves you.",
  },
  removed: {
    heading: "The owner has removed your access",
    detail: "ValueIt is closed to you unless the owner lets you back in.",
  },
};

/**
 * The one page a person awaiting approval, or removed, may see, in the site's
 * frame with Sign out (docs/design-spec.md §9.9). On the left the heading,
 * who is signed in and Sign out; on the split line the three steps with the
 * owner's approval current, or for a removed person a dashed-edged note in
 * their place, saying what removal means.
 */
export default async function WaitingPage() {
  const person = await whoIsThis();
  if (!person) redirect("/sign-in");
  if (person.access === "approved") redirect(firstPage);
  const { heading, detail } = wording[person.access];
  const removed = person.access === "removed";

  return (
    <SiteFrame signOut={<SignOut />}>
      <Section space="tight" labelledBy="waiting-title">
        <Split
          second={
            removed ? (
              <Prose className={styles.removed}>
                <p>{detail}</p>
              </Prose>
            ) : (
              <Steps
                steps={accessSteps}
                current={accessSteps[1].key}
                ruleAbove
                labelledBy="waiting-title"
              />
            )
          }
        >
          <Heading level={1} size="headline" id="waiting-title">
            {heading}
          </Heading>
          <Prose size="lead" quiet className={styles.lead}>
            <p>You are signed in as {person.email}.</p>
            {removed ? null : <p>{detail}</p>}
          </Prose>
          <div className={styles.signOut}>
            <SignOut />
          </div>
        </Split>
      </Section>
    </SiteFrame>
  );
}
