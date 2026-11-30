import { expect, test } from "@playwright/test";
import { registeredBlocks } from "@/widgets/blocks";

// Every Building block in a folder of its own, in the stand-in build's
// gallery: what holds for each block without a line of its own.

for (const { api } of registeredBlocks) {
  test(`${api.name} is drawn in a host that takes no room, as every Building block is`, async ({
    page,
  }) => {
    await page.goto("/blocks");

    // A2UI wraps each block in an element named after it, which must have no
    // box of its own, so the block lays out in the frame. A2UI's element
    // says so itself as it joins the page, and the rule the registry builds
    // says so again: this holds whichever does.
    const hosts = page.locator(`a2ui-react-${api.name.toLowerCase()}`);
    await expect(hosts.first()).toBeAttached();
    for (const host of await hosts.all()) {
      await expect(host).toHaveCSS("display", "contents");
    }
  });
}
