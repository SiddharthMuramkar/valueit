import styles from "./StudentAct.module.css";

/**
 * What the Student did, said the way the product logs it ("You picked
 * 6,000"): a solid tag at the right of the conversation, not a bubble.
 */
export function StudentAct({ children }: { children: string }) {
  return <p className={styles.act}>{children}</p>;
}
