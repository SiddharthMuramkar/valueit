// The first screen of Home (docs/design-spec.md §9.1, the hero): the promise
// on the left with a way in that needs no account, and on the right the
// balance sheet on its stage, answering in its own last line. What the server
// renders, and what the hero's stylesheet leaves out, are read here; how the
// hero lies on the page is measured in the browser, in
// tests/e2e/site/home-widgets.spec.ts.

import postcss from "postcss";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import Home from "@/app/(site)/page";
import { home } from "@/site/content/home";
import { shared } from "@/site/content/shared";
import { accessButton } from "@/site/content/status";
import { sampleNoteId } from "@/site/ui/Tag";
import { readSource } from "./content/source-scan";

const page = renderToStaticMarkup(<Home />);
const heroStart = page.indexOf('<section id="hero"');
const hero = page.slice(heroStart, page.indexOf("</section>", heroStart));

test("the left column holds the h1 and its lead, the way to the sample Lesson and how access works, then the four facts", () => {
  const places = [
    '<h1 id="hero-title"',
    home.hero.headline,
    home.hero.lead,
    'href="/sample-lesson"',
    home.hero.sampleLink,
    'href="/access"',
    home.hero.accessLink,
    `aria-label="${home.hero.factsName}"`,
    ...home.hero.facts,
  ].map((part) => hero.indexOf(part));

  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));
  expect(hero.match(/<li>/g)).toHaveLength(4);
});

test("the hero's way in needs no account: it neither asks for access nor leads to sign-in", () => {
  expect(hero).not.toContain(accessButton.label);
  expect(hero).not.toContain('href="/sign-in"');
});

test("the line that answers is the Widget's own, the one status region in the hero", () => {
  const figure = hero.slice(hero.indexOf("<figure"), hero.indexOf("</figure>"));

  expect(hero.match(/role="status"/g)).toHaveLength(1);
  expect(figure).toMatch(
    /<p role="status"[^>]*>Both sides come to 11,000\. Left for Maya, the blue block, is 6,000\.<\/p>/,
  );
});

test("the hero prints the Sample tag's full sentence, the first on Home, under the id later samples point to", () => {
  expect(heroStart).toBeGreaterThanOrEqual(0);
  expect(page.indexOf(shared.sampleLabel)).toBe(
    heroStart + hero.indexOf(shared.sampleLabel),
  );
  expect(page.match(new RegExp(` id="${sampleNoteId}"`, "g"))).toHaveLength(1);
  expect(hero).toMatch(
    new RegExp(`<span id="${sampleNoteId}"[^>]*>${shared.sampleLabel}</span>`),
  );
});

test("the hero's stylesheet anchors nothing, runs nothing past the gutter, squares no corner, sizes nothing by the window's height and clips nothing", () => {
  const stylesheet = postcss.parse(
    readSource("src/site/sections/home/Hero.module.css"),
  );
  const said: string[] = [];
  stylesheet.walkAtRules((rule) => {
    said.push(`@${rule.name} ${rule.params}`);
  });
  stylesheet.walkDecls((declaration) => {
    said.push(`${declaration.prop}: ${declaration.value}`);
  });

  expect(
    said.filter((line) => /anchor|position-area|position-try/.test(line)),
  ).toEqual([]);
  expect(said.filter((line) => /^margin[\w-]*: calc\(\s*-/.test(line))).toEqual(
    [],
  );
  expect(said.filter((line) => /radius: 0/.test(line))).toEqual([]);
  expect(said.filter((line) => /\d(?:s|d|l)?vh\b/.test(line))).toEqual([]);
  expect(
    said.filter((line) => /^overflow[\w-]*: (?!visible)/.test(line)),
  ).toEqual([]);
});
