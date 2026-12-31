import { describe, expect, it } from "vitest";
import { constantForm, diffByte, matchLog, matchTable, matchTableLog } from "./compare";
import { crcTable, tableRun } from "./table";
import { bitEndStep, bitsFromBytes, reflectValue, trace, type Bit, type CrcParams } from "./trace";

const SMBUS: CrcParams = { width: 8, poly: 0x07n, init: 0n, refin: false, refout: false, xorout: 0n };
const ARC: CrcParams = { width: 16, poly: 0x8005n, init: 0n, refin: true, refout: true, xorout: 0n };
const CHECK = bitsFromBytes([..."123456789"].map((c) => c.charCodeAt(0)));

/** The left-shift register after each input bit, by a bit-at-a-time loop written apart from trace. */
function registerAfterEachBit({ width, poly, init, refin }: CrcParams, bits: readonly Bit[]): bigint[] {
  const top = BigInt(width - 1);
  const mask = (1n << BigInt(width)) - 1n;
  let reg = init;
  return bits.map((_, k) => {
    const bit = BigInt(refin ? bits[k - (k % 8) + 7 - (k % 8)]! : bits[k]!);
    const fb = ((reg >> top) & 1n) ^ bit;
    reg = (reg << 1n) & mask;
    if (fb === 1n) reg ^= poly;
    return reg;
  });
}

const perByte = (params: CrcParams, bits: readonly Bit[]) => registerAfterEachBit(params, bits).filter((_, k) => k % 8 === 7);

describe("matchLog: the count of your log chooses what it is compared with", () => {
  it("Given n numbers for n input bytes, When matched, Then they are the register after each byte and all match", () => {
    const log = perByte(SMBUS, CHECK);
    const r = matchLog(SMBUS, trace(SMBUS, CHECK), log);

    expect(r).toMatchObject({ ok: true, value: { unit: "byte", shift: "left", firstDiff: undefined } });
    expect(r.ok && r.value.rows.map((row) => [row.at, row.ok])).toEqual(log.map((_, i) => [i, true]));
    expect(log.at(-1)).toBe(0xf4n);
  });

  it("Given n + 1 numbers, When matched, Then the first is init", () => {
    const r = matchLog(SMBUS, trace(SMBUS, CHECK), [0n, ...perByte(SMBUS, CHECK)]);

    expect(r.ok && r.value.rows[0]).toEqual({ at: "init", yours: 0n, computed: 0n, ok: true, step: 0 });
    expect(r.ok && r.value.rows.every((row) => row.ok)).toBe(true);
  });

  it("Given 8n numbers, When matched, Then they are the register after each bit", () => {
    const steps = trace(SMBUS, CHECK);
    const r = matchLog(SMBUS, steps, registerAfterEachBit(SMBUS, CHECK));

    expect(r).toMatchObject({ ok: true, value: { unit: "bit", firstDiff: undefined } });
    expect(r.ok && r.value.rows[5]).toMatchObject({ at: 5, ok: true, step: bitEndStep(steps, 5) });
  });

  it("Given 8n + 1 numbers, When matched, Then the first is init and the rest are per bit", () => {
    const r = matchLog(SMBUS, trace(SMBUS, CHECK), [0n, ...registerAfterEachBit(SMBUS, CHECK)]);

    expect(r).toMatchObject({ ok: true, value: { unit: "bit", firstDiff: undefined } });
    expect(r.ok && r.value.rows.length).toBe(73);
  });

  it("Given any other count, When matched, Then it is an error giving the count and the counts per byte and per bit", () => {
    expect(matchLog(SMBUS, trace(SMBUS, CHECK), [1n, 2n])).toEqual({
      ok: false,
      error: { code: "logCount", got: 2, bytes: 9, bits: 72 },
    });
  });

  it("Given an input that is not whole bytes, When 2 numbers are matched, Then the error gives the counts per bit only", () => {
    const bits: Bit[] = [1, 0, 1, 0, 1];

    expect(matchLog(SMBUS, trace(SMBUS, bits), [1n, 2n])).toEqual({ ok: false, error: { code: "logCount", got: 2, bits: 5 } });
  });
});

describe("matchLog: the shift direction and the first row that differs", () => {
  it("Given refin = refout = true and a log as a right shift holds it, When matched, Then it is compared as a right shift", () => {
    const log = perByte(ARC, CHECK).map((v) => reflectValue(v, 16));
    const r = matchLog(ARC, trace(ARC, CHECK), log);

    expect(r).toMatchObject({ ok: true, value: { unit: "byte", shift: "right", firstDiff: undefined } });
    expect(log.at(-1)).toBe(0xbb3dn);
  });

  it("Given refin = refout = false, When the first number is the reflected one, Then it is still compared as a left shift", () => {
    const log = perByte(SMBUS, CHECK).map((v) => reflectValue(v, 8));
    const r = matchLog(SMBUS, trace(SMBUS, CHECK), log);

    expect(r).toMatchObject({ ok: true, value: { shift: "left" } });
  });

  it("Given a first number that matches neither shift, When matched, Then it is compared as a left shift", () => {
    const log = perByte(ARC, CHECK).map((v) => reflectValue(v, 16));
    const r = matchLog(ARC, trace(ARC, CHECK), [0x1234n, ...log.slice(1)]);

    expect(r).toMatchObject({ ok: true, value: { shift: "left", firstDiff: 0 } });
  });

  it("Given a log that differs from the 4th byte on, When matched, Then the 4th row is the first that differs, ending at its last bit", () => {
    const steps = trace(SMBUS, CHECK);
    const log = perByte(SMBUS, CHECK).map((v, i) => (i >= 3 ? v ^ 1n : v));
    const r = matchLog(SMBUS, steps, log);

    expect(r).toMatchObject({ ok: true, value: { firstDiff: 3 } });
    expect(r.ok && r.value.rows[3]).toMatchObject({ at: 3, ok: false, step: bitEndStep(steps, 31) });
  });
});

describe("constantForm", () => {
  it("Given 0x1021 pasted for a poly of 0x1021 in 16 bits, When compared, Then it is the setting as it is", () => {
    expect(constantForm(0x1021n, 0x1021n, 16)).toBe("asIs");
  });
  it("Given 0x8408 pasted for a poly of 0x1021 in 16 bits, When compared, Then it is the setting reversed", () => {
    expect(constantForm(0x8408n, 0x1021n, 16)).toBe("reversed");
  });
  it("Given 0x1234 pasted for a poly of 0x1021 in 16 bits, When compared, Then it is neither", () => {
    expect(constantForm(0x1234n, 0x1021n, 16)).toBe("neither");
  });
  it("Given 0x15 pasted for a poly of 0x15 in 5 bits, which reads the same reversed, When compared, Then it is as it is", () => {
    expect(constantForm(0x15n, 0x15n, 5)).toBe("asIs");
  });
});

describe("matchTable", () => {
  const XMODEM: CrcParams = { width: 16, poly: 0x1021n, init: 0n, refin: false, refout: false, xorout: 0n };
  const left = crcTable(XMODEM);
  const right = crcTable({ ...XMODEM, refin: true, refout: true });
  it("Given the left-shift table of poly 0x1021, When matched, Then it is the left shift with no difference", () => {
    expect(matchTable(XMODEM, left)).toEqual({ ok: true, value: { shift: "left", firstDiff: undefined } });
  });
  it("Given the right-shift table of poly 0x1021, When matched, Then it is the right shift with no difference", () => {
    expect(matchTable(XMODEM, right)).toEqual({ ok: true, value: { shift: "right", firstDiff: undefined } });
  });
  it("Given the left-shift table with entry 5 changed, When matched, Then it is the left shift, first differing at 5", () => {
    const pasted = left.map((v, i) => (i === 5 ? v ^ 1n : v));
    expect(matchTable(XMODEM, pasted)).toEqual({
      ok: true,
      value: { shift: "left", firstDiff: { index: 5, yours: left[5]! ^ 1n, computed: left[5]! } },
    });
  });
  it("Given the left-shift table with entry 0 changed, When matched, Then it first differs at 0", () => {
    const pasted = left.map((v, i) => (i === 0 ? 1n : v));
    expect(matchTable(XMODEM, pasted)).toEqual({
      ok: true,
      value: { shift: "left", firstDiff: { index: 0, yours: 1n, computed: 0n } },
    });
  });
  it("Given 256 zeros, which match both tables at index 0 only, When matched, Then the tie goes to the left shift, first differing at 1", () => {
    const zeros = Array.from({ length: 256 }, () => 0n);
    expect(matchTable(XMODEM, zeros)).toEqual({
      ok: true,
      value: { shift: "left", firstDiff: { index: 1, yours: 0n, computed: left[1]! } },
    });
  });
  it("Given 255 numbers, When matched, Then it is an error that gives the count", () => {
    expect(matchTable(XMODEM, left.slice(1))).toEqual({ ok: false, error: { code: "tableCount", got: 255 } });
  });
});

describe("matchTableLog", () => {
  const XMODEM: CrcParams = { width: 16, poly: 0x1021n, init: 0n, refin: false, refout: false, xorout: 0n };
  const run = tableRun(XMODEM, CHECK)!;
  const after = run.steps.map((s) => s.after);
  it("Given crc after each of the 9 bytes, When matched, Then 9 byte rows match as a left shift", () => {
    const match = matchTableLog(XMODEM, run, after);
    expect(match.ok && match.value.rows.length).toBe(9);
    expect(match.ok && match.value).toMatchObject({ unit: "byte", shift: "left", firstDiff: undefined });
  });
  it("Given init and then crc after each byte, When matched, Then the first row is init", () => {
    const match = matchTableLog(XMODEM, run, [0n, ...after]);
    expect(match.ok && match.value.rows[0]!.at).toBe("init");
  });
  it("Given crc after each byte with the 4th changed, When matched, Then the 4th row, byte 3, differs first", () => {
    const match = matchTableLog(
      XMODEM,
      run,
      after.map((v, i) => (i === 3 ? v ^ 1n : v)),
    );
    expect(match.ok && match.value.firstDiff).toBe(3);
    expect(match.ok && match.value.rows[3]!.step).toBe(3);
  });
  it("Given crc after each byte with the 1st changed, When matched, Then the 1st row differs first", () => {
    const match = matchTableLog(
      XMODEM,
      run,
      after.map((v, i) => (i === 0 ? v ^ 1n : v)),
    );
    expect(match.ok && match.value.firstDiff).toBe(0);
  });
  it("Given CRC-16/ARC, whose table shifts right, When matched against its run, Then it is a right shift", () => {
    const arc = tableRun(ARC, CHECK)!;
    const match = matchTableLog(
      ARC,
      arc,
      arc.steps.map((s) => s.after),
    );
    expect(match.ok && match.value).toMatchObject({ shift: "right", firstDiff: undefined });
  });
  it("Given 5 numbers for 9 bytes, When matched, Then it is an error that gives both counts", () => {
    expect(matchTableLog(XMODEM, run, after.slice(0, 5))).toEqual({
      ok: false,
      error: { code: "byteLogCount", got: 5, bytes: 9 },
    });
  });
});

describe("diffByte: the Per byte row that holds the first row of your log that differs", () => {
  const steps = trace(SMBUS, CHECK);
  const byXor = (log: readonly bigint[], at: number) => log.map((v, i) => (i === at ? v ^ 0xffn : v));
  const diffOf = (log: readonly bigint[]) => {
    const r = matchLog(SMBUS, steps, log);
    if (!r.ok) throw new Error("count");
    return diffByte(r.value);
  };

  it("Given a log after each byte whose 4th number differs, When asked, Then it is byte 3", () => {
    expect(diffOf(byXor(perByte(SMBUS, CHECK), 3))).toBe(3);
  });

  it("Given a log with init first whose 4th byte differs, When asked, Then it is byte 3, not the row index 4", () => {
    expect(diffOf([0n, ...byXor(perByte(SMBUS, CHECK), 3)])).toBe(3);
  });

  it("Given a log after each bit whose bit 21 differs, When asked, Then it is byte 2, which holds that bit", () => {
    expect(diffOf(byXor(registerAfterEachBit(SMBUS, CHECK), 21))).toBe(2);
  });

  it("Given a log whose init differs, When asked, Then no byte holds it", () => {
    expect(diffOf([0xffn, ...perByte(SMBUS, CHECK)])).toBeUndefined();
  });

  it("Given a log that matches, When asked, Then there is none", () => {
    expect(diffOf(perByte(SMBUS, CHECK))).toBeUndefined();
  });
});

describe("matchLog on a 2-byte input and the first number that tells the shift (spec chapter 16, your log)", () => {
  const bits = bitsFromBytes([0x12, 0x34]);
  const steps = trace(SMBUS, bits);
  const register = registerAfterEachBit(SMBUS, bits);

  it("Given 2 bytes, When 2, 3, 16 and 17 numbers are given, Then 2 and 3 count bytes and 16 and 17 count bits, 3 and 17 starting with init", () => {
    const unit = (count: number) => {
      const r = matchLog(SMBUS, steps, Array<bigint>(count).fill(0n));
      return r.ok ? [r.value.unit, r.value.rows[0]!.at] : r.error.code;
    };
    expect([2, 3, 16, 17].map(unit)).toEqual([
      ["byte", 0],
      ["byte", "init"],
      ["bit", 0],
      ["bit", "init"],
    ]);
  });
  it("Given 2 bytes, When 5 numbers are given, Then the error tells the input has 2 bytes and 16 bits", () => {
    expect(matchLog(SMBUS, steps, Array<bigint>(5).fill(0n))).toEqual({
      ok: false,
      error: { code: "logCount", got: 5, bytes: 2, bits: 16 },
    });
  });
  it("Given a log of bits whose first difference is bit 8, When the byte is asked for, Then it is byte 1", () => {
    const log = register.map((v, k) => (k === 8 ? v ^ 1n : v));
    const r = matchLog(SMBUS, steps, log);
    expect(r.ok && diffByte(r.value)).toBe(1);
  });

  const arcBits = bitsFromBytes([0x31, 0x32]);
  const arcSteps = trace(ARC, arcBits);
  const left0 = perByte(ARC, arcBits)[0]!;

  it("Given refin = refout = true, When the first number is the right-shift register and the second is wrong, Then the shift is right", () => {
    const right0 = reflectValue(left0, 16);
    expect(right0).not.toBe(left0);
    const r = matchLog(ARC, arcSteps, [right0, 0n]);
    expect(r.ok && r.value.shift).toBe("right");
  });
});

describe("the shift is decided by the first number that tells left from right (spec chapter 16, your log)", () => {
  const rightOf = (values: readonly bigint[]) => values.map((v) => reflectValue(v, 16));
  const shiftAndDiff = (bytes: readonly number[], log: readonly bigint[]) => {
    const r = matchLog(ARC, trace(ARC, bitsFromBytes([...bytes])), log);
    return r.ok && { shift: r.value.shift, firstDiff: r.value.firstDiff };
  };
  const bytes = [0x31, 0x32];
  const left = perByte(ARC, bitsFromBytes(bytes));

  it("Given a right-shift log that starts with init 0, When matched, Then it is compared as a right shift and every number matches", () => {
    expect(shiftAndDiff(bytes, [0n, ...rightOf(left)])).toEqual({ shift: "right", firstDiff: undefined });
  });
  it("Given a left-shift log that starts with init 0, When matched, Then it is compared as a left shift and every number matches", () => {
    expect(shiftAndDiff(bytes, [0n, ...left])).toEqual({ shift: "left", firstDiff: undefined });
  });
  it("Given a right-shift log without init whose first register is 0, When matched, Then it is compared as a right shift", () => {
    const zeroFirst = [0x00, 0x31];
    const log = rightOf(perByte(ARC, bitsFromBytes(zeroFirst)));
    expect(shiftAndDiff(zeroFirst, log)).toEqual({ shift: "right", firstDiff: undefined });
  });
  it("Given no number that differs between the two, When matched, Then the left shift is shown", () => {
    expect(shiftAndDiff([0x00, 0x00], [0n, 0n])).toEqual({ shift: "left", firstDiff: undefined });
  });
  it("Given a deciding number that matches neither, When matched, Then the left shift is shown", () => {
    expect(shiftAndDiff(bytes, [0n, 1n, 0n])).toEqual({ shift: "left", firstDiff: 1 });
  });
});
