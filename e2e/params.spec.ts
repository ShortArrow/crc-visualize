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
    await when("pressing Esc and hovering the name input mode", async () => {
      await page.keyboard.press("Escape");
      await v.settings.name("inputMode").hover();
    });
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
    await when("pressing Esc and hovering the name refin", async () => {
      await page.keyboard.press("Escape");
      await v.settings.name("refin").hover();
    });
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

  test("passing across a name opens no tooltip, and resting on it for 0.3 seconds does", async ({ page }) => {
    const v = await given("the page is open with a clock the test moves", async () => {
      await page.clock.install({ time: 0 });
      const v = await Visualizer.open(page);
      await page.clock.pauseAt(60_000);
      return v;
    });
    await when("crossing the name width on the way to its input", async () => {
      await v.settings.name("width").hover();
      await page.clock.runFor(200);
      await v.settings.param("width").locator("input").hover();
      await page.clock.runFor(1_000);
    });
    await then("no tooltip is shown", () => expect(v.settings.tooltip()).toHaveCount(0));
    await when("resting on the name width", async () => {
      await v.settings.name("width").hover();
      await page.clock.runFor(300);
    });
    await then("the tooltip describes width", () => expect(v.settings.tooltip()).toContainText("width"));
    await when("clicking the tooltip", () => v.settings.tooltip().click());
    await then("it is closed", () => expect(v.settings.tooltip()).toHaveCount(0));
  });

  for (const width of [1024, 1600]) {
    test(`at a width of ${width}px every parameter's tooltip lies inside the window`, async ({ page }) => {
      const v = await given(`the page is open at a width of ${width}px`, async () => {
        await page.setViewportSize({ width, height: 760 });
        return Visualizer.open(page);
      });
      for (const param of PARAMS) {
        await when(`pressing Esc and hovering the name ${param}`, async () => {
          await page.keyboard.press("Escape");
          await v.settings.name(param).hover();
        });
        await then(`the tooltip for ${param} is inside the window`, async () => {
          await expect(v.settings.tooltip()).toContainText(param);
          const tip = (await v.settings.tooltip().boundingBox())!;
          expect(tip.y).toBeGreaterThanOrEqual(0);
          expect(tip.y + tip.height).toBeLessThanOrEqual(761);
        });
      }
    });
  }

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
      await when(`pressing Esc and hovering the name ${param}`, async () => {
        await page.keyboard.press("Escape");
        await v.settings.name(param).hover();
      });
      await then(`the tooltip for ${param} is no higher than a third of the screen`, async () => {
        await expect(v.settings.tooltip()).toContainText(param);
        expect((await v.settings.tooltip().boundingBox())!.height).toBeLessThanOrEqual(500 / 3 + 1);
      });
    }
  });
});

test.describe("Reading a tooltip without a mouse", () => {
  for (const { width, height } of [
    { width: 320, height: 360 },
    { width: 1024, height: 360 },
  ]) {
    test(`at ${width}×${height}, PageDown and PageUp scroll a long tooltip from the focused field`, async ({ page }) => {
      const scroll = () =>
        page
          .getByRole("tooltip")
          .evaluate((el) => ({ top: el.scrollTop, rest: el.scrollHeight - el.clientHeight - el.scrollTop }));
      const v = await given("the tooltip of poly, focused by Tab, does not hold all its text", async () => {
        await page.setViewportSize({ width, height });
        const v = await Visualizer.open(page);
        if (!(await v.settings.param("poly").isVisible())) await v.workbench.sidebarToggle().click();
        await v.settings.param("width").locator("input").focus();
        await page.keyboard.press("Tab");
        await expect(v.settings.tooltip()).toContainText("poly");
        expect((await scroll()).rest).toBeGreaterThan(0);
        return v;
      });
      const input = v.settings.param("poly").locator("input");
      const value = await input.inputValue();
      await when("pressing PageDown until nothing is left below", async () => {
        for (let i = 0; i < 20 && (await scroll()).rest > 1; i++) await page.keyboard.press("PageDown");
      });
      await then("the end of the text is shown and the field is as it was", async () => {
        expect((await scroll()).rest).toBeLessThanOrEqual(1);
        await expect(input).toHaveValue(value);
        await expect(input).toBeFocused();
      });
      await when("pressing PageUp until the top", async () => {
        for (let i = 0; i < 20 && (await scroll()).top > 0; i++) await page.keyboard.press("PageUp");
      });
      await then("the start of the text is shown", async () => expect((await scroll()).top).toBe(0));
    });
  }

  test("F1 shows the focused field's tooltip again, and it describes the control", async ({ page }) => {
    const v = await given("the tooltip of width is open by keyboard focus", async () => {
      const v = await Visualizer.open(page);
      await v.settings.preset().focus();
      await page.keyboard.press("Tab");
      await expect(v.settings.tooltip()).toContainText("width");
      return v;
    });
    const input = v.settings.param("width").locator("input");
    await when("reading the control", () => expect(input).toBeFocused());
    await then("it is described by the tooltip", () => expect(input).toHaveAccessibleDescription(/width/));
    await when("pressing Esc", () => page.keyboard.press("Escape"));
    await then("it is closed and describes nothing", async () => {
      await expect(v.settings.tooltip()).toHaveCount(0);
      await expect(input).toHaveAccessibleDescription("");
    });
    await when("pressing F1", () => page.keyboard.press("F1"));
    await then("it is shown again", () => expect(v.settings.tooltip()).toContainText("width"));
    await when("clicking into the poly input and pressing F1", async () => {
      await page.keyboard.press("Escape");
      await v.settings.param("poly").locator("input").click();
      await page.keyboard.press("F1");
    });
    await then("the tooltip describes poly", () => expect(v.settings.tooltip()).toContainText("poly"));
  });

  test("clicking into a field whose tooltip the pointer opened describes the control", async ({ page }) => {
    const v = await given("the pointer has opened the tooltip of width", async () => {
      const v = await Visualizer.open(page);
      await v.settings.name("width").hover();
      await expect(v.settings.tooltip()).toContainText("width");
      return v;
    });
    const input = v.settings.param("width").locator("input");
    await when("clicking into its input", () => input.click());
    await then("the input is described by the tooltip", () => expect(input).toHaveAccessibleDescription(/width/));
  });

  for (const close of ["Esc", "a click"]) {
    test(`closing a tooltip with ${close} lets the pointer open none where it rests`, async ({ page }) => {
      const v = await given("the pointer rests on the tooltip of xorout, over a name it covers", async () => {
        await page.clock.install({ time: 0 });
        const v = await Visualizer.open(page);
        await page.clock.pauseAt(60_000);
        await v.settings.name("xorout").hover();
        await page.clock.runFor(300);
        const at = await page.evaluate(() => {
          for (const name of document.querySelectorAll(".config :is([data-param], [data-field]) > span:first-child")) {
            const box = name.getBoundingClientRect();
            const point = { x: box.x + Math.min(box.width, 20) / 2, y: box.y + box.height / 2 };
            if (document.elementFromPoint(point.x, point.y)?.closest('[role="tooltip"]')) return point;
          }
          return null;
        });
        expect(at).not.toBeNull();
        await page.mouse.move(at!.x, at!.y);
        await page.clock.runFor(300);
        await expect(v.settings.tooltip()).toContainText("xorout");
        return v;
      });
      await when(`closing it with ${close}`, async () => {
        if (close === "Esc") await page.keyboard.press("Escape");
        else {
          await page.mouse.down();
          await page.mouse.up();
        }
        await page.clock.runFor(1_000);
      });
      await then("no tooltip is shown", () => expect(v.settings.tooltip()).toHaveCount(0));
    });
  }
});

test.describe("Tooltips on a touch screen", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("tapping a name, a field or a checkbox shows its tooltip, and tapping the tooltip closes it", async ({ page }) => {
    const v = await given("the settings are open on a touch screen", async () => {
      const v = await Visualizer.open(page);
      if (!(await v.settings.param("poly").isVisible())) await v.workbench.sidebarToggle().tap();
      return v;
    });
    const refin = v.settings.param("refin").locator("input");
    await when("tapping the name poly", () => v.settings.name("poly").tap());
    await then("the tooltip describes poly", () => expect(v.settings.tooltip()).toContainText("poly"));
    await when("tapping the tooltip", () => v.settings.tooltip().tap());
    await then("it is closed", () => expect(v.settings.tooltip()).toHaveCount(0));
    await when("tapping the input of xorout", () => v.settings.param("xorout").locator("input").tap());
    await then("the tooltip describes xorout", () => expect(v.settings.tooltip()).toContainText("xorout"));
    await when("tapping the tooltip and then the name refin", async () => {
      await v.settings.tooltip().tap();
      await expect(refin).not.toBeChecked();
      await v.settings.name("refin").tap();
    });
    await then("the tooltip describes refin and the checkbox is as it was", async () => {
      await expect(v.settings.tooltip()).toContainText("refin");
      await expect(refin).not.toBeChecked();
    });
    await when("tapping the checkbox itself", () => refin.tap());
    await then("it is checked", () => expect(refin).toBeChecked());
  });
});

test.describe("Settings validation and notation", () => {
  test("preset options show the full name with its aliases, so a setting looked up by alias can be selected", async ({
    page,
  }) => {
    const v = await given("the page is open with the default settings", () => Visualizer.open(page));
    await when("selecting the option carrying the alias CCITT-TRUE", async () => {
      const option = v.settings.preset().locator("option", { hasText: "CCITT-TRUE" });
      await expect(option).toHaveText("CRC-16/KERMIT（CCITT、CCITT-TRUE、CRC-CCITT）");
      await v.settings.preset().selectOption({ label: (await option.textContent())! });
    });
    await then("the parameters become those of CRC-16/KERMIT", async () => {
      await expect(v.settings.param("poly").locator("input")).toHaveValue("0x1021");
      await expect(v.settings.param("refin").locator("input")).toBeChecked();
    });
  });

  test("the poly field shows the generator polynomial it stands for, and hides it while the settings are invalid", async ({
    page,
  }) => {
    const v = await given("the page is open with width 16 and poly 0x1021", () =>
      Visualizer.open(page, "?width=16&poly=0x1021&init=0x0&refin=0&refout=0&xorout=0x0&inputMode=text&input=123456789"),
    );
    await then("g(x) = x¹⁶ + x¹² + x⁵ + 1 is shown under poly", async () => {
      await expect(v.settings.generator()).toHaveText("g(x) = x¹⁶ + x¹² + x⁵ + 1");
    });
    await when("entering 0 for width", () => page.getByLabel("width").fill("0"));
    await then("the generator polynomial is not shown", () => expect(v.settings.generator()).toHaveCount(0));
  });

  test("invalid settings show an error on the field and remove the diagram", async ({ page }) => {
    const v = await given("the page is open with the default settings", () => Visualizer.open(page));
    await when("entering 0 for width", () => page.getByLabel("width").fill("0"));
    await then("width shows an error and the diagram disappears", async () => {
      await expect(page.locator(".error")).toHaveText("1〜64 の整数を入れてください");
      await expect(page.locator(".invalid-config")).toBeVisible();
      await expect(v.diagram.root()).toHaveCount(0);
    });
  });

  test("a poly typed with its x^width term shows an error that gives the value without it", async ({ page }) => {
    const v = await given("CRC-16/KERMIT is selected", async () => {
      const v = await Visualizer.open(page);
      await v.settings.preset().selectOption("CRC-16/KERMIT");
      return v;
    });
    await when("typing 0x11021, the polynomial with its x^16 term, into poly", () =>
      v.settings.param("poly").locator("input").fill("0x11021"),
    );
    await then("poly shows an error that says the value without the term", async () => {
      await expect(v.settings.error("poly")).toHaveText(
        "16 ビットに収まる値にしてください。x^16 の項を除くと 0x1021 です（1 行 1 列）",
      );
    });
  });
  test("page text uses no ad-hoc abbreviations and no half-width parenthesis right after Japanese", async ({ page }) => {
    const v = await given("the page is open with the default settings", () => Visualizer.open(page));
    const visibleText = () =>
      page.locator(".workbench").evaluate((main) => {
        const clone = main.cloneNode(true) as HTMLElement;
        clone.querySelectorAll("pre.code, select").forEach((el) => el.remove());
        const titles = [...main.querySelectorAll("[title]")].map((el) => el.getAttribute("title")).join(" ");
        return `${clone.textContent} ${titles}`;
      });
    for (const preset of ["CRC-3/TUTORIAL", "CRC-32/ISO-HDLC"]) {
      const texts = await when(`selecting ${preset} and showing the first 6 steps in turn`, async () => {
        await v.settings.preset().selectOption(preset);
        const seen: string[] = [];
        for (let i = 0; i < 6; i++) {
          seen.push(await visibleText());
          await v.stepForward();
        }
        return seen;
      });
      await then("no step's text contains fb or a Japanese character followed by (", async () => {
        for (const text of texts) {
          expect(text).not.toMatch(/\bfb\b/);
          expect(text).not.toMatch(/[ぁ-んァ-ヶー一-龠] ?\(/);
        }
      });
    }
  });
});

test.describe("Typing the settings", () => {
  test("typing into the input keeps the focus, even when the value is invalid on the way", async ({ page }) => {
    const v = await given("1 byte in hex is open", () =>
      Visualizer.open(page, "?width=3&poly=0x3&init=0x0&refin=0&refout=0&xorout=0x0&inputMode=hex&input=A5"),
    );
    await when("typing 0F after it, which is an odd number of digits after the 0", async () => {
      await v.settings.field("input").click();
      await page.keyboard.press("End");
      await page.keyboard.type("0F");
    });
    await then("all of it is typed and the diagram shows the 2 bytes", async () => {
      await expect(v.settings.field("input")).toHaveValue("A50F");
      await expect(v.settings.field("input")).toBeFocused();
      await expect(v.debug.value("bitsRead")).toHaveText("0 / 16");
    });
  });

  test("while the settings are invalid, only the settings are in the sidebar, and the visualizer starts over once they are fixed", async ({
    page,
  }) => {
    const v = await given("1 byte in hex is open, played 3 steps", async () => {
      const v = await Visualizer.open(page, "?width=3&poly=0x3&init=0x0&refin=0&refout=0&xorout=0x0&inputMode=hex&input=A5");
      for (let i = 0; i < 3; i++) await v.stepForward();
      return v;
    });
    await when("typing one more digit", async () => {
      await v.settings.field("input").click();
      await page.keyboard.press("End");
      await page.keyboard.type("0");
    });
    await then("the settings are invalid: no diagram, and no variables or breakpoints sections", async () => {
      await expect(v.diagram.root()).toHaveCount(0);
      await expect(v.debug.section("variables")).toHaveCount(0);
      await expect(v.debug.section("breakpoints")).toHaveCount(0);
    });
    await when("typing the last digit", () => page.keyboard.type("F"));
    await then("the visualizer is back at the first step", () => expect(v.counter).toHaveText(/^1 \//));
  });
});
