import type { ReactNode } from "react";
import { Container } from "@/site/ui/Container";
import { IndexBar } from "./IndexBar";
import styles from "./Samples.module.css";

/**
 * The seven samples, under the index bar that keeps the visitor's place
 * among them. The bar sits in this wrapper, outside every row, so it can
 * stay in view from the first sample to the last.
 */
export function Samples({ children }: { children: ReactNode }) {
  return (
    <div className={styles.samples}>
      <IndexBar />
      <Container>{children}</Container>
    </div>
  );
}
