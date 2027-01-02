import { expect, type Locator, type Page } from "@playwright/test";
import { given, test, then, when } from "./support/scenario";
import { SCREENS, tierOf, type Screen } from "./support/screens";
import { Visualizer } from "./support/visualizer";
import { NOT_YET_MET } from "./support/notYetMet";
import { NamesPage } from "./support/namesPage";
import { NarrowPage } from "./support/narrowPage";
import { CyclicPage } from "./support/cyclicPage";
import { RedundancyPage } from "./support/redundancyPage";
import { CheckPage } from "./support/checkPage";
import { EquivalencePage } from "./support/equivalencePage";
import { TablePage } from "./support/tablePage";
import { EstimatePage } from "./support/estimatePage";

const QUERY = "?width=16&poly=0x1021&init=0x0&refin=1&refout=1&xorout=0x0&inputMode=text&input=123456789";

/** The register of CRC-16/KERMIT after each byte of 123456789 as a right shift holds it, by a loop written apart from the app. */
function kermitAfterEachByte(): number[] {
  let reg = 0;
  return [..."123456789"].map((c) => {
    reg ^= c.charCodeAt(0);
    for (let i = 0; i < 8; i++) reg = reg & 1 ? (reg >> 1) ^ 0x8408 : reg >> 1;
    return reg;
  });
}

/** The largest gap (px) allowed between the phone dock and the drawing above it: one finger-sized button. */
const DOCK_GAP = 48;

/**
 * Expects every element matched by each named locator to be wholly in view and not covered by anything else (see
 * workbench.uncovered), so the viewer sees it without scrolling.
 */
async function allInView(page: Page, parts: Record<string, Locator>): Promise<void> {
  const v = Visualizer.on(page);
  for (const [name, locator] of Object.entries(parts)) {
    await expect(locator.first(), name).toBeVisible();
    for (const el of await locator.all()) {
      await expect(el, name).toBeInViewport({ ratio: 1 });
      expect(await v.workbench.uncovered(el), `${name} is not covered`).toBe(1);
    }
  }
}

/** Checks the whitespace rules of docs/spec.md chapter 7 for the page open on screen. */
async function whitespace(page: Page, screen: Screen): Promise<void> {
  const v = Visualizer.on(page);
  if (tierOf(screen) === "phone") {
    await then(`nothing sticks out sideways, and the dock is at most ${DOCK_GAP} px below the drawing above it`, async () => {
      expect(await v.workbench.sticking()).toEqual([]);
      expect((await v.workbench.pageOverflow()).x).toBe(0);
      const gap = await v.workbench.dockGap();
      if (gap !== undefined) expect(gap).toBeLessThanOrEqual(DOCK_GAP);
    });
  } else {
    await then("the content spreads across the editor area and reaches at least 90 % of its height", async () => {
      expect(await v.workbench.contentFill()).toBeGreaterThanOrEqual(2 / 3);
      expect(await v.workbench.pageFill()).toBeGreaterThanOrEqual(0.9);
    });
  }
}

test.beforeEach(({}, info) => test.fail(NOT_YET_MET.has(info.title), "the app does not meet this rule yet"));

for (const screen of SCREENS) {
  const on = `on ${screen.name} (${screen.width}×${screen.height})`;
  const phone = tierOf(screen) === "phone";
  /** Where the pages other than the visualizer put what is tapped and its result in the dock (docs/spec.md, Screen tiers). */
  const docking = phone || (tierOf(screen) === "short" && screen.width < 1000);
  /** Whether Progress is in view beside the open sidebar; on a phone and on a narrow screen that is not short, only once it closes. */
  const sidebarAside = !phone && (screen.width >= 1000 || tierOf(screen) === "short");

  test.describe(`Screens: ${on}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: screen.width, height: screen.height });
    });

    if (!phone)
      test(`${on}, the sidebar starts closed below 1000 px wide and opens with its toggle, and follows the saved state otherwise`, async ({
        page,
      }) => {
        const narrow = screen.width < 1000;
        const v = await given("the visualizer is open with a 16-bit CRC", () => Visualizer.open(page, QUERY));
        await then(narrow ? "the sidebar is closed" : "the sidebar is open, as saved by default", async () => {
          await expect(v.workbench.sidebar()).toHaveCount(narrow ? 0 : 1);
          await expect(v.workbench.sidebarToggle()).toHaveAttribute("aria-pressed", String(!narrow));
        });
        await when("pressing the toggle in the activity bar", () => v.workbench.sidebarToggle().click());
        await then(narrow ? "the sidebar opens beside the editor area" : "the sidebar closes", async () => {
          await expect(v.workbench.sidebar()).toHaveCount(narrow ? 1 : 0);
          if (narrow) await expect(page.locator(".drawer-shade")).toHaveCount(0);
        });
        await when("reloading", () => page.reload());
        await then(narrow ? "the sidebar starts closed again" : "the sidebar stays closed, as saved", async () => {
          await expect(v.workbench.sidebar()).toHaveCount(0);
        });
      });

    if (phone) {
      test(`${on}, the code's heading stays uncovered while playback scrolls the code`, async ({ page }) => {
        const v = await given("the visualizer is open with a 16-bit CRC", () => Visualizer.open(page, QUERY));
        await when("stepping forward to the first XOR", () => v.goTo("xor"));
        await then("the code's heading and the current line are in view", () =>
          allInView(page, { heading: v.workbench.codeHeading(), "current line": v.code.activeLine() }),
        );
      });
    }

    test(`${on}, the visualizer keeps what an action changes in view`, async ({ page }) => {
      const v = await given("the visualizer is open with a 16-bit CRC", () => Visualizer.open(page, QUERY));
      await whitespace(page, screen);
      await when("stepping forward to the first XOR", () => v.goTo("xor"));
      await then(
        "the controls, the most significant register, the head of the flow, the current line and the newest step are in view",
        async () => {
          const head = await v.diagram.flowHead();
          expect(head, "something flows at the XOR").toBeDefined();
          await allInView(page, {
            controls: page.locator(".controls"),
            "most significant register": await v.diagram.msb(),
            "head of the flow": head!,
            "current line": v.code.activeLine(),
            ...(tierOf(screen) === "pc"
              ? { "current log block": v.log.current() }
              : { "step in the status bar": v.workbench.statusStep() }),
          });
        },
      );
      await when("pressing bit 3 and byte 1 of the input stream", async () => {
        await v.debug.bit(3).click();
        await v.debug.byte(1).click();
      });
      await then("they and their marks are in view", () =>
        allInView(page, {
          bit: v.debug.bit(3),
          "bit mark": v.debug.bitMark(3),
          byte: v.debug.byte(1),
          "byte mark": v.debug.byteMark(1),
        }),
      );
      if (!phone) {
        await when("hovering over the poly setting, after opening the sidebar where it starts closed", async () => {
          if (screen.width < 1000) await v.workbench.sidebarToggle().click();
          await v.settings.name("poly").hover();
        });
        await then("the setting and its tooltip are in view", () =>
          allInView(page, { setting: v.settings.param("poly"), help: v.settings.tooltip() }),
        );
      }
      await when("pasting into your crc the CRC of CRC-16/KERMIT, 0x2189, with its bytes swapped", async () => {
        await page.keyboard.press("Escape");
        if (!(await v.workbench.sidebar().isVisible())) await v.workbench.sidebarToggle().click();
        await page.locator('.compare label[data-field="yourCrc"] input').fill("0x8921");
      });
      await then("the field, ✗ and the first hint are in view", () =>
        allInView(page, {
          field: page.locator('.compare label[data-field="yourCrc"] input'),
          "✗": page.locator(".compare .compare-result[data-result='ng']").first(),
          "first hint": page.locator(".compare .compare-hints li").first(),
        }),
      );
      await when("pasting into your log the register of CRC-16/KERMIT after each byte, the 4th XORed with all ones", () =>
        page.locator('.compare label[data-field="yourLog"] textarea').fill(
          kermitAfterEachByte()
            .map((r, i) => `0x${(i === 3 ? r ^ 0xffff : r).toString(16)}`)
            .join(", "),
        ),
      );
      const perByteRow = { "Per byte row": page.locator(".byte-log tbody tr.first-diff") };
      await then(
        "the field, ✗ of the first row that differs, its first hint and, beside the sidebar, the row of byte 3 in Per byte are in view",
        () =>
          allInView(page, {
            field: page.locator('.compare label[data-field="yourLog"] textarea'),
            "✗": page.locator(".compare .compare-log tr.first-diff td.ng"),
            "first hint": page.locator(".compare .compare-result:has(.compare-log) .compare-hints li").first(),
            ...(sidebarAside ? perByteRow : {}),
          }),
      );
      if (!sidebarAside) {
        await when("closing the sidebar, on a phone by tapping beside the drawer", () =>
          phone
            ? v.workbench.drawerShade().click({ position: { x: screen.width - 10, y: 200 } })
            : v.workbench.sidebarToggle().click(),
        );
        await then("the row of byte 3 in Per byte is in view", () => allInView(page, perByteRow));
      }
    });

    test(`${on}, the naming page keeps what an action changes in view`, async ({ page }) => {
      const n = await given("the naming page is open", () => NamesPage.open(page, "#names", QUERY));
      await whitespace(page, screen);
      await when("hovering over poly in the diagram", () => n.callout("poly").hover());
      await then("the places where poly is used and the card are in view", () =>
        allInView(page, { highlighted: n.highlighted(), card: n.hoverCard() }),
      );
      await when("choosing the poly link", () => n.callout("poly").click());
      await then("the poly row of the table is in view", () => allInView(page, { row: n.paramRow("poly") }));
    });

    test(`${on}, the narrowing page keeps what an action changes in view`, async ({ page }) => {
      const n = await given("the narrowing page is open", () => NarrowPage.open(page, "#narrow"));
      await whitespace(page, screen);
      await when("splitting the root by width and choosing 16", async () => {
        await n.splitBy(0, "width").click();
        await n.branch(0, "16").locator(":scope > a").click();
      });
      await then("the next fork's choice of parameter is in view", () =>
        allInView(page, { "next fork": n.node(1).locator(":scope > .split-by") }),
      );
      await when("narrowing down to a single candidate", async () => {
        await n.splitBy(1, "poly").click();
        await n.branch(1, "0x1021").locator(":scope > a").click();
        await n.splitBy(2, "init").click();
        await n.branch(2, "0x1D0F").locator(":scope > a").click();
      });
      await then("its full name and the link to the visualizer are in view", () =>
        allInView(page, { name: n.result(), link: n.openInVisualizer() }),
      );
    });

    test(`${on}, the cyclic page keeps what an action changes in view`, async ({ page }) => {
      const c = await given("the cyclic page is open", () => CyclicPage.open(page, "#cyclic"));
      await whitespace(page, screen);
      await when("rotating forward", () => c.forward().click());
      await then("the button, both rings, the rotated bits and the remainder are in view", () =>
        allInView(page, {
          button: c.forward(),
          rings: page.locator(".cyclic-page :is(.word-ring, .state-ring)"),
          "rotated bits": c.word(),
          remainder: c.remainder(),
        }),
      );
    });

    test(`${on}, the redundancy page keeps what an action changes in view`, async ({ page }) => {
      const r = await given("the redundancy page is open with the grid of all sequences", () =>
        RedundancyPage.open(page, "#redundancy"),
      );
      await whitespace(page, screen);
      await when("flipping the first received bit", () => r.receivedBit(0).click());
      if (docking) {
        await then("the bit, the verdict in the dock and the yellow frames in both grids are in view", async () => {
          await allInView(page, {
            bit: r.receivedBit(0),
            "verdict in the dock": Visualizer.on(page).workbench.dockResult(),
            "CRC grid frame": r.stripCells("received"),
            "all-strings grid frame": r.gridDots("received"),
          });
          await expect(Visualizer.on(page).workbench.dockResult()).toHaveAttribute(
            "data-verdict",
            (await r.verdict().getAttribute("data-verdict"))!,
          );
        });
      } else {
        await then("the bit, the verdict, the remainder and the yellow frames in both grids are in view", () =>
          allInView(page, {
            bit: r.receivedBit(0),
            verdict: r.verdict(),
            remainder: r.remainder(),
            "CRC grid frame": r.stripCells("received"),
            "all-strings grid frame": r.gridDots("received"),
          }),
        );
      }
    });

    test(`${on}, the check page keeps what an action changes in view`, async ({ page }) => {
      const c = await given("the check page is open", () => CheckPage.open(page, QUERY));
      await whitespace(page, screen);
      await when("flipping the last received bit", () => c.bits().last().click());
      if (docking) {
        await then("the bit and the verdict in the dock are in view, and the verdict says an error was found", async () => {
          const result = Visualizer.on(page).workbench.dockResult();
          await allInView(page, { bit: c.bits().last(), "verdict in the dock": result });
          await expect(result).toHaveAttribute("data-ok", "false");
        });
      } else {
        await then("the bit and both verdicts are in view", () =>
          allInView(page, {
            bit: c.bits().last(),
            "recheck verdict": c.verdict("recheck"),
            "whole verdict": c.verdict("whole"),
          }),
        );
      }
    });

    test(`${on}, the equivalences page leaves no large empty space`, async ({ page }) => {
      await given("the equivalences page is open", () => EquivalencePage.open(page, QUERY));
      await whitespace(page, screen);
    });

    test(`${on}, the table page keeps what an action changes in view`, async ({ page }) => {
      const t = await given("the table page is open", () => TablePage.open(page, QUERY));
      await whitespace(page, screen);
      await when("choosing the second row of the byte-by-byte computation", () => t.step(1).click());
      if (docking) {
        await then("the row and its index and table value in the dock are in view", async () => {
          const result = Visualizer.on(page).workbench.dockResult();
          await allInView(page, { row: t.step(1), "index and value in the dock": result });
          const index = Number(await t.step(1).getAttribute("data-index"));
          const value = (await t.usedCell().textContent())!.trim();
          await expect(result).toHaveText(`T[0x${index.toString(16).toUpperCase().padStart(2, "0")}] = 0x${value}`);
        });
      } else if (tierOf(screen) === "short") {
        await then("the row, which shows its index and table value, is in view", () => allInView(page, { row: t.step(1) }));
      } else if (!(await t.besideTable())) {
        await then("the row and the start of how its value is made, whose heading shows the value, are in view", () =>
          allInView(page, { row: t.step(1), "how it is made": t.entryTitle(), "first clock": t.firstClockStart() }),
        );
      } else {
        await then("the row, the highlighted value of table T and the start of how it is made are in view", () =>
          allInView(page, {
            row: t.step(1),
            "table value": t.usedCell(),
            "how it is made": t.entryTitle(),
            "first clock": t.firstClockStart(),
          }),
        );
      }
      await when("choosing the value for index 0x41 in table T", () => t.cell(0x41).click());
      await then("the value and the start of how it is made are in view", () =>
        allInView(page, { value: t.cell(0x41), "how it is made": t.entryTitle(), "first clock": t.firstClockStart() }),
      );
    });

    test(`${on}, the estimation page keeps what an action changes in view`, async ({ page }) => {
      const e = await given("the estimation page is open with two pairs of the same length", async () => {
        const e = await EstimatePage.open(page);
        await e.fill(0, "hello", "34F6");
        await e.fill(1, "world", "EF41");
        return e;
      });
      await whitespace(page, screen);
      await when("searching", () => e.search().click());
      await then("the start of the results is in view", () => allInView(page, { results: e.candidates().first() }));
      await when("making the first CRC unreadable and searching again", async () => {
        await e.fill(0, "hello", "xyz");
        await e.search().click();
      });
      await then("the error in that field is in view", () => allInView(page, { error: e.errors(0) }));
    });
  });
}

const ZOOM_SCREENS = ["iPhone 12 to 14", "1920×1080 at 100%", "1920×1080 at 150%"].map((name) =>
  SCREENS.find((s) => s.name === name)!,
);

for (const screen of ZOOM_SCREENS) {
  const on = `on ${screen.name} (${screen.width}×${screen.height})`;
  const phone = tierOf(screen) === "phone";

  test.describe(`Screens: diagram zoom ${on}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: screen.width, height: screen.height });
    });

    test(`${on}, the zoom buttons change the size of the diagram, and Fit and a change of setting bring back the automatic size`, async ({
      page,
    }) => {
      const v = await given("the visualizer is open with a 16-bit CRC", () => Visualizer.open(page, QUERY));
      const auto = await v.diagram.drawnWidth();
      await then("the −, ＋ and Fit buttons are in view", () =>
        allInView(page, { out: v.diagram.zoom("out"), in: v.diagram.zoom("in"), fit: v.diagram.zoom("fit") }),
      );
      await when("pressing ＋", () => v.diagram.zoom("in").click());
      await then("the diagram is drawn larger", async () => expect(await v.diagram.drawnWidth()).toBeGreaterThan(auto + 1));
      await when("pressing − twice", async () => {
        await v.diagram.zoom("out").click();
        await v.diagram.zoom("out").click();
      });
      await then("the diagram is drawn smaller than at first", async () =>
        expect(await v.diagram.drawnWidth()).toBeLessThan(auto - 1),
      );
      await when("pressing Fit", () => v.diagram.zoom("fit").click());
      await then("the diagram is back to its automatic size", async () =>
        expect(Math.abs((await v.diagram.drawnWidth()) - auto)).toBeLessThanOrEqual(1),
      );
      await when("pressing ＋ and then changing the preset to CRC-32/ISO-HDLC", async () => {
        await v.diagram.zoom("in").click();
        if (phone) await v.workbench.sidebarToggle().click();
        await v.settings.preset().selectOption("CRC-32/ISO-HDLC");
        if (phone && (await v.workbench.drawerShade().isVisible()))
          await v.workbench.drawerShade().click({ position: { x: screen.width - 10, y: 200 } });
      });
      await then(
        "pressing Fit leaves the diagram as it is, since the change already brought back the automatic size",
        async () => {
          const changed = await v.diagram.drawnWidth();
          await v.diagram.zoom("fit").click();
          expect(Math.abs((await v.diagram.drawnWidth()) - changed)).toBeLessThanOrEqual(1);
        },
      );
    });

    if (phone) {
      test(`${on}, pinching the diagram with two fingers zooms in and out`, async ({ page }) => {
        const v = await given("the visualizer is open with a 16-bit CRC", () => Visualizer.open(page, QUERY));
        const auto = await v.diagram.drawnWidth();
        await when("spreading two fingers apart over the diagram", () => v.diagram.pinch(40, 120));
        await then("the diagram is drawn larger", async () => expect(await v.diagram.drawnWidth()).toBeGreaterThan(auto + 1));
        await when("bringing two fingers together over the diagram", () => v.diagram.pinch(150, 30));
        await then("the diagram is drawn smaller than at first", async () =>
          expect(await v.diagram.drawnWidth()).toBeLessThan(auto - 1),
        );
      });
    }

    if (!phone) {
      test(`${on}, Ctrl with the wheel over the diagram zooms in and out`, async ({ page }) => {
        const v = await given("the visualizer is open with a 16-bit CRC", () => Visualizer.open(page, QUERY));
        const auto = await v.diagram.drawnWidth();
        await when("turning the wheel up with Ctrl held over the diagram", async () => {
          await v.diagram.root().hover();
          await page.keyboard.down("Control");
          await page.mouse.wheel(0, -200);
          await page.keyboard.up("Control");
        });
        await then("the diagram is drawn larger", async () => expect(await v.diagram.drawnWidth()).toBeGreaterThan(auto + 1));
        await when("turning the wheel down with Ctrl held over the diagram", async () => {
          await page.keyboard.down("Control");
          await page.mouse.wheel(0, 400);
          await page.keyboard.up("Control");
        });
        await then("the diagram is drawn smaller than at first", async () =>
          expect(await v.diagram.drawnWidth()).toBeLessThan(auto - 1),
        );
      });
    }
  });
}

const WIDE = "?width=64&poly=0x42F0E1EBA9EA3693&init=0x0&refin=0&refout=0&xorout=0x0&inputMode=text&input=123456789";

for (const screen of SCREENS) {
  const on = `on ${screen.name} (${screen.width}×${screen.height})`;

  test.describe(`Screens: a wide diagram ${on}`, () => {
    test(`${on}, zooming out as far as it goes shows a 64-bit diagram's whole width`, async ({ page }) => {
      await page.setViewportSize({ width: screen.width, height: screen.height });
      const v = await given("the visualizer is open with CRC-64/ECMA-182", () => Visualizer.open(page, WIDE));
      await when("pressing − until the diagram stops shrinking", async () => {
        for (let last = Infinity, now = await v.diagram.drawnWidth(); now < last; last = now, now = await v.diagram.drawnWidth())
          await v.diagram.zoom("out").click();
      });
      await then("the diagram is no wider than its area", async () =>
        expect(await v.diagram.drawnWidth()).toBeLessThanOrEqual(await v.diagram.areaWidth()),
      );
    });
  });
}

for (const screen of SCREENS.filter((s) => tierOf(s) === "short")) {
  const on = `on ${screen.name} (${screen.width}×${screen.height})`;

  test.describe(`Screens: short screen ${on}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: screen.width, height: screen.height });
    });

    test(`${on}, the playback controls fit in one row, and the software and the log are tabs`, async ({ page }) => {
      const v = await given("the visualizer is open with a 16-bit CRC", () => Visualizer.open(page, QUERY));
      await then("every control of the playback controls shares one row", async () => {
        const tops = await page
          .locator(".controls :is(button, select, input)")
          .evaluateAll((els) => els.filter((el) => el.getClientRects().length > 0).map((el) => el.getBoundingClientRect().top));
        expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);
      });
      await then("the software tab is chosen and shows the code, with the log hidden", async () => {
        await expect(v.workbench.panelTab("software")).toHaveAttribute("aria-selected", "true");
        await expect(page.locator(".panel > .software")).toBeVisible();
        await expect(page.locator(".panel > .log-pane")).toBeHidden();
      });
      await when("choosing the log tab", () => v.workbench.panelTab("log").click());
      await then("the log is shown with its newest and oldest buttons, and the code is hidden", async () => {
        await expect(page.locator(".panel > .log-pane")).toBeVisible();
        await expect(v.log.jump("newest")).toBeInViewport();
        await expect(v.log.jump("oldest")).toBeInViewport();
        await expect(page.locator(".panel > .software")).toBeHidden();
      });
    });

    test(`${on}, the code-language select and the current line stay in view, and no code line is cut at the top of the code`, async ({
      page,
    }) => {
      const v = await given("the visualizer is open with a 16-bit CRC", () => Visualizer.open(page, QUERY));
      await when("stepping forward to the first XOR", () => v.goTo("xor"));
      await then("the code-language select and the current line are in view", () =>
        allInView(page, { "code-language select": v.code.langSelect(), "current line": v.code.activeLine() }),
      );
      await then("the topmost visible code line is whole below the top of the code", async () => {
        const cut = await page.locator(".panel > .software").evaluate((pane) => {
          const heading = pane.querySelector(":scope > h2")!.getBoundingClientRect();
          const top = Math.max(pane.getBoundingClientRect().top, heading.bottom);
          const first = [...pane.querySelectorAll(".code-line")]
            .map((l) => l.getBoundingClientRect())
            .find((r) => r.bottom > top + 1);
          return first ? top - first.top : 0;
        });
        expect(cut, "pixels of the topmost line hidden at the top").toBeLessThanOrEqual(1);
      });
    });

    for (const hash of ["#cyclic", "#redundancy", "#check"]) {
      test(`${on}, the explanation paragraphs of ${hash} are closed at first and open from their heading`, async ({ page }) => {
        const v = await given(`${hash} is open`, async () => {
          await page.goto(`/${QUERY}${hash}`);
          const v = Visualizer.on(page);
          await expect(page.locator(".editor > *").first()).toBeVisible();
          return v;
        });
        await then("the page has explanation paragraphs, all closed", async () => {
          await expect(v.workbench.explanations().first()).toBeVisible();
          for (const d of await v.workbench.explanations().all()) await expect(d).not.toHaveAttribute("open");
        });
        await when("choosing the heading of the first one", () =>
          v.workbench.explanations().first().locator(":scope > summary").click(),
        );
        await then("it opens", () => expect(v.workbench.explanations().first()).toHaveAttribute("open"));
      });
    }
  });
}

for (const screen of SCREENS.filter((s) => tierOf(s) !== "phone")) {
  const on = `on ${screen.name} (${screen.width}×${screen.height})`;
  const short = tierOf(screen) === "short";
  const docking = short && screen.width < 1000;

  test.describe(`Screens: PC layout ${on}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: screen.width, height: screen.height });
    });

    test(`${on}, the diagram's area is no taller than the diagram drawn to its width, and its legend stays on one line when the area is narrower than 800 px`, async ({
      page,
    }) => {
      const v = await given("the visualizer is open with a 16-bit CRC", () => Visualizer.open(page, QUERY));
      await then("the diagram's box is no taller than the diagram at its width, and the area ends right below it", async () => {
        const fit = await v.diagram.fit();
        expect(fit.boxHeight, "no band above or below the drawing").toBeLessThanOrEqual(fit.boxWidth * fit.aspect + 2);
        expect(fit.areaBottom - fit.boxBottom, "no band below the diagram").toBeLessThanOrEqual(fit.padding + 2);
      });
      if ((await v.diagram.areaWidth()) < 800)
        await then("the heading and the legend share one line with the zoom buttons", async () => {
          const heading = (await page.locator(".hardware-head h2").boundingBox())!;
          const zoom = (await v.diagram.zoom("fit").boundingBox())!;
          expect(heading.height).toBeLessThanOrEqual(zoom.height + 2);
        });
    });

    if (short || screen.width < 1000)
      test(`${on}, the variables sit in the software tab or pane, beside the code when it is 600 px wide or more and below it otherwise`, async ({
        page,
      }) => {
        const v = await given("the visualizer is open with a 16-bit CRC", () => Visualizer.open(page, QUERY));
        await then("the variables are in the software tab or pane and not in the sidebar", async () => {
          await expect(v.workbench.panelVariables()).toBeVisible();
          await expect(v.workbench.sidebarVariables()).toHaveCount(0);
        });
        await then("they are beside the code when the tab or pane is wide enough, and below it otherwise", async () => {
          const tab = (await page.locator(".panel > .software").boundingBox())!;
          const code = (await page.locator(".panel > .software .code").boundingBox())!;
          const vars = (await v.workbench.panelVariables().boundingBox())!;
          if (tab.width >= 600) expect(vars.x, "right of the code").toBeGreaterThanOrEqual(code.x + code.width - 1);
          else expect(vars.y, "below the code").toBeGreaterThanOrEqual(code.y + code.height - 1);
        });
      });

    if (short || screen.width < 1000)
      test(`${on}, with a 64-bit CRC the long values wrap inside the variables, and neither they nor the code are drawn over the other`, async ({
        page,
      }) => {
        const v = await given("the visualizer is open with CRC-64/ECMA-182", () => Visualizer.open(page, WIDE));
        await then(
          "no text of the code crosses a text of the variables, and every value stays within the variables",
          async () => {
            await expect(v.workbench.panelVariables()).toBeVisible();
            const drawn = await page.locator(".panel > .software").evaluate((tab) => {
              const textBoxes = (root: Element) => {
                const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
                const boxes: DOMRect[] = [];
                for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                  if (!node.textContent?.trim()) continue;
                  const range = document.createRange();
                  range.selectNodeContents(node);
                  boxes.push(...range.getClientRects());
                }
                return boxes;
              };
              const pane = tab.querySelector(".variables-pane")!;
              const code = textBoxes(tab.querySelector(".code")!);
              const variables = textBoxes(pane);
              const edge = Math.min(pane.getBoundingClientRect().right, tab.getBoundingClientRect().right);
              return {
                crossing: variables.filter((a) =>
                  code.some((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1),
                ).length,
                past: Math.max(...variables.map((a) => a.right)) - edge,
              };
            });
            expect(drawn.crossing, "texts of the variables crossed by code").toBe(0);
            expect(drawn.past, "pixels of the widest value past the variables").toBeLessThanOrEqual(1);
          },
        );
      });

    if (!docking)
      test(`${on}, the cyclic page stacks the rings on the left with the controls to their right when the editor area is upright`, async ({
        page,
      }) => {
        const c = await given("the cyclic page is open", () => CyclicPage.open(page, "#cyclic"));
        const editor = await Visualizer.on(page).workbench.size(".editor");
        test.skip(editor.height <= editor.width, "the editor area is not upright here");
        await then("the state ring is below the word ring, and the rotate button is to the right of both", async () => {
          const word = (await page.locator(".word-ring").boundingBox())!;
          const state = (await page.locator(".state-ring").boundingBox())!;
          const button = (await c.forward().boundingBox())!;
          expect(state.y, "state ring below").toBeGreaterThanOrEqual(word.y + word.height - 1);
          expect(button.x, "button to the right").toBeGreaterThanOrEqual(
            Math.max(word.x + word.width, state.x + state.width) - 1,
          );
        });
      });

    if (!short)
      test(`${on}, the table page puts the entry card before the table T when they cannot sit side by side`, async ({ page }) => {
        const t = await given("the table page is open", () => TablePage.open(page, QUERY));
        test.skip(await t.besideTable(), "the byte-by-byte card sits beside the table T here");
        await then("the entry card comes right after the byte-by-byte card, before the table T", async () => {
          const entry = (await page.locator(".table-page .entry-card").boundingBox())!;
          const table = (await page.locator(".table-page .crc-table").boundingBox())!;
          expect(entry.y).toBeLessThan(table.y);
        });
      });
  });
}
