import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import Home from "@/app/(site)/page";
import { home } from "@/site/content/home";
import {
  clock,
  heroSentence,
  teacherBadge,
  waitAfter,
  withoutVerdict,
} from "@/site/sections/home/sentences";

const whole = (loan: number) => {
  const said = heroSentence(loan);
  return `${said.before}${said.strong}${said.after}`;
};

describe("the hero's sentence", () => {
  test("at rest it is a full statement with no change in bold", () => {
    expect(heroSentence(5_000)).toEqual({
      before:
        "Both sides come to 11,000. Left for Maya, the blue block, is 6,000.",
      strong: "",
      after: "",
    });
  });

  test("at the maximum it says both sides grew by the visitor's change", () => {
    expect(heroSentence(8_000)).toEqual({
      before: "Both sides grew by ",
      strong: "3,000",
      after: ", to 14,000. Left for Maya, the blue block, did not move.",
    });
  });

  test("at 0 it says both sides shrank by the whole loan", () => {
    expect(whole(0)).toBe(
      "Both sides shrank by 5,000, to 6,000. Left for Maya, the blue block, did not move.",
    );
    expect(heroSentence(0).strong).toBe("5,000");
  });

  test.each([
    [1_000, "shrank by 4,000, to 7,000"],
    [4_000, "shrank by 1,000, to 10,000"],
    [6_000, "grew by 1,000, to 12,000"],
    [7_000, "grew by 2,000, to 13,000"],
  ])("at %i it says %s", (loan, part) => {
    expect(whole(loan)).toContain(part);
    expect(whole(loan)).not.toMatch(/[{}]/);
  });

  test("every value the range reaches leaves no figure unfilled", () => {
    for (let loan = 0; loan <= 8_000; loan += 1_000) {
      expect(whole(loan)).not.toMatch(/[{}]/);
    }
  });
});

describe("the other figures the page fills in", () => {
  test("the Chatbot's badge starts from the visitor's own price", () => {
    expect(teacherBadge(11_000)).toBe(
      "Recording: the Chatbot sets the sale price from 11,000 to 3,000.",
    );
    expect(teacherBadge(3_000)).toBe(home.teacher.badgeSame);
  });

  test("the thinking clock counts m:ss and the end line says the seconds", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(7.9)).toBe("0:07");
    expect(clock(30)).toBe("0:30");
    expect(waitAfter(30)).toBe(
      "That was 30 seconds. A real reply can take half a minute or more.",
    );
  });

  test("a recorded line under its mark drops the mark's own words", () => {
    expect(withoutVerdict(home.wrong.explain.b)).toBe(
      "6,000 is what Maya put in. What she gets is what is left once the bank is paid.",
    );
    expect(withoutVerdict(home.wrong.right)).toMatch(/^The bank takes/);
  });
});

describe("the home page", () => {
  const html = renderToStaticMarkup(<Home />);

  test("has one h1", () => {
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  test("renders the hero's figures and sentence on the server", () => {
    expect(html).toContain(home.hero.headline);
    expect(html).toContain(
      "Both sides come to 11,000. Left for Maya, the blue block, is 6,000.",
    );
    expect(html).toContain("11,000");
  });

  test("has no link but the header's that says Sign in", () => {
    const links = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map(
      (match) => match[1].replace(/<[^>]+>/g, ""),
    );
    expect(links.length).toBeGreaterThan(0);
    for (const name of links) expect(name).not.toMatch(/sign in/i);
  });
});
