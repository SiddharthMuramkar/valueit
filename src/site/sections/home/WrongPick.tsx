import { home } from "@/site/content/home";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./WrongPick.module.css";
import { WrongPickLive } from "./WrongPickLive";

export const wrongId = "wrong-pick";

/**
 * §4. Two paragraphs on the left; on the split line, the sale split lying
 * down with the site's own Test intuition. A wrong pick is marked, and the
 * Chatbot's hand draws the split; nothing counts.
 */
export function WrongPick() {
  const p2 = home.wrong.para2;
  return (
    <Section id={wrongId} labelledBy="wrong-title">
      <Split second={<WrongPickLive />}>
        <div className={styles.text}>
          <Heading level={2} size="title" id="wrong-title">
            {home.wrong.h2}
          </Heading>
          <Prose>
            <p>{home.wrong.para1}</p>
            <p>
              {p2.before}{" "}
              <span className={styles.chip}>
                <CrossIcon />
                {p2.chip}
              </span>
              {p2.after}
            </p>
          </Prose>
        </div>
      </Split>
    </Section>
  );
}

function CrossIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={styles.icon}
    >
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
    </svg>
  );
}
