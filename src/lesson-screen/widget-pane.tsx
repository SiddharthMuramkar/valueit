"use client";

import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { MessageProcessor, type SurfaceModel } from "@a2ui/web_core";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  attemptHeader,
  type Exchange,
  type StudentDid,
  type TurnAsked,
} from "@/lesson-attempts/exchange";
import { SaveNote } from "@/notes/save-note";
import {
  type Amounts,
  type AmountsOnScreen,
  keptTo,
  type SavedWidget,
} from "@/widgets/amounts";
import {
  AskFromWidget,
  buildingBlockViews,
  WidgetFrameAction,
} from "@/widgets/building-block-views";
import { LinkedHighlighting } from "@/widgets/linked-highlighting";

/** What the conversation tells the Widget pane about each turn, and asks of it. */
type Turns = {
  started(did: TurnAsked): Promise<void>;
  /** The amounts the Student has left on the Widget on screen, to go with a turn. */
  amounts(): AmountsOnScreen;
  activeWidget(): string | undefined;
  takeWith(take: (did: TurnAsked) => void): void;
  /** The turn ended, with the exchange it saved, or came to nothing. */
  ended(
    exchange?: Pick<
      Exchange,
      "did" | "widget" | "otherWidgetsChanged" | "amountsSet"
    >,
  ): Promise<void>;
};

/** What the Widget pane knows of the turns, for a Test intuition. */
type PaneTurns = {
  /** What the Student did that the Chatbot is answering now. */
  answering?: TurnAsked;
  /** What the Student did in each turn that ended on this page, oldest first. */
  endedHere: StudentDid[];
  /** Takes a turn, as the conversation does. */
  ask(did: TurnAsked): void;
};

type Surface = SurfaceModel<ReactCatalogComponent>;
type Shown = {
  widget: SavedWidget;
  surface: Surface;
  builtForYou: boolean;
  title: string;
};

const TurnsContext = createContext<Turns>({
  async started() {},
  amounts: () => ({}),
  activeWidget: () => undefined,
  takeWith() {},
  async ended() {},
});
const PaneContext = createContext<{
  building: boolean;
  earlier: Shown[];
  tabs: Shown[];
  selected?: string;
  arriving?: string;
  select: (id: string) => void;
}>({ building: false, earlier: [], tabs: [], select: () => {} });

const PaneTurnsContext = createContext<PaneTurns>({
  endedHere: [],
  ask() {},
});

/** Lets the conversation tell the Widget pane when turns start and end. */
export const useTurns = () => useContext(TurnsContext);
export const usePaneTurns = () => useContext(PaneTurnsContext);

/**
 * Holds what the Widget pane shows while the Lesson screen is open: the
 * Widget, or the outline of one being built. It opens on the Widget saved on
 * screen, with the amounts the Student left on it, and saves the amounts again
 * whenever they move. Saving is not a turn: moving an amount never calls the
 * Chatbot.
 */
export function WidgetStage({
  saved,
  amountsAddress,
  attemptNumber,
  replayOnly = false,
  revisit = false,
  children,
}: {
  /** The Widget saved on screen, as the Lesson reopens. */
  saved: SavedWidget[];
  /** Where the amounts the Student leaves are saved. */
  amountsAddress: string;
  attemptNumber: number;
  replayOnly?: boolean;
  revisit?: boolean;
  children: ReactNode;
}) {
  const [tabs, setTabs] = useState<Shown[]>([]);
  const [selected, setSelected] = useState<string>();
  const [arriving, setArriving] = useState<string>();
  const [answering, setAnswering] = useState<TurnAsked>();
  const [endedHere, setEndedHere] = useState<StudentDid[]>([]);
  const turnInProgress = useRef(false);
  const saving = useRef(Promise.resolve());
  const flush = useRef<(() => void) | undefined>(undefined);
  const listener = useRef<((did: TurnAsked) => void) | undefined>(undefined);
  const current = useRef<Shown[]>([]);
  const active = useRef<string>(undefined);
  const earlierIds = useMemo(() => {
    const last = saved.findLast((w) => !w.builtForYou);
    return new Set(
      revisit
        ? saved
            .filter((w) => !w.builtForYou && w !== last)
            .map((w) => w.surfaceId)
        : [],
    );
  }, [revisit, saved]);
  const select = useCallback((id: string) => {
    active.current = id;
    setSelected(id);
    setArriving(undefined);
  }, []);
  const turns = useMemo<Turns>(
    () => ({
      takeWith(handler) {
        listener.current = handler;
      },
      activeWidget: () => active.current,
      async started(did) {
        setAnswering(did);

        // An older slider save must finish before the turn sets a new amount.
        flush.current?.();
        turnInProgress.current = true;
        await saving.current;
      },
      amounts: () =>
        Object.fromEntries(
          current.current
            .filter(
              ({ surface }) =>
                !earlierIds.has(surface.id) || surface.id === active.current,
            )
            .map(({ surface }) => [surface.id, amountsOn(surface)]),
        ),
      ended(exchange) {
        setAnswering(undefined);
        if (exchange) setEndedHere((before) => [...before, exchange.did]);

        turnInProgress.current = false;
        // Apply sets to the live controls first. The old surface may still
        // flush a pending save as React replaces it with the edited pieces.
        for (const { widget, amount, to } of exchange?.amountsSet ?? []) {
          current.current
            .find((tab) => tab.surface.id === widget)
            ?.surface.dataModel.set(`/${amount}`, to);
        }
        if (exchange?.widget) {
          let tabs = current.current;
          for (const widget of [
            exchange.widget,
            ...(exchange.otherWidgetsChanged ?? []),
          ]) {
            const next = drawn(widget);
            if (!next) continue;
            const prior = tabs.find(
              (tab) => tab.surface.id === widget.surfaceId,
            );
            if (prior) {
              // Moves made during the turn carry over to compatible new controls.
              for (const [amount, value] of Object.entries(
                keptTo(widget.messages, amountsOn(prior.surface)),
              )) {
                next.surface.dataModel.set(`/${amount}`, value);
              }
              tabs = tabs.map((tab) => (tab === prior ? next : tab));
            } else {
              tabs = [
                ...tabs.filter(
                  (tab) =>
                    next.builtForYou ||
                    tab.builtForYou ||
                    earlierIds.has(tab.surface.id),
                ),
                next,
              ];
              select(widget.surfaceId);
              setArriving(widget.surfaceId);
            }
          }
          current.current = tabs;
          setTabs(tabs);
        }
        flush.current?.();
        return saving.current;
      },
    }),
    [select, earlierIds],
  );

  useEffect(() => {
    const opened = saved.flatMap((widget) => drawn(widget) ?? []);
    current.current = opened;
    setTabs(opened);
    const last = opened.at(-1);
    if (last) select(last.surface.id);
  }, [saved, select]);
  const surface = tabs.find((tab) => tab.surface.id === selected)?.surface;

  useEffect(() => {
    if (!surface) return;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    let dirty = false;
    const saveNow = () => {
      clearTimeout(waiting);
      if (!dirty) return;
      dirty = false;
      const body = JSON.stringify({
        amounts: { [surface.id]: amountsOn(surface) },
      });
      // Write in order, including the last move before a turn. A slow save
      // must never overwrite a newer amount set by the Chatbot.
      saving.current = saving.current.then(async () => {
        try {
          await fetch(amountsAddress, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              [attemptHeader]: String(attemptNumber),
            },
            body,
            keepalive: true,
            signal: AbortSignal.timeout(10000),
          });
        } catch {
          // The amounts go with the next turn and save again on the next move.
        }
      });
    };
    const saveSoon = () => {
      dirty = true;
      clearTimeout(waiting);
      if (!turnInProgress.current) waiting = setTimeout(saveNow, 300);
    };
    flush.current = saveNow;
    const moved = surface.dataModel.subscribe("/", saveSoon);
    window.addEventListener("pagehide", saveNow);
    return () => {
      flush.current = undefined;
      moved.unsubscribe();
      window.removeEventListener("pagehide", saveNow);
      saveNow();
    };
  }, [surface, amountsAddress, attemptNumber]);

  return (
    <TurnsContext value={turns}>
      <PaneTurnsContext
        value={{ answering, endedHere, ask: (did) => listener.current?.(did) }}
      >
        <LinkedHighlighting>
          <PaneContext
            value={{
              building: !!answering,
              earlier: tabs.filter((t) => earlierIds.has(t.surface.id)),
              tabs: tabs.filter((t) => !earlierIds.has(t.surface.id)),
              selected,
              select,
              arriving,
            }}
          >
            <AskFromWidget
              value={
                answering || replayOnly
                  ? undefined
                  : (widget, label) =>
                      listener.current?.({ kind: "widget", widget, label })
              }
            >
              {children}
            </AskFromWidget>
          </PaneContext>
        </LinkedHighlighting>
      </PaneTurnsContext>
    </TurnsContext>
  );
}

/** The amounts standing on a Widget now. */
function amountsOn(surface: Surface): Amounts {
  const model: unknown = surface.dataModel.get("/");
  if (typeof model !== "object" || model === null) return {};
  return Object.fromEntries(
    Object.entries(model).filter(
      ([, value]) =>
        typeof value === "string" ||
        (typeof value === "number" && Number.isFinite(value)),
    ),
  );
}

/**
 * Runs a whole Widget through the A2UI renderer before any of it is shown,
 * then puts its amounts on it. One the renderer refuses is not shown, and the
 * earlier Widget stays.
 */
function drawn(widget: SavedWidget) {
  const { messages, amounts, builtForYou = false } = widget;
  const renderer = new MessageProcessor<ReactCatalogComponent>([
    buildingBlockViews,
  ]);
  try {
    renderer.processMessages(messages);
  } catch {
    return undefined;
  }
  const surface: Surface | undefined = renderer.model.surfacesMap
    .values()
    .next().value;
  for (const [amount, value] of Object.entries(amounts)) {
    surface?.dataModel.set(`/${amount}`, value);
  }
  return (
    surface && {
      widget,
      surface,
      builtForYou,
      title: String(
        surface.componentsModel.get(surface.rootId)?.properties.title ??
          surface.id,
      ),
    }
  );
}

/**
 * The Widget pane. A new Widget arrives whole, with its arrival movement.
 * While one is being built in an empty pane, the pane shows its outline and the
 * Chatbot's thinking mark. A Widget on screen stays in use meanwhile.
 */
export function WidgetPane({
  attemptId,
  idea,
}: {
  attemptId: string;
  idea: number;
}) {
  const { building, earlier, tabs, selected, select, arriving } =
    useContext(PaneContext);
  const revisiting = earlier.find((tab) => tab.surface.id === selected);
  const shown = revisiting ?? tabs.find((tab) => tab.surface.id === selected);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected)
      list.current
        ?.querySelector('[aria-selected="true"]')
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected]);
  if (shown) {
    const tabbed = !revisiting && (tabs.length > 1 || shown.builtForYou);
    return (
      <>
        {earlier.length > 0 && (
          <label className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-1 text-sm">
            Widget to revisit
            <select
              className="rounded border border-border bg-card px-2 py-1"
              value={revisiting?.surface.id ?? ""}
              onChange={(event) => {
                const id = event.target.value || tabs.at(-1)?.surface.id;
                if (id) select(id);
              }}
            >
              <option value="">Current Widget</option>
              {earlier.map((tab, i) => (
                <option key={tab.surface.id} value={tab.surface.id}>
                  Earlier Widget {i + 1}
                </option>
              ))}
            </select>
          </label>
        )}
        {tabbed && (
          <div
            ref={list}
            role="tablist"
            aria-label="Widgets"
            className="flex shrink-0 overflow-x-auto border-b border-border"
          >
            {tabs.map((tab, i) => (
              <button
                type="button"
                role="tab"
                key={tab.surface.id}
                id={`widget-tab-${i}`}
                aria-selected={tab === shown}
                tabIndex={tab === shown ? 0 : -1}
                onClick={() => select(tab.surface.id)}
                onKeyDown={(event) => {
                  const next = {
                    ArrowRight: (i + 1) % tabs.length,
                    ArrowLeft: (i + tabs.length - 1) % tabs.length,
                    Home: 0,
                    End: tabs.length - 1,
                  }[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  select(tabs[next].surface.id);
                  list.current?.querySelectorAll("button")[next]?.focus();
                }}
                className="relative shrink-0 px-3 py-2 text-sm aria-selected:after:absolute aria-selected:after:inset-x-1 aria-selected:after:bottom-0 aria-selected:after:border-b-2"
              >
                {tab.title}
                {tab.builtForYou && (
                  <span className="ml-2 rounded border px-1 text-xs">
                    Built for you
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
        {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: only the tabpanel has an accessible name */}
        <div
          key={shown.surface.id}
          role={tabbed ? "tabpanel" : "presentation"}
          aria-labelledby={
            tabbed ? `widget-tab-${tabs.indexOf(shown)}` : undefined
          }
          className={`lamp-room relative flex min-h-0 flex-1 flex-col ${arriving === selected ? "widget-arrives" : ""}`}
        >
          {building && (
            <div
              role="status"
              aria-label="Waiting for Widget changes"
              className="pointer-events-none absolute inset-1 z-10 rounded-lg border border-dashed border-muted-foreground"
            >
              <span
                aria-hidden="true"
                className="thinking-mark absolute right-2 top-2"
              >
                <span />
                <span />
                <span />
              </span>
            </div>
          )}
          <WidgetFrameAction.Provider
            value={
              <SaveNote
                attemptId={attemptId}
                source={{
                  kind: "Widget",
                  idea,
                  snapshot: () => ({
                    ...shown.widget,
                    amounts: amountsOn(shown.surface),
                  }),
                }}
              />
            }
          >
            <A2uiSurface surface={shown.surface} />
          </WidgetFrameAction.Provider>
        </div>
      </>
    );
  }
  if (!building) return null;
  return (
    <div
      role="status"
      className="m-8 flex flex-1 flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed border-border text-muted-foreground"
    >
      <span aria-hidden="true" className="thinking-mark">
        <span />
        <span />
        <span />
      </span>
      The Chatbot is building the Widget…
    </div>
  );
}

/** Playing a Note changes only its local copy. */
export function ReplayedWidget({ widget }: { widget: SavedWidget }) {
  const [surface, setSurface] = useState<Surface>();
  useEffect(() => {
    setSurface(drawn(widget)?.surface);
  }, [widget]);
  return surface && <A2uiSurface surface={surface} />;
}
