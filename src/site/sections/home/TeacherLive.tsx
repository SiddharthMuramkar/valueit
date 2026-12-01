"use client";

import { useRef, useState } from "react";
import { home } from "@/site/content/home";
import { shared } from "@/site/content/shared";
import { LinkedScope } from "@/site/kit/linked/LinkedScope";
import { Term } from "@/site/kit/linked/Term";
import type { WidgetHandle } from "@/site/kit/types";
import { Widget } from "@/site/kit/Widget";
import { Speech } from "@/site/lesson/parts";
import { buttonClasses } from "@/site/ui/ButtonLink";
import { Frame } from "@/site/ui/Frame";
import { SampleLabel } from "./SampleLabel";
import { teacherBadge } from "./sentences";
import styles from "./Teacher.module.css";

const restPrice = 11_000;
const chatbotPrice = 3_000;

/**
 * The frame's moving parts. "Play the Chatbot's move" springs the sale price
 * from wherever the visitor left it to 3,000, says so in a badge, and shows
 * the recorded second paragraph in room kept for it; "Set it back" returns
 * the visitor's own price. A drag of the visitor's own ends the replay.
 */
export function TeacherLive() {
  const widget = useRef<WidgetHandle>(null);
  const [price, setPrice] = useState(restPrice);
  /** The visitor's price before the Chatbot's move, while the move stands. */
  const [from, setFrom] = useState<number | null>(null);
  /** The next change is the page's own, not the visitor's. */
  const pageMove = useRef(false);

  function moveTo(value: number) {
    if (value === price) return;
    pageMove.current = true;
    widget.current?.set("price", value, "student");
  }

  function play() {
    setFrom(price);
    moveTo(chatbotPrice);
  }

  function setBack() {
    if (from === null) return;
    setFrom(null);
    moveTo(from);
  }

  const played = from !== null;
  const r = home.teacher.recorded;
  const a = home.teacher.recordedAfter;
  return (
    <LinkedScope>
      <Frame
        className={styles.frame}
        stageFirst
        stripStart={<SampleLabel text={shared.recordingLabel} wide first />}
        stripEnd={<SampleLabel text={shared.sampleLabel} first={false} />}
        stage={
          <div className={styles.stagePane}>
            <Widget
              ref={widget}
              id="sale-split"
              controls={["price"]}
              start={{ price: restPrice, loan: 5_000 }}
              headingLevel={3}
              onChange={(values) => {
                setPrice(values.price);
                if (!pageMove.current) setFrom(null);
                pageMove.current = false;
              }}
            />
            <p
              className={styles.badge}
              data-shown={played || undefined}
              aria-hidden={!played}
            >
              <TurnIcon />
              {teacherBadge(from ?? price)}
            </p>
          </div>
        }
      >
        <div className={styles.words}>
          <Speech who="chatbot">
            <p>
              {r.opening} <Term k="equity">{r.maya}</Term> {r.mayaRest}{" "}
              <Term k="owes">{r.bank}</Term> {r.bankRest}
            </p>
          </Speech>
          <p className={styles.ruleNote}>{home.teacher.ruleNote}</p>
          <div>
            <button
              type="button"
              className={buttonClasses("secondary")}
              onClick={played ? setBack : play}
            >
              {played ? home.teacher.buttonBack : home.teacher.button}
            </button>
          </div>
          <div
            className={styles.after}
            data-shown={played || undefined}
            aria-hidden={!played}
          >
            <Speech who="chatbot" showWho={false}>
              <p>
                {a.opening} <Term k="owes">{a.bank}</Term> {a.bankRest}{" "}
                <Term k="equity">{a.maya}</Term> {a.mayaRest}
              </p>
            </Speech>
          </div>
        </div>
      </Frame>
    </LinkedScope>
  );
}

function TurnIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={styles.icon}
    >
      <path d="M5 4.5v6a4 4 0 0 0 4 4h10.5M15 10.5l4.5 4-4.5 4" />
    </svg>
  );
}
