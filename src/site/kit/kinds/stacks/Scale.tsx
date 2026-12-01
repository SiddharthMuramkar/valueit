import { vars } from "../../parts/vars";
import styles from "./Scale.module.css";
import { rulesOf, ticksOf } from "./ticks";

// The scale a Student reads amounts off (§7.3), for every kind that stands
// stacks on a floor: a few rules at round amounts behind the blocks, one
// floor, and the amount at each rule printed. Every place is a fraction of
// the frame, from --floor (set by the kind) and --at on each part. The kind
// places these parts in its own layout and says when each is shown: the
// standing scale over its wells, the lying figures under its last bar, a
// bar's own rules inside each well.

/** The part of the scale a picture draws. */
type Frame = { max: number; min: number };

/**
 * The scale standing up: one floor and the rules across every stack and
 * the gaps between them, behind the blocks. With `figures`, each rule's
 * amount and the floor's 0 hang in the gutter before the first stack, the
 * room the Widget keeps as `--scale-gutter` (`data-gutter` asks for it).
 */
export function StandingScale({
  frame,
  rules = true,
  figures = true,
  className,
}: {
  frame: Frame;
  /** Draw the rules; without them the floor alone, for slabs that count themselves. */
  rules?: boolean;
  figures?: boolean;
  className?: string;
}) {
  const span = frame.max - frame.min;
  return (
    <div
      className={
        className ? `${styles.standing} ${className}` : styles.standing
      }
      data-scale="standing"
      data-gutter={(rules && figures) || undefined}
    >
      {rules
        ? rulesOf(frame).map((value) => (
            <span
              key={value}
              className={styles.rule}
              style={vars({ "--at": value / span })}
            />
          ))
        : null}
      <span className={styles.floor} />
      {rules && figures
        ? ticksOf(frame).map((tick) => (
            <span
              key={tick.value}
              className={styles.figure}
              style={vars({ "--at": tick.value / span })}
            >
              {tick.label}
            </span>
          ))
        : null}
    </div>
  );
}

/**
 * The scale lying down, printed under the last bar: the first, the middle
 * and the last amounts, and the 0. Those at an end of the frame keep inside it.
 */
export function LyingScale({
  frame,
  className,
}: {
  frame: Frame;
  className?: string;
}) {
  const span = frame.max - frame.min;
  return (
    <div
      className={className ? `${styles.lying} ${className}` : styles.lying}
      data-scale="lying"
    >
      {ticksOf(frame)
        .filter((tick) => tick.under)
        .map((tick) => (
          <span
            key={tick.value}
            className={styles.figure}
            data-end={
              tick.value === frame.min
                ? "start"
                : tick.value === frame.max
                  ? "end"
                  : undefined
            }
            style={vars({ "--at": tick.value / span })}
          >
            {tick.label}
          </span>
        ))}
    </div>
  );
}

/** A bar's own rules, lying down: across the bar, behind its blocks. */
export function BarRules({
  frame,
  className,
}: {
  frame: Frame;
  className?: string;
}) {
  const span = frame.max - frame.min;
  return (
    <span
      className={className ? `${styles.bar} ${className}` : styles.bar}
      data-scale="bar"
    >
      {rulesOf(frame).map((value) => (
        <span
          key={value}
          className={styles.across}
          style={vars({ "--at": value / span })}
        />
      ))}
    </span>
  );
}
