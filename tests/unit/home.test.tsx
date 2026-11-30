import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import Home from "@/app/(site)/page";

test("the home page introduces the finance course", () => {
  expect(renderToStaticMarkup(<Home />)).toContain(
    "A guided Course in finance.",
  );
});
