import { cn } from "@/lib/utils";
import { home } from "@/site/content/home";
import { Heading } from "@/site/ui/Heading";
import { CrossIcon } from "@/site/ui/icons";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import { Tag } from "@/site/ui/Tag";
import { laterStageDescribedBy } from "./LaterStage";
import styles from "./WrongPick.module.css";
import { WrongPickLive } from "./WrongPickLive";

export const wrongId = "wrong-pick";

/**
 * §4. Two paragraphs on the left, kept in view beside the stage, with "Not
 * this one" drawn inline as a wrong pick shows it: a dashed tag with its
 * cross. On the split line, the sale split lying down, held until a pick,
 * then the site's own Test intuition. A wrong pick is marked, and the
 * Chatbot's hand draws the split; nothing counts.
 */
export function WrongPick() {
  const p2 = home.wrong.para2;
  return (
    <Section
      id={wrongId}
      labelledBy="wrong-title"
      describedBy={laterStageDescribedBy}
    >
      <Split sticky="text" second={<WrongPickLive />}>
        <div className={styles.text}>
          <Heading level={2} size="title" id="wrong-title">
            {home.wrong.h2}
          </Heading>
          <Prose>
            <p>{home.wrong.para1}</p>
            <p>
              {p2.before}{" "}
              <Tag
                dashed
                icon={<CrossIcon />}
                className={cn("font-sans", styles.chip)}
              >
                {p2.chip}
              </Tag>
              {p2.after}
            </p>
          </Prose>
        </div>
      </Split>
    </Section>
  );
}
