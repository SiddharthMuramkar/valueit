import { widgetsPage } from "@/site/content/widgets";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Split } from "@/site/ui/Split";
import styles from "./Intro.module.css";
import { sampleOrder } from "./samples";

/** The page's opening: h1 and lead, and from the split line a link to each sample. */
export function Intro() {
  return (
    <Split
      second={
        <nav aria-labelledby="widgets-index" className={styles.index}>
          <p id="widgets-index" className={styles.label}>
            {widgetsPage.anchorsName}
          </p>
          <ol className={styles.anchors}>
            {sampleOrder.map(({ key, anchor }, index) => (
              <li key={key} className={styles.item}>
                <span className={`${styles.number} amount`} aria-hidden="true">
                  {index + 1}
                </span>
                <a href={`#${anchor}`} className={styles.anchor}>
                  {widgetsPage[key].name}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      }
    >
      <div className={styles.text}>
        <Heading level={1} size="headline">
          {widgetsPage.h1}
        </Heading>
        <Prose size="lead" quiet>
          <p>{widgetsPage.lead}</p>
        </Prose>
        <p className={styles.runsHere}>{widgetsPage.runsHere}</p>
      </div>
    </Split>
  );
}
