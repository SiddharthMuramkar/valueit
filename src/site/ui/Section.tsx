import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Container } from "./Container";
import styles from "./Section.module.css";

type Props = {
  children: ReactNode;
  /** The id of the heading that names this section. */
  labelledBy?: string;
  /** The ids of sentences printed elsewhere on the page that describe it. */
  describedBy?: string;
  id?: string;
  /**
   * Room above and below: "normal" puts --section-space between two
   * sections; "tight" is a page's opening, 1.5rem under the header.
   */
  space?: "normal" | "tight";
  /** A hairline above, where this section would otherwise run into the last. */
  divided?: boolean;
  width?: "page" | "text";
  className?: string;
};

/** One band of a page, inside the shared container. */
export function Section({
  children,
  labelledBy,
  describedBy,
  id,
  space = "normal",
  divided = false,
  width,
  className,
}: Props) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={cn(
        styles.section,
        styles[space],
        divided && styles.divided,
        className,
      )}
    >
      <Container width={width}>{children}</Container>
    </section>
  );
}
