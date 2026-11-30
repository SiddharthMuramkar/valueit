"use client";

import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { MessageProcessor, type SurfaceModel } from "@a2ui/web_core";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  Exchange,
  StudentDid,
  TurnAsked,
} from "@/lesson-attempts/exchange";
import { SaveNote } from "@/notes/save-note";
import type { Amounts, AmountsOnScreen, SavedWidget } from "@/widgets/amounts";
import { buildingBlockViews } from "@/widgets/building-block-views";

/** What the conversation tells the Widget pane about each turn, and asks of it. */
type Turns = {
  started(did: TurnAsked): void;
  /** The amounts the Student has left on the Widget on screen, to go with a turn. */
  amounts(): AmountsOnScreen;
  /** The turn ended, with the exchange it saved, or came to nothing. */
  ended(exchange?: Pick<Exchange, "did" | "widget" | "amountsSet">): void;
  /**
   * How the conversation takes a turn, handed to the Widget pane so that a
   * Test intuition pick there is a turn like any other.
   */
  takeWith(take: (did: TurnAsked) => void): void;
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
type Shown = { surface: Surface; widget: SavedWidget; arrival: number };

const TurnsContext = createContext<Turns>({
  started() {},
  amounts: () => ({}),
  ended() {},
  takeWith() {},
});
const PaneContext = createContext<{ building: boolean; shown?: Shown }>({
  building: false,
});
const PaneTurnsContext = createContext<PaneTurns>({
  endedHere: [],
  ask() {},
});

/** Lets the conversation tell the Widget pane when turns start and end. */
export const useTurns = () => useContext(TurnsContext);

/** Lets the Widget pane follow the turns, and take one for a pick. */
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
  children,
}: {
  /** The Widget saved on screen, as the Lesson reopens. */
  saved?: SavedWidget;
  /** Where the amounts the Student leaves are saved. */
  amountsAddress: string;
  children: ReactNode;
}) {
  const [building, setBuilding] = useState(false);
  const [shown, setShown] = useState<Shown>();
  const [answering, setAnswering] = useState<TurnAsked>();
  const [endedHere, setEndedHere] = useState<StudentDid[]>([]);
  // The Widget on screen, for the turns to read and change between renders.
  const onScreen = useRef<Surface>(undefined);
  const takeTurn = useRef<(did: TurnAsked) => void>(undefined);
  // Drops the amounts still waiting to be saved: a turn takes them instead.
  const dropUnsaved = useRef<() => void>(undefined);

  const turns = useMemo<Turns>(() => {
    const show = (surface: Surface, widget: SavedWidget) => {
      onScreen.current = surface;
      setShown((before) => ({
        surface,
        widget,
        arrival: (before?.arrival ?? 0) + 1,
      }));
    };
    return {
      started: (did) => {
        // The amounts go with the turn, which saves them before the Chatbot
        // can set any. Saved later, they would undo what it set.
        dropUnsaved.current?.();
        // Opening an idea is the turn that builds the idea's Widget.
        setBuilding(did.kind === "opened");
        setAnswering(did);
      },
      amounts: () => {
        const surface = onScreen.current;
        return surface ? { [surface.id]: amountsOn(surface) } : {};
      },
      ended: (exchange) => {
        setBuilding(false);
        setAnswering(undefined);
        if (exchange) setEndedHere((before) => [...before, exchange.did]);
        const surface = exchange?.widget && drawn(exchange.widget);
        if (surface && exchange?.widget) show(surface, exchange.widget);
        // The blocks move by themselves to the amounts the Chatbot set.
        for (const { widget, amount, to } of exchange?.amountsSet ?? []) {
          if (onScreen.current?.id === widget) {
            onScreen.current.dataModel.set(`/${amount}`, to);
          }
        }
      },
      takeWith: (take) => {
        takeTurn.current = take;
      },
    };
  }, []);
  const paneTurns = useMemo<PaneTurns>(
    () => ({ answering, endedHere, ask: (did) => takeTurn.current?.(did) }),
    [answering, endedHere],
  );

  // Replayed in the browser, with no call to the Chatbot.
  useEffect(() => {
    const surface = saved && drawn(saved);
    if (!surface || !saved) return;
    onScreen.current = surface;
    setShown({ surface, widget: saved, arrival: 0 });
  }, [saved]);

  useEffect(() => {
    const surface = shown?.surface;
    if (!surface) return;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      waiting = undefined;
      void fetch(amountsAddress, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amounts: { [surface.id]: amountsOn(surface) } }),
        keepalive: true,
      }).catch(() => {
        // Not saved: the amounts go with the next turn, and save again on the next move.
      });
    };
    const saveSoon = () => {
      clearTimeout(waiting);
      waiting = setTimeout(save, 300);
    };
    const saveNow = () => {
      if (waiting) {
        clearTimeout(waiting);
        save();
      }
    };
    dropUnsaved.current = () => {
      clearTimeout(waiting);
      waiting = undefined;
    };
    const moved = surface.dataModel.subscribe("/", saveSoon);
    window.addEventListener("pagehide", saveNow);
    return () => {
      moved.unsubscribe();
      window.removeEventListener("pagehide", saveNow);
      saveNow();
    };
  }, [shown, amountsAddress]);

  return (
    <TurnsContext value={turns}>
      <PaneContext value={{ building, shown }}>
        <PaneTurnsContext value={paneTurns}>{children}</PaneTurnsContext>
      </PaneContext>
    </TurnsContext>
  );
}

/** The amounts standing on a Widget now. */
function amountsOn(surface: Surface): Amounts {
  const model: unknown = surface.dataModel.get("/");
  if (typeof model !== "object" || model === null) return {};
  return Object.fromEntries(
    Object.entries(model).filter(
      ([, value]) => typeof value === "number" && Number.isFinite(value),
    ),
  );
}

/**
 * Runs a whole Widget through the A2UI renderer before any of it is shown,
 * then puts its amounts on it. One the renderer refuses is not shown, and the
 * earlier Widget stays.
 */
function drawn({ messages, amounts }: SavedWidget) {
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
  return surface;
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
  const { building, shown } = useContext(PaneContext);
  if (shown) {
    return (
      <div
        key={shown.arrival}
        className="widget-arrives flex min-h-0 flex-1 flex-col"
      >
        <div className="px-8 pt-3">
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
        </div>
        <A2uiSurface surface={shown.surface} />
      </div>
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
    setSurface(drawn(widget));
  }, [widget]);
  return surface && <A2uiSurface surface={surface} />;
}
