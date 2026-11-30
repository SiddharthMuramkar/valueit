import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Heading.module.css";

export type HeadingSize = "hero" | "headline" | "total" | "title" | "lead";

export type Weight =
  | "text"
  | "ui"
  | "strong"
  | "focus"
  | "prose"
  | "display"
  | "heading";

/**
 * A heading is said, so it is set in the serif: an h1 at the hero or headline
 * size at 560, a title at 580, a lead-size heading at the lead's 400. A total
 * is measured, so it stays in Inter, at 640.
 */
const usualWeight: Record<HeadingSize, Weight> = {
  hero: "display",
  headline: "display",
  total: "strong",
  title: "heading",
  lead: "prose",
};

const weightClass: Record<Weight, string | undefined> = {
  text: styles.text,
  ui: styles.ui,
  strong: styles.strong,
  focus: styles.focus,
  prose: styles.weightProse,
  display: styles.weightDisplay,
  heading: styles.weightHeading,
};

type Props = {
  /** The outline level, chosen for the page's structure. */
  level: 1 | 2 | 3 | 4;
  /** The look, chosen from the type steps, separately from the level. */
  size: HeadingSize;
  weight?: Weight;
  id?: string;
  className?: string;
  children: ReactNode;
};

export function Heading({
  level,
  size,
  weight = usualWeight[size],
  id,
  className,
  children,
}: Props) {
  const Tag = `h${level}` as const;
  return (
    <Tag
      id={id}
      className={cn(
        styles.heading,
        styles[size],
        weightClass[weight],
        className,
      )}
    >
      {children}
    </Tag>
  );
}
