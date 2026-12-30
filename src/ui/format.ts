import { registerValue, toRegister, type Bit, type Register } from "../domain/trace";

/** Writes the register as a binary string, MSB first. */
export const toBinary = (reg: Register): string => reg.toReversed().join("");

/** Writes the register as a hexadecimal string (with 0x, uppercase) with as many digits as width needs. */
export const toHex = (reg: Register): string =>
  `0x${registerValue(reg)
    .toString(16)
    .toUpperCase()
    .padStart(Math.ceil(reg.length / 4), "0")}`;

/** Writes value as a binary string, MSB first, padded with zeros to width digits. */
export const valueBinary = (value: number | bigint, width: number): string => value.toString(2).padStart(width, "0");

/** Writes the low width bits of value as a hexadecimal string (with 0x, uppercase) with as many digits as width needs. */
export const valueHex = (value: bigint, width: number): string => toHex(toRegister(value, width));

/** A string that tells values apart, for React keys and memo dependencies; bigints are written in decimal, which JSON cannot. */
export const keyOf = (value: unknown): string =>
  JSON.stringify(value, (_, v: unknown) => (typeof v === "bigint" ? v.toString() : v));

/** bits written as one string of 0 and 1, in order. */
export const bitsToString = (bits: readonly Bit[]): string => bits.join("");

/** Up to 8 bits of the input followed by the CRC: the part that is input and the part that is CRC, as binary strings. */
export type BitGroup = Readonly<{ input: string; crc: string }>;

/** Splits input followed by crc (MSB first) into groups of 8 bits from the start; the last group may be shorter. */
export function bitGroups(input: readonly Bit[], crc: Register): BitGroup[] {
  const all = bitsToString(input) + toBinary(crc);
  return Array.from({ length: Math.ceil(all.length / 8) }, (_, g) => {
    const [start, end] = [g * 8, Math.min(g * 8 + 8, all.length)];
    const cut = Math.min(Math.max(input.length, start), end);
    return { input: all.slice(start, cut), crc: all.slice(cut, end) };
  });
}

/** Each group as two uppercase hexadecimal digits, or undefined when the last group is shorter than 8 bits. */
export function groupsHex(groups: readonly BitGroup[]): string[] | undefined {
  const bits = groups.map((g) => g.input + g.crc);
  if (bits.some((b) => b.length !== 8)) return undefined;
  return bits.map((b) => parseInt(b, 2).toString(16).toUpperCase().padStart(2, "0"));
}

const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const superscript = (d: number): string => [...String(d)].map((c) => SUPERSCRIPTS[Number(c)]).join("");

/** Writes x to the power d with a superscript exponent ("x³"). Exponents of 0 and 1 are not omitted. */
export const powerText = (d: number): string => `x${superscript(d)}`;

/** Writes 2 to the power d with a superscript exponent and its value ("2⁷ = 128"). */
export const powerOfTwoText = (d: number): string => `2${superscript(d)} = ${2 ** d}`;

const term = (d: number): string => (d === 0 ? "1" : d === 1 ? "x" : powerText(d));

/** Writes the generator polynomial x^width + poly(x) with superscript exponents, highest degree first ("x³ + x + 1"). */
export const polynomialText = (width: number, poly: bigint): string =>
  [width, ...Array.from({ length: width }, (_, i) => width - 1 - i).filter((d) => (poly >> BigInt(d)) & 1n)]
    .map(term)
    .join(" + ");
