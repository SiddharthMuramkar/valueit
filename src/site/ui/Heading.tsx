import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Heading.module.css";

export type HeadingSize =
  | "hero"
  | "headline"
  | "display"
  | "total"
  | "title"
  | "lead";

export type Weight = "text" | "ui" | "strong" | "focus" | "hero";

/**
 * The Home h1 is 760; every other step from the title up is 740 (an h2 is
 * the title step at 740); a lead-size heading is 640.
 */
const usualWeight: Record<HeadingSize, Weight> = {
  hero: "hero",
  headline: "focus",
  display: "focus",
  total: "focus",
  title: "focus",
  lead: "strong",
};

const weightClass: Record<Weight, string | undefined> = {
  text: styles.text,
  ui: styles.ui,
  strong: styles.strong,
  focus: styles.focus,
  hero: styles.weightHero,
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
