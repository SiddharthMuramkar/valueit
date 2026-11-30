"use client";

import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useLayoutEffect,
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

/**
 * The tab strip above the Widget pane, with the panels it switches. Every
 * panel stays mounted, so each Widget keeps its amounts while it is behind.
 * Selection follows focus; one Tab stop for the whole strip. The selected
 * tab is always in full view, however it was chosen. A tab that arrives
 * after the strip first showed, such as a Widget built for the Student,
 * flashes its name once.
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
  const [atFirst] = useState(() => new Set(tabs.map((tab) => tab.id)));
  const id = useId();
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const strip = useRef<HTMLDivElement>(null);

  // Scroll the strip, never the page, so the selected tab shows whole,
  // clear of the fade at either edge.
  useLayoutEffect(() => {
    const row = strip.current;
    const tab = selected ? refs.current.get(selected) : undefined;
    if (!row || !tab) return;
    const fade =
      Number.parseFloat(getComputedStyle(row).scrollPaddingInlineStart) || 0;
    const room = row.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    if (box.left < room.left + fade) {
      row.scrollLeft -= room.left + fade - box.left;
    } else if (box.right > room.right - fade) {
      row.scrollLeft += box.right - room.right + fade;
    }
  }, [selected]);

  function select(tabId: string) {
    setOwn(tabId);
    onSelect?.(tabId);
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
      <div
        ref={strip}
        className={styles.strip}
        role="tablist"
        aria-label={label}
      >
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
              data-arrived={atFirst.has(tab.id) ? undefined : ""}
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
