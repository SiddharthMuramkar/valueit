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

export type Weight = "text" | "ui" | "strong" | "focus";

/** The big steps carry the focus weight; the smaller ones are strong. */
const usualWeight: Record<HeadingSize, Weight> = {
  hero: "focus",
  headline: "focus",
  display: "focus",
  total: "focus",
  title: "strong",
  lead: "strong",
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
      className={cn(styles.heading, styles[size], styles[weight], className)}
    >
      {children}
    </Tag>
  );
}
