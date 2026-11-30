import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ResultSentence } from "@/site/ui/ResultSentence";

test("a result sentence is a status region that keeps its lines", () => {
  const html = renderToStaticMarkup(
    <ResultSentence lines={3}>Both sides grow.</ResultSentence>,
  );

  expect(html).toMatch(/^<p role="status"/);
  expect(html).toContain('style="--lines:3"');
  expect(html).toContain(">Both sides grow.</p>");
});
