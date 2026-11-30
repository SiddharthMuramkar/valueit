import { access, accessSteps } from "@/site/content/access";
import { shared } from "@/site/content/shared";
import { accessButton } from "@/site/content/status";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import { Steps } from "@/site/ui/Steps";
import { AccessQuestions } from "./AccessQuestions";
import styles from "./AccessSteps.module.css";

/**
 * The h1 and one sentence; on the split line the three steps, the button
 * (outlined: the header already carries the filled one) and the questions.
 * On two columns the h1 and lead stay in view beside the questions.
 */
export function AccessSteps() {
  return (
    <Section space="tight" labelledBy="access-title">
      <Split
        align="stretch"
        second={
          <div className={styles.steps}>
            <Steps steps={accessSteps} ruleAbove labelledBy="access-title" />
            <ButtonLink href={accessButton.href} variant="outline">
              {accessButton.label}
            </ButtonLink>
            <AccessQuestions />
          </div>
        }
      >
        <div className={styles.first}>
          <Heading level={1} size="headline" id="access-title">
            {access.h1}
          </Heading>
          <Prose size="lead" quiet className={styles.lead}>
            <p>{access.lead}</p>
            <p className={styles.device}>{shared.needsLaptop}</p>
          </Prose>
        </div>
      </Split>
    </Section>
  );
}
