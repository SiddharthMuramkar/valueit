import type { Series } from "../types";
import styles from "./Miniature.module.css";

/**
 * A block in miniature, 0.62em: face, lit top and shaded side in a series'
 * colours. It leads a coloured word in the site's prose, so the word reads
 * as its block. Decorative: the word carries the meaning.
 */
export function Miniature({
  series,
  className,
}: {
  series: Series;
  className?: string;
}) {
  return (
    <span
      className={className ? `${styles.mini} ${className}` : styles.mini}
      data-series={series}
      aria-hidden="true"
    />
  );
}
