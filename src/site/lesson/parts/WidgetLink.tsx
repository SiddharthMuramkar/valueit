"use client";

import type { ReactNode } from "react";
import styles from "./WidgetLink.module.css";

/**
 * A link in the conversation to a Widget beside it ("The Widget: Who gets
 * paid first"): pressing it brings that Widget's tab forward. It changes the
 * screen and goes nowhere, so it is a button, drawn as a quiet link.
 */
export function WidgetLink({
  children,
  onShow,
}: {
  children: ReactNode;
  onShow: () => void;
}) {
  return (
    <button type="button" className={styles.link} onClick={onShow}>
      {children}
    </button>
  );
}
