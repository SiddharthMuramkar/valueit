import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Container.module.css";

type Props = {
  children: ReactNode;
  /** "page" is the site's full width; "text" keeps to a reading column. */
  width?: "page" | "text";
  className?: string;
};

/** The shared left edge: the header, every section and the footer sit in one. */
export function Container({ children, width = "page", className }: Props) {
  return (
    <div className={cn(styles.container, styles[width], className)}>
      {children}
    </div>
  );
}
