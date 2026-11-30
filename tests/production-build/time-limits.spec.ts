import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("a Production build gives the Lesson turn the most time Vercel Pro allows one request: 800 seconds", () => {
  // What the build hands Vercel for each function it deploys.
  const { functions } = JSON.parse(
    readFileSync(".next/server/functions-config-manifest.json", "utf8"),
  );

  expect(functions["/accounting-101/[lesson]/turn"]).toMatchObject({
    maxDuration: 800,
  });
});
