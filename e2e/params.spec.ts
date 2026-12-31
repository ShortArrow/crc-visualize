import { expect } from "@playwright/test";
import { given, test, then, when } from "./support/scenario";
import { Visualizer } from "./support/visualizer";

const PARAMS = ["width", "poly", "init", "refin", "refout", "xorout"];

test.describe("Parameter help and highlighting", () => {
  test("hovering a settings field highlights where that parameter is used in the code and the diagram", async ({ page }) => {
    const v = await given("the page is open with the default settings", () => Visualizer.open(page));
    await when("hovering the poly field", () => v.settings.param("poly").hover());
    await then("the poly field, its code chip and the tap gate are highlighted, and other chips are not", async () => {
      await expect(v.settings.param("poly")).toHaveClass(/\bhl\b/);
      await expect(v.code.chip("poly")).toHaveClass(/\bhl\b/);
      await expect(v.code.chip("init")).not.toHaveClass(/\bhl\b/);
      await expect(v.diagram.gate(1)).toHaveClass(/\bparam-hl\b/);
    });
  });

  test("hovering the input field highlights the input stream in the diagram", async ({ page }) => {
    const v = await given("the page is open with the default settings", () => Visualizer.open(page));
    await when("hovering the input field", () => v.settings.field("input").hover());
    await then("the input stream is highlighted", () => expect(v.diagram.stream()).toHaveClass(/\bparam-hl\b/));
    await when("moving the mouse away to the width field", () => v.settings.param("width").hover());
    await then("the input stream is no longer highlighted", () => expect(v.diagram.stream()).not.toHaveClass(/\bparam-hl\b/));
  });

  test("hovering a code chip highlights the matching settings field", async ({ page }) => {
    const v = await given("the page is open with the default settings", () => Visualizer.open(page));
    await when("hovering the init chip", () => v.code.chip("init").hover());
    await then("only the init field is highlighted", async () => {
      await expect(v.settings.param("init")).toHaveClass(/\bhl\b/);
      await expect(v.settings.param("poly")).not.toHaveClass(/\bhl\b/);
    });
  });

  test("settings fields are labelled only in English, and hovering a name shows the Japanese name and help in a tooltip", async ({
    page,
  }) => {
    const v = await given("the page is open with the default settings", () => Visualizer.open(page));
    await then("every field name is in English and no tooltip is shown", async () => {
      await expect(v.settings.labels()).toHaveText([
        "preset",
        "width",
        "poly",
        "init",
        "refin",
        "refout",
        "xorout",
        "input mode",
        "input",
      ]);
      await expect(v.settings.tooltip()).toHaveCount(0);
    });
    await when("hovering the name preset", () => v.settings.name("preset").hover());
    await then("the tooltip shows the Japanese name for preset", () => expect(v.settings.tooltip()).toContainText("プリセット"));
    await when("hovering the name input mode", () => v.settings.name("inputMode").hover());
    await then("the tooltip shows the Japanese name for input mode", () =>
      expect(v.settings.tooltip()).toContainText("入力形式"),
    );
  });

  test("hovering a parameter's name shows its Japanese name, help, aliases and notes in a tooltip", async ({ page }) => {
    const v = await given("CRC-16/ARC is selected", async () => {
      const v = await Visualizer.open(page);
      await v.settings.preset().selectOption("CRC-16/ARC");
      return v;
    });
    await when("hovering the name poly", () => v.settings.name("poly").hover());
    await then(
      "it shows the generator polynomial's help and aliases, and the value in reflected right-shift notation",
      async () => {
        await expect(v.settings.tooltip()).toContainText("生成多項式");
        await expect(v.settings.tooltip()).toContainText("別名");
        await expect(v.settings.tooltip()).toContainText("0xA001");
      },
    );
    await when("hovering the name refin", () => v.settings.name("refin").hover());
    await then("it notes that this amounts to a right-shift implementation", () =>
      expect(v.settings.tooltip()).toContainText("右送り"),
    );
  });

  test("the tooltip lies above the field without moving it, stays under the pointer and closes with Esc", async ({ page }) => {
    const v = await given("the page is open with the default settings", () => Visualizer.open(page));
    const before = (await v.settings.param("xorout").boundingBox())!;
    await when("hovering the name xorout", () => v.settings.name("xorout").hover());
    await then("the tooltip ends where the field begins, and the field has not moved", async () => {
      const tip = (await v.settings.tooltip().boundingBox())!;
      expect(tip.y + tip.height).toBeLessThanOrEqual(before.y + 1);
      expect(await v.settings.param("xorout").boundingBox()).toEqual(before);
    });
    await when("moving the pointer onto the tooltip", () => v.settings.tooltip().hover());
    await then("it stays open", () => expect(v.settings.tooltip()).toContainText("xorout"));
    await when("pressing Esc", () => page.keyboard.press("Escape"));
    await then("it is closed", () => expect(v.settings.tooltip()).toHaveCount(0));
  });

  test("the tooltip appears for keyboard focus and not for a code chip", async ({ page }) => {
    const v = await given("the focus is on the preset field", async () => {
      const v = await Visualizer.open(page);
      await v.settings.preset().focus();
      return v;
    });
    await when("pressing Tab to the width field", () => page.keyboard.press("Tab"));
    await then("the tooltip describes width", () => expect(v.settings.tooltip()).toContainText("width"));
    await when("leaving the field and hovering the init chip", async () => {
      await page.locator("body").click({ position: { x: 1, y: 1 } });
      await v.code.chip("init").hover();
    });
    await then("no tooltip is shown", () => expect(v.settings.tooltip()).toHaveCount(0));
  });

  test("on a short screen the tooltip is at most a third of the screen high", async ({ page }) => {
    const v = await given("the page is open 1024px wide and 500px high", async () => {
      await page.setViewportSize({ width: 1024, height: 500 });
      return Visualizer.open(page);
    });
    for (const param of PARAMS) {
      await when(`hovering the name ${param}`, () => v.settings.name(param).hover());
      await then(`the tooltip for ${param} is no higher than a third of the screen`, async () => {
        await expect(v.settings.tooltip()).toContainText(param);
        expect((await v.settings.tooltip().boundingBox())!.height).toBeLessThanOrEqual(500 / 3 + 1);
      });
      await when("pressing Esc", () => page.keyboard.press("Escape"));
    }
  });
});
