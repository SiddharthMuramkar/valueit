import styles from "./Shell.module.css";

/** A turning arrow: the Chatbot's hand moved this. Decorative. */
export function HandIcon() {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 3v4.5A2.5 2.5 0 0 0 5.5 10H13M10 7l3 3-3 3" />
    </svg>
  );
}

/** − and + on the steppers. Decorative: the button carries the name. */
export function StepIcon({ up }: { up: boolean }) {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path d={up ? "M3 8h10M8 3v10" : "M3 8h10"} />
    </svg>
  );
}
