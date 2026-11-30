import type { Topic } from "@/site/content/course";
import { Heading } from "@/site/ui/Heading";
import styles from "./TopicName.module.css";

/**
 * A Topic's name, the h2 of its section. Its id is the Topic's key
 * (accounting-101 and on): the Course scale links to it, and its section is
 * labelled by it.
 */
export function TopicName({ topic }: { topic: Topic }) {
  return (
    <Heading level={2} size="title" id={topic.key} className={styles.name}>
      {topic.name}
    </Heading>
  );
}
