import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { Heading } from "@/site/ui/Heading";
import { ArrowRightIcon, TickIcon } from "@/site/ui/icons";
import { TextLink } from "@/site/ui/TextLink";

test("a heading's level and size are chosen apart", () => {
  const html = renderToStaticMarkup(
    <Heading level={2} size="hero">
      Words
    </Heading>,
  );

  expect(html).toMatch(/^<h2 class="[^"]*_hero_[^"]*">Words<\/h2>$/);
});

test("an h2 at the title step, an h1, a lead and a total carry their own weights", () => {
  expect(
    renderToStaticMarkup(
      <Heading level={2} size="title">
        Words
      </Heading>,
    ),
  ).toMatch(/class="[^"]*_weightHeading_/);
  expect(
    renderToStaticMarkup(
      <Heading level={2} size="lead">
        Words
      </Heading>,
    ),
  ).toMatch(/class="[^"]*_weightProse_/);
  for (const size of ["hero", "headline"] as const) {
    expect(
      renderToStaticMarkup(
        <Heading level={1} size={size}>
          Words
        </Heading>,
      ),
    ).toMatch(/class="[^"]*_weightDisplay_/);
  }
  expect(
    renderToStaticMarkup(
      <Heading level={2} size="total">
        6,000
      </Heading>,
    ),
  ).toMatch(/class="[^"]*_strong_/);
});

test("an icon is hidden from screen readers unless it is given a title", () => {
  expect(renderToStaticMarkup(<ArrowRightIcon />)).toContain(
    'aria-hidden="true"',
  );

  const named = renderToStaticMarkup(<TickIcon title="Right" />);
  expect(named).toContain('role="img"');
  expect(named).toContain("<title>Right</title>");
  expect(named).not.toContain("aria-hidden");
});

test("a link to another site says so to a screen reader", () => {
  const outside = renderToStaticMarkup(
    <TextLink href="https://example.com/">His classes</TextLink>,
  );
  expect(outside).toContain('rel="noopener"');
  expect(outside).toContain("(another site)");

  expect(
    renderToStaticMarkup(<TextLink href="/course">The Course</TextLink>),
  ).not.toContain("another site");
});

test("a button link carries its words and its icon", () => {
  const html = renderToStaticMarkup(
    <ButtonLink href="/access" variant="quiet" icon={<ArrowRightIcon />}>
      How access works
    </ButtonLink>,
  );

  expect(html).toMatch(/^<a [^>]*href="\/access"/);
  expect(html).toContain("<span>How access works</span><svg");
});
