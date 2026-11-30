import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { chrome } from "@/site/content/chrome";
import { shared } from "@/site/content/shared";
import {
  FailedReply,
  FailedWidget,
  KeepList,
  LessonButton,
  LessonFrame,
  MessageBox,
  NoteCard,
  RecordingLabel,
  Speech,
  StudentAct,
  TestIntuition,
  type TestIntuitionAnswers,
  ThinkingMark,
  WidgetLink,
  WidgetTabs,
} from "@/site/lesson/parts";
import { clockOf } from "@/site/lesson/parts/clock";
import { keyEffect } from "@/site/lesson/parts/message-box";

// Made-up words, about Maya's coffee cart; none is one of the Plan's questions.
const question = "Maya puts in 500 more of her own money. What happens?";
const answers: TestIntuitionAnswers = [
  {
    key: "a",
    text: "The cart is worth more.",
    right: false,
    why: "Nothing the cart owns changed.",
  },
  {
    key: "b",
    text: "Cash and what is left for Maya both grow by 500.",
    right: true,
    why: "Money in from the owner lands on both sides.",
  },
  {
    key: "c",
    text: "The bank is owed 500 more.",
    right: false,
    why: "She did not borrow it.",
  },
  {
    key: "d",
    text: "Nothing changes.",
    right: false,
    why: "Both sides grow by 500.",
  },
];
const hint = "Follow the 500: where does it sit once it is in?";

const count = (html: string, part: string) => html.split(part).length - 1;

describe("Speech", () => {
  test("the Chatbot's words are named for the eye and the ear", () => {
    const html = renderToStaticMarkup(
      <Speech who="chatbot">Maya's cart owns a machine.</Speech>,
    );
    expect(html).toContain("Chatbot");
    expect(html).toContain("<p>Maya&#x27;s cart owns a machine.</p>");
  });

  test("the Student's words carry a name only a screen reader hears", () => {
    const html = renderToStaticMarkup(
      <Speech who="student">What if the machine gets old?</Speech>,
    );
    expect(html).toContain('data-who="student"');
    expect(html).toContain("Student:");
    expect(html).toContain("What if the machine gets old?");
  });

  test("an answer about today shows its outside links with an arrow", () => {
    const html = renderToStaticMarkup(
      <Speech
        who="chatbot"
        links={[{ href: "https://www.sec.gov/", label: "An annual report" }]}
      >
        A real company today.
      </Speech>,
    );
    expect(html).toContain("From the web");
    expect(html).toContain('href="https://www.sec.gov/"');
    expect(html).toContain("An annual report");
    // the north-east arrow is drawn for the eye; the ear hears the words
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(chrome.outsideLink);
  });
});

describe("StudentAct", () => {
  test("says what the Student did as the product logs it, as a tag and not a bubble", () => {
    const html = renderToStaticMarkup(
      <StudentAct>You picked 6,000</StudentAct>,
    );
    expect(html).toContain("You picked 6,000");
    expect(html).toMatch(/^<p /);
    expect(html).not.toContain("data-who");
  });
});

describe("WidgetLink", () => {
  test("is a link in words that brings a Widget's tab forward, with no arrow", () => {
    const html = renderToStaticMarkup(
      <WidgetLink onShow={() => undefined}>
        The Widget: Who gets paid first
      </WidgetLink>,
    );
    expect(html).toContain('type="button"');
    expect(html).toContain("The Widget: Who gets paid first");
    expect(html).not.toContain("<svg");
  });
});

describe("FailedWidget and FailedReply", () => {
  test("a Widget that could not be built keeps its dashed plan, says so, and offers Try again", () => {
    const html = renderToStaticMarkup(
      <FailedWidget onRetry={() => undefined} />,
    );
    expect(html).toContain("data-plan");
    expect(html).toContain("This Widget could not be built.");
    expect(html).toContain("Try again");
    expect(html).toContain('data-look="secondary"');
    expect(html.indexOf("data-plan")).toBeLessThan(
      html.indexOf("This Widget could not be built."),
    );
    expect(html.indexOf("This Widget could not be built.")).toBeLessThan(
      html.indexOf("Try again"),
    );
  });

  test("the plan the pane showed while building stays in place of the stand-in outline", () => {
    const plan = '<figure data-build="plan">Who gets paid first</figure>';
    const kept = renderToStaticMarkup(
      <FailedWidget>
        <figure data-build="plan">Who gets paid first</figure>
      </FailedWidget>,
    );
    const outline = renderToStaticMarkup(<FailedWidget />);
    expect(kept).toContain(plan);
    expect(kept.indexOf("data-plan")).toBeLessThan(kept.indexOf(plan));
    expect(kept.indexOf(plan)).toBeLessThan(
      kept.indexOf("This Widget could not be built."),
    );
    // only the stand-in outline is hidden from the ear; the kept plan is not
    expect(kept).not.toContain('aria-hidden="true"');
    expect(outline).toContain('aria-hidden="true"');
  });

  test("a reply that did not arrive says so where it would be, and offers Ask again", () => {
    const html = renderToStaticMarkup(
      <FailedReply onAskAgain={() => undefined} />,
    );
    expect(html).toContain("The reply did not arrive.");
    expect(html).toContain("Ask again");
    expect(html).toContain('data-look="secondary"');
  });

  test("neither blames the Student or warns", () => {
    for (const html of [
      renderToStaticMarkup(<FailedWidget />),
      renderToStaticMarkup(<FailedReply />),
    ]) {
      expect(html).not.toMatch(/error|warning|you /i);
      expect(html).not.toContain('role="alert"');
    }
  });
});

describe("RecordingLabel", () => {
  test("says the words are a recording, or the page's shorter line", () => {
    expect(renderToStaticMarkup(<RecordingLabel />)).toContain(
      shared.recordingLabel,
    );
    expect(
      renderToStaticMarkup(<RecordingLabel text="Recording." />),
    ).toContain(">Recording<");
    expect(
      renderToStaticMarkup(<RecordingLabel text="Recording." />),
    ).not.toContain(shared.recordingLabel);
  });
});

describe("TestIntuition", () => {
  test("shows the question and four answers, and no verdict before a pick", () => {
    const html = renderToStaticMarkup(
      <TestIntuition question={question} answers={answers} hint={hint} />,
    );
    expect(html).toContain("<fieldset");
    expect(html).toContain("<legend");
    expect(html).toContain("Test intuition");
    expect(html).toContain(question.replace("'", "&#x27;"));
    for (const answer of answers) expect(html).toContain(answer.text);
    // four answers and I'm stuck
    expect(count(html, 'type="button"')).toBe(5);
    expect(html).not.toContain("Right");
    expect(html).not.toContain("Not this one");
    for (const answer of answers) expect(html).not.toContain(answer.why);
    expect(html).toContain("I&#x27;m stuck");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain(hint);
    expect(html).toContain("<output");
  });

  test("without a hint there is no I'm stuck", () => {
    const html = renderToStaticMarkup(
      <TestIntuition question={question} answers={answers} />,
    );
    expect(html).not.toContain("I&#x27;m stuck");
    expect(count(html, 'type="button"')).toBe(4);
  });

  test("a wrong pick is marked with its reason and the rest stay open", () => {
    const html = renderToStaticMarkup(
      <TestIntuition
        question={question}
        answers={answers}
        hint={hint}
        defaultPicks={["a"]}
      />,
    );
    expect(count(html, "Not this one")).toBe(1);
    expect(html).toContain(answers[0].why);
    expect(html).toContain('data-verdict="wrong"');
    expect(count(html, 'aria-disabled="true"')).toBe(1);
    expect(html).not.toContain("Right");
    expect(html).toContain("I&#x27;m stuck");
  });

  test("the right pick is marked Right and closes every answer", () => {
    const html = renderToStaticMarkup(
      <TestIntuition
        question={question}
        answers={answers}
        hint={hint}
        defaultPicks={["c", "b"]}
      />,
    );
    expect(html).toContain("Right");
    expect(html).toContain('data-verdict="right"');
    expect(html).toContain(answers[1].why);
    expect(count(html, 'aria-disabled="true"')).toBe(4);
    expect(html).not.toContain("I&#x27;m stuck");
  });

  test("nothing shows a score or a count of tries", () => {
    const html = renderToStaticMarkup(
      <TestIntuition
        question={question}
        answers={answers}
        defaultPicks={["a", "c", "d", "b"]}
      />,
    );
    // Everything a visitor reads, less the words the page passed in.
    let text = html.replace(/<[^>]+>/g, " ").replaceAll("&#x27;", "'");
    for (const words of [
      question,
      ...answers.flatMap((a) => [a.text, a.why]),
    ]) {
      text = text.replaceAll(words, " ");
    }
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(/score|attempt|tries|\d+ of \d+/i);
  });
});

describe("ThinkingMark", () => {
  const words = "Thinking. A reply takes half a minute or more.";

  test("one row: the time since it began, a still mark for the ear, the honest words, and Pause", () => {
    const html = renderToStaticMarkup(<ThinkingMark words={words} />);
    const at = (part: string) => html.indexOf(part);
    expect(html).toContain('role="timer"');
    expect(html).toContain(">0:00<");
    expect(html).toContain("data-thinking");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("<output");
    expect(html).toContain(words);
    expect(html).toContain("Pause");
    expect(html).not.toContain("aria-pressed");
    expect(at('role="timer"')).toBeLessThan(at("data-thinking"));
    expect(at("data-thinking")).toBeLessThan(at(words));
    expect(at(words)).toBeLessThan(at("Pause"));
  });

  test("leaves its own time out where the caller shows a clock beside it", () => {
    const html = renderToStaticMarkup(
      <ThinkingMark words={words} clock={false} />,
    );
    expect(html).not.toContain('role="timer"');
    expect(html).toContain(words);
    expect(html).toContain("Pause");
  });
});

describe("clockOf", () => {
  test("reads whole seconds as minutes and two-figure seconds", () => {
    expect(clockOf(0)).toBe("0:00");
    expect(clockOf(14)).toBe("0:14");
    expect(clockOf(14.9)).toBe("0:14");
    expect(clockOf(65)).toBe("1:05");
    expect(clockOf(600)).toBe("10:00");
  });
});

describe("MessageBox", () => {
  // Made-up words; the pages pass their own from their content files.
  const label = "Ask the Chatbot";
  const closed = "This box is closed here.";
  const idOf = (html: string, attribute: string) =>
    html.match(new RegExp(`${attribute}="([^"]+)"`))?.[1];

  test("in a recording the box is closed, and the sentence under it says why, to the field and to Send", () => {
    const html = renderToStaticMarkup(
      <MessageBox label={label} closed={closed} />,
    );
    expect(html).toContain("<textarea");
    expect(html).toMatch(/<textarea[^>]*\sdisabled=""/);
    expect(html).toContain(`aria-label="${label}"`);
    expect(html).toContain(`placeholder="${label}"`);
    expect(html).toContain(closed);
    const why = idOf(html, "<p id");
    expect(why).toBeTruthy();
    expect(count(html, `aria-describedby="${why}"`)).toBe(2);
    expect(html).toContain("Send");
    expect(html).toContain('aria-disabled="true"');
  });

  test("open, Send is unavailable while the box is empty, and nothing says the box is closed", () => {
    const html = renderToStaticMarkup(
      <MessageBox label={label} onSend={() => undefined} />,
    );
    expect(html).not.toMatch(/<textarea[^>]*\sdisabled/);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('type="submit"');
    expect(html).not.toContain(closed);
    expect(html).not.toContain("aria-describedby");
  });

  test("while a reply is being written, Send is busy", () => {
    const html = renderToStaticMarkup(
      <MessageBox label={label} busy onSend={() => undefined} />,
    );
    expect(html).toContain("data-thinking");
    expect(html).toContain('aria-disabled="true"');
  });
});

describe("keyEffect", () => {
  const press = (
    key: string,
    more: Partial<Parameters<typeof keyEffect>[0]> = {},
  ) =>
    keyEffect({
      key,
      shiftKey: false,
      isComposing: false,
      keyCode: 0,
      ...more,
    });

  test("Enter sends; Shift and Enter, like any other key, are typing", () => {
    expect(press("Enter", { keyCode: 13 })).toBe("send");
    expect(press("Enter", { keyCode: 13, shiftKey: true })).toBe("type");
    expect(press("a", { keyCode: 65 })).toBe("type");
  });

  test("an Enter that picks a word in an input method neither sends nor makes a new line", () => {
    expect(press("Enter", { isComposing: true, keyCode: 13 })).toBe("nothing");
    expect(press("Enter", { keyCode: 229 })).toBe("nothing");
  });
});

describe("LessonButton", () => {
  test("each kind wears the Lesson's own label", () => {
    const labels = {
      stuck: "I&#x27;m stuck",
      goOn: "Go on",
      saveNote: "Save as Note",
      send: "Send",
      notes: "Notes",
      pause: "Pause",
      play: "Play",
      tryAgain: "Try again",
      askAgain: "Ask again",
    } as const;
    for (const [kind, label] of Object.entries(labels)) {
      const html = renderToStaticMarkup(
        <LessonButton kind={kind as keyof typeof labels} />,
      );
      expect(html).toContain(label);
      expect(html).toContain('type="button"');
    }
  });

  test("one look in three strengths: Go on and Send primary, the failures' buttons secondary, the rest quiet", () => {
    const looks = {
      goOn: "primary",
      send: "primary",
      tryAgain: "secondary",
      askAgain: "secondary",
      stuck: "quiet",
      saveNote: "quiet",
      notes: "quiet",
      pause: "quiet",
      play: "quiet",
    } as const;
    for (const [kind, look] of Object.entries(looks)) {
      expect(
        renderToStaticMarkup(
          <LessonButton kind={kind as keyof typeof looks} />,
        ),
      ).toContain(`data-look="${look}"`);
    }
  });

  test("Notes, Pause and Play are compact; the others are the regular size", () => {
    for (const kind of ["notes", "pause", "play"] as const) {
      expect(renderToStaticMarkup(<LessonButton kind={kind} />)).toContain(
        'data-size="compact"',
      );
    }
    for (const kind of [
      "goOn",
      "send",
      "stuck",
      "saveNote",
      "tryAgain",
    ] as const) {
      expect(renderToStaticMarkup(<LessonButton kind={kind} />)).toContain(
        'data-size="regular"',
      );
    }
  });

  test("an arrow follows the words only on Go on, which moves the Lesson forward", () => {
    expect(renderToStaticMarkup(<LessonButton kind="goOn" />)).toContain(
      "<svg",
    );
    expect(renderToStaticMarkup(<LessonButton kind="send" />)).not.toContain(
      "<svg",
    );
  });

  test("an unavailable button stays in the tab order and points to why", () => {
    const html = renderToStaticMarkup(
      <LessonButton kind="send" unavailable describedBy="why-not" />,
    );
    expect(html).toContain('aria-disabled="true"');
    // aria-disabled, never the disabled attribute, which takes it out of the tab order
    expect(html).not.toMatch(/\sdisabled[=\s>]/);
    expect(html).toContain('aria-describedby="why-not"');
  });

  test("a busy button keeps its words, is unavailable, and shows the thinking mark, building, before them", () => {
    const html = renderToStaticMarkup(<LessonButton kind="send" busy />);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain("data-thinking");
    expect(html).toContain("data-moving");
    expect(html.indexOf("data-thinking")).toBeLessThan(html.indexOf("Send"));
  });

  test("Save as Note, once saved, reads Saved to Notes and is unavailable", () => {
    const html = renderToStaticMarkup(<LessonButton kind="saveNote" saved />);
    expect(html).toContain("Saved to Notes");
    expect(html).not.toContain("Save as Note");
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain("aria-pressed");
  });

  test("Go on can name what comes next; Notes can show how many", () => {
    expect(
      renderToStaticMarkup(<LessonButton kind="goOn" detail="What it earns" />),
    ).toContain("Go on: What it earns");
    expect(
      renderToStaticMarkup(<LessonButton kind="notes" count={3} />),
    ).toContain(">3<");
  });
});

describe("WidgetTabs", () => {
  test("is a named tablist, one tab selected, a built one tagged", () => {
    const html = renderToStaticMarkup(
      <WidgetTabs
        tabs={[
          { id: "sheet", label: "The cart's balance sheet", panel: "one" },
          {
            id: "wear",
            label: "The machine wears out",
            builtForYou: true,
            panel: "two",
          },
        ]}
      />,
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Widgets"');
    expect(count(html, 'role="tab"')).toBe(2);
    expect(count(html, 'role="tabpanel"')).toBe(2);
    expect(count(html, 'aria-selected="true"')).toBe(1);
    expect(count(html, 'tabindex="0"')).toBe(1);
    expect(count(html, 'tabindex="-1"')).toBe(1);
    expect(html).toContain("Built for you");
    expect(count(html, "hidden")).toBe(1);
  });

  test("only a tab that arrives later is marked to flash; those there from the start are not", () => {
    const html = renderToStaticMarkup(
      <WidgetTabs
        tabs={[
          { id: "sheet", label: "The cart's balance sheet", panel: "one" },
          { id: "wear", label: "The machine wears out", panel: "two" },
        ]}
      />,
    );
    expect(html).not.toContain("data-arrived");
  });
});

describe("KeepList", () => {
  test("a heading and the lines to keep, as a list", () => {
    const html = renderToStaticMarkup(
      <KeepList
        items={["Borrowing grows both sides.", "Profit is not cash."]}
      />,
    );
    expect(html).toContain("<h3");
    expect(html).toContain("What to keep");
    expect(html).toContain('role="list"');
    expect(count(html, "<li")).toBe(2);
    expect(html).toContain("Profit is not cash.");
  });
});

describe("NoteCard", () => {
  test("its title, what was saved, and where it came from", () => {
    const html = renderToStaticMarkup(
      <NoteCard
        title="Borrowing grows both sides"
        text="The loan and the machine arrive together."
        widget="The cart's balance sheet"
        from="Lesson 1, idea 2"
        own="My share stays put."
      />,
    );
    expect(html).toContain("<article");
    expect(html).toContain("Borrowing grows both sides");
    expect(html).toContain("The loan and the machine arrive together.");
    expect(html).toContain("Widget");
    expect(html).toContain("From Lesson 1, idea 2");
    expect(html).toContain("Your own line");
  });
});

describe("LessonFrame", () => {
  test("holds a bar, the conversation and the Widget, in reading order", () => {
    const html = renderToStaticMarkup(
      <LessonFrame
        bar={<span>bar</span>}
        conversation={<p>conversation</p>}
        widget={<p>widget</p>}
      />,
    );
    const at = (part: string) => html.indexOf(part);
    expect(at("bar")).toBeGreaterThan(-1);
    expect(at("conversation")).toBeGreaterThan(at("bar"));
    expect(at("widget")).toBeGreaterThan(at("conversation"));
  });
});
