import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Container } from "./Container";
import styles from "./Section.module.css";

type Props = {
  children: ReactNode;
  /** The id of the heading that names this section. */
  labelledBy?: string;
  id?: string;
  /** Room above and below: "normal" between sections, "tight" for a page's opening. */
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
