"use client";

import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { MessageProcessor, type SurfaceModel } from "@a2ui/web_core";
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";
import type { StudentDid } from "@/lesson-attempts/exchange";
import { buildingBlockViews } from "@/widgets/building-block-views";
import type { WidgetMessages } from "@/widgets/building-blocks";
import { LinkedHighlighting } from "@/widgets/linked-highlighting";

/** What the conversation tells the Widget pane about each turn. */
type Turns = {
  started(did: StudentDid): void;
  ended(widget?: WidgetMessages): void;
};

type Shown = { surface: SurfaceModel<ReactCatalogComponent>; arrival: number };

const TurnsContext = createContext<Turns>({ started() {}, ended() {} });
const PaneContext = createContext<{ building: boolean; shown?: Shown }>({
  building: false,
});

/** Lets the conversation tell the Widget pane when turns start and end. */
export const useTurns = () => useContext(TurnsContext);

/**
 * Holds what the Widget pane shows while the Lesson screen is open: the
 * Widget, or the outline of one being built. The conversation and the Widget
 * share what is lit, for linked highlighting.
 */
export function WidgetStage({ children }: { children: ReactNode }) {
  const [building, setBuilding] = useState(false);
  const [shown, setShown] = useState<Shown>();
  const turns = useMemo<Turns>(
    () => ({
      // Opening an idea is the turn that builds the idea's Widget.
      started: (did) => setBuilding(did.kind === "opened"),
      ended: (widget) => {
        setBuilding(false);
        const surface = widget && drawn(widget);
        if (surface) {
          setShown((before) => ({
            surface,
            arrival: (before?.arrival ?? 0) + 1,
          }));
        }
      },
    }),
    [],
  );
  return (
    <TurnsContext value={turns}>
      <PaneContext value={{ building, shown }}>
        <LinkedHighlighting>{children}</LinkedHighlighting>
      </PaneContext>
    </TurnsContext>
  );
}

/**
 * Runs a whole Widget through the A2UI renderer before any of it is shown.
 * One the renderer refuses is not shown, and the earlier Widget stays.
 */
function drawn(widget: WidgetMessages) {
  const renderer = new MessageProcessor<ReactCatalogComponent>([
    buildingBlockViews,
  ]);
  try {
    renderer.processMessages(widget);
  } catch {
    return undefined;
  }
  return renderer.model.surfacesMap.values().next().value;
}

/**
 * The Widget pane. A new Widget arrives whole, with its arrival movement.
 * While one is being built in an empty pane, the pane shows its outline and the
 * Chatbot's thinking mark. A Widget on screen stays in use meanwhile.
 */
export function WidgetPane() {
  const { building, shown } = useContext(PaneContext);
  if (shown) {
    return (
      <div
        key={shown.arrival}
        className="widget-arrives lamp-room flex min-h-0 flex-1 flex-col"
      >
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
