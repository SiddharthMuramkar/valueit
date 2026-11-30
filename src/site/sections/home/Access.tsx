import { accessSteps } from "@/site/content/access";
import { home } from "@/site/content/home";
import { shared } from "@/site/content/shared";
import { accessButton } from "@/site/content/status";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import { Steps } from "@/site/ui/Steps";
import styles from "./Access.module.css";

/**
 * §7. How to get in: two sentences on the left; on the split line the three
 * steps, then "Ask for access" as this view's one primary button, with the
 * laptop note small beside it.
 */
export function Access() {
  return (
    <Section id="access" labelledBy="access-title">
      <Split
        second={
          <div className={styles.second}>
            <Steps labelledBy="access-title" ruleAbove steps={accessSteps} />
            <div className={styles.go}>
              <ButtonLink href={accessButton.href} variant="primary">
                {accessButton.label}
              </ButtonLink>
              <p className={styles.device}>{shared.needsLaptop}</p>
            </div>
          </div>
        }
      >
        <div className={styles.text}>
          <Heading level={2} size="title" id="access-title">
            {home.access.h2}
          </Heading>
          <Prose>
            <p>{home.access.sentences}</p>
          </Prose>
        </div>
      </Split>
    </Section>
  );
}
