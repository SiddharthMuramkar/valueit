import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { shared } from "@/site/content/shared";
import {
  KeepList,
  LessonButton,
  LessonFrame,
  NoteCard,
  RecordingLabel,
  Speech,
  TestIntuition,
  type TestIntuitionAnswers,
  ThinkingMark,
  WidgetTabs,
} from "@/site/lesson/parts";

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
    expect(html).toContain('aria-hidden="true"');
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
  test("shows the honest words, a still mark for the ear, and Pause", () => {
    const words = "Thinking. A reply takes half a minute or more.";
    const html = renderToStaticMarkup(<ThinkingMark words={words} />);
    expect(html).toContain(`<output`);
    expect(html).toContain(words);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("Pause");
    expect(html).not.toContain("aria-pressed");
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
    } as const;
    for (const [kind, label] of Object.entries(labels)) {
      const html = renderToStaticMarkup(
        <LessonButton kind={kind as keyof typeof labels} />,
      );
      expect(html).toContain(label);
      expect(html).toContain('type="button"');
    }
  });

  test("Save as Note, pressed, reads Saved to Notes and says so in words", () => {
    const html = renderToStaticMarkup(<LessonButton kind="saveNote" pressed />);
    expect(html).toContain("Saved to Notes");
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
