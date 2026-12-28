import { expect } from "@playwright/test";
import { CheckPage } from "./support/checkPage";
import { given, test, then, when } from "./support/scenario";
import { Visualizer } from "./support/visualizer";

test.describe("Check", () => {
  test("checks the received sequence two ways, and both find the error when a bit is corrupted", async ({ page }) => {
    const v = await given("CRC-16/KERMIT is selected", async () => {
      const v = await Visualizer.open(page);
      await v.settings.preset().selectOption("CRC-16/KERMIT");
      return v;
    });
    await when("switching to the check page in the activity bar", () => v.workbench.pageLink("check").click());
    const c = await then("the sequence is a 72-bit message followed by a 16-bit CRC, and both ways find no error", async () => {
      const c = await CheckPage.shown(page);
      await expect(c.bits("message")).toHaveCount(72);
      await expect(c.bits("crc")).toHaveCount(16);
      await expect(c.computed()).toHaveText("0x2189");
      await expect(c.receivedCrc()).toHaveText("0x2189");
      await expect(c.wholeValue()).toHaveText(await c.residue().innerText());
      await expect(c.verdict("recheck")).toHaveAttribute("data-ok", "true");
      await expect(c.verdict("whole")).toHaveAttribute("data-ok", "true");
      await expect(v.workbench.statusbar()).toContainText("CRC-16/KERMIT");
      return c;
    });
    await then("the catalogue's check value and the value computed from 123456789 appear side by side", async () => {
      await expect(c.catalogueCheck()).toHaveText("0x2189");
      await expect(c.computedCheck()).toHaveText("0x2189");
    });
    await when("flipping the 4th bit of the message", () => c.bit(3).click());
    await then("both ways find an error", async () => {
      await expect(c.computed()).not.toHaveText("0x2189");
      await expect(c.verdict("recheck")).toHaveAttribute("data-ok", "false");
      await expect(c.verdict("whole")).toHaveAttribute("data-ok", "false");
    });
    await when("resetting and flipping a bit of the CRC", async () => {
      await c.resetFlips().click();
      await c.bit(80).click();
    });
    await then("the received CRC changes and both ways find an error", async () => {
      await expect(c.computed()).toHaveText("0x2189");
      await expect(c.receivedCrc()).not.toHaveText("0x2189");
      await expect(c.verdict("recheck")).toHaveAttribute("data-ok", "false");
      await expect(c.verdict("whole")).toHaveAttribute("data-ok", "false");
    });
  });

  test("changing the settings or the input on the Visualizer page removes the bits that were flipped", async ({ page }) => {
    const v = await given("CRC-16/KERMIT is selected and the check page has a flipped message bit", async () => {
      const v = await Visualizer.open(page);
      await v.settings.preset().selectOption("CRC-16/KERMIT");
      await v.workbench.pageLink("check").click();
      const c = await CheckPage.shown(page);
      await c.bit(3).click();
      await expect(c.verdict("recheck")).toHaveAttribute("data-ok", "false");
      return v;
    });
    await when("selecting another preset on the Visualizer page and coming back", async () => {
      await v.workbench.pageLink("visualizer").click();
      await v.settings.preset().selectOption("CRC-16/ARC");
      await v.workbench.pageLink("check").click();
    });
    const c = await then("both ways find no error", async () => {
      const c = await CheckPage.shown(page);
      await expect(c.verdict("recheck")).toHaveAttribute("data-ok", "true");
      await expect(c.verdict("whole")).toHaveAttribute("data-ok", "true");
      return c;
    });
    await when("flipping a bit again, then changing the input on the Visualizer page and coming back", async () => {
      await c.bit(3).click();
      await expect(c.verdict("recheck")).toHaveAttribute("data-ok", "false");
      await v.workbench.pageLink("visualizer").click();
      await v.settings.field("input").fill("abcdef");
      await v.workbench.pageLink("check").click();
    });
    await then("both ways find no error again", async () => {
      const again = await CheckPage.shown(page);
      await expect(again.verdict("recheck")).toHaveAttribute("data-ok", "true");
      await expect(again.verdict("whole")).toHaveAttribute("data-ok", "true");
    });
  });

  test("when refin and refout differ, running the whole codeword through does not apply", async ({ page }) => {
    const c = await given("the page is open with settings where only refin is true", () =>
      CheckPage.open(page, "?width=16&poly=0x1021&init=0x0&refin=1&refout=0&xorout=0x0&inputMode=text&input=12"),
    );
    await then("recomputing finds no error, and the whole-codeword way gives a reason", async () => {
      await expect(c.verdict("recheck")).toHaveAttribute("data-ok", "true");
      await expect(c.method("whole").locator(".not-applicable")).toBeVisible();
      await expect(c.catalogueCheck()).toHaveCount(0);
    });
  });

  test("shows no way of checking when the settings are invalid", async ({ page }) => {
    const c = await given("the page is open with width out of range", () => CheckPage.open(page, "?width=99"));
    await then("it says the settings are invalid and shows neither the received sequence nor the ways of checking", async () => {
      await expect(c.invalid()).toBeVisible();
      await expect(c.bits()).toHaveCount(0);
      await expect(c.method("recheck")).toHaveCount(0);
    });
  });
  test("the legend says how many bits are message and CRC, and its samples look like the bits they explain", async ({ page }) => {
    const c = await given("CRC-16/KERMIT is open", () =>
      CheckPage.open(page, "?width=16&poly=0x1021&init=0x0&refin=1&refout=1&xorout=0x0&inputMode=text&input=123456789"),
    );
    await then("the legend names the message and CRC with their bit counts", async () => {
      await expect(c.legend("message")).toContainText("本文（72 ビット）");
      await expect(c.legend("crc")).toContainText("CRC（16 ビット");
      await expect(c.legend("values")).toBeVisible();
      await expect(c.legend("flipped")).toBeVisible();
    });
    await then("the CRC sample has the same border as the CRC bits", async () => {
      const sample = await c.borderColor(c.legend("crc").locator(".bit-cell"));
      expect(sample).toBe(await c.borderColor(c.bits("crc").first()));
      expect(sample).not.toBe(await c.borderColor(c.bits("message").first()));
    });
  });
});
