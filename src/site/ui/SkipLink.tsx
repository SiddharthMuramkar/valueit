import { chrome } from "@/site/content/chrome";
import styles from "./SkipLink.module.css";

/** The first stop for the keyboard: straight past the header to the page. */
export function SkipLink({ target = "main" }: { target?: string }) {
  return (
    <a href={`#${target}`} className={styles.skip}>
      {chrome.skipLink}
    </a>
  );
}
