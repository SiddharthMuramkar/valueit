import type { ReactNode } from "react";
import { TextLink } from "@/site/ui/TextLink";
import a11y from "./a11y.module.css";
import styles from "./Speech.module.css";
import { lessonWords } from "./words";

export type Speaker = "chatbot" | "student";

/** A real page outside ValueIt that an answer about today drew on. */
export interface OutsideLink {
  href: string;
  label: string;
}

/**
 * One turn of the conversation, a document and not a chat app. The Chatbot's
 * words are reading text in the serif under a quiet name; the Student's sit
 * in a sunken block on the right. Screen readers always hear who is speaking,
 * even when the name is not shown. An answer about today ends with its
 * sources, each a link out of the site.
 */
export function Speech({
  who,
  children,
  links,
  showWho = true,
}: {
  who: Speaker;
  children: ReactNode;
  /** Only for a turn that answers a question about today. */
  links?: readonly OutsideLink[];
  /** Hide the Chatbot's visible name, as when it speaks twice in a row. */
  showWho?: boolean;
}) {
  const name = who === "chatbot" ? lessonWords.chatbot : lessonWords.student;
  const nameShown = who === "chatbot" && showWho;
  return (
    <div className={styles.speech} data-who={who}>
      <p className={nameShown ? styles.who : a11y.srOnly}>
        {name}
        {nameShown ? null : ":"}
      </p>
      <div className={styles.words}>
        {typeof children === "string" ? <p>{children}</p> : children}
      </div>
      {links && links.length > 0 ? (
        <div className={styles.sources}>
          <p className={styles.sourcesLabel}>{lessonWords.fromTheWeb}</p>
          <ul className={styles.links}>
            {links.map((link) => (
              <li key={link.href}>
                <TextLink href={link.href} className={styles.link}>
                  {link.label}
                </TextLink>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
