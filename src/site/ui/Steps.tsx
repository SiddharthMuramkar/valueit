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
  /**
   * The key of the step a person is on, as on the sign-in and waiting pages:
   * its numeral is filled ink, and it is the current step to assistive
   * technology.
   */
  current?: string;
  labelledBy?: string;
  className?: string;
};

/** Numbered steps with hairlines between; each numeral small and quiet. */
export function Steps({
  steps,
  ruleAbove = false,
  current,
  labelledBy,
  className,
}: Props) {
  return (
    <ol
      aria-labelledby={labelledBy}
      className={cn(styles.steps, ruleAbove && styles.ruleAbove, className)}
    >
      {steps.map((step, index) => (
        <li
          key={step.key}
          aria-current={step.key === current ? "step" : undefined}
          className={styles.step}
        >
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
