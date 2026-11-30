import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Tag.module.css";

type Props = {
  children: ReactNode;
  /** An icon drawn before the words, such as <TickIcon />. */
  icon?: ReactNode;
  className?: string;
};

/** A small label beside a thing: "Sample", "Provisional", "Not open yet". */
export function Tag({ children, icon, className }: Props) {
  return (
    <span className={cn(styles.tag, className)}>
      {icon}
      {children}
    </span>
  );
}
