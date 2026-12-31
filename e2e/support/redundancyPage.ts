import { expect, type Locator, type Page } from "@playwright/test";

/** Drives and observes the redundancy page in terms of the sent codeword, the received sequence, the error, the verdict and the grid of sequences. */
export class RedundancyPage {
  private constructor(readonly page: Page) {}

  /** Opens the page with a fragment (such as "#redundancy/width=4/poly=0x3"). */
  static async open(page: Page, fragment = "#redundancy"): Promise<RedundancyPage> {
    await page.goto(`/${fragment}`);
    return RedundancyPage.shown(page);
  }

  /** Captures the redundancy page that is already open. */
  static async shown(page: Page): Promise<RedundancyPage> {
    const r = new RedundancyPage(page);
    await expect(r.root.first()).toBeVisible();
    return r;
  }

  get root(): Locator {
    return this.page.locator(".redundancy-page");
  }

  /** The bits of the sent codeword. Given part, only those of the message or of the CRC. */
  sentBits(part?: "message" | "crc"): Locator {
    return this.root.locator(`.sent-row .bit-cell${part ? `.${part}` : ""}`);
  }

  /** The heading of the message or the CRC part of the sent codeword. */
  partLabel(part: "message" | "crc"): Locator {
    return this.root.locator(`.sent-row .part-label.${part}`);
  }

  /** The number of sequences and the number of codewords. */
  counts(): Locator {
    return this.root.locator(".space-counts");
  }

  /** The dots of the grid of all sequences. Given kind, only the codewords or the current received sequence. */
  gridDots(kind?: "codeword" | "received"): Locator {
    return this.root.locator(`.word-grid .word-dot${kind ? `.${kind}` : ""}`);
  }

  /** The 0-based positions, in reading order, of the dots of the grid that are of kind. */
  gridPositions(kind: "codeword" | "received"): Promise<number[]> {
    return this.gridDots().evaluateAll((dots, name) => dots.flatMap((dot, i) => (dot.classList.contains(name) ? [i] : [])), kind);
  }

  /** The received sequence as a string of bits, highest degree first. */
  async receivedBits(): Promise<string> {
    const cells = await this.root.locator(".received-row .bit-cell").allTextContents();
    return cells.map((cell) => cell.trim()).join("");
  }

  /** The cells of the strip of CRCs that could follow the received message. Given kind, only the one fitting it or the one received. */
  stripCells(kind?: "fitting" | "received"): Locator {
    return this.root.locator(`.crc-strip .strip-cell${kind ? `.${kind}` : ""}`);
  }

  /** The entry for width and poly (such as "0xF") in the sidebar's list of generator polynomials. */
  generator(width: number, poly: string): Locator {
    return this.page.locator(`.sidebar .generator-list a[data-generator="${width}/${poly}"]`);
  }

  /** The i-th (0-based, highest degree first) bit of the received sequence. Selecting it flips it. */
  receivedBit(i: number): Locator {
    return this.root.locator(`.received-row .bit-cell[data-index="${i}"]`);
  }

  /** The error e. */
  error(): Locator {
    return this.root.locator(".error-bits");
  }

  burstLength(): Locator {
    return this.root.locator(".burst-length");
  }

  /** The remainder of the received sequence divided by g(x). */
  remainder(): Locator {
    return this.root.locator(".received-remainder");
  }

  /** The verdict in the page, not its copy in the phone dock. Holds clean, detected or missed in data-verdict. */
  verdict(): Locator {
    return this.root.locator(".verdict:not([data-dock-result])");
  }

  resetError(): Locator {
    return this.root.locator(".reset-error");
  }

  missedExample(): Locator {
    return this.root.locator(".missed-example");
  }

  hash(): string {
    return new URL(this.page.url()).hash;
  }
}
