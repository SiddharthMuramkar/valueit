import styles from "./icons.module.css";

/** Every icon the Lesson parts draw. Each path sits on a 24 grid. */
const paths = {
  tick: ["M4.5 12.5 9.5 17.5 19.5 6.5"],
  cross: ["M6.5 6.5 17.5 17.5", "M17.5 6.5 6.5 17.5"],
  pause: ["M9 6v12", "M15 6v12"],
  play: ["M8 5.5v13L18.5 12Z"],
  outside: ["M7 17 17 7", "M9 7h8v8"],
  go: ["M4.5 12h15", "M13.5 6l6 6-6 6"],
  note: ["M6 3.5h8l4 4v13H6Z", "M14 3.5v4h4", "M9 12.5h6", "M9 16h6"],
} as const;

export type IconName = keyof typeof paths;

/** A decorative line icon: screen readers skip it, the words beside it speak. */
export function Icon({
  name,
  className,
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className ? `${styles.icon} ${className}` : styles.icon}
    >
      {paths[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
