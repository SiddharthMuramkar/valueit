import type { Page } from "@playwright/test";
import { routes } from "../../../src/site/content/routes";

/** Every public page, in the order routes.ts lists them. */
export const sitePaths: readonly string[] = routes.map((route) => route.path);

/** What went wrong while a page loaded, gathered as it happened. */
export type Trouble = {
  consoleErrors: string[];
  failedRequests: string[];
  apiCalls: string[];
};

/**
 * Starts listening before the page is opened, so that nothing the page does
 * on its way in is missed: console errors, uncaught errors, requests that
 * fail or answer 400 and above, and any request to /api.
 */
export function watch(page: Page): Trouble {
  const trouble: Trouble = {
    consoleErrors: [],
    failedRequests: [],
    apiCalls: [],
  };
  const origin = () => new URL(page.url() || "http://x").origin;

  page.on("console", (message) => {
    if (message.type() === "error") {
      trouble.consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    trouble.consoleErrors.push(String(error));
  });
  page.on("requestfailed", (request) => {
    // A prefetch the page drops when it navigates is not a failure.
    if (request.failure()?.errorText === "net::ERR_ABORTED") return;
    trouble.failedRequests.push(
      `${request.url()} (${request.failure()?.errorText})`,
    );
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      trouble.failedRequests.push(`${response.url()} (${response.status()})`);
    }
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === origin() && url.pathname.startsWith("/api")) {
      trouble.apiCalls.push(url.pathname);
    }
  });
  return trouble;
}

/** Waits until nothing more is loading, then for two frames to be drawn. */
export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
  await page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
}

/** Scrolls to the foot of the page in screen-high steps, then back to the top. */
export async function scrollThrough(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const frame = () =>
      new Promise<void>((done) => requestAnimationFrame(() => done()));
    for (let y = 0; y < document.documentElement.scrollHeight; ) {
      y += window.innerHeight;
      window.scrollTo(0, y);
      await frame();
    }
    window.scrollTo(0, 0);
    await frame();
  });
}
