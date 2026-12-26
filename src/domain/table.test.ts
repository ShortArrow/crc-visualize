import { describe, expect, it } from "vitest";
import { crcOf } from "./equivalence";
import { CATALOGUE } from "./presets";
import { crcTable, entryClocks, fillSteps, tableDirection, tableRun, useSteps, valueSteps } from "./table";
import { bitsFromBytes, type Bit, type CrcParams } from "./trace";

const text = (s: string): Bit[] => bitsFromBytes([...new TextEncoder().encode(s)]);
const params = (name: string): CrcParams => CATALOGUE.find((p) => p.name === name)!.params;

describe("table", () => {
  it("Given CRC-16/XMODEM, When its table is built, Then it is a left-shift table with T[1] = 0x1021 and T[255] = 0x1EF0", () => {
    const p = params("CRC-16/XMODEM");
    expect(tableDirection(p)).toBe("left");
    const t = crcTable(p);
    expect(t).toHaveLength(256);
    expect([t[0], t[1], t[255]]).toEqual([0n, 0x1021n, 0x1ef0n]);
  });

  it("Given CRC-32/ISO-HDLC, When its table is built, Then it is the well-known right-shift table with T[1] = 0x77073096", () => {
    const p = params("CRC-32/ISO-HDLC");
    expect(tableDirection(p)).toBe("right");
    expect(crcTable(p)[1]).toBe(0x77073096n);
    expect(crcTable(p)[255]).toBe(0x2d02ef8dn);
  });

  it("Given CRC-16/ARC, When its table is built, Then T[1] = 0xC0C1", () => {
    expect(crcTable(params("CRC-16/ARC"))[1]).toBe(0xc0c1n);
  });

  it("Given refin and refout that differ, When the direction is chosen, Then the left-shift table is used", () => {
    expect(tableDirection(params("CRC-12/UMTS"))).toBe("left");
  });

  it("Given CRC-16/XMODEM and index 1, When the 8 clocks that make T[1] are listed, Then the bits of 1 go in MSB first and the last register is T[1]", () => {
    const clocks = entryClocks(params("CRC-16/XMODEM"), 1);
    expect(clocks.map((c) => c.bit)).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
    expect(clocks[7]!.reg).toBe(0x1021n);
  });

  it("Given CRC-32/ISO-HDLC and index 1, When the 8 clocks are listed, Then the bits go in LSB first and the last register is T[1]", () => {
    const clocks = entryClocks(params("CRC-32/ISO-HDLC"), 1);
    expect(clocks.map((c) => c.bit)).toEqual([1, 0, 0, 0, 0, 0, 0, 0]);
    expect(clocks[7]!.reg).toBe(0x77073096n);
  });

  it("Given width 7 and poly 0x9 and index 0x41, When the 8 clocks are listed, Then each shows its feedback, the shifted register and poly XORed in only when the feedback is 1", () => {
    const clocks = entryClocks({ ...params("CRC-16/XMODEM"), width: 7, poly: 0x9n }, 0x41);
    expect(clocks.map((c) => c.feedback)).toEqual([0, 1, 0, 0, 0, 1, 0, 1]);
    expect(clocks.map((c) => c.shifted)).toEqual([
      0n,
      0n,
      0b0010010n,
      0b0100100n,
      0b1001000n,
      0b0010000n,
      0b0110010n,
      0b1100100n,
    ]);
    expect(clocks.map((c) => c.xor)).toEqual([0n, 0x9n, 0n, 0n, 0n, 0x9n, 0n, 0x9n]);
    expect(clocks.map((c) => c.reg)).toEqual([0n, 0b0001001n, 0b0010010n, 0b0100100n, 0b1001000n, 0b0011001n, 0b0110010n, 0x6dn]);
  });

  it("Given CRC-32/ISO-HDLC and index 1, When the first clock is listed, Then the bit shifted out on the right sets the feedback and the reversed poly is XORed in", () => {
    const [first] = entryClocks(params("CRC-32/ISO-HDLC"), 1);
    expect(first).toEqual({ bit: 1, feedback: 1, shifted: 0n, xor: 0xedb88320n, reg: 0xedb88320n });
  });

  it.each(CATALOGUE)("Given $name, When every table value is remade from its 8 clocks, Then it matches the table", (preset) => {
    const t = crcTable(preset.params);
    for (const i of [0, 1, 0x80, 0xa5, 0xff]) expect(entryClocks(preset.params, i)[7]!.reg).toBe(t[i]);
  });

  it.each(CATALOGUE)("Given $name, When 123456789 is computed a byte at a time, Then it equals the check value", (preset) => {
    expect(tableRun(preset.params, text("123456789"))!.result).toBe(preset.check);
  });

  it.each(CATALOGUE)(
    "Given $name, When other inputs are computed a byte at a time, Then they equal the bit-at-a-time CRC",
    (preset) => {
      for (const s of ["", "A", "The quick brown fox"])
        expect(tableRun(preset.params, text(s))!.result).toBe(crcOf(preset.params, text(s)));
    },
  );

  it("Given CRC-16/XMODEM and the input 12, When computed a byte at a time, Then each step chains the crc and indexes the table", () => {
    const run = tableRun(params("CRC-16/XMODEM"), text("12"))!;
    expect(run.start).toBe(0n);
    expect(run.steps).toHaveLength(2);
    expect(run.steps[0]).toMatchObject({ byte: 0x31, before: 0n, index: 0x31 });
    expect(run.steps[1]!.before).toBe(run.steps[0]!.after);
    expect(run.steps[0]!.entry).toBe(crcTable(params("CRC-16/XMODEM"))[0x31]);
  });

  it("Given an input that is not a multiple of 8 bits, When computed a byte at a time, Then it does not apply", () => {
    expect(tableRun(params("CRC-3/GSM"), [1, 0, 1])).toBeUndefined();
  });
});

describe("play steps", () => {
  it("Given a value to make, When its steps are made, Then a step with no clock is followed by one step per clock", () => {
    expect(valueSteps()).toEqual(Array.from({ length: 9 }, (_, done) => ({ kind: "clocks", done })));
  });

  it("Given the table to make, When its steps are made, Then the first holds only T[0] and each next one fills one more cell", () => {
    const steps = fillSteps();
    expect(steps).toHaveLength(256);
    expect([steps[0], steps[1], steps.at(-1)]).toEqual([
      { kind: "filled", count: 1 },
      { kind: "filled", count: 2 },
      { kind: "filled", count: 256 },
    ]);
  });

  it("Given CRC-16/XMODEM and 2 bytes, When the steps of using the table are made, Then each byte is index, look-up and update, then xorOut and done", () => {
    expect(useSteps(params("CRC-16/XMODEM"), text("12"))).toEqual([
      { kind: "index", byte: 0 },
      { kind: "lookup", byte: 0 },
      { kind: "update", byte: 0 },
      { kind: "index", byte: 1 },
      { kind: "lookup", byte: 1 },
      { kind: "update", byte: 1 },
      { kind: "xorOut" },
      { kind: "done" },
    ]);
  });

  it("Given a left-shift table with refout, When the steps of using it are made, Then the output reflection comes before xorOut", () => {
    expect(useSteps({ ...params("CRC-16/XMODEM"), refout: true }, text("1"))!.slice(-3)).toEqual([
      { kind: "reflectOut" },
      { kind: "xorOut" },
      { kind: "done" },
    ]);
  });

  it("Given a right-shift table, When the steps of using it are made, Then there is no output reflection step", () => {
    expect(useSteps(params("CRC-16/KERMIT"), text("1"))!.slice(-2)).toEqual([{ kind: "xorOut" }, { kind: "done" }]);
    expect(useSteps(params("CRC-16/KERMIT"), text("1"))!.some((s) => s.kind === "reflectOut")).toBe(false);
  });

  it("Given a left-shift table with refin only, When 123456789 is computed a byte at a time, Then it equals the bit-at-a-time CRC", () => {
    const p = { ...params("CRC-16/XMODEM"), refin: true };
    expect(tableRun(p, text("123456789"))!.result).toBe(crcOf(p, text("123456789")));
  });

  it("Given an input that is not whole bytes, When the steps of using the table are made, Then there are none", () => {
    expect(useSteps(params("CRC-3/GSM"), [1, 0, 1])).toBeUndefined();
  });
});
