import { home } from "@/site/content/home";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { RuledRows } from "@/site/ui/RuledRows";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./Wait.module.css";
import { WaitLive } from "./WaitLive";

/**
 * §5. Honest times in a ruled table on the left; on the split line, the
 * balance sheet lying flat with Maya's own money movable, and the thinking
 * line. "Show the wait" runs to 0:30 while the Widget keeps working.
 */
export function Wait() {
  return (
    <Section id="the-wait" labelledBy="wait-title">
      <Split second={<WaitLive />}>
        <div className={styles.text}>
          <Heading level={2} size="title" id="wait-title">
            {home.wait.h2}
          </Heading>
          <RuledRows
            labelledBy="wait-title"
            ruleAbove
            ruleBelow
            rows={home.wait.rows.map((row) => ({
              key: row.label,
              label: row.label,
              value: row.time,
            }))}
          />
          <Prose>
            <p>{home.wait.para}</p>
          </Prose>
        </div>
      </Split>
    </Section>
  );
}
