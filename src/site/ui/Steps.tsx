import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Steps.module.css";

export type Step = {
  key: string;
  /** The step itself, in ink. */
  text: ReactNode;
  /** A line under it, in quiet ink. */
  detail?: ReactNode;
};

type Props = {
  steps: readonly Step[];
  /** A hairline above the first step too. */
  ruleAbove?: boolean;
  labelledBy?: string;
  className?: string;
};

/** Numbered steps with hairlines between; each numeral at the total size. */
export function Steps({
  steps,
  ruleAbove = false,
  labelledBy,
  className,
}: Props) {
  return (
    <ol
      aria-labelledby={labelledBy}
      className={cn(styles.steps, ruleAbove && styles.ruleAbove, className)}
    >
      {steps.map((step, index) => (
        <li key={step.key} className={styles.step}>
          <span className={styles.numeral}>{index + 1}</span>
          <div className={styles.words}>
            <p className={styles.text}>{step.text}</p>
            {step.detail !== undefined && (
              <p className={styles.detail}>{step.detail}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
