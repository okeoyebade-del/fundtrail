import { describe, expect, it } from "vitest";
import { formatUsdc, parseAmount, percent, toStellarAmount } from "./money";
import { generateRefCode, parseRefCode } from "./refcode";

describe("money", () => {
  it("parses Stellar amounts exactly", () => {
    expect(parseAmount("25")).toBe(250000000n);
    expect(parseAmount("25.5")).toBe(255000000n);
    expect(parseAmount("0.0000001")).toBe(1n);
    expect(parseAmount("1240.0000000")).toBe(12400000000n);
  });

  it("rejects bad input", () => {
    for (const bad of ["", "-1", "1e3", "1.12345678", "abc", "1,000"]) expect(() => parseAmount(bad)).toThrow();
  });

  it("round-trips through the canonical 7-decimal form", () => {
    for (const s of ["0.0000001", "25.0000000", "1240.1234567", "99999999.9999999"]) expect(toStellarAmount(parseAmount(s))).toBe(s);
  });

  it("formats for display with half-up rounding and separators", () => {
    expect(formatUsdc(parseAmount("1240"))).toBe("1,240.00");
    expect(formatUsdc(parseAmount("0.005"))).toBe("0.01");
    expect(formatUsdc(parseAmount("0.0049999"))).toBe("0.00");
    expect(formatUsdc(parseAmount("5000"), 0)).toBe("5,000");
    expect(formatUsdc(-parseAmount("60"))).toBe("−60.00");
  });

  it("computes percentages without floats", () => {
    expect(percent(parseAmount("1240"), parseAmount("5000"))).toBe(24.8);
    expect(percent(1n, 0n)).toBe(0);
  });
});

describe("refcode", () => {
  it("generates valid memos", () => {
    for (let i = 0; i < 200; i++) expect(parseRefCode(generateRefCode())).not.toBeNull();
  });

  it("normalises look-alike characters and case", () => {
    expect(parseRefCode(" ft-7k3q9xq2 ")).toBe("FT-7K3Q9XQ2");
    expect(parseRefCode("FT7K3Q9XQ2")).toBe("FT-7K3Q9XQ2");
    expect(parseRefCode("FT-7K3Q9XQO")).toBe("FT-7K3Q9XQ0");
  });

  it("rejects anything else", () => {
    for (const bad of [null, "", "FT-ZZZ", "hello", "FT-7K3Q9XQ2X", "FT-UUUUUUUU"]) expect(parseRefCode(bad)).toBeNull();
  });
});
