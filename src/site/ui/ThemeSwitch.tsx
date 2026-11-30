"use client";

import { type ReactNode, useLayoutEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import { chrome } from "@/site/content/chrome";
import icons from "./icons.module.css";
import styles from "./ThemeSwitch.module.css";
import {
  otherTheme,
  showChoice,
  shownChoice,
  storeChoice,
  storedChoice,
  type ThemeChoice,
} from "./theme-choice";

/** Sent on window each time the page shows another choice. */
const changed = "valueit-theme-change";

function thisPage() {
  return {
    root: document.documentElement,
    themeColors: document.querySelectorAll<HTMLMetaElement>(
      'meta[name="theme-color"]',
    ),
  };
}

function tell() {
  window.dispatchEvent(new Event(changed));
}

function listen(onChange: () => void) {
  window.addEventListener(changed, onChange);
  return () => window.removeEventListener(changed, onChange);
}

/** A choice just made, while its fade has not yet changed the page. */
let pendingChoice: ThemeChoice | null = null;

/**
 * Reads the choice the groups check: one just made, or else the one this
 * page shows, off its <html>.
 */
const readChoice = () => pendingChoice ?? shownChoice(document.documentElement);

/** The server cannot know the choice: it draws Match the device. */
const serverChoice = (): ThemeChoice => "device";

/** Switches still running, so that the last one to end unmarks <html>. */
let running = 0;

/**
 * Makes a choice: keeps it, shows it and tells every theme group. Where the
 * browser has view transitions and motion is allowed, the old theme fades
 * into the new in 180ms (src/styles/theme.css); otherwise it changes at once.
 */
function choose(choice: ThemeChoice) {
  const change = () => {
    storeChoice(choice);
    showChoice(choice, thisPage());
    if (pendingChoice === choice) pendingChoice = null;
    tell();
  };
  if (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    typeof document.startViewTransition !== "function"
  ) {
    change();
    return;
  }
  // The page changes only once the fade has its picture of the old one, a
  // frame or more later. The radio pressed is checked from the press on: its
  // fill follows <html>, so the fade still starts from the page as it was.
  pendingChoice = choice;
  flushSync(tell);
  const root = document.documentElement;
  running += 1;
  root.dataset.themeSwitching = "";
  const ended = () => {
    running -= 1;
    if (running === 0) delete root.dataset.themeSwitching;
  };
  document.startViewTransition(change).finished.then(ended, ended);
}

/** Line icons on the 24 grid, drawn as the site's other icons are. */
function ThemeIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={cn(icons.icon, styles.icon)}
    >
      {children}
    </svg>
  );
}

function SunIcon() {
  return (
    <ThemeIcon>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 3v2.75M12 18.25V21M3 12h2.75M18.25 12H21M5.64 5.64l1.94 1.94M16.42 16.42l1.94 1.94M5.64 18.36l1.94-1.94M16.42 7.58l1.94-1.94" />
    </ThemeIcon>
  );
}

function MoonIcon() {
  return (
    <ThemeIcon>
      <path d="M20.43 13.1A8.5 8.5 0 1 1 10.9 3.57a7 7 0 0 0 9.53 9.53Z" />
    </ThemeIcon>
  );
}

function DeviceIcon() {
  return (
    <ThemeIcon>
      <rect x="3.5" y="4.5" width="17" height="11.5" rx="1.5" />
      <path d="M8.5 20h7M12 16v4" />
    </ThemeIcon>
  );
}

/**
 * The header's button: a moon on Paper and a sun on Slate, each named for
 * the theme it changes to. Both are in the page, and CSS shows the one that
 * suits the theme on show, so the server's HTML is right for every visitor
 * and nothing changes when the page wakes.
 */
export function ThemeButton({ className }: { className?: string }) {
  const flip = () =>
    choose(
      otherTheme(
        document.documentElement,
        window.matchMedia("(prefers-color-scheme: dark)").matches,
      ),
    );
  return (
    <button
      type="button"
      className={cn(styles.button, className)}
      onClick={flip}
    >
      <span className={styles.toDark}>
        <MoonIcon />
        <span className="sr-only">{chrome.theme.toDark}</span>
      </span>
      <span className={styles.toLight}>
        <SunIcon />
        <span className="sr-only">{chrome.theme.toLight}</span>
      </span>
    </button>
  );
}

const options: readonly {
  choice: ThemeChoice;
  label: string;
  icon: ReactNode;
}[] = [
  { choice: "light", label: chrome.theme.light, icon: <SunIcon /> },
  { choice: "dark", label: chrome.theme.dark, icon: <MoonIcon /> },
  { choice: "device", label: chrome.theme.device, icon: <DeviceIcon /> },
];

/**
 * Light, Dark and Match the device, as radio buttons drawn as one switch;
 * the choice in force is filled ink. The fill is read off <html> by CSS, as
 * the theme is, so the server's HTML draws every visitor's choice from the
 * first paint. The radios' checked state comes once the page runs: the
 * server checks Match the device. `name` keeps the footer's group and the
 * menu's apart.
 */
export function ThemeGroup({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const shown = useSyncExternalStore(listen, readChoice, serverChoice);
  return (
    <fieldset className={cn(styles.group, className)}>
      <legend className={styles.legend}>{chrome.theme.groupLabel}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label
            key={option.choice}
            className={styles.option}
            data-choice={option.choice}
          >
            <input
              type="radio"
              name={name}
              value={option.choice}
              checked={shown === option.choice}
              onChange={() => choose(option.choice)}
            />
            {option.icon}
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Draws nothing. Once the page runs it shows the kept choice again, which
 * also gives both theme-color tags its canvas (the first-paint script leaves
 * them be), and in development puts back what React's second mount clears
 * from <html>. Next writes the theme-color tags afresh on every page it moves
 * to, with the device's canvases, so it then puts the choice back on them.
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    showChoice(storedChoice(), thisPage());
    tell();
    const tags = new MutationObserver(() =>
      showChoice(shownChoice(document.documentElement), thisPage()),
    );
    tags.observe(document.head, {
      childList: true,
      subtree: true,
      attributeFilter: ["content"],
    });
    return () => tags.disconnect();
  }, []);
  return null;
}
