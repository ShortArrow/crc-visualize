import { expect, type Page } from "@playwright/test";
import { given, test, then, when } from "./support/scenario";
import { TablePage } from "./support/tablePage";

const XMODEM = "?width=16&poly=0x1021&init=0x0&refin=0&refout=0&xorout=0x0&inputMode=text&input=123456789";

/** Table T of poly 0x1021 for a left shift, by a bit-at-a-time loop written apart from the app. */
function xmodemTable(): number[] {
  return Array.from({ length: 256 }, (_, i) => {
    let crc = i << 8;
    for (let k = 0; k < 8; k++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
    return crc;
  });
}

const asC = (values: readonly number[]) => `{ ${values.map((v) => `0x${v.toString(16).padStart(4, "0")}`).join(", ")} }`;

const field = (page: Page) => page.locator('.compare-card label[data-field="yourTable"] textarea');
const result = (page: Page) => page.locator(".compare-card .table-result");

test.describe("Comparing your table on the Table page", () => {
  test("a table made for a left shift matches, and a changed entry is chosen in table T", async ({ page }) => {
    const t = await given("the Table page with poly 0x1021 and no reflection, which uses a left shift", () =>
      TablePage.open(page, XMODEM),
    );
    const table = xmodemTable();
    await when("pasting its table T as a C array", () => field(page).fill(asC(table)));
    await then("it matches table T for a left shift", async () => {
      await expect(result(page)).toHaveAttribute("data-result", "ok");
      await expect(result(page)).toHaveAttribute("data-shift", "left");
    });
    await when("pasting it with entry 5 changed", () => field(page).fill(asC(table.map((v, i) => (i === 5 ? v ^ 1 : v)))));
    await then("it differs first at index 5, which is chosen in table T and how its value is made is shown", async () => {
      await expect(result(page)).toHaveAttribute("data-result", "ng");
      await expect(result(page)).toHaveAttribute("data-index", "5");
      await expect(t.entryTitle()).toContainText("T[0x05]");
    });
    await when("pasting 255 numbers", () => field(page).fill(asC(table.slice(1))));
    await then("it is an error that gives the count", () =>
      expect(page.locator('.compare-card label[data-field="yourTable"] .error')).toContainText("255"),
    );
  });
  test("your log is compared with crc after each byte, and the playback moves to the first byte that differs", async ({
    page,
  }) => {
    const t = await given("the Table page with poly 0x1021 and no reflection over 123456789", () => TablePage.open(page, XMODEM));
    const table = xmodemTable();
    const log: number[] = [];
    const indexes: number[] = [];
    let crc = 0;
    for (const c of "123456789") {
      const index = ((crc >> 8) ^ c.charCodeAt(0)) & 0xff;
      indexes.push(index);
      crc = ((crc << 8) & 0xffff) ^ table[index]!;
      log.push(crc);
    }
    const logField = page.locator('.compare-card label[data-field="yourLog"] textarea');
    await when("pasting crc after each of the 9 bytes", () => logField.fill(asC(log)));
    await then("every row matches", () =>
      expect(page.locator(".compare-card .compare-result[data-result]").last()).toHaveAttribute("data-result", "ok"),
    );
    await when("pasting it with the 4th value changed", () => logField.fill(asC(log.map((v, i) => (i === 3 ? v ^ 1 : v)))));
    await then("byte 3 is marked, and table T shows the index that byte looks up", async () => {
      await expect(page.locator(".compare-card .compare-log tr.first-diff th")).toContainText("3");
      await expect(t.usedCell()).toHaveAttribute("data-index", String(indexes[3]));
    });
    await when("pasting 5 numbers", () => logField.fill(asC(log.slice(0, 5))));
    await then("it is an error that gives both counts", () =>
      expect(page.locator('.compare-card label[data-field="yourLog"] .error')).toContainText("9"),
    );
  });

  test("your log whose crc before the first byte differs is marked, and the playback moves to the look-up of the first byte", async ({
    page,
  }) => {
    const t = await given("the Table page with poly 0x1021 and no reflection over 123456789", () => TablePage.open(page, XMODEM));
    const table = xmodemTable();
    const log: number[] = [0];
    const indexes: number[] = [];
    let crc = 0;
    for (const c of "123456789") {
      const index = ((crc >> 8) ^ c.charCodeAt(0)) & 0xff;
      indexes.push(index);
      crc = ((crc << 8) & 0xffff) ^ table[index]!;
      log.push(crc);
    }
    expect(indexes[3]).not.toBe(indexes[0]);
    const logField = page.locator('.compare-card label[data-field="yourLog"] textarea');
    await when("pasting crc after each byte with the 4th changed", () =>
      logField.fill(asC(log.slice(1).map((v, i) => (i === 3 ? v ^ 1 : v)))),
    );
    await then("table T shows the index byte 3 looks up", () =>
      expect(t.usedCell()).toHaveAttribute("data-index", String(indexes[3])),
    );
    await when("pasting crc before and after each byte with the one before the first byte changed", () =>
      logField.fill(asC(log.map((v, i) => (i === 0 ? v ^ 1 : v)))),
    );
    await then("the init row is marked, and table T shows the index the first byte looks up", async () => {
      await expect(page.locator(".compare-card .compare-log tr.first-diff th")).toHaveText("init");
      await expect(t.usedCell()).toHaveAttribute("data-index", String(indexes[0]));
    });
  });
});
