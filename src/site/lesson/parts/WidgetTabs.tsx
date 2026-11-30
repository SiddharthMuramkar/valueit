"use client";

import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";
import styles from "./WidgetTabs.module.css";
import { lessonWords } from "./words";

export interface WidgetTab {
  id: string;
  label: string;
  /** A Widget the Chatbot built for this Student: tagged "Built for you". */
  builtForYou?: boolean;
  panel: ReactNode;
}

/** Arrow keys move along the strip and wrap; Home and End jump to its ends. */
const moves: Record<string, (at: number, count: number) => number> = {
  ArrowRight: (at, count) => (at + 1) % count,
  ArrowLeft: (at, count) => (at - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

/** Scroll only the strip, never the page, where the browser allows it. */
const intoStrip = {
  block: "nearest",
  inline: "nearest",
  container: "nearest",
} as ScrollIntoViewOptions;

/**
 * The tab strip above the Widget pane, with the panels it switches. Every
 * panel stays mounted, so each Widget keeps its amounts while it is behind.
 * Selection follows focus; one Tab stop for the whole strip.
 */
export function WidgetTabs({
  tabs,
  label = lessonWords.widgets,
  defaultSelected,
  selected: chosen,
  onSelect,
}: {
  tabs: readonly WidgetTab[];
  /** The strip's name for screen readers. */
  label?: string;
  defaultSelected?: string;
  /** Set this to drive the strip from outside, with onSelect. */
  selected?: string;
  onSelect?: (id: string) => void;
}) {
  const [own, setOwn] = useState(defaultSelected ?? tabs[0]?.id);
  const selected = chosen ?? own;
  const id = useId();
  const refs = useRef(new Map<string, HTMLButtonElement>());

  function select(tabId: string) {
    setOwn(tabId);
    onSelect?.(tabId);
    refs.current.get(tabId)?.scrollIntoView(intoStrip);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, at: number) {
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    const next = tabs[move(at, tabs.length)];
    select(next.id);
    refs.current.get(next.id)?.focus();
  }

  return (
    <div className={styles.widgetTabs}>
      <div className={styles.strip} role="tablist" aria-label={label}>
        {tabs.map((tab, at) => {
          const on = tab.id === selected;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                if (node) refs.current.set(tab.id, node);
                else refs.current.delete(tab.id);
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${tab.id}`}
              className={styles.tab}
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => select(tab.id)}
              onKeyDown={(event) => onKeyDown(event, at)}
            >
              <span className={styles.name}>{tab.label}</span>
              {tab.builtForYou ? (
                <span className={styles.tag}>{lessonWords.builtForYou}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          className={styles.panel}
          aria-labelledby={`${id}-tab-${tab.id}`}
          hidden={tab.id !== selected}
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
