import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./icons.module.css";

export type IconProps = {
  /** Name the icon only when it carries meaning no nearby text gives. */
  title?: string;
  className?: string;
};

/** Line icons on a 24 grid, drawn in the text colour with one stroke weight. */
function LineIcon({
  title,
  className,
  children,
}: IconProps & { children: ReactNode }) {
  if (title === undefined) {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
        className={cn(styles.icon, className)}
      >
        {children}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" role="img" className={cn(styles.icon, className)}>
      <title>{title}</title>
      {children}
    </svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4.5 12h15M13.5 6l6 6-6 6" />
    </LineIcon>
  );
}

/** For a link that leads to another site. */
export function ArrowUpRightIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M7 17 17 7M8.5 7H17v8.5" />
    </LineIcon>
  );
}

export function TickIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </LineIcon>
  );
}

export function CrossIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
    </LineIcon>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5 12h14" />
    </LineIcon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 5v14M5 12h14" />
    </LineIcon>
  );
}

export function EqualsIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5 9h14M5 15h14" />
    </LineIcon>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M9 5.5v13M15 5.5v13" />
    </LineIcon>
  );
}

/** The phone menu's control while the menu is shut. */
export function MenuIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4.5 8.5h15M4.5 15.5h15" />
    </LineIcon>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M8 5.5v13l10.5-6.5Z" />
    </LineIcon>
  );
}
