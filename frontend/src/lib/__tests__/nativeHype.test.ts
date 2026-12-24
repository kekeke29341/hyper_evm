import { describe, expect, it } from "vitest";
import { parseUnits } from "viem";
import {
  HYPE_GAS_RESERVE,
  formatBalanceLabel,
  maxWrappableHype,
  parseAmount,
} from "@/lib/tokens/nativeHype";

describe("maxWrappableHype", () => {
  it("keeps the gas reserve and never goes negative", () => {
    expect(maxWrappableHype(parseUnits("1", 18))).toBe(parseUnits("0.995", 18));
    expect(maxWrappableHype(HYPE_GAS_RESERVE)).toBe(0n);
    expect(maxWrappableHype(1n)).toBe(0n);
    expect(maxWrappableHype(undefined)).toBe(0n);
  });
});

describe("formatBalanceLabel", () => {
  it("distinguishes unknown from zero and from dust", () => {
    expect(formatBalanceLabel(undefined, 18)).toBe("—");
    expect(formatBalanceLabel(0n, 18)).toBe("0");
    expect(formatBalanceLabel(9568032501n, 18)).toBe("<0.000001");
  });
  it("rounds down so the label never exceeds the balance", () => {
    expect(formatBalanceLabel(parseUnits("0.0783587999", 18), 18)).toBe("0.078358");
    expect(formatBalanceLabel(parseUnits("1234.5", 6), 6)).toBe("1234.5");
    expect(formatBalanceLabel(parseUnits("100", 6), 6)).toBe("100");
  });
});

describe("parseAmount", () => {
  it("treats incomplete input as zero", () => {
    for (const s of ["", ".", "1.2.3"]) expect(parseAmount(s, 18)).toBe(0n);
    expect(parseAmount("0.5", 18)).toBe(parseUnits("0.5", 18));
    expect(parseAmount("1.", 6)).toBe(1_000_000n);
  });
});
