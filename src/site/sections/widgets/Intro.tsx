import { widgetsPage } from "@/site/content/widgets";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { RuledRows } from "@/site/ui/RuledRows";
import { Split } from "@/site/ui/Split";
import { sampleNoteId } from "@/site/ui/Tag";
import styles from "./Intro.module.css";
import { sampleOrder } from "./samples";

/**
 * The page's opening: the h1, the lead and the line that says once what
 * every Sample tag on the page means; on the split line, the seven samples
 * as ruled rows, each row one link to its sample.
 */
export function Intro() {
  return (
    <Split
      second={
        <nav aria-labelledby="widgets-index" className={styles.index}>
          <p id="widgets-index" className={styles.label}>
            {widgetsPage.anchorsName}
          </p>
          <RuledRows
            as="ol"
            size="body"
            className={styles.anchors}
            rows={sampleOrder.map(({ key, anchor }, index) => ({
              key,
              number: <span aria-hidden="true">{index + 1}</span>,
              label: (
                <a href={`#${anchor}`} className={styles.anchor}>
                  {widgetsPage[key].name}
                </a>
              ),
            }))}
          />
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
        {/* The page's one Sample sentence: the opening says it, so every
            stage carries the tag alone and its sample points here (§6.6). */}
        <p id={sampleNoteId} className={styles.runsHere}>
          {widgetsPage.runsHere}
        </p>
      </div>
    </Split>
  );
}
